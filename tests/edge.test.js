'use strict';

/* ============================================================
   Los casos límite del traductor
   ------------------------------------------------------------
   Plan de verificación · V2.10. Un traductor se rompe por los bordes, no por
   el centro: el circuito bonito de tres piezas siempre funciona. Aquí se
   prueban los siete bordes que pide la ficha:

     0 piezas · 1 pieza · 100 piezas · sólo cables · sin tierra ·
     2 placas · pieza girada

   Para cada uno, lo que se exige **no** es que salga un montaje perfecto —a
   veces no hay montaje posible—, sino que el traductor:

     · **no se cuelgue** (cada caso tiene su tope de tiempo),
     · **no lance** una excepción,
     · y **diga algo**: o un montaje que `verify()` acepta, o un error con
       texto. Lo que no vale es un resultado vacío sin explicación.

   Es la diferencia entre «no se pudo» y «no se sabe qué pasó».
   ============================================================ */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

global.window = global;
const src = fs.readFileSync(path.join(__dirname, '..', 'translator.js'), 'utf8');
/* `vm.Script` con `filename` en vez de `eval`: el código es el mismo y se
   ejecuta igual, pero V8 sabe a qué fichero pertenece y `cover-lines` puede
   contar estas líneas. Con `eval` la cobertura de translator.js salía a cero
   desde las suites y sólo la veían las sondas. */
new vm.Script(src, { filename: path.join(__dirname, '..', 'translator.js') }).runInThisContext();

/* ---------- el tablero ---------- */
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

let ok = 0, ko = 0;
const check = (nombre, cond, extra) => {
  if (cond) { ok++; console.log('ok  - ' + nombre); }
  else { ko++; console.log('FALLO - ' + nombre + (extra ? '\n        ' + extra : '')); }
};

/* Un caso límite: se traduce con tope de tiempo y se exige que diga algo. */
function limite(nombre, netlist, opts = {}, board = makeBoard(30, true)) {
  const t0 = Date.now();
  let tr = null, error = null;
  try {
    tr = global.translateCircuit(netlist, board, opts);
  } catch (e) {
    error = e;
  }
  const ms = Date.now() - t0;

  check(`${nombre}: no lanza`, !error, error && String(error.message).slice(0, 120));
  check(`${nombre}: no se cuelga`, ms < 8000, `${ms} ms`);

  if (error) return { tr, ms };

  const errores = (tr && tr.verify && tr.verify.errors) || [];
  const colocadas = (tr && tr.placements || []).length;
  const diceAlgo = colocadas > 0 || errores.length > 0 || !!(tr && tr.error) ||
    !!((tr && tr.problems) || []).length;
  check(`${nombre}: dice algo (montaje o error)`, diceAlgo,
    `sin colocaciones y sin errores (${ms} ms)`);
  return { tr, ms, errores, colocadas };
}

/* ---------- 1 · 0 piezas ---------- */
{
  const r = limite('0 piezas', { components: [], nets: {} });
  check('0 piezas: no inventa colocaciones', !r.tr || (r.tr.placements || []).length === 0);
}

/* ---------- 2 · 1 pieza ---------- */
{
  const r = limite('1 pieza', {
    components: [{ ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } }],
    nets: { N1: ['BT1.+'], N2: ['BT1.-'] }
  });
  check('1 pieza: se coloca', (r.colocadas || 0) >= 1, `colocadas ${r.colocadas}`);
}

/* ---------- 2 bis · la placa mínima: el recorrido en L de último recurso ----------
   Con dos columnas no hay sitio para rodear: el A* no encuentra camino y el
   traductor cae al recorrido en L, que es la red de seguridad del router.
   Sin este caso, ese camino no lo pisaba nadie y podía estar roto sin que
   ninguna prueba lo dijera. Lo que se exige no es que quepa —no cabe—, sino
   que lo diga: o coloca con problemas contados, o devuelve el error. */
{
  const board = makeBoard(2, true);
  const r = limite('placa de 2 columnas', {
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } },
      { ref: 'R1', type: 'resistor', pins: { 0: 'N1', 1: 'N3' } },
      { ref: 'L1', type: 'led', pins: { 0: 'N3', 1: 'N2' } }
    ],
    nets: { N1: ['BT1.+', 'R1.0'], N2: ['BT1.-', 'L1.1'], N3: ['R1.1', 'L1.0'] }
  }, {}, board);
  check('placa de 2 columnas: dice lo que pasa', !!r.tr, r.tr ? 'ok' : 'sin resultado');
}

