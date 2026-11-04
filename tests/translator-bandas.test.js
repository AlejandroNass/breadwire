'use strict';

// Run: node tests/translator-bandas.test.js
//
// V7.18 · las bandas de la resistencia: de color a ohmios, de ohmios a
// color, y el valor escrito a mano.
//
// El traductor es un IIFE y sus ayudantes no están sueltos en el global, pero
// **sí los publica**: `window.WIREBOARD_RES` expone `valueOf`, `format`,
// `parseOhms`, `bandsForOhms`, `tolerancePct` y las dos tablas. Eso es lo que
// usan el panel de la resistencia y las vistas, y es lo que se prueba aquí.
//
// (Una corrección: en una sesión anterior dije que estos ayudantes eran
// privados y que no se podían probar sin abrir API. Era falso: la API ya
// estaba abierta. La prueba se había borrado por una premisa equivocada.)
//
// Se prueban las tres direcciones, porque cada una puede fallar sola:
//   color → ohmios   (lo que hay dibujado)
//   ohmios → color   (lo que se pinta al escribir)
//   texto → ohmios   (lo que se teclea: «14k», «4k7», «1M2», «220R»)

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

/* El traductor es un script clásico: se evalúa en el contexto global para que
   deje sus publicaciones en `window`. */
global.window = global;
new vm.Script(
  fs.readFileSync(path.join(__dirname, '..', 'translator.js'), 'utf8'),
  { filename: path.join(__dirname, '..', 'translator.js') }
).runInThisContext();
const R = global.window.WIREBOARD_RES;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

console.log('Bandas de la resistencia (V7.18)');

test('la API existe y trae las dos tablas', () => {
  assert.ok(R, 'window.WIREBOARD_RES no está');
  assert.ok(Array.isArray(R.colors) && R.colors.length >= 10);
  assert.ok(Array.isArray(R.tolerances) && R.tolerances.length === 3);
});

/* ---------- color → ohmios ---------- */
test('rojo-violeta-amarillo son 270 kΩ', () => {
  assert.strictEqual(R.valueOf({ d1: 'rojo', d2: 'violeta', mult: 'amarillo' }), 270000);
});

test('el oro y la plata no son cifras: una resistencia que empieza por ellos no vale', () => {
  assert.strictEqual(R.valueOf({ d1: 'oro', d2: 'rojo', mult: 'rojo' }), null);
  assert.strictEqual(R.valueOf({ d1: 'rojo', d2: 'plata', mult: 'rojo' }), null);
});

test('sin bandas o con un color que no existe, null y no NaN', () => {
  assert.strictEqual(R.valueOf(null), null);
  assert.strictEqual(R.valueOf({ d1: 'rojo', d2: 'rojo', mult: 'fucsia' }), null);
});

test('la tolerancia se lee de su tabla y lo que no está no se inventa', () => {
  assert.strictEqual(R.tolerancePct({ tol: 'oro' }), 5);
  assert.strictEqual(R.tolerancePct({ tol: 'plata' }), 10);
  assert.strictEqual(R.tolerancePct({ tol: 'sin' }), 20);
  assert.strictEqual(R.tolerancePct({ tol: 'verde' }), null);
  assert.strictEqual(R.tolerancePct(null), null);
});

/* ---------- ohmios → texto ---------- */
test('format usa kΩ y MΩ y no enseña decimales de más', () => {
  assert.strictEqual(R.format(470), '470 Ω');
  assert.strictEqual(R.format(270000), '270 kΩ');
  assert.strictEqual(R.format(1000000), '1 MΩ');
  assert.strictEqual(R.format(4700), '4.7 kΩ');
  assert.strictEqual(R.format(null), ' —');
  assert.strictEqual(R.format(Infinity), ' —');
});

/* ---------- texto → ohmios ---------- */
test('el valor escrito se entiende en sus formas normales', () => {
  assert.strictEqual(R.parseOhms('220'), 220);
  assert.strictEqual(R.parseOhms('220R'), 220);
  assert.strictEqual(R.parseOhms('4k7'), 4700);
  assert.strictEqual(R.parseOhms('14k'), 14000);
  assert.strictEqual(R.parseOhms('1M'), 1e6);
  assert.strictEqual(R.parseOhms('1M2'), 1.2e6);
  assert.strictEqual(R.parseOhms('1.5k'), 1500);
  assert.strictEqual(R.parseOhms(' 4,7 kΩ '), 4700);
  assert.strictEqual(R.parseOhms('220 ohmios'), 220);
});

test('lo que no es una resistencia da null, no cero', () => {
  assert.strictEqual(R.parseOhms(''), null);
  assert.strictEqual(R.parseOhms('abc'), null);
  assert.strictEqual(R.parseOhms('0'), null);
  assert.strictEqual(R.parseOhms('-10'), null);
  assert.strictEqual(R.parseOhms(null), null);
});

/* ---------- ohmios → color ---------- */
test('las bandas de un valor de dos cifras vuelven al mismo valor', () => {
  for (const ohms of [10, 22, 47, 100, 150, 470, 1000, 4700, 22000, 100000, 1e6, 4.7e6]) {
    const bandas = R.bandsForOhms(ohms);
    assert.ok(bandas, 'no hay bandas para ' + ohms);
    assert.strictEqual(R.valueOf(bandas), ohms, ohms + ' no vuelve a sí mismo');
  }
});

test('un valor que no existe se ajusta al más cercano que sí', () => {
  assert.strictEqual(R.valueOf(R.bandsForOhms(145)), 150);
});

test('fuera de lo que alcanzan las bandas, null', () => {
  assert.strictEqual(R.bandsForOhms(0), null);
  assert.strictEqual(R.bandsForOhms(-5), null);
  assert.strictEqual(R.bandsForOhms(Infinity), null);
  assert.strictEqual(R.bandsForOhms(1e12), null);
});

console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
process.exit(failed ? 1 : 0);
