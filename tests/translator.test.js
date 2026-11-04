'use strict';

/* ============================================================
   breadwire · Suite de regresión del motor traductor
   ------------------------------------------------------------
   Uso:  node tests/translator.test.js
   Sin dependencias: usa assert de Node y un tablero simulado.
   ============================================================ */

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const vm = require('vm');

/* ---------- Cargar translator.js ---------- */
global.window = global;
const src = fs.readFileSync(path.join(__dirname, '..', 'translator.js'), 'utf8');
/* Con `filename`: mismo código y mismo efecto, pero V8 sabe de qué fichero
   son estas líneas y `cover-lines` las cuenta. Con `eval` la cobertura de
   translator.js salía a cero desde las suites. */
new vm.Script(src, { filename: path.join(__dirname, '..', 'translator.js') }).runInThisContext();

/* ---------- Tablero simulado (mismo modelo que protoboard.html) ---------- */
function makeBoard(cols = 30, rails = false) {
  const ROWS_TOP = ['j', 'i', 'h', 'g', 'f'];
  const ROWS_BOT = ['e', 'd', 'c', 'b', 'a'];
  const RAIL_DEFS = [
    { id: 'top+', rowKey: 'railTopOuter', pol: '+' },
    { id: 'top-', rowKey: 'railTopInner', pol: '-' },
    { id: 'bot-', rowKey: 'railBotInner', pol: '-' },
    { id: 'bot+', rowKey: 'railBotOuter', pol: '+' }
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
  const addHole = (id, x, y, node, extra) => {
    const h = { id, x, y, node: node.id, ...extra };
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

/* ---------- Mini-harness ---------- */
let passed = 0, failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ok  - ' + name);
  } catch (e) {
    failed++;
    console.error('FAIL  - ' + name + '\n         ' + e.message);
  }
}
function t(netlist, cols, rails, opts) {
  return global.translateCircuit(netlist, makeBoard(cols, rails), opts || {});
}

/* ============================================================ */
console.log('Translator tests');

test('netlist vacío o malformado se rechaza', () => {
  const r = global.translateCircuit(null, makeBoard(10), {});
  assert.ok(Array.isArray(r.problems) && r.problems.length > 0);
});

test('M1: pata flotante + LED en tablero de 5 cols (antes fallaba)', () => {
  const r = t({
    components: [
      { ref: 'R1', type: 'resistor', pins: { '1': 'N9', '2': null } },
      { ref: 'D1', type: 'led', pins: { 'A': 'N1', 'K': 'N1' } }
    ],
    nets: { N9: ['R1.1'], N1: ['D1.A', 'D1.K'] }
  }, 5, false);
  assert.strictEqual(r.placements.length, 2);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
});

test('M1: una pata flotante nunca comparte tira con una red viva', () => {
  const r = t({
    components: [
      { ref: 'R1', type: 'resistor', pins: { '1': 'N9', '2': null } },
      { ref: 'D1', type: 'led', pins: { 'A': 'N1', 'K': 'N1' } }
    ],
    nets: { N9: ['R1.1', 'X1', 'X2', 'X3', 'X4'], N1: ['D1.A', 'D1.K'] }
  }, 5, false);
  const byStrip = {};
  r.placements.forEach(pl => Object.values(pl.pins).forEach(h => {
    if (h && h.node) (byStrip[h.node] = byStrip[h.node] || new Set()).add(h.net || '(null)');
  }));
  const mixed = Object.entries(byStrip).filter(([, nets]) => nets.size > 1);
  assert.deepStrictEqual(mixed, []);
});

test('pulsador: sin jumpers redundantes (pares internos unidos)', () => {
  const r = t({
    components: [{ ref: 'SW1', type: 'pushbutton', pins: { '1a': 'N1', '1b': 'N1', '2a': 'N2', '2b': 'N2' } }],
    nets: { N1: ['SW1.1a', 'SW1.1b'], N2: ['SW1.2a', 'SW1.2b'] }
  }, 30, false);
  assert.strictEqual(r.jumpers.length, 0);
  assert.strictEqual(r.verify.ok, true);
});

test('batería + resistencia + LED sin rieles: montaje correcto', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'D1', type: 'led', pins: { 'A': 'N2', 'K': 'N3' } }
    ],
    nets: { N1: ['BT1.+', 'R1.1'], N2: ['R1.2', 'D1.A'], N3: ['BT1.-', 'D1.K'] }
  }, 17, false);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
});

test('batería + resistencia + LED con rieles: montaje correcto', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'D1', type: 'led', pins: { 'A': 'N2', 'K': 'N3' } }
    ],
    nets: { N1: ['BT1.+', 'R1.1'], N2: ['R1.2', 'D1.A'], N3: ['BT1.-', 'D1.K'] }
  }, 17, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  /* Eran 1 puente hasta V8.14, y era un puente **de mentira**: el LED se
     colocaba al riel en la columna 5 y su cuerpo (5,8 mm, dibujado entre la
     pata y el riel) caía encima del resistor, que ocupa la fila `a` de la
     columna 1 a la 5. Con el cuerpo reservado no cabe ahí y el montaje
     honesto cuesta un puente más (medido: 0,97 × 2,30 mm de solape antes).
     El número sigue siendo exacto: si un cambio lo sube a 3, esto se pone
     rojo. */
  assert.strictEqual(r.jumpers.length, 2);
});

