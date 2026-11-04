'use strict';

/* ============================================================
   Determinismo: el mismo esquema da siempre el mismo montaje
   ------------------------------------------------------------
   Plan de verificación · V2.11. Un traductor que a veces monta de una manera
   y a veces de otra no se puede ni probar ni depurar: el fallo que ves no
   vuelve a salir. Y peor: la vista 2D y el 3D leen el mismo resultado, así
   que un montaje distinto en cada carga es una pieza que se mueve sola.

   Aquí se comprueba en **100 esquemas × 2 ejecuciones**:

     · la segunda ejecución da **byte a byte** lo mismo que la primera;
     · y también la da **después de traducir otro circuito en medio** — que
       es donde aparecen las fugas de estado entre llamadas.

   Los 100 esquemas se generan con un **generador con semilla**: si un día
   falla el caso 37, se puede volver a él. Un generador aleatorio de verdad
   daría un fallo que no se repite, que es justo lo que no sirve.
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
function makeBoard(cols = 30, rails = true) {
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

/* ---------- 100 esquemas, con semilla ---------- */

/* Un `mulberry32`: pequeño, reproducible y sin dependencias. */
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TIPOS = [
  { type: 'resistor', pins: ['1', '2'] },
  { type: 'led', pins: ['A', 'K'] },
  { type: 'diode', pins: ['A', 'K'] },
  { type: 'capacitor', pins: ['1', '2'] },
  { type: 'switch', pins: ['1', '2'] }
];

function generar(semilla) {
  const r = azar(semilla);
  const n = 2 + Math.floor(r() * 6);            // de 2 a 7 piezas de dos patas
  const components = [{ ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } }];
  const nets = { V: ['BT1.+'], G: ['BT1.-'] };
  let anterior = 'V';
  for (let i = 0; i < n; i++) {
    const t = TIPOS[Math.floor(r() * TIPOS.length)];
    const ref = String.fromCharCode(82 + (i % 4)) + (i + 1);   // R1, S2, T3…
    const a = anterior;
    const b = 'N' + (i + 1);
    components.push({ ref, type: t.type, pins: { [t.pins[0]]: a, [t.pins[1]]: b } });
    (nets[a] = nets[a] || []).push(ref + '.' + t.pins[0]);
    nets[b] = [ref + '.' + t.pins[1]];
    anterior = b;
  }
  nets[anterior].push('BT1.-');                 // se cierra el lazo
  nets.G.push('BT1.-');
  /* La pila tiene que estar en V y en G: se deja como está. */
  return { components, nets };
}

/* Una foto **canónica**: las claves ordenadas, para que el orden de inserción
   de un objeto no se confunda con un cambio de montaje. */
function foto(x) {
  if (x === null || typeof x !== 'object') return JSON.stringify(x);
  if (Array.isArray(x)) return '[' + x.map(foto).join(',') + ']';
  const claves = Object.keys(x).sort();
  return '{' + claves.map(k => JSON.stringify(k) + ':' + foto(x[k])).join(',') + '}';
}

const traducir = (netlist, cols = 30) =>
  global.translateCircuit(netlist, makeBoard(cols, true), {});

/* ---------- el banco ---------- */

let ok = 0, ko = 0;
const fallos = [];
const check = (nombre, cond, extra) => {
  if (cond) ok++;
  else { ko++; fallos.push(nombre + (extra ? ' — ' + extra : '')); }
};

const CASOS = 100;
let conMontaje = 0;
for (let i = 0; i < CASOS; i++) {
  const netlist = generar(1000 + i);

  const a = foto(traducir(netlist));
  const b = foto(traducir(netlist));

  /* Y una tercera después de traducir **otro** circuito en medio: si el
     traductor guarda algo entre llamadas, aquí se ve. */
  traducir(generar(9000 + i));
  const c = foto(traducir(netlist));

  check(`esquema ${i}: dos ejecuciones iguales`, a === b,
    a === b ? '' : 'la segunda salió distinta');
  check(`esquema ${i}: igual después de otro circuito`, a === c,
    a === c ? '' : 'traducir otro circuito en medio cambió el resultado');

  /* Y que el esquema **sirva para algo**: si los 100 salieran vacíos, comparar
     dos vacíos sería un aprobado que no prueba nada. */
  if ((traducir(netlist).placements || []).length > 0) conMontaje++;
}

check('los esquemas generados montan algo (no se comparan vacíos)', conMontaje >= CASOS * 0.8,
  `sólo ${conMontaje} de ${CASOS} tienen colocaciones`);

console.log(`Determinismo: ${CASOS} esquemas × 2 ejecuciones · ${conMontaje} con montaje · ${ok} ok, ${ko} fallos`);
if (fallos.length) for (const f of fallos.slice(0, 8)) console.log('  ' + f);
process.exit(ko ? 1 : 0);
