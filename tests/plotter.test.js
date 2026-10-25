'use strict';

// Run: node tests/plotter.test.js
//
// Trazador serie del IDE de Arduino (plan 03 · T3): qué líneas del
// monitor son números, cómo se reparten en series y el CSV.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); } catch (e) {
    failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message));
  }
}

async function run() {
  const P = await import(pathToFileURL(path.join(ROOT, 'js', 'digital', 'arduino', 'plotter.js')).href);

  test('números con comas, punto y coma, tabuladores o espacios', () => {
    assert.deepEqual(P.parsePlotLine('12,34,56').values, [12, 34, 56]);
    assert.deepEqual(P.parsePlotLine('1;2;3').values, [1, 2, 3]);
    assert.deepEqual(P.parsePlotLine('1\t-2.5\t3e2').values, [1, -2.5, 300]);
    assert.deepEqual(P.parsePlotLine('  7   8  ').values, [7, 8]);
  });

  test('etiquetas al estilo del IDE de Arduino 2, con o sin espacio', () => {
    const p = P.parsePlotLine('temp:23.5 hum: 40');
    assert.deepEqual(p.values, [23.5, 40]);
    assert.deepEqual(p.labels, ['temp', 'hum']);
  });

  test('el texto normal no es una línea de gráfica', () => {
    for (const l of ['hola mundo', 'LED encendido', '', '   ', 'a,b', '12 metros', '1,2,3,4,5,6,7,8,9']) {
      assert.equal(P.parsePlotLine(l), null, JSON.stringify(l));
    }
  });

  test('el almacén reparte columnas en series y guarda los últimos 500 puntos', () => {
    const st = P.createSeriesStore();
    for (let i = 0; i < 620; i++) st.add(i / 100, P.parsePlotLine(`x:${i},${i * 2}`));
    const ser = st.series();
    assert.equal(ser.length, 2);
    assert.equal(ser[0].name, 'x');
    assert.equal(ser[1].name, null);
    assert.equal(ser[0].pts.length, P.MAX_POINTS);
    assert.deepEqual(ser[1].pts[ser[1].pts.length - 1], [6.19, 1238]);
  });

  test('CSV: una fila por instante y una columna por serie', () => {
    const st = P.createSeriesStore();
    st.add(0, P.parsePlotLine('1,10'));
    st.add(0.5, P.parsePlotLine('2,20'));
    const csv = st.csv().split('\r\n');
    assert.equal(csv[0], 'Tiempo (s),Serie 1,Serie 2');
    assert.equal(csv[1], '0.0000,1,10');
    assert.equal(csv[2], '0.5000,2,20');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e); process.exit(1); });
