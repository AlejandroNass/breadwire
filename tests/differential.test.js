'use strict';

/* ============================================================
   V2.09 · El diferencial: el traductor real contra uno tonto
   ------------------------------------------------------------
   Plan de verificación §5.2. No basta con que el traductor real pase sus
   propias pruebas: eso sólo demuestra que hace lo que él mismo espera. Aquí
   se construye un SEGUNDO traductor, lento y sin optimizar, que coloca cada
   pieza en su carril y tiende un cable por red, y se contrastan los dos en
   500 esquemas generados con semilla.

   Qué se exige, en este orden:
     1. El bruto monta: su resultado pasa `verify()` y el comprobador físico
        independiente (`tests/helpers/physical-check.js`). Si el oráculo no
        monta, no contrasta nada.
     2. El real monta: `verify()` y el comprobador físico, en los 500.
     3. El real no falla donde el bruto monta.
     4. El real no usa MÁS cables que el bruto (el objetivo que promete la
        aplicación: «el montaje más fácil», menos cables).
     5. El real no es peor en la cifra de facilidad (`WIREBOARD_EASE.easeOf`),
        salvo en los dos casos declarados abajo, con su tope medido. La
        diferencia de esos dos no es de validez: el real usa 4 cables frente a
        6, pero su cable se rutea por la rejilla y el del bruto se mide en
        línea recta; la cifra de facilidad cobra la longitud ruteada. Se
        declaran, no se esconden.

   Límites del bruto, dichos: 2–5 piezas, placa de 30 columnas, sin rieles en
   la tanda principal (50 casos con rieles aparte), sin DIP ni micro, y formas
   de pata simples. No es un traductor de producción: es un oráculo que
   demuestra que existe un montaje válido y da una cota. Lo que no cubre se
   dice aquí y no se finge.

   La alarma se prueba al revés: se estropea una traducción real (una pata al
   agujero de otra red, un cable menos) y los dos comprobadores tienen que
   verlo. Un comprobador que nunca dice «no» no comprueba nada.
   ============================================================ */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { physicalCheck } = require('./helpers/physical-check');

/* ---------- cargar translator.js (script clásico) ---------- */
global.window = global;
const src = fs.readFileSync(path.join(__dirname, '..', 'translator.js'), 'utf8');
/* `vm.Script` con `filename` en vez de `eval`: el código es el mismo y se
   ejecuta igual, pero V8 sabe a qué fichero pertenece y `cover-lines` puede
   contar estas líneas. Con `eval` la cobertura de translator.js salía a cero
   desde las suites y sólo la veían las sondas. */
new vm.Script(src, { filename: path.join(__dirname, '..', 'translator.js') }).runInThisContext();

/* ---------- el tablero, igual que protoboard.html ---------- */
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

