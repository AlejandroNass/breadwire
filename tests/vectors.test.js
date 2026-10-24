'use strict';

/* Run: node tests/vectors.test.js
 *
 * Los vectores de prueba son el «Test Vector» de Logisim: casos sueltos
 * con lo que se espera de cada salida. Aquí se comprueba que
 *   - la tabla se convierte en vectores y los vectores en tabla,
 *   - el texto se lee y se escribe sin perder filas,
 *   - un circuito correcto los pasa todos,
 *   - y uno al que le falta un término falla justo en las filas que toca.
 */

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const mod = rel => pathToFileURL(path.join(ROOT, 'js', 'digital', rel)).href;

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

(async () => {
  const C = await import(mod('circuit.js'));
  const T = await import(mod('table.js'));
  const V = await import(mod('vectors.js'));

  /* Una tabla de 3 variables con una salida: XOR de A y C. Las filas de
     `makeCells` sólo llevan salidas: las entradas van en el índice. */
  const cells = T.makeCells(3, 1);
  cells.forEach((row, r) => {
    const a = (r >> 2) & 1;
    const c = r & 1;
    row[0] = a ^ c;
  });
  const circuit = C.fromTable(cells, 3, 1, 'sop');

  test('la tabla se convierte en un vector por fila', () => {
    const rows = V.vectorsFromTable(cells, 3, 1);
    assert.equal(rows.length, 8);
    assert.deepEqual(rows[0], { bits: [0, 0, 0], expect: [0] });
    assert.deepEqual(rows[6], { bits: [1, 1, 0], expect: [1] });
  });

  test('los vectores vuelven a ser la misma tabla', () => {
    const rows = V.vectorsFromTable(cells, 3, 1);
    const back = V.tableFromVectors(rows, 3, 1);
    assert.deepEqual(back, cells.map(r => r.slice()));
  });
  test('una tabla incompleta no se acepta como tabla', () => {
    const rows = V.vectorsFromTable(cells, 3, 1).slice(0, 5);
    assert.equal(V.tableFromVectors(rows, 3, 1), null, 'faltan combinaciones');
  });

  test('el texto se escribe y se vuelve a leer igual', () => {
    const rows = V.vectorsFromTable(cells, 3, 1);
    const text = V.formatVectors(rows, V.vectorWidths(circuit));
    assert.equal(text.split('\n').length, 8);
    const parsed = V.parseVectors(text, 3, 1);
    assert.deepEqual(parsed.errors, []);
    assert.deepEqual(parsed.rows, rows);
  });

  test('el texto admite x, comentarios y flechas', () => {
    const parsed = V.parseVectors([
      '# entradas -> salida',
      '0 0 0 -> 0',
      '1 0 1 => 1',
      '0 0 1 -> x',
      '// esta también se ignora',
      '1 1 1'
    ].join('\n'), 3, 1);
    assert.deepEqual(parsed.errors, [{ line: 6, message: 'faltan valores' }]);
    assert.equal(parsed.rows.length, 3);
    assert.equal(parsed.rows[2].expect[0], null, 'la x no se mira');
  });

  test('el circuito correcto pasa los ocho vectores', () => {
    const rows = V.vectorsFromTable(cells, 3, 1);
    const res = V.runVectors(circuit, rows);
    assert.equal(res.total, 8);
    assert.equal(res.failed, 0);
    assert.equal(res.ok, true);
    assert.equal(res.nIn, 3);
    assert.equal(res.nOut, 1);
  });

  test('un circuito al que le falta un cable falla en sus filas', () => {
    /* Una AND de dos entradas dibujada a mano: se le quita el cable de B
       y la salida deja de valer 1 donde debe. El fallo tiene que salir y
       decir en qué filas. */
    const roto = C.newCircuit();
    const a = C.addInput(roto, 'A', 0, 0);
    const b = C.addInput(roto, 'B', 0, 80);
    const g = C.addGate(roto, 'and', 2, 140, 0);
    const y = C.addOutput(roto, 'Y', 300, 0);
    C.addWire(roto, { comp: a.id, pin: 0 }, { comp: g.id, pin: 0 });
    const wb = C.addWire(roto, { comp: b.id, pin: 0 }, { comp: g.id, pin: 1 });
    C.addWire(roto, { comp: g.id, pin: 2 }, { comp: y.id, pin: 0 });

    const rows = [
      { bits: [0, 0], expect: [0] },
      { bits: [0, 1], expect: [0] },
      { bits: [1, 0], expect: [0] },
      { bits: [1, 1], expect: [1] }
    ];
    assert.equal(V.runVectors(roto, rows).ok, true, 'la AND entera acierta');

    C.removeWire(roto, wb.id);
    const res = V.runVectors(roto, rows);
    assert.ok(res.failed > 0, 'el circuito roto falla');
    assert.equal(res.results[3].ok, false, 'la fila 11 es la que falla');
    assert.equal(res.ok, false);
  });

  test('una salida marcada con x no cuenta como fallo', () => {
    const rows = [{ bits: [0, 0, 0], expect: [null] }];
    const res = V.runVectors(circuit, rows);
    assert.equal(res.ok, true, 'no se mira la salida');
  });

  test('sin filas no se declara «todo bien»', () => {
    const res = V.runVectors(circuit, []);
    assert.equal(res.ok, false, 'cero vectores no es un aprobado');
    assert.equal(res.total, 0);
  });

  test('los vectores de un bus leen el valor entero', () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 0, 0, 4);
    const y = C.addOutput(c, 'Y', 200, 0, 4);
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: y.id, pin: 0 });
    const res = V.runVectors(c, [
      { bits: [10], expect: [10] },
      { bits: [5], expect: [4] }
    ]);
    assert.equal(res.results[0].ok, true, '10 pasa tal cual');
    assert.equal(res.results[1].ok, false, '5 no es 4');
    assert.deepEqual(res.results[1].got, [5]);
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
