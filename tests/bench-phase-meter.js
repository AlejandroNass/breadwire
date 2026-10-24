'use strict';

/* Banco de pruebas del montaje (benchmark = «Medidor de desfase»).
   Ejecuta el pipeline REAL (editor -> netlist -> translator) y vuelca el
   montaje como mapa ASCII + tabla de métricas, para poder juzgar si el
   resultado se parece a lo que haría un ingeniero sobre la protoboard.

   Uso:
     node --experimental-vm-modules tests/bench-phase-meter.js
     node --experimental-vm-modules tests/bench-phase-meter.js --cols=63 --bal=60
     node --experimental-vm-modules tests/bench-phase-meter.js --no-optimize
     node --experimental-vm-modules tests/bench-phase-meter.js --json   (solo datos)
*/
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');
const root = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const out = { cols: 63, bal: 0.6, optimize: true, geometric: true, json: false };
  for (const a of argv.slice(2)) {
    if (a === '--no-optimize') out.optimize = false;
    else if (a === '--no-geometric') out.geometric = false;
    else if (a === '--json') out.json = true;
    else if (a.startsWith('--cols=')) out.cols = parseInt(a.slice(7), 10);
    else if (a.startsWith('--bal=')) out.bal = parseInt(a.slice(6), 10) / 100;
    else if (a.startsWith('--iters=')) out.iters = parseInt(a.slice(8), 10);
    else if (a.startsWith('--dirty=')) out.dirty = parseFloat(a.slice(8));
  }
  return out;
}

async function loadPage(page, stored = []) {
  const env = environment();
  stored.forEach(([key, value]) => env.storage.set(key, value));
  vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
  const modules = new Map();
  function getModule(file) {
    if (!modules.has(file)) {
      modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
        context: env.context, identifier: file
      }));
    }
    return modules.get(file);
  }
  const entry = getModule(path.join(root, 'js', page, 'main.js'));
  await entry.link((specifier, parent) => getModule(path.resolve(path.dirname(parent.identifier), specifier)));
  await entry.evaluate();
  env.module = name => modules.get(path.join(root, 'js', page, `${name}.js`)).namespace;
  env.state = env.module('state').state;
  env.click = id => env.get(id).fire('click');
  env.saved = key => JSON.parse(env.storage.get(key));
  return env;
}

/* Carga board.js (módulo ES) en un contexto nuevo para poder reconstruir
   el tablero a medida sin arrastrar toda la página 2D. */
async function loadBoardModule(context) {
  const cache = new Map();
  const get = file => {
    if (!cache.has(file)) cache.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context, identifier: file }));
    return cache.get(file);
  };
  const entry = get(path.join(root, 'js', 'protoboard', 'board.js'));
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  return entry.namespace;
}

/* Rejilla de filas del tablero, de arriba a abajo (incluye rieles). */
function rowKeysOf(board) {
  const keys = [];
  if (board.rails) keys.push('railTopOuter', 'railTopInner');
  keys.push('j', 'i', 'h', 'g', 'f', 'trench', 'e', 'd', 'c', 'b', 'a');
  if (board.rails) keys.push('railBotInner', 'railBotOuter');
  return keys;
}

const ROW_LABEL = {
  railTopOuter: '++', railTopInner: '--', railBotInner: '--', railBotOuter: '++',
  trench: '  '
};

function drawMap(board, tr) {
  const occ = new Map();
  const legend = [];
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*+=?';
  let ci = 0;
  const charOf = new Map();
  const ordered = tr.placements.slice().sort((a, b) => a.ref.localeCompare(b.ref, 'es'));
  ordered.forEach(pl => {
    if (!charOf.has(pl.ref)) {
      charOf.set(pl.ref, chars[ci % chars.length]);
      legend.push(`${chars[ci % chars.length]} = ${pl.ref} (${pl.type})`);
      ci++;
    }
    Object.values(pl.pins).forEach(h => { if (h && h.x != null) occ.set(h.x + '|' + h.y, charOf.get(pl.ref)); });
  });
  const jterm = new Set();
  tr.jumpers.forEach(j => {
    if (j.a && j.a.hole) jterm.add(j.a.hole.x + '|' + j.a.hole.y);
    if (j.b && j.b.hole) jterm.add(j.b.hole.x + '|' + j.b.hole.y);
  });
  const lines = [];
  const header = '     ' + Array.from({ length: board.cols }, (_, i) => ((i + 1) % 10 === 0 ? String(((i + 1) / 10) % 10) : ' ')).join('');
  lines.push(header);
  const header2 = '     ' + Array.from({ length: board.cols }, (_, i) => String((i + 1) % 10)).join('');
  lines.push(header2);
  rowKeysOf(board).forEach(key => {
    const y = board.layout[key];
    if (y == null) return;
    let s = '';
    for (let col = 1; col <= board.cols; col++) {
      const k = col + '|' + y;
      if (occ.has(k)) s += occ.get(k);
      else if (jterm.has(k)) s += 'o';
      else s += '.';
    }
    lines.push((ROW_LABEL[key] || key).padEnd(4).slice(0, 4) + ' ' + s);
  });
  return { map: lines.join('\n'), legend };
}