test('transistor NPN: 3 tiras distintas y pinout respetado', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N4' } },
      { ref: 'Q1', type: 'npn', pins: { 'B': 'N1', 'C': 'N2', 'E': 'N3' }, subtype: 'NPN', package: 'TO-92', pinout: ['E', 'B', 'C'] },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N2', '2': 'N4' } },
      { ref: 'D1', type: 'led', pins: { 'A': 'N3', 'K': 'N4' } }
    ],
    nets: { N1: ['BT1.+', 'Q1.B'], N2: ['Q1.C', 'R1.1'], N3: ['Q1.E', 'D1.A'], N4: ['BT1.-', 'R1.2', 'D1.K'] }
  }, 30, false);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  const q = r.placements.find(p => p.ref === 'Q1');
  const nodes = new Set(Object.values(q.pins).map(h => h.node));
  assert.strictEqual(nodes.size, 3);
});

test('M5: dos fuentes usan los 4 rieles', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } },
      { ref: 'BT2', type: 'battery', pins: { '+': 'N3', '-': 'N4' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'R2', type: 'resistor', pins: { '1': 'N3', '2': 'N4' } }
    ],
    nets: {
      N1: ['BT1.+', 'R1.1'], N2: ['BT1.-', 'R1.2'],
      N3: ['BT2.+', 'R2.1'], N4: ['BT2.-', 'R2.2']
    }
  }, 30, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  const railNodes = new Set();
  ['BT1', 'BT2'].forEach(ref => {
    const pl = r.placements.find(p => p.ref === ref);
    Object.values(pl.pins).forEach(h => { if (h && h.node) railNodes.add(h.node); });
  });
  assert.strictEqual(railNodes.size, 4);
});

test('M4: red grande (9 patas) no se queda sin huecos de jumper', () => {
  const comps = [];
  for (let i = 1; i <= 9; i++) {
    comps.push({ ref: 'R' + i, type: 'resistor', pins: { '1': 'N1', '2': 'NX' + i } });
  }
  const nets = { N1: comps.map(c => c.ref + '.1') };
  comps.forEach(c => { nets['NX' + c.ref.slice(1)] = [c.ref + '.2']; });
  const r = t({ components: comps, nets }, 30, false);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  assert.strictEqual(r.problems.filter(p => /jumper/.test(p)).length, 0);
});

test('M7: verificación detecta jumpers redundantes', () => {
  const netlist = {
    components: [{ ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N1' } }],
    nets: { N1: ['R1.1', 'R1.2'] }
  };
  const translation = {
    placements: [{
      ref: 'R1', type: 'resistor',
      pins: {
        '1': { node: 'col1-ae', net: 'N1' },
        '2': { node: 'col2-ae', net: 'N1' }
      }
    }],
    jumpers: [
      { net: 'N1', a: { node: 'col1-ae', hole: {} }, b: { node: 'col2-ae', hole: {} } },
      { net: 'N1', a: { node: 'col1-ae', hole: {} }, b: { node: 'col2-ae', hole: {} } }
    ]
  };
  const v = global.verifyTranslation(netlist, translation);
  assert.ok(v.errors.some(e => /redundante/.test(e)));
});

test('M7: verificación detecta referencias malformadas', () => {
  const netlist = {
    components: [{ ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } }],
    nets: { N1: ['R1.1'], N2: ['R1.2'], BAD: ['R1X'] }
  };
  const translation = {
    placements: [{
      ref: 'R1', type: 'resistor',
      pins: {
        '1': { node: 'col1-ae', net: 'N1' },
        '2': { node: 'col2-ae', net: 'N2' }
      }
    }],
    jumpers: []
  };
  const v = global.verifyTranslation(netlist, translation);
  assert.ok(v.errors.some(e => /malformada/.test(e)));
});

test('M8: pesos configurables vía options.weights no rompen la traducción', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'D1', type: 'led', pins: { 'A': 'N2', 'K': 'N3' } }
    ],
    nets: { N1: ['BT1.+', 'R1.1'], N2: ['R1.2', 'D1.A'], N3: ['BT1.-', 'D1.K'] }
  }, 17, true, {
    balanceDensity: 0.7,
    weights: { newStrip: 25, reuseStrip: -20, railAlign: -8 }
  });
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
});

test('solo fuentes con rieles: balance sin -Infinity y verify ok', () => {
  const r = t({
    components: [{ ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } }],
    nets: { N1: ['BT1.+'], N2: ['BT1.-'] }
  }, 10, true);
  assert.ok(Number.isFinite(r.balance.densityBefore));
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
});

test('circuito grande con todos los tipos: montaje correcto', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N8' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'P1', type: 'potentiometer', pins: { 'A': 'N2', 'W': 'N3', 'B': 'N8' } },
      { ref: 'SW1', type: 'switch', pins: { '1': 'N3', '2': 'N4' } },
      { ref: 'D1', type: 'diode', pins: { 'A': 'N4', 'K': 'N5' } },
      { ref: 'Q1', type: 'transistor', pins: { 'B': 'N5', 'C': 'N6', 'E': 'N7' }, subtype: 'PNP', package: 'TO-220', pinout: ['B', 'C', 'E'] },
      { ref: 'R2', type: 'resistor', pins: { '1': 'N6', '2': 'N8' } },
      { ref: 'D2', type: 'led', pins: { 'A': 'N7', 'K': 'N8' } },
      { ref: 'PB1', type: 'pushbutton', pins: { '1a': 'N2', '1b': 'N9', '2a': 'N9', '2b': 'N8' } },
      { ref: 'R3', type: 'resistor', pins: { '1': 'N9', '2': 'N1' } }
    ],
    nets: {
      N1: ['BT1.+', 'R1.1', 'R3.2'], N2: ['R1.2', 'P1.A', 'PB1.1a'], N3: ['P1.W', 'SW1.1'],
      N4: ['SW1.2', 'D1.A'], N5: ['D1.K', 'Q1.B'], N6: ['Q1.C', 'R2.1'], N7: ['Q1.E', 'D2.A'],
      N8: ['BT1.-', 'P1.B', 'R2.2', 'D2.K', 'PB1.2b'], N9: ['PB1.1b', 'PB1.2a', 'R3.1']
    }
  }, 30, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
});

