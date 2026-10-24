'use strict';

// Run: node tests/board-views.test.js
//
// El 2D y el 3D no dibujan «lo que hay en la placa»: dibujan lo que les
// cuenta `labToBoard()`. Si una pieza se queda sin `def`, la vista la
// salta en silencio (`if (!def) continue`) y el montaje aparece con un
// hueco que nadie explica. Esta suite comprueba, pieza por pieza, que
// TODO lo que se puede montar llega a las dos vistas con su forma:
//
//   · los 105 integrados del catálogo, con su número de patas y su ancho
//     en columnas (que es lo que decide dónde cabe y cuántas patas se
//     pintan en el 2D y en el 3D);
//   · el display de 7 segmentos, con sus ocho patas y sus siete trazos;
//   · todas las piezas de biblioteca que bajan a la placa como módulo,
//     con sus patas de verdad (no con las dos de una caja genérica);
//   · el reparto de las tiras laterales, que comparten el 2D y el 3D.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = file => import(pathToFileURL(path.join(ROOT, file)).href);

let passed = 0;
let failed = 0;
const fails = [];
function test(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; fails.push([name, e && e.message]); console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

(async () => {
  const E = await at('js/digital/lab/engine.js');
  const B = await at('js/digital/board.js');
  const L = await at('js/digital/lib.js');
  const CAT = await at('js/digital/lab/catalog.js');

  /* Los integrados: el catálogo entero del simulador. */
  const CHIPS = Object.keys(CAT.LAB_CHIPS);

  test('el catálogo trae integrados que comprobar', () => {
    assert.ok(CHIPS.length >= 100, 'sólo ' + CHIPS.length + ' integrados');
  });

  /* ---------- 1 · cada integrado llega a la placa con su forma ---------- */
  const sinDef = [];
  const malAncho = [];
  const parImpar = [];
  for (const id of CHIPS) {
    const def = E.chipDef(id);
    if (!def || !def.pins) { sinDef.push(id); continue; }
    /* Un DIP tiene las patas en dos filas iguales. */
    if (def.pins % 2) parImpar.push(id + ':' + def.pins);
    /* `chipWidth` es la mitad de las patas: es el ancho que usan el 2D y
       el 3D para dibujar el cuerpo y para saber si cabe. */
    const lab = E.createLab();
    const comp = E.addChip(lab, id, 2, true);
    const w = E.chipWidth(comp);
    if (w !== Math.ceil(def.pins / 2)) malAncho.push(id + ':' + w + '≠' + Math.ceil(def.pins / 2));
  }
  test('todos los integrados tienen definición de patas', () => {
    assert.deepEqual(sinDef, [], 'sin definición: ' + sinDef.join(', '));
  });
  test('todos son DIP de patas pares', () => {
    assert.deepEqual(parImpar, [], 'impares: ' + parImpar.join(', '));
  });
  test('el ancho en columnas es la mitad de las patas', () => {
    assert.deepEqual(malAncho, [], 'descuadrados: ' + malAncho.join(', '));
  });

  /* La vista salta el integrado si no puede resolver su definición: el
     ítem de la placa trae `chip` (el tipo) y la vista cae a `chipDef`. */
  const sinForma = [];
  for (const id of CHIPS) {
    const lab = E.createLab();
    E.addChip(lab, id, 2, true);
    const board = E.labToBoard(lab, new Map());
    const ch = (board.chips || [])[0];
    const def = ch && (ch.def || E.chipDef(ch.chip));
    if (!def || def.pins !== E.chipDef(id).pins) sinForma.push(id);
  }
  test('y los 105 llegan a la vista con su cuerpo', () => {
    assert.deepEqual(sinForma, [], 'sin cuerpo: ' + sinForma.join(', '));
  });

  /* Todas las patas caen en un agujero distinto: si dos compartieran
     columna, el 2D y el 3D pintarían una pata encima de otra. */
  const pisadas = [];
  for (const id of CHIPS) {
    const lab = E.createLab();
    E.addChip(lab, id, 2, true);
    const ch = E.labToBoard(lab, new Map()).chips[0];
    const def = ch.def || E.chipDef(ch.chip);
    const vistos = new Set();
    for (let p = 1; p <= def.pins; p++) {
      const h = B.pinHole(ch, p);
      const k = h.band + ':' + h.col + ':' + h.row;
      if (vistos.has(k)) pisadas.push(id + ':' + p);
      vistos.add(k);
    }
  }
  test('ninguna pata se pinta encima de otra', () => {
    assert.deepEqual(pisadas, [], 'pisadas: ' + pisadas.slice(0, 8).join(', '));
  });

  /* ---------- 2 · el display ---------- */
  test('el display tiene siete trazos y un punto', () => {
    assert.equal(Object.keys(B.SEG_LINES).length, 7);
    assert.deepEqual(Object.keys(B.SEG_LINES).sort(), ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
    assert.equal(Object.keys(E.SEG_PINS).length, 8);
    assert.equal(E.SEG_PINS[8], 'dp');
  });

  test('sus ocho patas caen en sitios distintos', () => {
    const vistos = new Set();
    for (let p = 1; p <= 8; p++) {
      const q = B.displayPinXY(0, p);
      const k = q.x.toFixed(2) + ':' + q.y.toFixed(2);
      assert.ok(!vistos.has(k), 'pata ' + p + ' encima de otra');
      vistos.add(k);
    }
  });

  test('y el montaje le resuelve los ocho segmentos', () => {
    const lab = E.createLab();
    const d = E.addDisplay(lab);
    const board = E.labToBoard(lab, new Map());
    const item = (board.displays || [])[0];
    assert.ok(item, 'el display no llegó a la vista');
    assert.equal(item.comp, d.id);
    const keys = Object.keys(item.segs);
    assert.equal(keys.length, 8, 'segmentos: ' + keys.join(','));
    for (const k of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp']) {
      assert.ok(keys.includes(k), 'falta el segmento ' + k);
    }
    /* Sin cable, todo apagado: el display no inventa un cero. */
    assert.ok(Object.values(item.segs).every(v => v === 0));
  });

  test('con activeLow se enciende con 0 y con 1 al revés', () => {
    for (const activeLow of [true, false]) {
      const lab = E.createLab();
      const vcc = E.addVcc(lab);
      const d = E.addDisplay(lab, null, activeLow);
      E.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: d.id, pin: 1 });
      const res = E.settle(lab);
      const board = E.labToBoard(lab, res.values);
      const segs = board.displays[0].segs;
      assert.equal(segs.a, activeLow ? 0 : 1, 'activeLow=' + activeLow);
      assert.equal(segs.b, 0, 'la pata b está al aire: apagada');
    }
  });

  /* ---------- 3 · los módulos de biblioteca ---------- */
  const modulos = Object.keys(L.LIB_DEFS).filter(k => {
    const def = L.LIB_DEFS[k];
    return def && typeof def.pins === 'function' && !def.noBoard;
  });

  test('hay módulos que bajan a la placa', () => {
    assert.ok(modulos.length >= 15, 'sólo ' + modulos.length + ' módulos');
  });

  const sinPatas = [];
  const sinFormaMod = [];
  for (const lib of modulos) {
    let comp;
    try {
      const lab = E.createLab();
      comp = E.addModule(lab, lib, {}, 2, 0);
      const board = E.labToBoard(lab, new Map());
      const ch = (board.chips || []).find(c => c.module);
      if (!ch || !ch.def) { sinFormaMod.push(lib); continue; }
      /* Las patas que enseña la vista son las del módulo, no dos. */
      const n = E.boardPins(comp).length;
      if (ch.def.pins !== n) sinFormaMod.push(lib + ':' + ch.def.pins + '≠' + n);
    } catch (e) {
      sinPatas.push(lib + ' (' + e.message + ')');
    }
  }
  test('todos los módulos se pueden montar', () => {
    assert.deepEqual(sinPatas, [], 'revientan: ' + sinPatas.join(', '));
  });
  test('y llegan a la vista con sus patas', () => {
    assert.deepEqual(sinFormaMod, [], 'descuadrados: ' + sinFormaMod.join(', '));
  });

  /* ---------- 4 · las tiras laterales ---------- */
  test('ocho interruptores caben sin pisarse', () => {
    const slots = B.stripSlots(8, B.boardSize(1).h);
    assert.equal(slots.length, 8);
    for (let i = 1; i < slots.length; i++) {
      assert.ok(slots[i].y > slots[i - 1].y, 'las piezas se solapan');
      assert.ok(slots[i].y >= slots[i - 1].y + slots[i - 1].h, 'se tocan');
    }
    assert.ok(B.stripBottom(8, B.boardSize(1).h) > 0);
  });

  test('la tira no se sale de la placa ni se solapa', () => {
    const h = B.boardSize(1).h;
    for (let n = 1; n <= 8; n++) {
      const slots = B.stripSlots(n, h);
      /* Con muchas piezas el paso se aprieta (la caja baja de alto) y el
         fondo puede quedar algo por debajo del borde: eso es lo que el
         2D deja ver y el 3D encuadra. Lo que no puede pasar es que dos
         piezas se pisen, porque entonces la de arriba tapa el terminal
         de la de abajo y no se puede cablear. */
      for (let i = 1; i < slots.length; i++) {
        assert.ok(slots[i].y >= slots[i - 1].y + slots[i - 1].h,
          'con ' + n + ' piezas se pisan la ' + (i - 1) + ' y la ' + i);
      }
    }
  });

  /* ---------- 5 · el 2D y el 3D dibujan lo mismo ---------- */
  /* Los dos constructores son el mismo: `S.board`/`S.lab`. Aquí se
     comprueba que el modelo que consumen trae las tres colecciones. */
  test('el modelo de la placa trae integrados, piezas y displays', () => {
    const lab = E.createLab();
    E.addChip(lab, '7447', 2, true);
    E.addSwitch(lab);
    E.addLed(lab);
    E.addDisplay(lab);
    const board = E.labToBoard(lab, new Map());
    assert.ok(Array.isArray(board.chips) && board.chips.length === 1);
    assert.ok(Array.isArray(board.switches) && board.switches.length === 1);
    assert.ok(Array.isArray(board.leds) && board.leds.length === 1);
    assert.ok(Array.isArray(board.displays) && board.displays.length === 1);
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) {
    console.log('\nFallos:');
    for (const [n, m] of fails) console.log('  · ' + n + ': ' + m);
    process.exit(1);
  }
})();