/* ---------- 3 · 100 piezas ---------- */
{
  const comps = [];
  const nets = {};
  const n = 100;
  for (let i = 0; i < n; i++) {
    comps.push({ ref: 'R' + i, type: 'resistor', pins: { '1': 'N' + i, '2': 'N' + (i + 1) } });
    nets['N' + i] = ['R' + i + '.1'];
    if (i > 0) nets['N' + i].push('R' + (i - 1) + '.2');
  }
  nets['N' + n] = ['R' + (n - 1) + '.2'];
  const r = limite('100 piezas', { components: comps, nets });
  /* Con 30 columnas no caben 100 resistencias de 4 agujeros: lo que se exige
     es que lo diga, no que las meta. */
  check('100 piezas: o las coloca o lo dice',
    (r.colocadas || 0) === 100 || (r.errores || []).length > 0,
    `colocadas ${r.colocadas}, errores ${(r.errores || []).length}`);
}

/* ---------- 4 · sólo cables ---------- */
{
  const r = limite('sólo cables', {
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N1' } }
    ],
    nets: { N1: ['BT1.+', 'BT1.-'] }
  });
  /* Una pila cortocircuitada consigo misma: no es un montaje, es un error. */
  check('sólo cables: no se inventa un montaje válido',
    (r.errores || []).length > 0 || (r.colocadas || 0) === 0,
    'dio por bueno un corto');
}

/* ---------- 5 · sin tierra ---------- */
{
  const r = limite('sin tierra', {
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } }
    ],
    nets: { N1: ['BT1.+', 'R1.1'], N2: ['BT1.-', 'R1.2'] }
  });
  check('sin tierra: se monta igual', (r.colocadas || 0) >= 2, `colocadas ${r.colocadas}`);
}

/* ---------- 6 · 2 placas ---------- */
{
  /* `boardOf` dice a qué placa cae cada columna: la mitad izquierda en la 0,
     la derecha en la 1. El ruteo tiene que saber que cruzar de placa no es un
     cable normal. */
  const boardOf = (x) => (x <= 15 ? 0 : 1);
  const r = limite('2 placas', {
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } }
    ],
    nets: { N1: ['BT1.+', 'R1.1'], N2: ['BT1.-', 'R1.2'] }
  }, { boardOf }, makeBoard(30, true));
  check('2 placas: no lanza y dice algo', !!(r.tr && (r.colocadas > 0 || (r.errores || []).length)));
}

/* ---------- 7 · pieza girada ---------- */
{
  /* El formato del proyecto (`formato/proyecto.schema.json`) **no** admite
     pedir la orientación de una pieza: la elige el traductor. Así que lo que
     se comprueba es eso —que la elija, que sea una de las dos, y que las dos
     se usen cuando el circuito las pide—, no una orientación pedida que el
     formato no sabe expresar. */
  const r = limite('pieza girada', {
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'D1', type: 'led', pins: { A: 'N1', K: 'N2' } },
      { ref: 'C1', type: 'capacitor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'R2', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'R3', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } }
    ],
    nets: { N1: ['BT1.+', 'R1.1', 'D1.A', 'C1.1', 'R2.1', 'R3.1'], N2: ['BT1.-', 'R1.2', 'D1.K', 'C1.2', 'R2.2', 'R3.2'] }
  });
  const puestas = (r.tr && r.tr.placements) || [];
  const orientaciones = new Set(puestas.map(p => p.orientation).filter(Boolean));
  /* El traductor usa **tres** valores —`horizontal`, `vertical` y
     `vertical-to-rail` (el LED que se monta de pie contra un riel)— y a la
     pila no le pone ninguno, porque va sobre los rieles. La prueba recoge el
     vocabulario tal como es: pedirle dos valores era pedirle una simplificación
     que el montaje real no tiene. */
  const VALIDAS = ['horizontal', 'vertical', 'vertical-to-rail'];
  const conOrientacion = puestas.filter(p => !['battery', 'vsource', 'isource'].includes(p.type));
  check('pieza girada: cada pieza lleva una orientación conocida',
    conOrientacion.length > 0 && conOrientacion.every(p => VALIDAS.includes(p.orientation)),
    puestas.map(p => p.ref + ':' + p.orientation).join(' '));
  check('pieza girada: se usa más de una orientación',
    orientaciones.size >= 2, `sólo «${[...orientaciones].join(', ')}»`);
}

console.log(`\nCasos límite: ${ok} ok, ${ko} fallos`);
process.exit(ko ? 1 : 0);