test('nuevos componentes: capacitor, electrolítico, inductor, zener, buzzer, LDR, motor y regulador', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N6' } },
      { ref: 'C1', type: 'capacitor', pins: { '1': 'N1', '2': 'N6' } },
      { ref: 'CE1', type: 'capacitor_el', pins: { '+': 'N1', '-': 'N6' } },
      { ref: 'L1', type: 'inductor', pins: { '1': 'N2', '2': 'N3' } },
      { ref: 'DZ1', type: 'zener', pins: { 'A': 'N3', 'K': 'N4' } },
      { ref: 'BZ1', type: 'buzzer', pins: { '1': 'N4', '2': 'N6' } },
      { ref: 'LD1', type: 'ldr', pins: { '1': 'N5', '2': 'N6' } },
      { ref: 'M1', type: 'motor', pins: { '+': 'N2', '-': 'N6' } },
      { ref: 'U1', type: 'regulator', pins: { 'IN': 'N1', 'GND': 'N6', 'OUT': 'N5' }, subtype: '7805', package: 'TO-220' },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } }
    ],
    nets: {
      N1: ['BT1.+', 'C1.1', 'CE1.+', 'U1.IN', 'R1.1'],
      N2: ['R1.2', 'L1.1', 'M1.+'],
      N3: ['L1.2', 'DZ1.A'],
      N4: ['DZ1.K', 'BZ1.1'],
      N5: ['U1.OUT', 'LD1.1'],
      N6: ['BT1.-', 'C1.2', 'CE1.-', 'BZ1.2', 'LD1.2', 'M1.-', 'U1.GND']
    }
  }, 30, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  const u1 = r.placements.find(p => p.ref === 'U1');
  assert.strictEqual(new Set(Object.values(u1.pins).map(h => h.node)).size, 3);
});

test('resistencia: bandas de color viajan a la traducción y calculan valor', () => {
  const bands = { d1: 'amarillo', d2: 'violeta', mult: 'oro', tol: 'oro' }; // 47 × 0.1 = 4.7 Ω ±5%
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' }, bands }
    ],
    nets: { N1: ['BT1.+', 'R1.1'], N2: ['BT1.-', 'R1.2'] }
  }, 17, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  const r1 = r.placements.find(p => p.ref === 'R1');
  assert.deepStrictEqual(r1.bands, bands);
  assert.strictEqual(global.WIREBOARD_RES.valueOf(bands), 4.7);
  assert.strictEqual(global.WIREBOARD_RES.tolerancePct(bands), 5);
  assert.strictEqual(global.WIREBOARD_RES.format(4700), '4.7 kΩ');
  assert.strictEqual(global.WIREBOARD_RES.format(220), '220 Ω');
  assert.strictEqual(global.WIREBOARD_RES.format(1000000), '1 MΩ');
});

/* El panel de la resistencia deja escribir el valor a mano; estas dos
   funciones son las que lo convierten en bandas. Tienen que ser inversas
   la una de la otra: lo que se escribe acaba en el mismo valor. */
test('resistencia: escribir el valor lo convierte en bandas', () => {
  const R = global.WIREBOARD_RES;
  /* Texto → ohmios */
  assert.strictEqual(R.parseOhms('14000'), 14000);
  assert.strictEqual(R.parseOhms('14k'), 14000);
  assert.strictEqual(R.parseOhms('14K'), 14000);
  assert.strictEqual(R.parseOhms('4k7'), 4700);
  assert.strictEqual(R.parseOhms('4,7k'), 4700);
  assert.strictEqual(R.parseOhms('2.2k'), 2200);
  assert.strictEqual(R.parseOhms('1M'), 1000000);
  assert.strictEqual(R.parseOhms('1M2'), 1200000);
  assert.strictEqual(R.parseOhms('220R'), 220);
  assert.strictEqual(R.parseOhms('220 Ω'), 220);
  assert.strictEqual(R.parseOhms('220ohm'), 220);
  assert.strictEqual(R.parseOhms(' 14 k '), 14000);
  ['', '   ', 'abc', '0', '-5', 'k', '1e3'].forEach(x =>
    assert.strictEqual(R.parseOhms(x), null, '«' + x + '» no es un valor'));

  /* Ohmios → bandas: los colores de siempre, y el valor de vuelta. */
  assert.deepStrictEqual(R.bandsForOhms(14000), { d1: 'marron', d2: 'amarillo', mult: 'naranja' });
  assert.deepStrictEqual(R.bandsForOhms(220), { d1: 'rojo', d2: 'rojo', mult: 'marron' });
  assert.deepStrictEqual(R.bandsForOhms(4700), { d1: 'amarillo', d2: 'violeta', mult: 'rojo' });
  assert.deepStrictEqual(R.bandsForOhms(1000000), { d1: 'marron', d2: 'negro', mult: 'verde' });
  assert.deepStrictEqual(R.bandsForOhms(4.7), { d1: 'amarillo', d2: 'violeta', mult: 'oro' });
  [1, 4.7, 47, 220, 1500, 10000, 470000, 1e6, 1e9].forEach(v =>
    assert.strictEqual(R.valueOf(R.bandsForOhms(v)), v, 'ida y vuelta de ' + v));
  /* Dos cifras significativas: lo que no cae exacto se ajusta al más
     cercano que sí existe, y el panel enseña ese. */
  assert.strictEqual(R.valueOf(R.bandsForOhms(145)), 150);
  assert.strictEqual(R.valueOf(R.bandsForOhms(999)), 1000);
  [0, -1, NaN, Infinity, 1e12].forEach(v =>
    assert.strictEqual(R.bandsForOhms(v), null, v + ' no tiene bandas'));
});