/* ---------- Vista SVG del montaje (para revisarlo de un vistazo) ---------- */
const TYPE_COLOR = {
  resistor: '#e8b23a', capacitor: '#4aa3ff', capacitor_el: '#2f7fd6',
  led: '#ff4d4d', diode: '#ff8a3d', zener: '#ff8a3d',
  switch: '#9aa4b2', pushbutton: '#9aa4b2', inductor: '#b06bff',
  lm311: '#2fd6b0', lm358: '#2fd6b0', opamp: '#2fd6b0',
  regulator: '#ff7a5c', mcu: '#7dd3fc', potentiometer: '#d8a24a',
  battery: '#5ad46b', vsource: '#5ad46b', isource: '#5ad46b',
  vsource_ac: '#8bd94a', isource_ac: '#8bd94a', motor: '#c0c0c0',
  fuse: '#c0c0c0', buzzer: '#c0c0c0', thermistor: '#e8b23a', ldr: '#e8b23a',
  photodiode: '#ff8a3d'
};
const RAIL_LABEL = { railTopOuter: 'rail + sup', railTopInner: 'rail − sup', railBotInner: 'rail − inf', railBotOuter: 'rail + inf' };

function renderSvg(board, tr, opts) {
  const PAD = 12, S = 11;                 // px por hueco
  const W = board.cols * S + PAD * 2;
  const H = board.layout.height * S + PAD * 2 + 24;
  const X = c => PAD + (c - 1) * S + S / 2;
  const Y = y => PAD + y * S + S / 2;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" font-family="ui-sans-serif,system-ui,sans-serif">`);
  out.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#0f1216"/>`);
  /* filas y rieles */
  const rows = rowKeysOf(board);
  rows.forEach((key, i) => {
    const y = board.layout[key]; if (y == null) return;
    const isRail = key.startsWith('rail');
    out.push(`<rect x="${PAD}" y="${PAD + y * S}" width="${board.cols * S}" height="${S}" fill="${isRail ? (key.endsWith('Inner') ? '#1b2a3a' : '#2a1b1b') : (i % 2 ? '#141a20' : '#11161b')}"/>`);
    out.push(`<text x="4" y="${PAD + y * S + S - 2}" font-size="7" fill="#8a93a0">${key === 'trench' ? '' : (RAIL_LABEL[key] || key)}</text>`);
  });
  /* agujeros */
  board.holes.forEach(h => { out.push(`<circle cx="${X(h.x)}" cy="${Y(h.y)}" r="1" fill="#2b3540"/>`); });
  /* cables */
  const colOf = tr.placements.length ? null : null;
  tr.jumpers.forEach(j => {
    if (!j.path || j.path.length < 2) return;
    const pts = j.path.map(p => `${X(p.x)},${Y(p.y)}`).join(' ');
    const color = j.color || '#e05555';
    out.push(`<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.4" stroke-opacity="0.75" stroke-linejoin="round"/>`);
  });
  /* componentes */
  tr.placements.forEach(pl => {
    const isExternal = pl.external, isSource = /battery|vsource|isource/.test(pl.type);
    const color = TYPE_COLOR[pl.type] || '#c9d1d9';
    const pins = Object.values(pl.pins).filter(h => h && h.x != null);
    if (!pins.length) return;
    if (isExternal || isSource) {
      pins.forEach(h => {
        out.push(`<circle cx="${X(h.x)}" cy="${Y(h.y)}" r="4.5" fill="${color}" stroke="#0f1216" stroke-width="1"/>`);
      });
      const c = pins.reduce((a, h) => ({ x: a.x + h.x, y: a.y + h.y }), { x: 0, y: 0 });
      out.push(`<text x="${X(c.x / pins.length)}" y="${Y(c.y / pins.length) - 7}" font-size="9" font-weight="600" fill="${color}" text-anchor="middle">${pl.ref}</text>`);
      return;
    }
    const minC = Math.min(...pins.map(h => h.x)), maxC = Math.max(...pins.map(h => h.x));
    const minY = Math.min(...pins.map(h => h.y)), maxY = Math.max(...pins.map(h => h.y));
    const x = PAD + (minC - 1) * S + 2, y = PAD + minY * S + 2;
    const w = (maxC - minC) * S + S - 4, hgt = (maxY - minY) * S + S - 4;
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${hgt}" rx="3" fill="${color}" fill-opacity="0.30" stroke="${color}" stroke-width="1.1"/>`);
    out.push(`<text x="${x + w / 2}" y="${y + hgt / 2 + 3}" font-size="9" font-weight="600" fill="#ffffff" text-anchor="middle">${pl.ref}</text>`);
  });
  out.push(`</svg>`);
  return out.join('\n');
}

