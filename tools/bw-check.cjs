#!/usr/bin/env node
/* ============================================================
   bw-check · comprobar un proyecto de breadwire sin abrir la app
   ------------------------------------------------------------
   Plan 08 · C-05. Lo que hace la app al revisar un circuito, desde la
   terminal o desde CI, con los MISMOS motores (nada reimplementado):

     analógico   · ERC (js/design/erc.js · checkAnalog)
                 · traducción a protoboard + verifyTranslation (translator.js)
                 · simulación en continua (js/analog/convert.js → js/sim/solver.js)
     digital     · la tabla de verdad está bien formada
                 · ERC del montaje (checkDigital, con el motor del laboratorio)
                 · cada sketch de Arduino compila (js/digital/arduino/compiler.js)

   Uso:
     node tools/bw-check.cjs proyecto.breadwire.json [otro.breadwire.json …]
     node tools/bw-check.cjs --json ejemplos/*.breadwire.json
     node tools/bw-check.cjs --strict …     (los avisos también hacen fallar)

   Sale con 1 si algún proyecto tiene errores (o avisos, con --strict).
   Lo prueba `tests/bw-check.test.js`.
   ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const mod = rel => import(pathToFileURL(path.join(ROOT, rel)).href);

let translatorLoaded = false;
function loadTranslator() {
  if (translatorLoaded) return;
  global.window = global;
  /* Script clásico: se evalúa en el ámbito global, como en el navegador
     y como en tests/translator.test.js. */
  (0, eval)(fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8'));
  translatorLoaded = true;
}

const fillMsg = (msg, vars) => String(msg).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? String(vars[k]) : m));

async function checkProject(raw, opts = {}) {
  const PM = await mod('js/project-model.js');
  const report = { kind: null, title: null, checks: [], errors: 0, warnings: 0 };
  const add = (check, level, msg, extra) => {
    report.checks.push({ check, level, msg, ...(extra || {}) });
    if (level === 'error') report.errors++;
    if (level === 'warning') report.warnings++;
  };

  let p = raw;
  try { p = PM.migrateProject(raw); } catch (e) { add('formato', 'error', 'No se pudo leer: ' + e.message); return report; }
  if (!PM.isProject(p)) {
    add('formato', 'error', 'No es un proyecto de breadwire (falta `kind` o no trae contenido).');
    return report;
  }
  /* El formato publicado (plan 08 · C-04): si algo no encaja, se dice
     dónde, que es lo que necesita quien escribe el archivo a mano. */
  const { validate } = require('./schema-lite.cjs');
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'formato', 'proyecto.schema.json'), 'utf8'));
  const fallos = validate(schema, p);
  for (const f of fallos.slice(0, 12)) add('formato', 'error', `${f.path}: ${f.msg}`);
  if (fallos.length > 12) add('formato', 'error', `… y ${fallos.length - 12} más`);
  if (fallos.length) return report;
  report.kind = p.kind;
  report.title = p.title || null;
  add('formato', 'ok', `Proyecto ${p.kind}, formato ${p.format}.`);

  if (p.kind === 'analog') await checkAnalog(p.analog, add);
  else await checkDigitalProject(p.digital, add);

  if (opts.strict && report.warnings) report.failedByStrict = true;
  return report;
}

async function checkAnalog(a, add) {
  const netlist = a && a.netlist;
  if (!netlist || !Array.isArray(netlist.components)) {
    add('netlist', 'warning', 'El proyecto no trae el netlist (sólo el dibujo): abre el esquema en la app y guárdalo para poder revisarlo.');
    return;
  }
  if (!netlist.components.length) { add('netlist', 'warning', 'El circuito está vacío.'); return; }

  /* ERC */
  const E = await mod('js/design/erc.js');
  const issues = E.checkAnalog(netlist);
  for (const i of issues) {
    const level = i.level === 'error' ? 'error' : i.level === 'warning' ? 'warning' : 'info';
    add('erc', level, `${i.code} · ${fillMsg(i.msg, i.vars)}`, { code: i.code, refs: i.refs });
  }
  if (!issues.some(i => i.level === 'error' || i.level === 'warning')) add('erc', 'ok', 'Revisión de diseño sin errores ni avisos.');

  /* Traducción a protoboard */
  loadTranslator();
  const { makeBoard } = await mod('js/protoboard/board.js');
  const cfg = a.boardConfig || {};
  const board = makeBoard({ cols: cfg.cols || 30, rails: cfg.rails !== false, modules: cfg.modules });
  let tr = null;
  try { tr = global.translateCircuit(netlist, board, {}); } catch (e) { add('protoboard', 'error', 'El traductor falló: ' + e.message); }
  if (tr) {
    const v = global.verifyTranslation(netlist, tr);
    const placed = new Set((tr.placements || []).map(x => x.ref));
    const missing = netlist.components.filter(c => !placed.has(c.ref)).map(c => c.ref);
    if (missing.length) add('protoboard', 'error', 'Sin sitio en la placa: ' + missing.join(', '));
    for (const e of v.errors || []) add('protoboard', 'error', e);
    if (!missing.length && !(v.errors || []).length) {
      add('protoboard', 'ok', `Montado en la placa: ${placed.size} piezas y ${(tr.jumpers || []).length} cables, verify sin errores.`);
    }
  }

  /* Simulación en continua, con lo que el Simulador sepa resolver */
  const C = await mod('js/analog/convert.js');
  const S = await mod('js/sim/solver.js');
  const { circuit, skipped } = C.netlistToSim(netlist, { res: global.WIREBOARD_RES });
  if (skipped.length) add('simulacion', 'info', 'El simulador no resuelve: ' + skipped.map(s => `${s.ref} (${s.type})`).join(', '));
  if (circuit.comps.some(c => c.type !== 'ground')) {
    const r = S.simulate(circuit);
    if (!r.ok) add('simulacion', 'warning', 'No se pudo resolver: ' + (S.errorText ? S.errorText(r.error) : r.error));
    else {
      const leds = circuit.comps.filter(c => c.type === 'led').map(c => {
        const i = r.el.get(c.id) ? r.el.get(c.id).i : 0;
        return `${c.ref} ${(i * 1000).toFixed(1)} mA`;
      });
      add('simulacion', 'ok', 'Resuelto en continua.' + (leds.length ? ' LED: ' + leds.join(', ') + '.' : ''));
    }
  }
}

