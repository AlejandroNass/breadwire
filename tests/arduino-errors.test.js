'use strict';

// Run: node tests/arduino-errors.test.js
//
// V7.08 (sigue) · el camino de error del micro y su depurador.
//
// Un sketch que se sale de un array no puede dejar el motor a medias ni
// tragarse el fallo: tiene que **pararse con un mensaje que diga qué pasó y
// en qué línea**, que es lo que el alumno necesita para arreglarlo. Eso es
// lo que se comprueba aquí, junto con los mandos del depurador —parar,
// reanudar, avanzar, puntos de ruptura— y las variables globales.
//
// No se compila nada raro: un `a[99]` sobre un array de dos.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(RAIZ, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const { compile } = await at('js/digital/arduino/compiler.js');
  const { createMcu, SketchError } = await at('js/digital/arduino/runtime.js');

  const micro = src => createMcu(compile(src, { board: 'uno' }), {});

  console.log('Arduino · el camino de error (V7.08)');

  await test('SketchError guarda la clave, la línea y los huecos, y rellena el mensaje', () => {
    const e = new SketchError('índice {a} fuera del array (tamaño {b})', 7, { a: 99, b: 2 });
    assert.equal(e.key, 'índice {a} fuera del array (tamaño {b})');
    assert.equal(e.line, 7);
    assert.deepEqual(e.params, { a: 99, b: 2 });
    assert.equal(e.message, 'índice 99 fuera del array (tamaño 2)',
      'el mensaje no sustituyó los huecos');
    assert.ok(e instanceof Error, 'no es un Error de verdad');
  });

  await test('sin línea ni huecos, SketchError no revienta', () => {
    const e = new SketchError('algo pasó');
    assert.equal(e.line, 0);
    assert.equal(e.params, null);
    assert.equal(e.message, 'algo pasó');
  });

  await test('un índice fuera del array para el micro con su mensaje y su línea', () => {
    const m = micro('int a[2];\nvoid setup(){ a[99] = 1; }\nvoid loop(){}');
    m.reset();
    m.run(10);
    assert.equal(m.state, 'error', 'el micro siguió corriendo tras salirse del array');
    assert.ok(m.error, 'no dejó dicho qué pasó');
    assert.match(m.error.msg, /99/, 'el mensaje no dice el índice: ' + m.error.msg);
    assert.match(m.error.msg, /2/, 'el mensaje no dice el tamaño: ' + m.error.msg);
    assert.equal(m.error.line, 2, 'la línea del error no es la 2');
  });

  await test('tras el error, el micro no vuelve a correr solo', () => {
    const m = micro('int a[2];\nvoid setup(){ a[99] = 1; }\nvoid loop(){}');
    m.reset();
    m.run(10);
    assert.equal(m.state, 'error');
    assert.equal(m.run(10), 'error', 'run devolvió otra cosa que el estado');
    assert.equal(m.step(), 'error', 'step volvió a correr tras el error');
  });

  await test('reset arranca el sketch y stop lo para', () => {
    const m = micro('void setup(){}\nvoid loop(){}');
    m.reset();
    assert.equal(m.state, 'running', 'reset no arrancó el sketch');
    m.stop();
    assert.equal(m.state, 'stopped');
    assert.equal(m.gen, null, 'stop no soltó el generador');
  });

  await test('step con el micro parado no hace nada y dice en qué estado está', () => {
    const m = micro('void setup(){}\nvoid loop(){}');
    assert.equal(m.state, 'stopped');
    assert.equal(m.step(), 'stopped');
  });

  await test('los puntos de ruptura ignoran lo que no es una línea', () => {
    const m = micro('void setup(){}\nvoid loop(){}');
    m.setBreakpoints([1, 2, 0, -3, '4']);
    assert.deepEqual([...m.breakpoints], [1, 2, 4], 'no filtró las líneas imposibles');
    m.setBreakpoints(null);
    assert.equal(m.breakpoints.size, 0, 'null debería dejar la lista vacía');
  });

  await test('las variables globales del sketch se pueden leer', () => {
    const m = micro('int cuenta = 5;\nvoid setup(){}\nvoid loop(){}');
    m.reset();
    m.run(5);
    const g = m.globals();
    assert.ok(g && typeof g === 'object', 'no devolvió las globales');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
