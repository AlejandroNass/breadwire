'use strict';

/* Run: node tests/rows.test.js
 *
 * La placa tiene 63 columnas y una matriz de 10 filas. Cuando el circuito
 * pide más integrados de los que caben en una fila, la placa crece hacia
 * abajo en MATRICES (bandas) en vez de dibujar integrados fuera del
 * tablero. Eso es lo que hace que una función de 4 variables (11
 * integrados) se pueda montar entera.
 *
 * Aquí se comprueba que:
 *   1. el número de bandas es el que toca;
 *   2. ninguna pata cae fuera de la placa (columna 1..63, banda < bands);
 *   3. `labToBoard()` conserva la banda de cada integrado;
 *   4. `addChip()` no deja que un DIP-24 se salga por la derecha.
 */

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

/* Un circuito de N AND de dos entradas: cada 7408 lleva 4, así que
   N=40 pide 10 integrados y dos matrices. */
function andNetlist(n) {
  const gates = [];
  for (let i = 0; i < n; i++) {
    gates.push({ id: 'g' + (i + 1), type: 'and', ins: ['A', 'B'], out: 'n' + (i + 1) });
  }
  return {
    vars: ['A', 'B'],
    inputs: [{ name: 'A', net: 'A' }, { name: 'B', net: 'B' }],
    gates,
    outputs: gates.map(g => ({ name: 'Y' + g.id, net: g.out }))
  };
}

async function run() {
  const B = await import(mod('board.js'));
  const L = await import(mod('lab/engine.js'));

  test('board: una fila admite 7 DIP-14 y la octava pasa a otra matriz', () => {
    assert.equal(B.PER_BAND, 7, 'la cuenta de siempre: 7 integrados por matriz');
    assert.equal(B.bandsFor(7), 1);
    assert.equal(B.bandsFor(8), 2);
    assert.equal(B.bandsFor(14), 2);
    assert.equal(B.bandsFor(15), 3);
  });

  test('board: 10 integrados se reparten en 2 matrices y no se sale ninguno', () => {
    const board = B.buildBoard(andNetlist(40));
    assert.equal(board.chips.length, 10, 'cuarenta AND son diez 7408');
    assert.equal(board.bands, 2, 'diez integrados piden dos matrices');
    assert.equal(board.overflow, false);

    for (const c of board.chips) {
      assert.ok(c.band >= 0 && c.band < board.bands, `${c.id}: banda ${c.band}`);
      for (let p = 1; p <= 14; p++) {
        const h = B.pinHole(c, p);
        assert.ok(h.col >= 1 && h.col <= B.BOARD.cols, `${c.id}: pata ${p} en la columna ${h.col}`);
        assert.ok(h.row === 'e' || h.row === 'f', `${c.id}: pata ${p} en la fila ${h.row}`);
      }
    }
    const bands = new Set(board.chips.map(c => c.band));
    assert.deepEqual([...bands].sort(), [0, 1], 'las dos matrices se usan');
  });

  test('board: el tamaño del lienzo crece una banda por cada matriz', () => {
    const uno = B.boardSize(1);
    const dos = B.boardSize(2);
    assert.equal(dos.w, uno.w, 'la placa no se ensancha');
    assert.equal(dos.h - uno.h, B.bandOffset(), 'crece justo una banda');
  });

  test('labToBoard: la banda del montaje llega a la vista', () => {
    const board = B.buildBoard(andNetlist(40));
    const lab = L.labFromBoard(board);
    L.settle(lab);
    const vista = L.labToBoard(lab, new Map());
    assert.equal(vista.bands, 2, 'la vista ve dos matrices');
    assert.equal(vista.chips.length, 10);
    for (const c of vista.chips) assert.ok(c.band === 0 || c.band === 1, `${c.id}: banda ${c.band}`);
  });

  test('addChip: un DIP-24 no se sale por la derecha', () => {
    const lab = L.createLab();
    const chip = L.addChip(lab, '74181', 60, true, 0);
    assert.ok(chip.col + 12 - 1 <= B.BOARD.cols,
      `el 74181 cabe: columna ${chip.col} + 12 patas = ${chip.col + 12}`);
  });

  test('labToBoard: el overflow sólo avisa cuando de verdad no cabe', () => {
    const lab = L.createLab();
    for (let i = 0; i < 7; i++) L.addChip(lab, '7400', 2 + i * 8, true, 0);
    let vista = L.labToBoard(lab, new Map());
    assert.equal(vista.overflow, false, 'siete caben');
    L.addChip(lab, '7400', 2, true, 1);
    vista = L.labToBoard(lab, new Map());
    assert.equal(vista.bands, 2);
    assert.equal(vista.overflow, false, 'dos matrices todavía se leen');
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(e => { console.error(e); process.exitCode = 1; });