/* ---------- generador con semilla: un fallo se puede reproducir ---------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* FNV-1a de 32 bits: identifica un esquema sin depender de su índice. */
function fnv(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const TIPOS = [
  { type: 'resistor', pins: ['1', '2'] },
  { type: 'led', pins: ['A', 'K'] },
  { type: 'diode', pins: ['A', 'K'] },
  { type: 'capacitor', pins: ['1', '2'] },
  { type: 'npn', pins: ['B', 'C', 'E'] }
];

function genNetlist(rng) {
  for (let intento = 0; intento < 200; intento++) {
    const n = 2 + Math.floor(rng() * 4); /* 2..5 piezas */
    const comps = [{ ref: 'BT1', type: 'battery', pins: { '+': '', '-': '' } }];
    for (let i = 1; i < n; i++) {
      const t = TIPOS[Math.floor(rng() * TIPOS.length)];
      const pins = {};
      t.pins.forEach(p => { pins[p] = ''; });
      comps.push({ ref: String.fromCharCode(65 + i) + i, type: t.type, pins });
    }
    const nNets = 2 + Math.floor(rng() * 3);
    const netIds = Array.from({ length: nNets }, (_, i) => 'N' + (i + 1));
    const asignacion = [];
    comps.forEach(c => Object.keys(c.pins).forEach(p => asignacion.push({ c, p })));
    if (asignacion.length < nNets * 2) continue;
    asignacion.forEach(a => { a.net = netIds[Math.floor(rng() * nNets)]; });
    const cuenta = {};
    netIds.forEach(id => { cuenta[id] = 0; });
    asignacion.forEach(a => { cuenta[a.net]++; });
    let mal = false;
    for (const id of netIds) {
      while (cuenta[id] < 2) {
        const donante = netIds.find(k => k !== id && cuenta[k] >= 3);
        if (!donante) { mal = true; break; }
        const cand = asignacion.filter(a => a.net === donante);
        const pick = cand[Math.floor(rng() * cand.length)];
        pick.net = id; cuenta[donante]--; cuenta[id]++;
      }
      if (mal) break;
    }
    if (mal) continue;
    /* Ninguna pieza con todas sus patas en la misma red: sería un corto. */
    let corto = false;
    comps.forEach(c => {
      const pins = Object.keys(c.pins);
      if (pins.length > 1 &&
          new Set(pins.map(p => asignacion.find(a => a.c === c && a.p === p).net)).size === 1) corto = true;
    });
    if (corto) continue;
    const nets = {};
    netIds.forEach(id => { nets[id] = []; });
    asignacion.forEach(a => { a.c.pins[a.p] = a.net; nets[a.net].push(a.c.ref + '.' + a.p); });
    netIds.forEach(id => { if (!nets[id].length) delete nets[id]; });
    return { components: comps, nets };
  }
  throw new Error('el generador no encontró un esquema válido');
}

/* ---------- el segundo traductor: lento, tonto y válido ---------- */
/* Formas simples y físicas: las pasivas en fila con su paso; el transistor en
   tres columnas; el DIP (no se genera aquí) en dos filas. Cada pata cae en una
   columna distinta, así que ninguna tira lleva dos redes. */
function pinOffsets(type, n) {
  const paso = { battery: 4, resistor: 4, led: 1, diode: 1, capacitor: 3, npn: 1 }[type] || 1;
  if (n === 3) return [[0, 'a'], [1, 'a'], [2, 'a']];
  if (n > 4) {
    const half = n / 2;
    return Array.from({ length: n }, (_, i) => i < half ? [i, 'j'] : [i - half, 'e']);
  }
  return Array.from({ length: n }, (_, i) => [i * paso, 'a']);
}

function bruteForce(netlist, board) {
  const placements = [], jumpers = [];
  const usados = new Set();
  let base = 1;
  for (const c of netlist.components) {
    const nombres = Object.keys(c.pins);
    const offs = pinOffsets(c.type, nombres.length);
    const ancho = Math.max(...offs.map(o => o[0]));
    if (base + ancho > board.cols) return { placements: [], jumpers: [], problems: ['no cabe'] };
    const pins = {};
    nombres.forEach((pn, i) => {
      const [dc, row] = offs[i];
      const col = base + dc;
      const h = board.holeById(`${col}${row}`);
      if (!h) throw new Error('hueco inexistente ' + col + row);
      pins[pn] = { id: h.id, x: h.x, y: h.y, node: h.node, col: h.col, row: h.row, net: c.pins[pn] };
      usados.add(h.id);
    });
    placements.push({ ref: c.ref, type: c.type, orientation: 'dumb', pins });
    base += ancho + 2;
  }
  /* Un hueco libre por nodo para cada extremo de cable: el cable no se clava
     en el mismo agujero que la pata (el comprobador lo vería como dos cosas). */
  const libres = new Map();
  const tomarLibre = node => {
    if (!libres.has(node)) libres.set(node, (board.nodes.get(node) || { holes: [] }).holes.slice());
    const lista = libres.get(node);
    while (lista.length) {
      const h = lista.shift();
      if (!usados.has(h.id)) { usados.add(h.id); return h; }
    }
    return null;
  };
  for (const net of Object.keys(netlist.nets)) {
    const byNode = new Map();
    for (const pr of netlist.nets[net] || []) {
      const dot = pr.lastIndexOf('.');
      const pl = placements.find(p => p.ref === pr.slice(0, dot));
      const h = pl && pl.pins[pr.slice(dot + 1)];
      if (h && !byNode.has(h.node)) byNode.set(h.node, h);
    }
    const reps = [...byNode.values()];
    for (let i = 1; i < reps.length; i++) {
      const a = tomarLibre(reps[i - 1].node), b = tomarLibre(reps[i].node);
      if (!a || !b) return { placements, jumpers, problems: ['sin hueco libre para el cable'] };
      const len = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      jumpers.push({ net, a: { node: a.node, hole: a }, b: { node: b.node, hole: b }, length: len,
        path: [{ x: a.x, y: a.y }, { x: b.x, y: b.y }] });
    }
  }
  return {
    placements, jumpers, problems: [],
    totalLength: jumpers.reduce((s, j) => s + j.length, 0)
  };
}

/* ---------- los dos casos declarados, medidos el 31 oct ----------
   El real usa 4 cables y el bruto 6; la cifra de facilidad del real es mayor
   porque su longitud es la del cable ruteado y la del bruto la distancia en
   línea recta. No es un fallo de validez. Si aparece otro, la prueba se pone
   en rojo; si uno de estos deja de ser peor, también (la tabla mentiría). */
const EXCEPCIONES = new Map([
  [1736917593, { delta: 2, motivo: '4 cables frente a 6; longitud ruteada frente a línea recta' }],
  /* Era 27 y el 3 nov, al reservar el traductor el cuerpo de cada pieza
     (V8.14), este caso se colocó mejor: 13. Se apunta el número de hoy y no
     se borra la fila, porque sigue siendo peor que el bruto y la tabla tiene
     que decirlo. */
  [1282698196, { delta: 13, motivo: '4 cables frente a 6; un cable largo ruteado' }]
]);
const vistas = new Set();

/* ---------- banco ---------- */
let ok = 0, ko = 0, mejor = 0, igual = 0;
const fallos = [];
const check = (nombre, cond, extra) => {
  if (cond) { ok++; return true; }
  ko++;
  fallos.push(nombre + (extra ? ' · ' + extra : ''));
  return false;
};

function contraste(netlist, board, etiqueta, conFacilidad) {
  const real = global.translateCircuit(netlist, board, {});
  const bruto = bruteForce(netlist, board);
  const hash = fnv(JSON.stringify(netlist));

  /* 1 · el oráculo monta de verdad */
  const pcBruto = physicalCheck(netlist, board, bruto);
  const vBruto = global.verifyTranslation(netlist, bruto);
  check(etiqueta + ': el bruto monta y pasa el comprobador físico', pcBruto.ok && vBruto.ok,
    [...pcBruto.errors, ...(vBruto.errors || [])].slice(0, 3).join(' · '));

  /* 2 · el real monta y el comprobador independiente lo confirma */
  const pcReal = physicalCheck(netlist, board, real);
  check(etiqueta + ': el real no deja problemas', !(real.problems || []).length,
    (real.problems || []).slice(0, 2).join(' · '));
  check(etiqueta + ': el real pasa verify()', !!(real.verify && real.verify.ok),
    ((real.verify && real.verify.errors) || []).slice(0, 3).join(' · '));
  check(etiqueta + ': el real pasa el comprobador físico', pcReal.ok, pcReal.errors.slice(0, 3).join(' · '));

  /* 3 · acuerdo: si el bruto monta, el real no puede decir que no */
  check(etiqueta + ': el real no falla donde el bruto monta',
    !bruto.problems.length || !!real.problems.length, 'el bruto no montó');

  if (real.problems && real.problems.length) return;

  /* 4 · el objetivo que promete la app: no más cables */
  check(etiqueta + ': el real no usa más cables que el bruto',
    real.jumpers.length <= bruto.jumpers.length,
    real.jumpers.length + ' > ' + bruto.jumpers.length);

  /* 5 · la cifra de facilidad, con las excepciones declaradas */
  if (!conFacilidad) return;
  const er = global.WIREBOARD_EASE.easeOf(real);
  const eb = global.WIREBOARD_EASE.easeOf(bruto);
  if (er.cost <= eb.cost + 1e-9) {
    if (er.cost < eb.cost - 1e-9) mejor++; else igual++;
    return;
  }
  const delta = +(er.cost - eb.cost).toFixed(3);
  const exc = EXCEPCIONES.get(hash);
  if (!exc) {
    check(etiqueta + ': el real no es peor que el bruto', false,
      'delta ' + delta + ' · hash ' + hash + ' · ' + JSON.stringify(netlist));
    return;
  }
  vistas.add(hash);
  check(etiqueta + ': la excepción declarada no crece', delta <= exc.delta + 1e-9,
    'delta ' + delta + ' > tope ' + exc.delta);
  check(etiqueta + ': la excepción sigue siendo la misma', exc.delta === delta,
    'el tope declarado es ' + exc.delta + ' y hoy es ' + delta);
}

/* ---------- A · 500 esquemas en placa lisa ---------- */
{
  const rng = mulberry32(20261031);
  for (let i = 0; i < 500; i++) {
    const nl = genNetlist(rng);
    contraste(nl, makeBoard(30), 'placa lisa #' + i, true);
    if ((i + 1) % 100 === 0) console.log(`  ${i + 1}/500 · ${ok} ok · ${ko} fallo(s)`);
  }
}

/* ---------- B · 50 esquemas con rieles (el real puede usarlos) ---------- */
{
  const rng = mulberry32(777001);
  for (let i = 0; i < 50; i++) {
    const nl = genNetlist(rng);
    /* Con rieles no se compara la cifra de facilidad: el real usa el riel como
       bus y su cable ruteado es más largo que la línea recta del bruto. La
       validez y el número de cables sí se exigen. */
    contraste(nl, makeBoard(30, true), 'con rieles #' + i, false);
  }
  console.log(`  con rieles: 50/50 · ${ok} ok · ${ko} fallo(s)`);
}

/* ---------- C · la alarma: un comprobador que nunca dice «no» no vale ---------- */
{
  let nl = null, board = makeBoard(30), real = null;
  for (let semilla = 1; semilla < 500 && !nl; semilla++) {
    const candidato = genNetlist(mulberry32(semilla));
    const r = global.translateCircuit(candidato, board, {});
    if (!r.problems.length && r.jumpers.length > 0 && r.placements.length >= 2) {
      nl = candidato; real = r;
    }
  }
  check('alarma: hay un esquema con cable para estropear', !!nl, 'ninguna semilla dio cables');
  if (nl) {
    check('alarma: la traducción de partida es válida', physicalCheck(nl, board, real).ok,
      physicalCheck(nl, board, real).errors.join(' · '));

    /* Se mueve una pata al agujero de una pata de OTRA red. */
    let movida = false;
    for (const victima of real.placements) {
      for (const [pn, h] of Object.entries(victima.pins)) {
        if (!h || !h.node) continue;
        const otra = real.placements.find(p => p !== victima &&
          Object.values(p.pins).some(x => x && x.node && x.net && x.net !== h.net));
        if (!otra) continue;
        const pinOtra = Object.values(otra.pins).find(x => x && x.node && x.net !== h.net);
        victima.pins[pn] = Object.assign({}, pinOtra);
        const pc = physicalCheck(nl, board, real);
        const v = global.verifyTranslation(nl, real, real.netRails);
        check('alarma: el comprobador físico ve la pata movida', !pc.ok, 'no la vio');
        check('alarma: verify() también la ve', !v.ok, 'no la vio');
        movida = true;
        break;
      }
      if (movida) break;
    }
    check('alarma: hay dos patas de redes distintas que mover', movida, 'no las hubo');

    /* Y un cable menos: la red se queda partida. */
    const real2 = global.translateCircuit(nl, board, {});
    real2.jumpers.pop();
    const pc = physicalCheck(nl, board, real2);
    const v = global.verifyTranslation(nl, real2, real2.netRails);
    check('alarma: el comprobador físico ve la red partida', !pc.ok, 'no la vio');
    check('alarma: verify() también ve la red partida', !v.ok, 'no la vio');
  }
}

/* ---------- las excepciones declaradas tienen que seguir existiendo ---------- */
for (const [hash, exc] of EXCEPCIONES) {
  check('la excepción ' + hash + ' sigue apareciendo (si no, sobra la fila)', vistas.has(hash),
    exc.motivo);
}

console.log(`\nDiferencial: ${ok} ok, ${ko} fallo(s) · real mejor en ${mejor} · igual en ${igual}`);
if (fallos.length) {
  console.log('\nFallos:');
  fallos.slice(0, 20).forEach(f => console.log('  · ' + f));
}
/* `tools/test.js` cuenta las suites por esta línea; sin ella la suite sale
   en verde pero suma 0 comprobaciones al total. */
console.log(`Resultado: ${ok} ok, ${ko} fallidos`);
process.exit(ko ? 1 : 0);