function checkTable(t, add) {
  if (!t) return;
  const nVars = Number(t.nVars), nOuts = Number(t.nOuts);
  const rows = Array.isArray(t.cells) ? t.cells : null;
  const bad = [];
  if (!(nVars >= 1 && nVars <= 6)) bad.push('nVars fuera de 1–6');
  if (!(nOuts >= 1 && nOuts <= 8)) bad.push('nOuts fuera de 1–8');
  if (!rows) bad.push('sin filas');
  else {
    if (rows.length !== 2 ** nVars) bad.push(`${rows.length} filas para ${nVars} variables (tienen que ser ${2 ** nVars})`);
    rows.forEach((r, i) => {
      if (!Array.isArray(r) || r.length !== nOuts) bad.push(`fila ${i}: ${Array.isArray(r) ? r.length : 0} salidas en vez de ${nOuts}`);
      else if (r.some(x => x !== 0 && x !== 1 && x !== 'x')) bad.push(`fila ${i}: valores que no son 0, 1 ni x`);
    });
  }
  if (bad.length) add('tabla', 'error', 'Tabla de verdad mal formada: ' + bad.slice(0, 4).join('; '));
  else add('tabla', 'ok', `Tabla de verdad: ${nVars} variables, ${nOuts} salidas.`);
}

async function checkDigitalProject(d, add) {
  checkTable(d && d.table, add);

  const lab = d && d.lab;
  if (lab && Array.isArray(lab.comps) && lab.comps.length) {
    const E = await mod('js/design/erc.js');
    const eng = await mod('js/digital/lab/engine.js');
    const { chipMeta } = await mod('js/digital/chip-symbols.js');
    const { libPins } = await mod('js/digital/lib.js');
    const { netLoad } = await mod('js/digital/lab/analysis.js');
    const H = { buildNets: eng.buildNets, settle: eng.settle, chipMeta, chipDef: eng.chipDef, libPins, netLoad };
    let issues = [];
    try { issues = E.checkDigital(lab, H); } catch (e) { add('erc', 'error', 'La revisión del montaje falló: ' + e.message); }
    for (const i of issues) {
      const level = i.level === 'error' ? 'error' : i.level === 'warning' ? 'warning' : 'info';
      add('erc', level, `${i.code} · ${fillMsg(i.msg, i.vars)}`, { code: i.code, refs: i.refs });
    }
    if (!issues.some(i => i.level === 'error' || i.level === 'warning')) add('erc', 'ok', `Montaje de ${lab.comps.length} piezas sin errores ni avisos.`);

    const mcus = lab.comps.filter(c => c.kind === 'mcu' && typeof c.code === 'string' && c.code.trim());
    if (mcus.length) {
      const { compile } = await mod('js/digital/arduino/compiler.js');
      for (const m of mcus) {
        const r = compile(m.code);
        if (r.ok) add('arduino', 'ok', `${m.id}: el sketch compila${r.warnings.length ? ` (${r.warnings.length} avisos)` : ''}.`);
        else for (const e of r.errors) add('arduino', 'error', `${m.id}: línea ${e.line}: ${e.msg}`);
      }
    }
  }
}

function printReport(file, r) {
  const icon = { ok: '✓', info: '·', warning: '!', error: '✗' };
  console.log(`\n${file}${r.title ? '  «' + r.title + '»' : ''}${r.kind ? '  [' + r.kind + ']' : ''}`);
  for (const c of r.checks) console.log(`  ${icon[c.level] || '?'} ${c.check.padEnd(11)} ${c.msg}`);
  console.log(`  → ${r.errors} errores, ${r.warnings} avisos`);
}

async function main(argv) {
  const json = argv.includes('--json');
  const strict = argv.includes('--strict');
  const files = argv.filter(a => !a.startsWith('--'));
  if (!files.length) {
    console.error('Uso: node tools/bw-check.cjs [--json] [--strict] proyecto.breadwire.json …');
    return 2;
  }
  const out = [];
  let failed = false;
  for (const f of files) {
    let raw = null, report;
    try { raw = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {
      report = { kind: null, title: null, checks: [{ check: 'formato', level: 'error', msg: 'No es JSON válido: ' + e.message }], errors: 1, warnings: 0 };
    }
    if (!report) report = await checkProject(raw, { strict });
    if (report.errors || report.failedByStrict) failed = true;
    out.push({ file: f, ...report });
    if (!json) printReport(f, report);
  }
  if (json) console.log(JSON.stringify(out, null, 2));
  return failed ? 1 : 0;
}

module.exports = { checkProject };

if (require.main === module) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }, e => { console.error(e); process.exitCode = 2; });
}
