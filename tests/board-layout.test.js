'use strict';

// Run: node tests/board-layout.test.js
//
// Comprueba el reparto de las tiras de piezas (interruptores a la
// izquierda, LED a la derecha) sobre la placa.
//
// Lo que se protege aquí es una cosa muy concreta: que la tira NUNCA se
// salga del lienzo. Antes se apilaba a paso fijo de 44 y a partir de la
// sexta pieza las últimas quedaban por debajo del dibujo: no se veían ni
// se podían pulsar. Con el banco de ocho eso pasaba siempre.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', name)).href;

let passed = 0;
let failed = 0;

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

async function run() {
  const B = await import(mod('board.js'));
  const L = await import(mod('lab/engine.js'));

  const ALTO = B.boardSize(1).h;          /* la placa de una matriz */

  /* Ninguna caja se come a la siguiente y ninguna se sale por abajo. */
  const sinSolapes = (slots, alto) => {
    for (let i = 1; i < slots.length; i++) {
      const hueco = slots[i].y - slots[i - 1].y;
      assert.ok(hueco >= slots[i].h - 0.001,
        `las piezas ${i} y ${i + 1} se solapan (hueco ${hueco.toFixed(1)}, caja ${slots[i].h.toFixed(1)})`);
    }
    const fondo = B.stripBottom(slots.length, alto);
    assert.ok(fondo <= alto + 0.001 || slots.length > 8,
      `la tira se sale del lienzo (fondo ${fondo.toFixed(1)} > ${alto})`);
  };

  /* ---------- 1 · el reparto ---------- */
  test('con tres piezas el reparto es el de siempre (46, 90, 134)', () => {
    const s = B.stripSlots(3, ALTO);
    assert.deepEqual(s.map(x => x.y), [46, 90, 134]);
    assert.equal(s[0].h, 34);
  });

  test('sin piezas no hay posiciones', () => {
    assert.deepEqual(B.stripSlots(0, ALTO), []);
  });

  test('ocho piezas caben en la placa sin solaparse', () => {
    const s = B.stripSlots(8, ALTO);
    assert.equal(s.length, 8);
    sinSolapes(s, ALTO);
    assert.ok(s[7].y + s[7].h / 2 <= ALTO,
      `la octava pieza se sale por abajo (${(s[7].y + s[7].h / 2).toFixed(1)} > ${ALTO})`);
    /* El paso se aprieta, que es lo que hace que quepan. */
    assert.ok(s[1].y - s[0].y < 44, 'el paso no se ha apretado');
  });

  test('dieciséis piezas no se solapan y el lienzo crece de alto', () => {
    const s = B.stripSlots(16, ALTO);
    assert.equal(s.length, 16);
    for (let i = 1; i < s.length; i++) {
      assert.ok(s[i].y - s[i - 1].y >= s[i].h - 0.001, 'dos piezas se solapan');
    }
    assert.ok(B.stripBottom(16, ALTO) > ALTO,
      'con dieciséis la tira pasa de la placa y el lienzo tiene que crecer');
  });

  test('el paso nunca baja de 28: por debajo la caja no se lee', () => {
    for (const n of [2, 5, 8, 9, 12, 20, 40]) {
      const s = B.stripSlots(n, ALTO);
      for (let i = 1; i < s.length; i++) {
        assert.ok(s[i].y - s[i - 1].y >= 27.9, `con ${n} piezas el paso es ${s[i].y - s[i - 1].y}`);
      }
    }
  });

  /* ---------- 2 · el modelo pone la tira en su sitio ---------- */
  test('un banco de ocho interruptores llega a la placa repartido', () => {
    const lab = L.createLab();
    for (let i = 0; i < 8; i++) L.addSwitch(lab);
    for (let i = 0; i < 8; i++) L.addLed(lab);
    const board = L.labToBoard(lab, new Map());
    assert.equal(board.switches.length, 8);
    assert.equal(board.leds.length, 8);
    const ys = board.switches.map(s => s.y);
    assert.equal(new Set(ys).size, 8, 'dos interruptores en la misma altura');
    for (let i = 1; i < ys.length; i++) assert.ok(ys[i] > ys[i - 1], 'la tira no baja');
    assert.ok(board.switches[7].y + board.switches[7].h / 2 <= ALTO, 'el octavo se sale');
    const yl = board.leds.map(l => l.y);
    assert.equal(new Set(yl).size, 8, 'dos LED en la misma altura');
  });

  test('el banco no inventa integrados ni cables', () => {
    const lab = L.createLab();
    L.addChip(lab, '7400', 3);
    for (let i = 0; i < 8; i++) L.addSwitch(lab);
    const board = L.labToBoard(lab, new Map());
    assert.equal(board.chips.length, 1);
    assert.equal(board.wires.length, 0);
  });

  test('el montaje traducido también reparte su tira', () => {
    /* Dos entradas y una salida: dos interruptores y un LED. */
    const board = B.buildBoard({
      vars: ['A', 'B'],
      inputs: [{ name: 'A', net: 'A' }, { name: 'B', net: 'B' }],
      gates: [{ type: 'and2', ins: ['A', 'B'], out: 'n1' }],
      outputs: [{ name: 'Y', net: 'n1' }]
    });
    assert.equal(board.switches.length, 2);
    assert.equal(board.leds.length, 1);
    assert.equal(board.switches[0].y, 46);
    assert.ok(board.switches[1].y > board.switches[0].y);
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(e => { console.error(e); process.exitCode = 1; });
