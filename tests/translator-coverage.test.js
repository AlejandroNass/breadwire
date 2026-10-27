'use strict';

/* ============================================================
   ¿Están TODOS los componentes del traductor?
   ------------------------------------------------------------
   Uso:  node tests/translator-coverage.test.js

   Las demás suites prueban circuitos de verdad (el LED, el divisor, el
   amplificador, el medidor de desfase). Ninguna recorría la tabla de
   especificaciones del motor, así que un tipo podía quedarse sin colocar
   y nadie se enteraba hasta que un usuario lo dibujaba.

   Esta suite hace lo contrario: coge **cada tipo declarado en
   `COMPONENT_SPECS`** y le monta un circuito mínimo válido —una pata, una
   red, una resistencia de carga a GND y una pila—, lo traduce, y exige:

     1. que el componente se coloque (o, si es fuente o externo, que se
        ancle, que es como los coloca el motor);
     2. que **cada pata** de su especificación acabe en un hueco distinto,
        con su red;
     3. que `verify()` no encuentre nada: ni cortos, ni huecos repetidos,
        ni patas en dos placas.

   Los netlists se escriben **como los escribe el editor**
   (`js/editor/netlist.js`): todas las patas del símbolo con su clave y
   `null` en las que no están conectadas. Un netlist de prueba que omita
   las patas sueltas no se parece a ninguno que produzca la aplicación, y
   probar contra él da falsos positivos: el motor colocaba 5 patas de un
   DIP-8 y parecía un fallo, cuando el editor manda siempre las 8.

   Además cruza la tabla del traductor con el dibujo del plano
   (`DEFS` de `js/editor/components.js`), para que no haya nada que se
   pueda dibujar y no se pueda montar, ni al revés.
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const mod = rel => pathToFileURL(path.join(ROOT, rel)).href;

/* El motor de verdad, tal cual se sirve. */
global.window = global;
const FUENTE = fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8');
eval(FUENTE);

/* ---------- Tablero simulado (mismo modelo que protoboard.html) ---------- */
function makeBoard(cols = 63, rails = true) {
  const ROWS_TOP = ['j', 'i', 'h', 'g', 'f'];
  const ROWS_BOT = ['e', 'd', 'c', 'b', 'a'];
  const RAIL_DEFS = [
    { id: 'top+', rowKey: 'railTopOuter' },
    { id: 'top-', rowKey: 'railTopInner' },
    { id: 'bot-', rowKey: 'railBotInner' },
    { id: 'bot+', rowKey: 'railBotOuter' }
  ];
  let y = 0;
  const L = {};
  if (rails) { L.railTopOuter = y++; L.railTopInner = y++; y++; }
  ROWS_TOP.forEach(r => { L[r] = y++; });
  L.trench = y++;
  ROWS_BOT.forEach(r => { L[r] = y++; });
  if (rails) { y++; L.railBotInner = y++; L.railBotOuter = y++; }
  L.height = y;

  const holes = [], nodes = new Map(), byId = new Map();
  const addNode = id => { const n = { id, label: '', kind: 'strip', holes: [] }; nodes.set(id, n); return n; };
  const addHole = (id, x, yy, node, extra) => {
    const h = { id, x, y: yy, node: node.id, ...extra };
    holes.push(h); byId.set(id, h); node.holes.push(h);
  };
  for (let c = 1; c <= cols; c++) {
    const top = addNode(`col${c}-fj`);
    const bot = addNode(`col${c}-ae`);
    ROWS_TOP.forEach(r => addHole(`${c}${r}`, c, L[r], top, { col: c, row: r }));
    ROWS_BOT.forEach(r => addHole(`${c}${r}`, c, L[r], bot, { col: c, row: r }));
  }
  if (rails) RAIL_DEFS.forEach(d => {
    const n = addNode('rail-' + d.id);
    for (let g = 0; 6 * g + 5 <= cols; g++) {
      for (let j = 0; j < 5; j++) {
        const k = g * 5 + j;
        addHole(`${d.id}:${k + 1}`, 1 + k + g, L[d.rowKey], n, { rail: d.id, k: k + 1 });
      }
    }
  });
  return { cols, rails, layout: L, holes, nodes, holeById: id => byId.get(id) || null };
}