test('fusible, termistor y fotodiodo: montaje correcto', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N6' } },
      { ref: 'F1', type: 'fuse', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'TH1', type: 'thermistor', pins: { '1': 'N2', '2': 'N3' } },
      { ref: 'PD1', type: 'photodiode', pins: { 'A': 'N3', 'K': 'N4' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N4', '2': 'N5' } },
      { ref: 'D1', type: 'led', pins: { 'A': 'N5', 'K': 'N6' } }
    ],
    nets: {
      N1: ['BT1.+', 'F1.1'], N2: ['F1.2', 'TH1.1'], N3: ['TH1.2', 'PD1.A'],
      N4: ['PD1.K', 'R1.1'], N5: ['R1.2', 'D1.A'], N6: ['BT1.-', 'D1.K']
    }
  }, 30, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  ['F1', 'TH1', 'PD1'].forEach(ref => {
    const pl = r.placements.find(p => p.ref === ref);
    assert.ok(pl, ref + ' colocado');
    assert.strictEqual(Object.keys(pl.pins).length, 2);
  });
});

test('DIP: LM358 (doble amplificador inversor) a horcajadas del canal + MCU externo', () => {
  const r = t({
  "components": [
    { "ref": "U1", "type": "lm358", "pins": { "OUT1": "N_OUT1", "IN1-": "N_IN1-", "IN1+": "N_IN1+", "GND": "GND", "IN2+": "N_IN2+", "IN2-": "N_IN2-", "OUT2": "N_OUT2", "VCC": "VCC" } },
    { "ref": "R1", "type": "resistor", "pins": { "1": "VCC", "2": "N_IN1+" } },
    { "ref": "R2", "type": "resistor", "pins": { "1": "N_IN1+", "2": "N_IN1-" } },
    { "ref": "R3", "type": "resistor", "pins": { "1": "N_OUT1", "2": "N_IN1-" } },
    { "ref": "R4", "type": "resistor", "pins": { "1": "VCC", "2": "N_IN2+" } },
    { "ref": "R5", "type": "resistor", "pins": { "1": "N_IN2+", "2": "N_IN2-" } },
    { "ref": "R6", "type": "resistor", "pins": { "1": "N_OUT2", "2": "N_IN2-" } },
    { "ref": "C1", "type": "capacitor", "pins": { "1": "N_IN1+", "2": "GND" } },
    { "ref": "A1", "type": "mcu", "pins": { "5V": "VCC", "GND": "GND", "A0": "N_OUT1", "D2": "N_OUT2", "D4": "N_IN1+", "A1": null } },
    { "ref": "BT1", "type": "battery", "pins": { "+": "VCC", "-": "GND" } }
  ],
  "nets": {
    "VCC": ["BT1.+", "R1.1", "R4.1", "U1.VCC", "A1.5V"],
    "GND": ["BT1.-", "C1.2", "U1.GND", "A1.GND"],
    "N_IN1+": ["R1.2", "R2.1", "C1.1", "U1.IN1+", "A1.D4"],
    "N_IN1-": ["R2.2", "R3.2", "U1.IN1-"],
    "N_OUT1": ["R3.1", "U1.OUT1", "A1.A0"],
    "N_IN2+": ["R4.2", "R5.1", "U1.IN2+"],
    "N_IN2-": ["R5.2", "R6.2", "U1.IN2-"],
    "N_OUT2": ["R6.1", "U1.OUT2", "A1.D2"]
  }
}, 30, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  /* El DIP-8 va a horcajadas del canal: 4 patas en tiras superiores
     (colN-fj) y 4 en inferiores (colN-ae), cada una en su propia tira. */
  const u1 = r.placements.find(p => p.ref === 'U1');
  assert.ok(u1, 'U1 colocado');
  const u1Nodes = Object.values(u1.pins).map(h => h && h.node).filter(Boolean);
  assert.strictEqual(u1Nodes.length, 8, 'U1 con sus 8 patas colocadas');
  assert.strictEqual(new Set(u1Nodes).size, 8, 'U1 con cada pata en su propia tira');
  assert.strictEqual(u1Nodes.filter(n => /-fj$/.test(n)).length, 4, 'U1: 4 patas en la mitad superior');
  assert.strictEqual(u1Nodes.filter(n => /-ae$/.test(n)).length, 4, 'U1: 4 patas en la mitad inferior');
  // El MCU es un elemento EXTERNO: sus patas conectadas toman un hueco
  // de su red y las no conectadas quedan sin hueco.
  const a1 = r.placements.find(p => p.ref === 'A1');
  assert.ok(a1, 'A1 colocado');
  assert.strictEqual(a1.external, true, 'A1 es externo');
  assert.ok(a1.pins['A1'] === null || a1.pins['A1'] === undefined, 'A1 (pin no usado) sin hueco');
  ['5V', 'GND', 'A0', 'D2', 'D4'].forEach(pn => assert.ok(a1.pins[pn], 'A1.' + pn + ' con hueco'));
  const a1Nodes = new Set(['5V', 'GND', 'A0', 'D2', 'D4'].map(pn => a1.pins[pn].node));
  assert.strictEqual(a1Nodes.size, 5, 'patas conectadas del MCU en tiras distintas');
});

test('ACS712: sensor de corriente en serie con la carga, cada pata en su tira', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'U1', type: 'acs712', pins: { 'IP+': 'VCC', 'IP-': 'N_LOAD', VCC: 'VCC', GND: 'GND', OUT: 'N_SIG' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N_LOAD', '2': 'GND' } },
      { ref: 'R2', type: 'resistor', pins: { '1': 'N_SIG', '2': 'GND' } }
    ],
    nets: {
      VCC: ['BT1.+', 'U1.VCC', 'U1.IP+'],
      GND: ['BT1.-', 'U1.GND', 'R1.2', 'R2.2'],
      N_LOAD: ['U1.IP-', 'R1.1'],
      N_SIG: ['U1.OUT', 'R2.1']
    }
  }, 30, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  const u1 = r.placements.find(p => p.ref === 'U1');
  assert.ok(u1, 'U1 colocado');
  const nodes = new Set(Object.values(u1.pins).map(h => h && h.node).filter(Boolean));
  assert.strictEqual(nodes.size, 5, 'U1 con cada pata en su propia tira');
});

