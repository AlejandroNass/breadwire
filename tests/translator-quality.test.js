'use strict';

/* ============================================================
   ¿El traductor traduce BIEN, o sólo traduce?
   ------------------------------------------------------------
   Uso:  node tests/translator-quality.test.js

   Las demás suites comprueban que el montaje es correcto (cada pata en su
   hueco, sin cortos, sin huecos repetidos). Ninguna medía si el resultado
   es BUENO: cuánto cable gasta, cuántos puentes pone y si el optimizador
   que lleva dentro sirve de algo o es tiempo perdido.

   Aquí se traduce el mismo circuito con cuatro ajustes y se comparan:

     · base  — sin optimizar y sin ruteo geométrico: el montaje directo.
     · opt   — con el optimizador, sin ruteo geométrico.
     · geo   — sin optimizador, con ruteo geométrico.
     · todo  — los dos, que es lo que hace la aplicación.

   Ojo con la cifra: **el largo sólo se puede comparar dentro del mismo
   ruteo**. El geométrico mide la distancia real del cable; el de rejilla
   cuenta pasos de rejilla, y da números más pequeños que no significan
   «menos cable». Por eso las comparaciones van por parejas —base contra
   opt, y geo contra todo— y nunca de un ruteo al otro.

   Lo que se exige:

     1. el montaje completo y verificado en los cuatro (si uno deja una
        pieza sin sitio, no hay nada que comparar);
     2. que el optimizador no gaste más cable que sin él, en ninguno de
        los dos ruteos;
     3. que en la mayoría de los circuitos gaste menos;
     4. que el mismo circuito dé siempre el mismo montaje (semilla fija):
        sin esto, ni el 2D y el 3D coincidirían ni una captura valdría dos
        veces.

   La tabla que imprime es el acta de la medida, para poder comparar
   versiones del motor sin volver a montar el banco.
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

/* El motor de verdad, tal cual se sirve. */
global.window = global;
eval(fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8'));

const FIXTURES = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/translator-circuits.json'), 'utf8'));

/* ---------- Tablero simulado (el mismo de las demás suites) ---------- */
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

/* ---------- Circuitos de medida ----------
   Los cuatro de verdad que usan las demás suites, más tres armados aquí
   para tocar lo que ellos no tocan: un transistor con su base, un
   integrado con display y un puente de diodos con regulador. */
function circuitosDeMedida() {
  const casos = {};
  Object.keys(FIXTURES).forEach(k => { casos[k] = FIXTURES[k]; });

  casos.interruptor = {
    components: [
      { ref: 'V1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'VCC', '2': 'B' } },
      { ref: 'Q1', type: 'npn', pins: { B: 'B', C: 'C', E: 'GND' } },
      { ref: 'R2', type: 'resistor', pins: { '1': 'VCC', '2': 'C' } },
      { ref: 'D1', type: 'led', pins: { A: 'C', K: 'GND' } }
    ],
    nets: {
      VCC: ['V1.+', 'R1.1', 'R2.1'],
      GND: ['V1.-', 'Q1.E', 'D1.K'],
      B: ['R1.2', 'Q1.B'],
      C: ['R2.2', 'Q1.C', 'D1.A']
    }
  };

  casos.display = {
    components: [
      { ref: 'V1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'U1', type: 'mcu', pins: Object.assign({}, ...[
        'SCL', 'SDA', 'AREF', 'GND', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8',
        'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0',
        'ICSP-MISO', 'ICSP-VCC', 'ICSP-SCK', 'ICSP-MOSI', 'ICSP-RESET', 'ICSP-GND',
        'IOREF', 'RESET', '3V3', '5V', 'GND1', 'GND2', 'VIN',
        'A0', 'A1', 'A2', 'A3', 'A4', 'A5'
      ].map(p => ({ [p]: null })), {}) },
      { ref: 'L1', type: 'display', pins: {
        VSS: 'GND', VDD: 'VCC', V0: null, RS: 'D12', E: 'D11',
        D4: 'D5', D5: 'D4', D6: 'D3', D7: 'D2', A: 'VCC', K: 'GND'
      } }
    ],
    nets: {
      VCC: ['V1.+', 'L1.VDD', 'L1.A'],
      GND: ['V1.-', 'L1.VSS', 'L1.K'],
      D12: ['L1.RS'], D11: ['L1.E'], D5: ['L1.D4'], D4: ['L1.D5'],
      D3: ['L1.D6'], D2: ['L1.D7']
    }
  };

  casos.puente = {
    components: [
      { ref: 'V1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'B1', type: 'bridge', pins: { AC1: 'A1', AC2: 'A2', '+': 'VCC', '-': 'GND' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'VCC', '2': 'A1' } },
      { ref: 'R2', type: 'resistor', pins: { '1': 'A2', '2': 'GND' } },
      { ref: 'C1', type: 'capacitor_el', pins: { '+': 'VCC', '-': 'GND' } }
    ],
    nets: {
      VCC: ['V1.+', 'B1.+', 'R1.1', 'C1.+'],
      GND: ['V1.-', 'B1.-', 'R2.2', 'C1.-'],
      A1: ['B1.AC1', 'R1.2'],
      A2: ['B1.AC2', 'R2.1']
    }
  };

  return casos;
}

/* ---------- Traducir con unos ajustes y medir ---------- */
function medir(netlist, opts) {
  const board = makeBoard(126, true);
  const t0 = Date.now();
  const tr = translateCircuit(netlist, board, opts);
  const ms = Date.now() - t0;
  const ver = window.verifyTranslation(netlist, tr);
  return {
    puestas: tr.placements.length,
    total: (netlist.components || []).length,
    puentes: (tr.jumpers || []).length,
    largo: Math.round(tr.totalLength || 0),
    problemas: (tr.problems || []).length,
    errores: (ver.errors || []).length,
    ms,
    tr
  };
}

const AJUSTES = {
  base: { optimize: false, geometric: false, balanceDensity: 0 },
  opt: { optimize: true, optimizeIterations: 1200, geometric: false, balanceDensity: 0 },
  geo: { optimize: false, geometric: true, balanceDensity: 0 },
  todo: { optimize: true, optimizeIterations: 1200, balanceDensity: 0.1 }
};

let ok = 0, ko = 0;
const check = (nombre, cond, extra) => {
  if (cond) { ok++; console.log('ok  - ' + nombre); }
  else { ko++; console.log('FALLO - ' + nombre + (extra ? '\n        ' + extra : '')); }
};

const casos = circuitosDeMedida();
const filas = [];
let ganaTodo = 0, empataTodo = 0, pierdeTodo = 0;
let ganaGeo = 0, empataGeo = 0, pierdeGeo = 0;

for (const nombre of Object.keys(casos)) {
  const nl = casos[nombre];
  const m = {};
  for (const k of Object.keys(AJUSTES)) m[k] = medir(nl, AJUSTES[k]);

  filas.push({
    circuito: nombre,
    piezas: `${m.todo.puestas}/${m.todo.total}`,
    base: m.base.largo,
    opt: m.opt.largo,
    geo: m.geo.largo,
    todo: m.todo.largo,
    puentes: m.todo.puentes,
    ms: m.todo.ms
  });

  /* 1 · completo y verificado en los cuatro ajustes */
  for (const k of Object.keys(AJUSTES)) {
    const r = m[k];
    if (r.puestas !== r.total || r.errores || r.problemas) {
      check(`${nombre}: «${k}» monta todo y verifica`, false,
        `${r.puestas}/${r.total} piezas · ${r.problemas} problemas · ${r.errores} errores de verificación`);
    }
  }

  /* 2 y 3 · el optimizador no puede empeorar lo que había. Se compara por
     parejas: base↔opt (ruteo de rejilla) y geo↔todo (ruteo geométrico).
     Cruzar las dos parejas no significa nada: miden cosas distintas. */
  if (m.opt.largo > m.base.largo) {
    pierdeTodo++;
    check(`${nombre}: el optimizador no gasta más cable (rejilla)`, false,
      `base ${m.base.largo} · opt ${m.opt.largo}`);
  } else if (m.opt.largo < m.base.largo) ganaTodo++;
  else empataTodo++;

  if (m.todo.largo > m.geo.largo) {
    pierdeGeo++;
    check(`${nombre}: el optimizador no gasta más cable (geométrico)`, false,
      `geo ${m.geo.largo} · todo ${m.todo.largo}`);
  } else if (m.todo.largo < m.geo.largo) ganaGeo++;
  else empataGeo++;

  /* 4 · determinismo: mismo circuito, mismo montaje */
  const otra = translateCircuit(nl, makeBoard(126, true), AJUSTES.todo);
  const firma = t => JSON.stringify({ p: t.placements, j: (t.jumpers || []).map(j => [j.a && j.a.hole, j.b && j.b.hole]) });
  check(`${nombre}: el mismo circuito da el mismo montaje`, firma(otra) === firma(m.todo.tr));
}

console.log('\n  circuito        piezas   base    opt  |   geo   todo  puentes   ms');
for (const f of filas) {
  console.log('  ' + f.circuito.padEnd(14) +
    String(f.piezas).padStart(7) +
    String(f.base).padStart(7) +
    String(f.opt).padStart(6) + '  |' +
    String(f.geo).padStart(6) +
    String(f.todo).padStart(6) +
    String(f.puentes).padStart(8) +
    String(f.ms).padStart(6));
}

console.log(`\n  rejilla:      el optimizador gana en ${ganaTodo} de ${filas.length}`
  + ` · empata en ${empataTodo} · pierde en ${pierdeTodo}`);
console.log(`  geométrico:   el optimizador gana en ${ganaGeo} de ${filas.length}`
  + ` · empata en ${empataGeo} · pierde en ${pierdeGeo}`);
check('el optimizador no empeora ningún circuito (ruteo de rejilla)', pierdeTodo === 0);
check('el optimizador no empeora ningún circuito (ruteo geométrico)', pierdeGeo === 0);
check('y en la mayoría gasta menos cable que el montaje directo',
  ganaTodo + ganaGeo >= Math.ceil(filas.length / 2) * 2,
  `rejilla ${ganaTodo}/${filas.length} · geométrico ${ganaGeo}/${filas.length}`);

console.log(`\n${ok} ok, ${ko} fallos`);
process.exit(ko ? 1 : 0);
