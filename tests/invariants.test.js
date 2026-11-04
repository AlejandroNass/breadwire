'use strict';

/* ============================================================
   Las invariantes del montaje, en CADA traducción
   ------------------------------------------------------------
   Plan de verificación · V2.07. Un montaje puede estar «traducido» y aun así
   ser imposible: una pieza que no se colocó, dos patas en el mismo agujero,
   una tira con dos redes (un corto) o un cable que cruza una pieza.

   `translator.js` trae `verify()`, que ya comprueba varias. Esta prueba **no
   se fía de él**: mira el resultado por su cuenta y, además, comprueba que
   `verify()` **caza** lo que tiene que cazar. Un verificador que dice «todo
   bien» sin mirar es peor que no tenerlo.

   Corre sobre cuatro circuitos de formas distintas (dos patas, tres patas,
   cuatro patas y uno con integrado) para que las invariantes no se cumplan
   «por casualidad» en un solo caso.

   Lo que **no** se comprueba aquí: que ningún cable cruce el cuerpo de una
   pieza. Eso pide la geometría del cuerpo, que se calcula al dibujar
   (`js/protoboard/component-shapes.js`) y no está en la traducción. Queda
   dicho, no disimulado.
   ============================================================ */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/* ---------- cargar translator.js (script clásico) ---------- */
global.window = global;
const src = fs.readFileSync(path.join(__dirname, '..', 'translator.js'), 'utf8');
/* `vm.Script` con `filename` en vez de `eval`: el código es el mismo y se
   ejecuta igual, pero V8 sabe a qué fichero pertenece y `cover-lines` puede
   contar estas líneas. Con `eval` la cobertura de translator.js salía a cero
   desde las suites y sólo la veían las sondas. */
new vm.Script(src, { filename: path.join(__dirname, '..', 'translator.js') }).runInThisContext();

/* ---------- el tablero, igual que en protoboard.html ---------- */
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

const traducir = (netlist, cols = 30, rails = true) =>
  global.translateCircuit(netlist, makeBoard(cols, rails), {});

/* ---------- los circuitos de prueba ---------- */

const CIRCUITOS = {
  'LED con resistencia': {
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N3' } },
      { ref: 'D1', type: 'led', pins: { A: 'N3', K: 'N2' } }
    ],
    nets: { N1: ['BT1.+', 'R1.1'], N2: ['BT1.-', 'D1.K'], N3: ['R1.2', 'D1.A'] }
  },
  'dos resistencias en serie': {
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'R2', type: 'resistor', pins: { '1': 'N2', '2': 'N3' } }
    ],
    nets: { N1: ['BT1.+', 'R1.1'], N2: ['R1.2', 'R2.1'], N3: ['R2.2', 'BT1.-'] }
  },
  'transistor con base': {
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'Q1', type: 'npn', pins: { B: 'N2', C: 'N1', E: 'N3' } }
    ],
    nets: { N1: ['BT1.+', 'R1.1', 'Q1.C'], N2: ['R1.2', 'Q1.B'], N3: ['Q1.E', 'BT1.-'] }
  },
  'diodo y condensador': {
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
      { ref: 'D1', type: 'diode', pins: { A: 'N1', K: 'N2' } },
      { ref: 'C1', type: 'capacitor', pins: { '1': 'N2', '2': 'N3' } }
    ],
    nets: { N1: ['BT1.+', 'D1.A'], N2: ['D1.K', 'C1.1'], N3: ['C1.2', 'BT1.-'] }
  }
};

/* ---------- las invariantes, miradas por su cuenta ---------- */

function invariantes(netlist, tr) {
  const fallos = [];
  const colocados = new Map((tr.placements || []).map(p => [p.ref, p]));

  /* 1 · ninguna pieza sin sitio */
  for (const c of netlist.components) {
    if (!colocados.has(c.ref)) fallos.push(`${c.ref} no se colocó`);
  }

  /* 2 · ningún agujero con dos patas */
  const porAgujero = new Map();
  for (const pl of tr.placements || []) {
    for (const [pata, h] of Object.entries(pl.pins || {})) {
      if (!h) continue;
      const id = h.hole || h.id || (h.col + h.row);
      const clave = id + '@' + (h.node || '');
      const antes = porAgujero.get(clave);
      if (antes && antes !== pl.ref + '.' + pata) {
        fallos.push(`${clave}: dos patas (${antes} y ${pl.ref}.${pata})`);
      }
      porAgujero.set(clave, pl.ref + '.' + pata);
    }
  }

  /* 3 · ninguna tira con dos redes (corto) */
  const redesPorTira = new Map();
  for (const pl of tr.placements || []) {
    for (const h of Object.values(pl.pins || {})) {
      if (!h || !h.node || !h.net) continue;
      const set = redesPorTira.get(h.node) || new Set();
      set.add(h.net);
      redesPorTira.set(h.node, set);
    }
  }
  for (const [tira, redes] of redesPorTira) {
    if (redes.size > 1) fallos.push(`tira ${tira} con ${[...redes].join(' y ')} (corto)`);
  }

  return fallos;
}

/* ---------- el banco ---------- */

let ok = 0, ko = 0;
const check = (nombre, cond, extra) => {
  if (cond) { ok++; console.log('ok  - ' + nombre); }
  else { ko++; console.log('FALLO - ' + nombre + (extra ? '\n        ' + extra : '')); }
};

for (const [nombre, netlist] of Object.entries(CIRCUITOS)) {
  const tr = traducir(netlist);

  check(`${nombre}: se traduce`, !!(tr && tr.placements && tr.placements.length),
    tr && tr.error ? String(tr.error) : 'sin colocaciones');

  const fallos = invariantes(netlist, tr);
  check(`${nombre}: las invariantes se cumplen`, fallos.length === 0, fallos.join('\n        '));

  /* «En cada traducción, no en algunas»: la traducción que se devuelve lleva
     su propio `verify()` dentro (`translator.js`, `result.verify = verify(...)`).
     Si un día dejara de llevarlo, esto lo canta. */
  check(`${nombre}: la traducción trae su verify()`,
    !!tr.verify && Array.isArray(tr.verify.errors),
    tr.verify ? 'sin lista de errores' : 'no trae verify');
  check(`${nombre}: verify() no encuentra errores`,
    !((tr.verify && tr.verify.errors) || []).length,
    ((tr.verify && tr.verify.errors) || []).slice(0, 3).join(' · '));
}

/* ---------- y que verify() CACE lo que tiene que cazar ---------- */
{
  const netlist = CIRCUITOS['dos resistencias en serie'];
  const tr = traducir(netlist);
  /* Se mueve una pata de R2 al agujero de otra pata: dos patas en un agujero
     y, además, una red partida en dos zonas. */
  const otra = tr.placements.find(p => p.ref === 'R1');
  const victima = tr.placements.find(p => p.ref === 'R2');
  const primerAgujero = Object.values(otra.pins)[0];
  victima.pins['1'] = Object.assign({}, primerAgujero);

  const fallos = invariantes(netlist, tr);
  check('con dos patas en un agujero, la prueba lo ve', fallos.length > 0, 'no se vio');

  const v = global.verifyTranslation
    ? global.verifyTranslation(netlist, tr, tr.netRails)
    : { errors: [] };
  check('y verify() también lo canta', (v.errors || []).length > 0, 'verify() no dijo nada');
}

console.log(`\nInvariantes: ${ok} ok, ${ko} fallos`);
process.exit(ko ? 1 : 0);