/* ---------- Clasificación de redes y bus de rieles ---------- */
test('clasificador de redes: alimentación, masa, señal, AC y corto', () => {
  const classify = global.WIREBOARD_NET_ROLES.classify;
  const roles = classify({
    components: [
      { ref: 'BT1', type: 'battery', pins: {} },
      { ref: 'U1', type: 'regulator', pins: {} },
      { ref: 'U2', type: 'lm358', pins: {} },
      { ref: 'A1', type: 'mcu', pins: {} },
      { ref: 'VAC1', type: 'vsource_ac', pins: {} },
      { ref: 'M1', type: 'motor', pins: {} },
      { ref: 'R1', type: 'resistor', pins: {} }
    ],
    nets: {
      VIN: ['BT1.+', 'U1.IN'],
      VCC: ['BT1.+', 'U2.VCC', 'A1.5V'],
      GND: ['BT1.-', 'U2.GND', 'A1.GND'],
      V5: ['U1.OUT', 'R1.1'],
      SIG: ['U2.IN1+', 'U2.OUT1'],
      AC: ['VAC1.+', 'R1.2'],
      MOT: ['M1.+', 'M1.-'],
      BAD: ['BT1.+', 'BT1.-']
    }
  });
  assert.strictEqual(roles.VIN, 'power+');
  assert.strictEqual(roles.VCC, 'power+');
  assert.strictEqual(roles.GND, 'power-');
  assert.strictEqual(roles.V5, 'power+', 'la salida del regulador es alimentación');
  assert.strictEqual(roles.SIG, 'signal', 'las entradas de un op-amp son señal');
  assert.strictEqual(roles.AC, 'signal', 'una fuente AC no es alimentación de riel');
  assert.strictEqual(roles.MOT, 'signal', 'las patas de un motor no declaran riel');
  assert.strictEqual(roles.BAD, 'signal', 'una red con + y − no se abastece (sería un corto)');
});

test('bus de rieles: el 5 V derivado del regulador también abastece al riel', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'VIN', '-': 'GND' } },
      { ref: 'U1', type: 'regulator', pins: { 'IN': 'VIN', 'GND': 'GND', 'OUT': 'V5' }, subtype: '7805', package: 'TO-220' },
      { ref: 'R1', type: 'resistor', pins: { '1': 'V5', '2': 'GND' } },
      { ref: 'R2', type: 'resistor', pins: { '1': 'V5', '2': 'GND' } }
    ],
    nets: {
      VIN: ['BT1.+', 'U1.IN'],
      GND: ['BT1.-', 'U1.GND', 'R1.2', 'R2.2'],
      V5: ['U1.OUT', 'R1.1', 'R2.1']
    }
  }, 30, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  assert.strictEqual(r.netRoles.V5, 'power+');
  assert.deepStrictEqual(r.netRails.VIN, ['rail-top+'], 'la fuente DC toma el riel principal');
  assert.deepStrictEqual(r.netRails.V5, ['rail-bot+'], 'el 5 V ocupa el riel libre');
  assert.notStrictEqual(r.netRails.VIN[0], r.netRails.V5[0], 'cada red de alimentación usa un riel distinto');
  /* v10: el riel es un nodo más del árbol mínimo, así que cada tira del
     5 V puede bajar a él por su cuenta. Lo que importa: la red llega a su
     riel y no gasta más cables que tiras tiene (un árbol: n − 1 aristas
     sobre tiras + riel). */
  const bus = r.jumpers.filter(j => j.net === 'V5' && (j.a.node === r.netRails.V5[0] || j.b.node === r.netRails.V5[0]));
  assert.ok(bus.length >= 1, 'el 5 V debe colgar del riel');
  const v5Strips = new Set();
  r.placements.forEach(pl => Object.values(pl.pins).forEach(h => { if (h && h.net === 'V5' && !h.rail) v5Strips.add(h.node); }));
  assert.ok(r.jumpers.filter(j => j.net === 'V5').length <= v5Strips.size, 'el 5 V no gasta más cables que tiras');
});

test('bus de rieles: una fuente AC no abastece los rieles (su red es señal)', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'VAC1', type: 'vsource_ac', pins: { '+': 'AC1', '-': 'AC2' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'AC1', '2': 'GND' } },
      { ref: 'R2', type: 'resistor', pins: { '1': 'VCC', '2': 'AC2' } }
    ],
    nets: {
      VCC: ['BT1.+', 'R2.1'],
      GND: ['BT1.-', 'R1.2'],
      AC1: ['VAC1.+', 'R1.1'],
      AC2: ['VAC1.-', 'R2.2']
    }
  }, 30, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  assert.strictEqual(r.netRoles.AC1, 'signal');
  assert.strictEqual(r.netRoles.AC2, 'signal');
  assert.ok(!r.netRails.AC1 && !r.netRails.AC2, 'la línea AC no debe colgar de un riel');
  assert.deepStrictEqual(r.netRails.VCC, ['rail-top+']);
  assert.deepStrictEqual(r.netRails.GND, ['rail-bot-']);
});