/* ---------- Mini-harness ----------
   Las líneas empiezan por `ok` sin sangría: así las cuenta
   `tools/test.js`, que suma las comprobaciones de todas las suites. */
let passed = 0, failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message));
  }
}

/* ---------- La tabla del motor, leída del propio fichero ---------- */
function tablaDelMotor() {
  const desde = FUENTE.indexOf('const COMPONENT_SPECS = {');
  const hasta = FUENTE.indexOf('const SOURCE_TYPES');
  assert.ok(desde > 0 && hasta > desde, 'no se encuentra COMPONENT_SPECS en translator.js');
  const bloque = FUENTE.slice(desde, hasta);
  const tipos = {};
  /* Cada entrada empieza en el margen: `tipo: {`. El cuerpo puede ser de
     una línea (`resistor: { pinNames: ['1', '2'], step: 4 },`) o de varias
     (el Arduino lista sus 36 patas), así que se corta por la entrada
     siguiente y no por una llave. */
  const entradas = [];
  bloque.split('\n').forEach(ln => {
    const m = /^(\w+):\s*\{/.exec(ln);
    if (m) entradas.push({ tipo: m[1], cuerpo: ln });
    else if (entradas.length) entradas[entradas.length - 1].cuerpo += '\n' + ln;
  });
  for (const e of entradas) {
    const cuerpo = e.cuerpo;
    const pn = /pinNames:\s*\[([\s\S]*?)\]/.exec(cuerpo);
    const pinNames = pn ? (pn[1].match(/'[^']+'/g) || []).map(s => s.slice(1, -1)) : [];
    tipos[e.tipo] = {
      pinNames,
      source: /\bsource:\s*true/.test(cuerpo),
      special: (/special:\s*'([^']+)'/.exec(cuerpo) || [])[1] || null
    };
  }
  return tipos;
}

/* ---------- Un circuito mínimo y válido para un tipo ---------- */
/* Como los escribe el editor: todas las patas, `null` en las sueltas. */
function circuitoDe(tipo, spec) {
  const comps = [];
  const nets = { GND: [] };
  const netDePata = {};

  if (spec.source) {
    /* La fuente es el propio componente: + a su red, − a GND. */
    const pin0 = spec.pinNames[0];
    const pin1 = spec.pinNames[1];
    const red = 'N0';
    nets[red] = [`X.${pin0}`, 'R1.1'];
    nets.GND = [`X.${pin1}`, 'R1.2'];
    const pins = {};
    spec.pinNames.forEach((pn, i) => { pins[pn] = i === 0 ? red : (i === 1 ? 'GND' : null); });
    comps.push({ ref: 'X', type: tipo, pins });
    comps.push({ ref: 'R1', type: 'resistor', pins: { '1': red, '2': 'GND' } });
    const nd = {};
    spec.pinNames.forEach((pn, i) => { nd[pn] = i === 0 ? red : (i === 1 ? 'GND' : null); });
    return { netlist: { components: comps, nets }, netDePata: nd };
  }

  const pins = {};
  /* La pila va entre la red de la primera pata y GND: así la primera
     pata queda alimentada y no hace falta una red de VCC aparte. */
  comps.push({ ref: 'V1', type: 'battery', pins: { '+': 'N0', '-': 'GND' } });
  nets.N0 = [];
  nets.GND = ['V1.-'];

  spec.pinNames.forEach((pn, i) => {
    const red = 'N' + i;
    const r = 'R' + (i + 1);
    pins[pn] = red;
    netDePata[pn] = red;
    nets[red] = [`X.${pn}`, `${r}.1`];
    if (i === 0) nets[red].push('V1.+');
    nets.GND.push(`${r}.2`);
    comps.push({ ref: r, type: 'resistor', pins: { '1': red, '2': 'GND' } });
  });

  comps.push({ ref: 'X', type: tipo, pins });
  return { netlist: { components: comps, nets }, netDePata };
}

/* ---------- Las comprobaciones ---------- */

const TIPOS = tablaDelMotor();
const NOMBRES = Object.keys(TIPOS);

console.log(`  · ${NOMBRES.length} tipos declarados en COMPONENT_SPECS`);

test('la tabla del motor declara tipos y todos tienen al menos dos patas', () => {
  assert.ok(NOMBRES.length >= 30, `sólo ${NOMBRES.length} tipos: ¿se ha roto la tabla?`);
  for (const t of NOMBRES) {
    assert.ok(TIPOS[t].pinNames.length >= 2,
      `${t} declara ${TIPOS[t].pinNames.length} patas`);
    const repetidas = TIPOS[t].pinNames.filter((p, i) => TIPOS[t].pinNames.indexOf(p) !== i);
    assert.deepStrictEqual(repetidas, [], `${t} repite patas: ${repetidas.join(', ')}`);
  }
});

test('cada tipo se traduce, se coloca y pasa la verificación física', () => {
  const fallos = [];
  for (const tipo of NOMBRES) {
    const spec = TIPOS[tipo];
    const { netlist, netDePata } = circuitoDe(tipo, spec);
    const board = makeBoard(tipo === 'mcu' ? 126 : 63, true);
    let tr;
    try {
      tr = translateCircuit(netlist, board, {});
    } catch (e) {
      fallos.push(`${tipo}: el traductor lanzó «${e.message}»`);
      continue;
    }
    if (tr.problems && tr.problems.length) {
      fallos.push(`${tipo}: problems → ${tr.problems.join(' · ')}`);
      continue;
    }
    const pl = tr.placements.find(p => p.ref === 'X');
    if (!pl) { fallos.push(`${tipo}: no se colocó`); continue; }

    /* Cada pata, en su hueco, con su red, y ningún hueco repetido. */
    const vistos = new Map();
    const sinHueco = [];
    const redMala = [];
    for (const pn of spec.pinNames) {
      const h = pl.pins[pn];
      if (!h || !h.id) { sinHueco.push(pn); continue; }
      if (h.net !== netDePata[pn]) redMala.push(`${pn}→${h.net} (esperaba ${netDePata[pn]})`);
      if (vistos.has(h.id)) vistos.set(h.id, vistos.get(h.id) + ' y ' + pn);
      else vistos.set(h.id, pn);
    }
    if (sinHueco.length) fallos.push(`${tipo}: sin hueco ${sinHueco.join(', ')}`);
    if (redMala.length) fallos.push(`${tipo}: red cambiada ${redMala.join(', ')}`);
    const choques = [...vistos.entries()].filter(([, v]) => v.includes(' y '));
    if (choques.length) fallos.push(`${tipo}: dos patas en el mismo hueco (${choques.map(c => c.join('=')).join(', ')})`);

    const errores = window.verifyTranslation(netlist, tr).errors;
    if (errores.length) fallos.push(`${tipo}: verify() → ${errores.join(' · ')}`);
  }
  assert.deepStrictEqual(fallos, [], '\n        ' + fallos.join('\n        '));
});

test('un DIP a medio cablear reserva su huella entera (DIP-8 = 4 columnas × 2 filas)', () => {
  /* El caso normal: un LM358 con tres cables puestos. Las cinco patas
     sueltas van con `null`, como las manda el editor. El chip tiene que
     ocupar sus ocho huecos igual: si sólo reclamara las conectadas, otra
     pieza podría caer dentro del cuerpo del integrado. */
  const netlist = {
    components: [
      { ref: 'V1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'U1', type: 'lm358', pins: { OUT1: 'N1', 'IN1-': null, 'IN1+': 'VCC', GND: 'GND', 'IN2+': null, 'IN2-': null, OUT2: null, VCC: 'VCC' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'GND' } }
    ],
    nets: { VCC: ['V1.+', 'U1.IN1+', 'U1.VCC'], GND: ['V1.-', 'U1.GND', 'R1.2'], N1: ['U1.OUT1', 'R1.1'] }
  };
  const tr = translateCircuit(netlist, makeBoard(), {});
  const u1 = tr.placements.find(p => p.ref === 'U1');
  assert.ok(u1, 'el LM358 no se colocó');
  assert.strictEqual(Object.keys(u1.pins).length, 8, 'no reserva las 8 patas del DIP-8');
  const cols = [...new Set(Object.values(u1.pins).map(h => h.col))].sort((a, b) => a - b);
  const filas = [...new Set(Object.values(u1.pins).map(h => h.row))].sort();
  assert.strictEqual(cols.length, 4, `ocupa ${cols.length} columnas: ${cols.join(',')}`);
  assert.strictEqual(filas.length, 2, `ocupa ${filas.length} filas: ${filas.join(',')}`);
  assert.deepStrictEqual(window.verifyTranslation(netlist, tr).errors, []);
});

test('una pieza recién puesta y sin cablear se coloca igual, sin ensuciar la verificación', () => {
  /* Mientras se dibuja hay piezas a medio conectar: sus patas van a
     `null`. Se montan en un hueco libre y no cuentan como error. */
  const netlist = {
    components: [
      { ref: 'V1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'VCC', '2': 'N1' } },
      { ref: 'D1', type: 'led', pins: { A: 'N1', K: 'GND' } },
      { ref: 'R9', type: 'resistor', pins: { '1': null, '2': null } }
    ],
    nets: { VCC: ['V1.+', 'R1.1'], GND: ['V1.-', 'D1.K'], N1: ['R1.2', 'D1.A'] }
  };
  const tr = translateCircuit(netlist, makeBoard(), {});
  const r9 = tr.placements.find(p => p.ref === 'R9');
  assert.ok(r9, 'la resistencia sin cablear no se colocó');
  assert.ok(r9.pins['1'] && r9.pins['1'].id && r9.pins['2'] && r9.pins['2'].id, 'sin huecos');
  assert.deepStrictEqual(window.verifyTranslation(netlist, tr).errors, []);
});

test('los 33 tipos caben todos juntos en una placa Grande, sin problemas', () => {
  /* El caso real: alguien dibuja un circuito con todo. Se montan los 33
     tipos a la vez sobre 126 columnas y se exige lo mismo que arriba. */
  const comps = [{ ref: 'V1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } }];
  const nets = { VCC: ['V1.+'], GND: ['V1.-'] };
  let n = 0;
  for (const tipo of NOMBRES) {
    if (TIPOS[tipo].source) continue;          /* una sola fuente: V1 */
    if (tipo === 'mcu') continue;              /* el Arduino ocupa media placa: va aparte */
    const ref = 'X' + (++n);
    const pins = {};
    TIPOS[tipo].pinNames.forEach((pn, i) => {
      if (i === 0) {
        const red = 'N' + (++n);
        pins[pn] = red;
        nets[red] = [`${ref}.${pn}`, `RL${n}.1`];
        nets.GND.push(`RL${n}.2`);
        comps.push({ ref: 'RL' + n, type: 'resistor', pins: { '1': red, '2': 'GND' } });
      } else {
        pins[pn] = null;                        /* el resto, sin cablear */
      }
    });
    comps.push({ ref, type: tipo, pins });
  }
  const netlist = { components: comps, nets };
  const tr = translateCircuit(netlist, makeBoard(126, true), {});
  assert.deepStrictEqual(tr.problems, [], 'problems: ' + (tr.problems || []).join(' · '));
  const errores = window.verifyTranslation(netlist, tr).errors;
  assert.deepStrictEqual(errores, [], 'verify(): ' + errores.join(' · '));
  const sinColocar = comps.filter(c => !tr.placements.some(p => p.ref === c.ref)).map(c => c.ref);
  assert.deepStrictEqual(sinColocar, [], 'sin colocar: ' + sinColocar.join(', '));
});

(async () => {
  /* ---------- Contra el plano ---------- */
  let DEFS = null;
  try {
    ({ DEFS } = await import(mod('js/editor/components.js')));
  } catch (e) {
    console.log('  (no se pudo cargar el dibujo del plano: ' + e.message + ')');
  }

  if (DEFS) {
    /* `gnd` se dibuja pero no se monta: es el símbolo de masa, no una
       pieza. Cualquier otro que esté en el plano y no en el motor (o al
       revés) sí es un fallo. */
    const NO_SE_MONTA = ['gnd'];

    test('lo que se puede dibujar en el plano es lo que se puede montar', () => {
      const dibujables = Object.keys(DEFS)
        .filter(t => !DEFS[t].decorative && NO_SE_MONTA.indexOf(t) < 0);
      const sinTraductor = dibujables.filter(t => !TIPOS[t]);
      const sinDibujo = NOMBRES.filter(t => !DEFS[t]);
      assert.deepStrictEqual(sinTraductor, [],
        'se dibujan y el traductor no los conoce: ' + sinTraductor.join(', '));
      assert.deepStrictEqual(sinDibujo, [],
        'el traductor los conoce y el plano no los dibuja: ' + sinDibujo.join(', '));
    });

    test('cada tipo tiene símbolo, nombre y prefijo de referencia', () => {
      const fallos = [];
      for (const tipo of NOMBRES) {
        const d = DEFS[tipo];
        if (!d) continue;
        const svg = typeof d.svg === 'function' ? d.svg({ type: tipo, pins: {}, rot: 0 }) : d.svg;
        if (!svg || !String(svg).trim()) fallos.push(`${tipo}: sin símbolo`);
        if (!d.name) fallos.push(`${tipo}: sin nombre`);
        if (!d.prefix) fallos.push(`${tipo}: sin prefijo`);
        if (!Array.isArray(d.pins) || !d.pins.length) fallos.push(`${tipo}: sin patas dibujadas`);
      }
      assert.deepStrictEqual(fallos, [], '\n        ' + fallos.join('\n        '));
    });

    test('cada pata que dibuja el plano existe en la tabla del motor', () => {
      /* Los nombres tienen que ser los mismos: si el plano dibuja una pata
         que el motor no conoce, ese cable no se puede montar. Al revés se
         permite —el símbolo puede ahorrarse patas de ajuste (NULL1/NULL2
         del operacional, NC)—, pero no al contrario. */
      const fallos = [];
      for (const tipo of NOMBRES) {
        const d = DEFS[tipo];
        if (!d || !Array.isArray(d.pins)) continue;
        const sobran = d.pins.map(p => p.n).filter(n => TIPOS[tipo].pinNames.indexOf(n) < 0);
        if (sobran.length) fallos.push(`${tipo}: el plano dibuja ${sobran.join(', ')} y el motor no las conoce`);
      }
      assert.deepStrictEqual(fallos, [], '\n        ' + fallos.join('\n        '));
    });
  }

  /* ---------- Contra la vista 2D ---------- */
  try {
    const S = await import(mod('js/protoboard/component-shapes.js'));
    test('la vista 2D sabe dibujar los cuerpos especiales', () => {
      assert.strictEqual(typeof S.resistorBodySVG, 'function');
      assert.strictEqual(typeof S.transistorBodySVG, 'function');
      const r = S.resistorBodySVG(10, 10, true, { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' });
      assert.ok(/^<(svg|path|g|rect|circle)/.test(String(r).trim()), 'el cuerpo de la resistencia no es SVG');
      const t = S.transistorBodySVG({ type: 'npn', pins: {} });
      assert.ok(/^<(svg|path|g|rect|circle)/.test(String(t).trim()), 'el cuerpo del transistor no es SVG');
    });
  } catch (e) {
    console.log('  (no se pudo cargar la vista 2D: ' + e.message + ')');
  }

  console.log(`\n${passed} ok, ${failed} fallos`);
  console.log(`${passed}/${passed + failed} comprobaciones del catálogo`);
  process.exit(failed ? 1 : 0);
})();