function summarize(board, tr) {
  const body = tr.placements.filter(p => !p.external && !/battery|vsource|isource/.test(p.type));
  const minCol = body.length ? Math.min(...body.map(p => p._minCol)) : 0;
  const maxCol = body.length ? Math.max(...body.map(p => p._maxCol)) : 0;
  return {
    cols: board.cols,
    placed: tr.placements.length,
    bodyComponents: body.length,
    occupiedCols: [minCol, maxCol],
    span: maxCol - minCol + 1,
    jumpers: tr.jumpers.length,
    totalLength: tr.totalLength,
    crossings: tr.crossings,
    overlaps: tr.overlaps,
    dirty: tr.dirty,
    problems: tr.problems,
    verifyOk: tr.verify ? tr.verify.ok : null,
    verifyErrors: tr.verify ? tr.verify.errors : []
  };
}

async function main() {
  const args = parseArgs(process.argv);
  const editor = await loadPage('editor');
  editor.click('miPhaseMeter');
  const netlist = editor.saved('wireboard.netlist.v1');

  const env = environment();
  vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
  const boardMod = await loadBoardModule(env.context);
  const board = boardMod.makeBoard({ cols: args.cols, rails: true, modules: [{ gc: 0, gr: 0 }] });

  const opts = { balanceDensity: args.bal, optimize: args.optimize, geometric: args.geometric };
  if (args.optimize) opts.optimizeIterations = args.iters || 1200;
  if (args.dirty != null) opts.optimizeWeights = { dirty: args.dirty };
  const t0 = Date.now();
  const tr = env.context.translateCircuit(netlist, board, opts);
  const ms = Date.now() - t0;

  const s = summarize(board, tr);
  if (args.json) { console.log(JSON.stringify({ summary: s, placements: tr.placements, jumpers: tr.jumpers }, null, 2)); return; }

  const { map, legend } = drawMap(board, tr);
  /* Vista gráfica a bench/phase-meter.svg + informe HTML */
  const svg = renderSvg(board, tr, args);
  const outDir = path.join(root, 'bench');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
  fs.writeFileSync(path.join(outDir, 'phase-meter.svg'), svg);
  const holeOfR = (ref, pin) => { const pl = tr.placements.find(p => p.ref === ref); const h = pl && pl.pins[pin]; return h && h.x != null ? h : null; };
  const netRows = Object.keys(netlist.nets).sort().map(net => {
    const pins = netlist.nets[net].map(p => { const i = p.lastIndexOf('.'); return holeOfR(p.slice(0, i), p.slice(i + 1)); }).filter(Boolean);
    if (!pins.length) return null;
    const cols = pins.map(h => h.x);
    return { net, role: (tr.netRoles && tr.netRoles[net]) || '?', pins: pins.length, span: Math.max(...cols) - Math.min(...cols) + 1, lo: Math.min(...cols), hi: Math.max(...cols), rail: (tr.netRails && tr.netRails[net]) || null };
  }).filter(Boolean).sort((a, b) => b.span - a.span);
  const compRows = tr.placements.slice().sort((a, b) => (a._minCol || 0) - (b._minCol || 0)).map(pl => ({
    ref: pl.ref, type: pl.type, cols: pl.external ? 'ext' : `${pl._minCol}${pl._maxCol !== pl._minCol ? '–' + pl._maxCol : ''}`, row: pl.row || '—', ori: pl.orientation || ''
  }));
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>breadwire · montaje del medidor de desfase</title>
<style>
body{background:#0f1216;color:#e6edf3;font:14px/1.55 ui-sans-serif,system-ui,sans-serif;margin:0;padding:28px}
h1{font-size:19px;font-weight:600;margin:0 0 4px}p.sub{color:#8a93a0;margin:0 0 20px}
h2{font-size:14px;font-weight:600;margin:26px 0 10px;color:#c9d1d9}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin:0 0 6px}
.kpi{background:#161b22;border:1px solid #262d36;border-radius:8px;padding:10px 12px}
.kpi b{display:block;font-size:20px;font-weight:600}.kpi span{color:#8a93a0;font-size:12px}
.kpi.bad b{color:#ff7a7a}.kpi.good b{color:#5ad46b}
table{border-collapse:collapse;width:100%;font-size:12.5px}
th,td{text-align:left;padding:5px 8px;border-bottom:1px solid #20262e}
th{color:#8a93a0;font-weight:500}
svg{background:#0f1216;border:1px solid #262d36;border-radius:10px;max-width:100%;height:auto}
code{background:#161b22;padding:1px 5px;border-radius:4px;color:#8ab4f8}
</style></head><body>
<h1>Medidor de desfase · montaje sobre protoboard</h1>
<p class="sub">${board.cols} columnas · balance ${Math.round(args.bal * 100)}% · optimizador ${args.optimize ? 'ON' : 'OFF'} · ${ms} ms</p>
<div class="grid">
<div class="kpi"><b>${s.placed}</b><span>componentes</span></div>
<div class="kpi"><b>${s.jumpers}</b><span>puentes</span></div>
<div class="kpi ${s.crossings ? 'bad' : 'good'}"><b>${s.crossings}</b><span>cruces</span></div>
<div class="kpi ${s.overlaps > 20 ? 'bad' : ''}"><b>${s.overlaps}</b><span>celdas compartidas</span></div>
<div class="kpi"><b>${s.totalLength}</b><span>longitud total</span></div>
<div class="kpi"><b>${s.span}</b><span>columnas ocupadas</span></div>
<div class="kpi"><b>${s.occupiedCols[0]}–${s.occupiedCols[1]}</b><span>tramo usado</span></div>
<div class="kpi ${s.verifyOk ? 'good' : 'bad'}"><b>${s.verifyOk ? 'OK' : 'FALLA'}</b><span>verificación</span></div>
</div>
<h2>Plano del montaje</h2>
${svg}
<h2>Redes (ordenadas por columnas que abarcan)</h2>
<table><tr><th>red</th><th>rol</th><th>patas</th><th>span</th><th>tramo</th><th>riel</th></tr>
${netRows.map(r => `<tr><td>${esc(r.net)}</td><td>${esc(r.role)}</td><td>${r.pins}</td><td>${r.span}</td><td>${r.lo}–${r.hi}</td><td>${r.rail ? esc(r.rail.join(',')) : ''}</td></tr>`).join('')}
</table>
<h2>Componentes</h2>
<table><tr><th>ref</th><th>tipo</th><th>columnas</th><th>fila</th><th>orientación</th></tr>
${compRows.map(r => `<tr><td>${esc(r.ref)}</td><td>${esc(r.type)}</td><td>${esc(r.cols)}</td><td>${esc(r.row)}</td><td>${esc(r.ori)}</td></tr>`).join('')}
</table>
</body></html>`;
  fs.writeFileSync(path.join(outDir, 'phase-meter.html'), html);
  console.log('=== MEDIDOR DE DESFASE · ' + args.cols + ' columnas · balance ' + Math.round(args.bal * 100) + '% · optimize=' + args.optimize + ' · ' + ms + ' ms ===\n');
  console.log('(vista gráfica: bench/phase-meter.svg)\n');
  console.log(map);
  console.log('\n--- COMPONENTES ---');
  tr.placements.slice().sort((a, b) => (a._minCol || 0) - (b._minCol || 0)).forEach(pl => {
    const pins = Object.keys(pl.pins).map(n => {
      const h = pl.pins[n];
      return h && h.x != null ? `${n}@${h.col}${h.row}` : `${n}@—`;
    }).join(' ');
    const pos = pl.external ? 'ext' : `col ${pl._minCol}${pl._maxCol !== pl._minCol ? '–' + pl._maxCol : ''} row ${pl.row || '?'}`;
    console.log(`  ${pl.ref.padEnd(5)} ${String(pl.type).padEnd(12)} ${pos.padEnd(16)} ${pl.orientation || ''}  ${pins}`);
  });
  console.log('\n--- MÉTRICAS ---');
  console.log('  ' + JSON.stringify(s, null, 2).replace(/\n/g, '\n  '));
  console.log('\n--- FORMA DEL CABLEADO (tramos rectos por puente) ---');
  {
    const rows = [];
    let sumRouted = 0, sumMan = 0, sumEuc = 0, sumTurns = 0;
    tr.jumpers.forEach((j, i) => {
      const a = j.a.hole, b = j.b.hole;
      if (!a || !b) return;
      const man = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      const euc = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
      const p = j.path || [];
      let turns = 0;
      for (let k = 2; k < p.length; k++) {
        const d1x = Math.sign(p[k - 1].x - p[k - 2].x), d1y = Math.sign(p[k - 1].y - p[k - 2].y);
        const d2x = Math.sign(p[k].x - p[k - 1].x), d2y = Math.sign(p[k].y - p[k - 1].y);
        if (d1x !== d2x || d1y !== d2y) turns++;
      }
      const routed = j.length || man;
      sumRouted += routed; sumMan += man; sumEuc += euc; sumTurns += turns;
      rows.push({ i, net: j.net, turns, routed, man, euc, dx: Math.abs(a.x - b.x), dy: Math.abs(a.y - b.y) });
    });
    const n = rows.length || 1;
    const straights = rows.filter(r => r.turns === 0).length;
    const diagonals = rows.filter(r => r.dx > 0 && r.dy > 0).length;
    console.log(`  puentes=${rows.length}  rectos (0 giros)=${straights}  con diagonales=${diagonals}`);
    console.log(`  longitud: ruteada=${sumRouted}  manhattan recta=${sumMan}  euclídea recta=${Math.round(sumEuc)}`);
    console.log(`  giros: total=${sumTurns}  media=${(sumTurns / n).toFixed(1)} por puente  máximo=${Math.max(...rows.map(r => r.turns))}`);
    console.log('  los 8 con más giros:');
    rows.slice().sort((a, b) => b.turns - a.turns).slice(0, 8).forEach(r =>
      console.log(`    #${String(r.i).padEnd(2)} ${String(r.net).padEnd(4)} giros=${String(r.turns).padEnd(3)} ruteado=${String(r.routed).padEnd(3)} recta=${r.man} (Δ${r.dx},${r.dy})`));
  }
  console.log('\n--- CUERPOS ATRAVESADOS ---');
  {
    /* Huella REAL del cuerpo: el rectángulo que encierran las patas (para
       un DIP incluye el canal, que es justo donde se apoya el chip). Una
       columna más allá ya no es cuerpo, es la de al lado. */
    const bodies = [];
    tr.placements.forEach(pl => {
      if (pl.external || /battery|vsource|isource/.test(pl.type)) return;
      let minC = Infinity, maxC = -Infinity, minR = Infinity, maxR = -Infinity, any = false;
      Object.values(pl.pins).forEach(h => {
        if (!h || h.x == null || h.rail) return;
        any = true;
        minC = Math.min(minC, h.x); maxC = Math.max(maxC, h.x);
        minR = Math.min(minR, h.y); maxR = Math.max(maxR, h.y);
      });
      if (any) bodies.push({ ref: pl.ref, type: pl.type, minC, maxC, minR, maxR });
    });
    let through = 0;
    const who = [];
    tr.jumpers.forEach((j, i) => {
      if (!j.path || j.path.length < 3) return;
      const inner = j.path.slice(1, -1);
      const hit = bodies.find(b => inner.some(p => p.x >= b.minC && p.x <= b.maxC && p.y >= b.minR && p.y <= b.maxR));
      if (hit) { through++; who.push(`#${i}(${j.net}→${hit.ref})`); }
    });
    console.log(`  puentes que pasan por encima de un cuerpo: ${through} / ${tr.jumpers.length}`);
    if (who.length) console.log('    ' + who.slice(0, 12).join(' '));
  }
  console.log('\n--- REDES (span = columnas que abarca la red) ---');
  const holeOf = (ref, pin) => {
    const pl = tr.placements.find(p => p.ref === ref);
    const h = pl && pl.pins[pin];
    return h && h.x != null ? h : null;
  };
  Object.keys(netlist.nets).sort().forEach(net => {
    const pins = netlist.nets[net].map(p => { const i = p.lastIndexOf('.'); return holeOf(p.slice(0, i), p.slice(i + 1)); }).filter(Boolean);
    if (!pins.length) return;
    const cols = pins.map(h => h.x);
    const rail = (tr.netRails && tr.netRails[net]) || null;
    const role = (tr.netRoles && tr.netRoles[net]) || '?';
    console.log(`  ${net.padEnd(6)} ${role.padEnd(7)} patas=${String(pins.length).padEnd(2)} span=${String(Math.max(...cols) - Math.min(...cols) + 1).padEnd(3)} cols ${Math.min(...cols)}–${Math.max(...cols)}${rail ? '  riel=' + rail.join(',') : ''}`);
  });
  console.log('\n--- LEYENDA ---\n  ' + legend.join('\n  '));
  if (s.verifyErrors.length) { console.log('\n--- ERRORES DE VERIFICACIÓN ---'); s.verifyErrors.forEach(e => console.log('  ! ' + e)); }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