/* ---------- Optimizador global (recocido simulado) ---------- */
function objective(r) {
  const segs = [];
  let length = 0;
  r.jumpers.forEach(j => {
    if (j && j.a && j.b && j.a.hole && j.b.hole) {
      const a = j.a.hole, b = j.b.hole;
      length += Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      segs.push([a.x, a.y, b.x, b.y]);
    }
  });
  const cr = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  let crossings = 0;
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const s = segs[i], u = segs[j];
    const d1 = cr(s[0], s[1], s[2], s[3], u[0], u[1]), d2 = cr(s[0], s[1], s[2], s[3], u[2], u[3]);
    const d3 = cr(u[0], u[1], u[2], u[3], s[0], s[1]), d4 = cr(u[0], u[1], u[2], u[3], s[2], s[3]);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) crossings++;
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  r.placements.forEach(p => Object.values(p.pins).forEach(h => {
    if (!h || h.x == null) return;
    minX = Math.min(minX, h.x); maxX = Math.max(maxX, h.x);
    minY = Math.min(minY, h.y); maxY = Math.max(maxY, h.y);
  }));
  const area = isFinite(minX) ? (maxX - minX + 1) * (maxY - minY + 1) : 0;
  return { length, crossings, area, cost: length + 8 * crossings + 0.3 * area };
}

