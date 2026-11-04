'use strict';

// Run: node --experimental-vm-modules tests/export-hoja.test.js
//
// F1.17 · la hoja que se entrega, común a los cuatro entornos (D-19).
//
// `js/export/hoja.js` decide tres cosas que los cuatro entornos tienen que
// hacer **igual**: cómo se llaman los archivos, en qué orden van las páginas
// del PDF y cómo se escribe el CSV. Es puro a propósito —no toca DOM ni
// canvas— para poder probarlo aquí, que es lo que permite que los cuatro
// entornos se apoyen en él sin repetirlo.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;

async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name + '\n        ' + (e && e.message)); }
}

(async () => {
  const H = await import(pathToFileURL(path.join(ROOT, 'js', 'export', 'hoja.js')).href);

  console.log('\n-- nombres --');

  await test('cada entorno tiene sus cuatro nombres, estables y sin fecha', () => {
    for (const entorno of H.ENTORNOS) {
      const n = H.nombres(entorno);
      assert.deepEqual(Object.keys(n).sort(), ['esquema', 'hoja', 'montaje', 'tabla']);
      assert.strictEqual(n.esquema, 'breadwire-' + entorno + '-esquema.svg');
      assert.strictEqual(n.montaje, 'breadwire-' + entorno + '-montaje.png');
      assert.strictEqual(n.tabla, 'breadwire-' + entorno + '-tabla.csv');
      assert.strictEqual(n.hoja, 'breadwire-' + entorno + '-hoja.pdf');
      /* Dos llamadas seguidas dan lo mismo: nada de fechas ni de contadores. */
      assert.deepEqual(H.nombres(entorno), n);
    }
  });

  await test('un entorno que no existe no inventa nombres', () => {
    assert.throws(() => H.nombres('inventado'), /entorno desconocido/);
  });

  console.log('\n-- páginas --');

  await test('las páginas van en orden esquema → montaje → tabla, y se numeran', () => {
    const pags = H.paginasDe([
      { clase: 'tabla', dato: 'a;b' },
      { clase: 'esquema', dato: '<svg/>' },
      { clase: 'montaje', dato: {} }
    ], { titulo: 'breadwire', pie: 'pie' });
    assert.deepEqual(pags.map(p => p.clase), ['tabla', 'esquema', 'montaje'], 'se respeta el orden que llega');
    assert.deepEqual(pags.map(p => p.n), [1, 2, 3]);
    assert.ok(pags.every(p => p.total === 3));
    assert.strictEqual(pags[0].titulo, 'Tabla');
    assert.strictEqual(pags[0].pie, 'pie');
  });

  await test('un bloque sin dato no genera página: no se entrega una hoja en blanco', () => {
    const pags = H.paginasDe([
      { clase: 'esquema', dato: null },
      { clase: 'montaje', dato: {} },
      { clase: 'tabla' }
    ]);
    assert.strictEqual(pags.length, 1);
    assert.strictEqual(pags[0].clase, 'montaje');
    assert.strictEqual(pags[0].total, 1);
  });

  await test('sin bloques no hay páginas', () => {
    assert.deepEqual(H.paginasDe([]), []);
    assert.deepEqual(H.paginasDe(null), []);
  });

  console.log('\n-- el plan de lo marcado --');

  await test('lo marcado sale en el orden esquema → montaje → tabla', () => {
    const plan = H.planDeExportacion('simulador', { tabla: true, esquema: true, montaje: true });
    assert.deepEqual(plan.map(p => p.clase), ['esquema', 'montaje', 'tabla']);
    assert.deepEqual(plan.map(p => p.tipo), ['svg', 'png', 'csv']);
    assert.strictEqual(plan[0].nombre, 'breadwire-simulador-esquema.svg');
    assert.strictEqual(plan[2].nombre, 'breadwire-simulador-tabla.csv');
  });

  await test('«Todo en un PDF» añade la hoja al final, no sustituye a nada', () => {
    const plan = H.planDeExportacion('analisis', { esquema: true, pdf: true });
    assert.deepEqual(plan.map(p => p.clase), ['esquema', 'hoja']);
    assert.strictEqual(plan[1].nombre, 'breadwire-analisis-hoja.pdf');
    assert.strictEqual(plan[1].tipo, 'pdf');
  });

  await test('sin nada marcado no se descarga nada', () => {
    assert.deepEqual(H.planDeExportacion('traductor', {}), []);
    assert.deepEqual(H.planDeExportacion('traductor'), []);
    assert.deepEqual(H.planDeExportacion('traductor', { esquema: false, tabla: 0 }), []);
  });

  await test('un entorno inventado no genera un plan', () => {
    assert.throws(() => H.planDeExportacion('inventado', { esquema: true }), /entorno desconocido/);
  });

  console.log('\n-- tabla --');

  await test('el CSV lleva BOM, CRLF y una cabecera por columna', () => {
    const csv = H.csvDeTabla(['nodo', 'tensión'], [['N1', '5 V'], ['N2', '0 V']]);
    assert.ok(csv.startsWith('\uFEFF'), 'falta el BOM');
    const filas = csv.replace('\uFEFF', '').trim().split('\r\n');
    assert.deepEqual(filas, ['nodo;tensión', 'N1;5 V', 'N2;0 V']);
  });

  await test('la casilla vacía va vacía, no con la palabra undefined', () => {
    const csv = H.csvDeTabla(['a', 'b'], [[1, null], [undefined, 2]]);
    assert.ok(!/undefined/.test(csv), 'se coló un undefined');
    const filas = csv.replace('\uFEFF', '').trim().split('\r\n');
    assert.deepEqual(filas, ['a;b', '1;', ';2']);
  });

  await test('un valor con punto y coma se entrecomilla y no parte la fila', () => {
    const csv = H.csvDeTabla(['pieza', 'nota'], [['R1', '10k; ±5%']]);
    const fila = csv.replace('\uFEFF', '').trim().split('\r\n')[1];
    assert.strictEqual(fila, 'R1;"10k; ±5%"');
    /* Y las comillas de dentro se doblan, como manda el formato. */
    assert.strictEqual(H.csvDeTabla(['x'], [['di "hola"']]).split('\r\n')[1], '"di ""hola"""');
  });

  await test('las filas pueden venir como objeto, no sólo como lista', () => {
    const csv = H.csvDeTabla(['ref', 'valor'], [{ ref: 'R1', valor: '220' }]);
    assert.strictEqual(csv.replace('\uFEFF', '').trim().split('\r\n')[1], 'R1;220');
  });

  console.log('\n-- PDF --');

  await test('la hoja pasa las páginas al generador que se le da, y sin generador avisa', () => {
    const vistas = [];
    const bytes = H.hojaPDF(['p1', 'p2'], { buildPdf: (pags, opts) => { vistas.push([pags, opts]); return 'PDF'; } });
    assert.strictEqual(bytes, 'PDF');
    assert.deepEqual(vistas[0][0], ['p1', 'p2']);
    assert.strictEqual(vistas[0][1].titulo, 'breadwire');
    assert.throws(() => H.hojaPDF(['p1'], {}), /falta buildPdf/);
  });

  await test('una hoja sin páginas no genera un PDF vacío', () => {
    assert.throws(() => H.hojaPDF([], { buildPdf: () => 'x' }), /no tiene páginas/);
    assert.throws(() => H.hojaPDF([null, undefined], { buildPdf: () => 'x' }), /no tiene páginas/);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
