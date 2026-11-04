'use strict';

// Run: node --experimental-vm-modules tests/export-medidas.test.js
//
// F1.17 · la tabla de medidas, común a Simulador y Análisis (D-19).
//
// Los dos entornos miden lo mismo por elemento —tensión, corriente y
// potencia— y hasta hoy cada uno lo enseñaba a su manera. Esto fija cómo se
// escribe y cómo se entrega: una fila por pieza, cifras con prefijo (12 mA,
// 3.3 V) y **vacío** donde no hay medida, no un cero que se lea como un dato.

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;

function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name + '\n        ' + (e && e.message)); }
}

(async () => {
  const ctx = vm.createContext({});
  const mods = new Map();
  const cargar = file => {
    if (!mods.has(file)) mods.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context: ctx, identifier: file }));
    return mods.get(file);
  };
  const entrada = cargar(path.join(ROOT, 'js', 'export', 'tabla-medidas.js'));
  await entrada.link((spec, parent) => cargar(path.resolve(path.dirname(parent.identifier), spec)));
  await entrada.evaluate();
  const M = entrada.namespace;

  const MEDIDAS = [
    { ref: 'R1', tipo: 'resistor', v: 3.3, i: 0.012, p: 0.0396 },
    { ref: 'D1', tipo: 'led', v: 2, i: 0.012, p: null }
  ];

  console.log('\n-- filas --');

  test('una fila por elemento, con la cifra y su unidad', () => {
    const filas = M.filasMedidas(MEDIDAS);
    assert.equal(filas.length, 2);
    assert.equal(filas[0][0], 'R1');
    assert.equal(filas[0][1], 'resistor');
    assert.ok(/V$/.test(filas[0][2]), 'la tensión no lleva unidad: ' + filas[0][2]);
    /* La unidad lleva prefijo cuando toca (12 mA), así que se mira el final. */
    assert.ok(/A$/.test(filas[0][3]), 'la corriente no lleva unidad: ' + filas[0][3]);
    assert.ok(/W$/.test(filas[0][4]), 'la potencia no lleva unidad: ' + filas[0][4]);
  });

  test('lo que no se midió va vacío, no a cero', () => {
    const filas = M.filasMedidas(MEDIDAS);
    assert.strictEqual(filas[1][4], '', 'la potencia ausente debería estar vacía');
    assert.strictEqual(filas[0][4] === '', false, 'la que sí se midió no puede quedar vacía');
  });

  test('una medida imposible (NaN o infinito) tampoco se escribe', () => {
    const filas = M.filasMedidas([{ ref: 'X1', tipo: 'r', v: NaN, i: Infinity, p: 0 }]);
    assert.strictEqual(filas[0][2], '');
    assert.strictEqual(filas[0][3], '');
    assert.notStrictEqual(filas[0][4], '', 'el cero es una medida y se escribe');
  });

  test('sin lista no hay filas y no revienta', () => {
    assert.deepEqual(M.filasMedidas(null), []);
    assert.deepEqual(M.filasMedidas([]), []);
  });

  console.log('\n-- CSV --');

  test('el CSV lleva BOM, CRLF y las cinco columnas', () => {
    const csv = M.csvMedidas(MEDIDAS);
    assert.ok(csv.startsWith('\uFEFF'), 'falta el BOM');
    const filas = csv.replace('\uFEFF', '').trim().split('\r\n');
    assert.strictEqual(filas[0], 'pieza;tipo;tensión;corriente;potencia');
    assert.strictEqual(filas.length, 3);
    assert.ok(filas[1].startsWith('R1;resistor;'));
  });

  test('una tabla vacía sale con su cabecera, no como archivo roto', () => {
    const csv = M.csvMedidas([]).replace('\uFEFF', '').trim();
    assert.strictEqual(csv, 'pieza;tipo;tensión;corriente;potencia');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