const OPT_CIRCUIT = {
  components: [
    { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N8' } },
    { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
    { ref: 'P1', type: 'potentiometer', pins: { 'A': 'N2', 'W': 'N3', 'B': 'N8' } },
    { ref: 'SW1', type: 'switch', pins: { '1': 'N3', '2': 'N4' } },
    { ref: 'D1', type: 'diode', pins: { 'A': 'N4', 'K': 'N5' } },
    { ref: 'Q1', type: 'transistor', pins: { 'B': 'N5', 'C': 'N6', 'E': 'N7' }, subtype: 'PNP', package: 'TO-220', pinout: ['B', 'C', 'E'] },
    { ref: 'R2', type: 'resistor', pins: { '1': 'N6', '2': 'N8' } },
    { ref: 'D2', type: 'led', pins: { 'A': 'N7', 'K': 'N8' } },
    { ref: 'PB1', type: 'pushbutton', pins: { '1a': 'N2', '1b': 'N9', '2a': 'N9', '2b': 'N8' } },
    { ref: 'R3', type: 'resistor', pins: { '1': 'N9', '2': 'N1' } }
  ],
  nets: {
    N1: ['BT1.+', 'R1.1', 'R3.2'], N2: ['R1.2', 'P1.A', 'PB1.1a'], N3: ['P1.W', 'SW1.1'],
    N4: ['SW1.2', 'D1.A'], N5: ['D1.K', 'Q1.B'], N6: ['Q1.C', 'R2.1'], N7: ['Q1.E', 'D2.A'],
    N8: ['BT1.-', 'P1.B', 'R2.2', 'D2.K', 'PB1.2b'], N9: ['PB1.1b', 'PB1.2a', 'R3.1']
  }
};

test('optimizador global: mantiene verify() y no empeora el objetivo (long+cruces+área)', () => {
  /* Densidad mínima: el objetivo que mide esta prueba es el de compactar
     (cable + cruces + área). Con más densidad el optimizador persigue
     además el ancho pedido, que esta cuenta no ve. */
  const greedy = t(OPT_CIRCUIT, 30, true, { balanceDensity: 0.1 });
  const optimized = t(OPT_CIRCUIT, 30, true, { balanceDensity: 0.1, optimize: true, optimizeIterations: 4000, optimizeSeed: 7 });
  assert.strictEqual(optimized.verify.ok, true, JSON.stringify(optimized.verify.errors));
  const g = objective(greedy), o = objective(optimized);
  assert.ok(o.cost <= g.cost + 1e-9, 'objetivo ' + o.cost + ' > ' + g.cost);
});

test('optimizador global: es determinista con la misma semilla', () => {
  const a = t(OPT_CIRCUIT, 30, true, { optimize: true, optimizeIterations: 1500, optimizeSeed: 11 });
  const b = t(OPT_CIRCUIT, 30, true, { optimize: true, optimizeIterations: 1500, optimizeSeed: 11 });
  assert.deepStrictEqual(objective(b), objective(a));
  assert.deepStrictEqual(b.placements, a.placements);
});

/* ---------- Router geométrico (A* + rip-up & reroute) ---------- */
function pathCrossings(r) {
  const segs = [];
  r.jumpers.forEach((j, i) => {
    if (!j || !j.path) return;
    for (let k = 1; k < j.path.length; k++) segs.push({ j: i, x1: j.path[k - 1].x, y1: j.path[k - 1].y, x2: j.path[k].x, y2: j.path[k].y });
  });
  const cr = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  let n = 0;
  for (let a = 0; a < segs.length; a++) for (let b = a + 1; b < segs.length; b++) {
    if (segs[a].j === segs[b].j) continue;
    const s = segs[a], u = segs[b];
    const d1 = cr(s.x1, s.y1, s.x2, s.y2, u.x1, u.y1), d2 = cr(s.x1, s.y1, s.x2, s.y2, u.x2, u.y2);
    const d3 = cr(u.x1, u.y1, u.x2, u.y2, s.x1, s.y1), d4 = cr(u.x1, u.y1, u.x2, u.y2, s.x2, s.y2);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) n++;
  }
  return n;
}

test('router geométrico: cada puente trae un recorrido continuo entre sus dos huecos', () => {
  const r = t(OPT_CIRCUIT, 30, true, {});
  assert.ok(r.jumpers.length > 0, 'hay puentes que rutear');
  const pinCells = new Set();
  r.placements.forEach(pl => Object.values(pl.pins).forEach(h => { if (h) pinCells.add(h.x + '|' + h.y); }));
  r.jumpers.forEach((j, i) => {
    assert.ok(Array.isArray(j.path) && j.path.length >= 2, 'jumper ' + i + ' sin recorrido');
    const p = j.path;
    assert.strictEqual(p[0].x, j.a.hole.x, 'jumper ' + i + ' no sale de su hueco');
    assert.strictEqual(p[0].y, j.a.hole.y, 'jumper ' + i + ' no sale de su hueco');
    assert.strictEqual(p[p.length - 1].x, j.b.hole.x, 'jumper ' + i + ' no llega a su hueco');
    assert.strictEqual(p[p.length - 1].y, j.b.hole.y, 'jumper ' + i + ' no llega a su hueco');
    for (let k = 1; k < p.length; k++) {
      assert.strictEqual(Math.abs(p[k].x - p[k - 1].x) + Math.abs(p[k].y - p[k - 1].y), 1, 'jumper ' + i + ': paso no unitario');
    }
    p.forEach((q, k) => {
      if (k === 0 || k === p.length - 1) return;
      assert.ok(!pinCells.has(q.x + '|' + q.y), 'jumper ' + i + ' pasa por el hueco de una pata ajena');
    });
    assert.strictEqual(j.length, p.length - 1, 'jumper ' + i + ': longitud declarada incorrecta');
  });
  assert.strictEqual(r.totalLength, r.jumpers.reduce((acc, j) => acc + j.length, 0), 'longitud total');
});

test('router geométrico: no añade cruces frente al trazado recto y es determinista', () => {
  const straight = t(OPT_CIRCUIT, 30, true, { geometric: false });
  const routed = t(OPT_CIRCUIT, 30, true, {});
  assert.ok(straight.jumpers.every(j => !j.path), 'con geometric:false no debe haber recorridos');
  assert.ok(routed.crossings <= objective(straight).crossings, 'cruces ' + routed.crossings + ' > ' + objective(straight).crossings);
  assert.strictEqual(routed.crossings, pathCrossings(routed), 'el recuento de cruces debe coincidir con la geometría dibujada');
  const again = t(OPT_CIRCUIT, 30, true, {});
  assert.deepStrictEqual(again.jumpers.map(j => j.path), routed.jumpers.map(j => j.path));
  assert.strictEqual(again.crossings, routed.crossings);
});
/* ---------- Colores de cable ---------- */
test('colores de cable: ningún color aparece en más de 3 cables y el reparto es estable', () => {
  const API = global.WIREBOARD_CABLE_COLORS;
  assert.ok(API && API.cap === 3, 'el reparto de colores debe exponerse con tope 3');
  const r = t(OPT_CIRCUIT, 30, true, {});
  const out = API.colorsForAssembly(OPT_CIRCUIT, r.jumpers);
  const perColor = new Map();
  r.jumpers.forEach((j, i) => {
    const c = out.cables[i];
    assert.ok(c, 'cable ' + i + ' sin color');
    perColor.set(c, (perColor.get(c) || 0) + 1);
  });
  perColor.forEach((n, c) => assert.ok(n <= API.cap, `color ${c} en ${n} cables`));
  Object.keys(OPT_CIRCUIT.nets).forEach(net => assert.ok(out.nets[net], 'red ' + net + ' sin color base'));
  /* Con tope 3 hacen falta al menos techo(cables/3) colores distintos. */
  const distinct = new Set(out.cables).size, minimum = Math.ceil(r.jumpers.length / API.cap);
  assert.ok(distinct >= minimum, `colores distintos ${distinct} < ${minimum}`);
  assert.deepStrictEqual(API.colorsForAssembly(OPT_CIRCUIT, r.jumpers), out, 'el reparto debe ser estable');
});

test('colores de cable: una red con más de 3 cables se parte en tramos de 3 y conserva su color base', () => {
  const API = global.WIREBOARD_CABLE_COLORS;
  const netlist = { components: [], nets: { BIG: [], SMALL: [] } };
  const jumpers = [];
  for (let i = 0; i < 13; i++) jumpers.push({ net: 'BIG' });
  jumpers.push({ net: 'SMALL' }, { net: 'SMALL' });
  const out = API.colorsForAssembly(netlist, jumpers);
  const big = out.cables.slice(0, 13);
  assert.strictEqual(new Set(big).size, 5, '13 cables deben repartirse en tramos de 3, 3, 3, 3 y 1');
  assert.strictEqual(out.nets.BIG, big[0], 'el color base es el del primer tramo');
  const per = new Map();
  out.cables.forEach(c => per.set(c, (per.get(c) || 0) + 1));
  per.forEach((n, c) => assert.ok(n <= 3, 'tope superado: ' + c + ' en ' + n + ' cables'));
});


test('colores de cable: las redes sin puentes no comparten color entre sí', () => {
  const API = global.WIREBOARD_CABLE_COLORS;
  const netlist = {
    components: [{ ref: 'A1', type: 'mcu', pins: { A0: 'C1', D2: 'C2', D3: 'C3', D4: 'C4', D5: 'C5' } }],
    nets: { C1: [], C2: [], C3: [], C4: [], C5: [] }
  };
  const out = API.colorsForAssembly(netlist, []);
  const cols = ['C1', 'C2', 'C3', 'C4', 'C5'].map(n => out.nets[n]);
  assert.strictEqual(new Set(cols).size, 5, 'cada red sin puentes debe estrenar color (' + cols.join(', ') + ')');
});

test('colores de cable: las redes de un mismo componente reciben tonos distintos', () => {
  const API = global.WIREBOARD_CABLE_COLORS;
  const netlist = {
    components: [
      { ref: 'VAC1', type: 'vsource_ac', pins: { '+': 'A1', '-': 'A2' } },
      { ref: 'A1', type: 'mcu', pins: { A0: 'B1', D2: 'B2', D3: 'B3', D4: 'B4', D5: 'B5' } }
    ],
    nets: { A1: [], A2: [], B1: [], B2: [], B3: [], B4: [], B5: [] }
  };
  const out = API.colorsForAssembly(netlist, []);
  assert.notStrictEqual(out.nets.A1, out.nets.A2, 'las dos patas de la fuente no pueden compartir color');
  const mcu = ['B1', 'B2', 'B3', 'B4', 'B5'].map(n => out.nets[n]);
  assert.strictEqual(new Set(mcu).size, 5, 'las redes del integrado deben ser distintas (' + mcu.join(', ') + ')');
  /* Distintos no basta: dos tonos parecidos (dos naranjas) se ven igual. */
  const pairs = [[out.nets.A1, out.nets.A2]].concat(mcu.map((c, i) => [c, mcu[(i + 1) % mcu.length]]));
  pairs.forEach(([x, y]) => assert.ok(API.separation(x, y) >= 30,
    'tonos demasiado parecidos: ' + x + ' vs ' + y + ' (' + API.separation(x, y).toFixed(1) + '°)'));
});

test('colores de cable: dos tonos del mismo color no cuentan como distintos', () => {
  const API = global.WIREBOARD_CABLE_COLORS;
  assert.ok(API.separation('#fb923c', '#ff8c00') < 40, 'dos naranjas deben salir poco separados');
  assert.ok(API.separation('#ff2e2e', '#00e0ff') > 90, 'rojo y cian deben salir muy separados');
  assert.ok(API.separation('#22e05e', '#22e05e') === 0, 'un color consigo mismo no se separa');
});


/* ---------- Modo «más fácil» y patillaje real ---------- */
test('más fácil: verifica, no empeora la facilidad y es determinista', () => {
  const E = global.WIREBOARD_EASE;
  const base = t(OPT_CIRCUIT, 30, true, { optimize: true });
  const a = t(OPT_CIRCUIT, 30, true, { optimize: true, easiest: true });
  const b = t(OPT_CIRCUIT, 30, true, { optimize: true, easiest: true });
  assert.strictEqual(a.verify.ok, true, JSON.stringify(a.verify.errors));
  assert.ok(E.easeOf(a).cost <= E.easeOf(base).cost + 1e-9, 'más fácil ' + E.easeOf(a).cost + ' > base ' + E.easeOf(base).cost);
  assert.deepStrictEqual(b.placements, a.placements);
  assert.deepStrictEqual(b.jumpers, a.jumpers);
});

test('más fácil apagado: la traducción es la de siempre', () => {
  const a = t(OPT_CIRCUIT, 30, true, { optimize: true });
  const b = t(OPT_CIRCUIT, 30, true, { optimize: true, easiest: false });
  assert.deepStrictEqual(b.placements, a.placements);
  assert.deepStrictEqual(b.jumpers, a.jumpers);
});

test('op-amp: DIP-8 real (TL081/741), cada pata en la posición del datasheet', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'U1', type: 'opamp', pins: { 'IN+': 'NI', 'IN-': 'INV', OUT: 'O', 'VCC+': 'VCC', 'VCC-': 'GND' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'O', 2: 'INV' } },
      { ref: 'R2', type: 'resistor', pins: { 1: 'INV', 2: 'GND' } },
      { ref: 'R3', type: 'resistor', pins: { 1: 'VCC', 2: 'NI' } }
    ],
    nets: { VCC: ['BT1.+', 'U1.VCC+', 'R3.1'], GND: ['BT1.-', 'U1.VCC-', 'R2.2'], NI: ['U1.IN+', 'R3.2'], INV: ['U1.IN-', 'R1.2', 'R2.1'], O: ['U1.OUT', 'R1.1'] }
  }, 30, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  const p = r.placements.find(x => x.ref === 'U1').pins;
  /* Patas 2·3·4 en una fila y 6·7 enfrente: 3 frente a 6, 2 frente a 7. */
  assert.strictEqual(p['IN-'].row, p['IN+'].row);
  assert.strictEqual(p['IN+'].row, p['VCC-'].row);
  assert.strictEqual(p.OUT.row, p['VCC+'].row);
  assert.notStrictEqual(p.OUT.row, p['IN+'].row);
  assert.strictEqual(p.OUT.col, p['IN+'].col, 'OUT (6) frente a IN+ (3)');
  assert.strictEqual(p['VCC+'].col, p['IN-'].col, 'VCC+ (7) frente a IN- (2)');
  assert.strictEqual(Math.abs(p['IN-'].col - p['VCC-'].col), 2, 'IN- (2) a dos columnas de VCC- (4)');
});

test('ACS712: la cabecera del módulo va VCC · OUT · GND', () => {
  const r = t({
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'U1', type: 'acs712', pins: { 'IP+': 'VCC', 'IP-': 'L', VCC: 'VCC', GND: 'GND', OUT: 'S' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'L', 2: 'GND' } },
      { ref: 'R2', type: 'resistor', pins: { 1: 'S', 2: 'GND' } }
    ],
    nets: { VCC: ['BT1.+', 'U1.VCC', 'U1.IP+'], GND: ['BT1.-', 'U1.GND', 'R1.2', 'R2.2'], L: ['U1.IP-', 'R1.1'], S: ['U1.OUT', 'R2.1'] }
  }, 30, true);
  assert.strictEqual(r.verify.ok, true, JSON.stringify(r.verify.errors));
  const p = r.placements.find(x => x.ref === 'U1').pins;
  const cols = [p.VCC.col, p.OUT.col, p.GND.col];
  assert.ok((cols[0] < cols[1] && cols[1] < cols[2]) || (cols[0] > cols[1] && cols[1] > cols[2]), 'orden ' + cols);
});

console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
process.exit(failed ? 1 : 0);
