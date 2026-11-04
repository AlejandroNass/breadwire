'use strict';

// Run: node --experimental-vm-modules tests/export-pagina.test.js
//
// F1.17 · la hoja A4, común a los cuatro entornos (D-19).
//
// Vivía dentro de `exportPdfFile` (digitales) y sólo servía para una página
// con un dibujo. Sacada aquí, el Simulador pudo tener PDF sin inventarse otro.
// Se prueba con el doble de DOM: el lienzo del doble apunta lo que se le pide.

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');

const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;

function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name + '\n        ' + (e && e.message)); }
}

(async () => {
  const env = environment();
  const ctx = env.context;
  const mods = new Map();
  const cargar = file => {
    if (!mods.has(file)) mods.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context: ctx, identifier: file }));
    return mods.get(file);
  };
  const entrada = cargar(path.join(ROOT, 'js', 'export', 'pagina.js'));
  await entrada.link((spec, parent) => cargar(path.resolve(path.dirname(parent.identifier), spec)));
  await entrada.evaluate();
  const P = entrada.namespace;

  const textos = c => (c._contexto2d && c._contexto2d._llamadas || [])
    .filter(l => l.op === 'fillText').map(l => l.args[0]);

  console.log('\n-- medidas --');

  test('la hoja es A4 a 1240 de ancho', () => {
    assert.strictEqual(P.HOJA_W, 1240);
    /* 841,89 / 595,28 × 1240 ≈ 1754 */
    assert.ok(Math.abs(P.HOJA_H - 1754) <= 2, 'alto raro: ' + P.HOJA_H);
  });

  console.log('\n-- una hoja con dibujo --');

  test('lleva el título, el subtítulo y el pie', () => {
    const c = P.componerPagina({ titulo: 'Esquema', subtitulo: 'dos piezas', pie: 'breadwire · prueba', imagen: null });
    const t = textos(c);
    assert.ok(t.includes('Esquema'), 'falta el título: ' + JSON.stringify(t));
    assert.ok(t.includes('dos piezas'), 'falta el subtítulo');
    assert.ok(t.includes('breadwire · prueba'), 'falta el pie');
  });

  test('sin dibujo la hoja sale igual, y no revienta', () => {
    const c = P.componerPagina({ titulo: 'X' });
    assert.strictEqual(c.width, P.HOJA_W);
    assert.ok(textos(c).includes('X'));
  });

  console.log('\n-- una hoja de texto --');

  test('pinta una línea por renglón', () => {
    const hojas = P.componerPaginaTexto({ titulo: 'Medidas', lineas: ['a;b;c', '1;2;3'] });
    assert.strictEqual(hojas.length, 1);
    const t = textos(hojas[0]);
    assert.ok(t.includes('a;b;c') && t.includes('1;2;3'), JSON.stringify(t));
  });

  test('una tabla larga se reparte en varias hojas, no se recorta', () => {
    const lineas = Array.from({ length: 400 }, (_, i) => 'fila ' + i);
    const hojas = P.componerPaginaTexto({ titulo: 'Medidas', lineas });
    assert.ok(hojas.length >= 2, 'no se partió: ' + hojas.length);
    /* Y no se pierde ninguna fila por el camino. */
    const todas = hojas.flatMap(textos);
    assert.strictEqual(todas.filter(l => /^fila /.test(l)).length, 400);
  });

  test('sin líneas sale una hoja vacía pero válida, no cero hojas', () => {
    const hojas = P.componerPaginaTexto({ titulo: 'Medidas', lineas: [] });
    assert.strictEqual(hojas.length, 1);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
