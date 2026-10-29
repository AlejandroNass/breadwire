'use strict';

// Run: node tests/sonar.test.js
//
// El sensor de ultrasonidos HC-SR04 (plan 06 · N-08), en el motor.
//
// El pulso no se simula: el sensor sabe cuánto dura su eco —58 µs por
// centímetro— y lo dice cuando `pulseIn()` pregunta por esa pata. Sin sensor,
// `pulseIn()` sigue midiendo de verdad, esperando el flanco.
//
// Lo que se comprueba:
//   · con sensor, `pulseIn(eco, HIGH)` devuelve `cm · 58` y avanza el reloj;
//   · la distancia que se le pide al sensor es la del pin del eco, no otra;
//   · sin sensor (o con un `null`), `pulseIn()` se queda en 0 y no inventa;
//   · `pulseIn(pin, LOW)` no le pregunta al sensor: el eco es un pulso alto.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const { compile } = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'digital', 'arduino', 'compiler.js')).href);
  const { createMcu } = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'digital', 'arduino', 'runtime.js')).href);

  console.log('HC-SR04 (N-08)');

  /* Corre un sketch que mide con `pulseIn` y deja el resultado en `out`.
     `eco` es lo que contesta el sensor: un número de µs o null. */
  function medir(eco, level = 'HIGH') {
    const src = `long us = 0;
void setup() {
  pinMode(9, OUTPUT);
  pinMode(10, INPUT);
  digitalWrite(9, LOW);
  us = pulseIn(10, ${level}, 30000);
}
void loop() { delay(1); }`;
    const c = compile(src, { board: 'uno' });
    assert.ok(c.ok, 'no compila: ' + JSON.stringify(c.errors));
    const pedidos = [];
    const m = createMcu(c, {
      write: () => {},
      read: () => 0,
      warn: () => {},
      pulse: p => { pedidos.push(p); return eco; }
    }, { board: 'uno' });
    m.reset();
    m.run(60);
    return { m, pedidos };
  }

  /* El valor de `us` se lee del JavaScript generado: es una global. */
  const global = (m, name) => {
    const g = m.globals().find(x => x.name === name);
    return g ? g.value : null;
  };

  await test('con sensor, `pulseIn` devuelve centímetros por 58', () => {
    const { m } = medir(30 * 58);
    assert.strictEqual(global(m, 'us'), 1740, 'no devolvió el eco del sensor');
  });

  await test('y el reloj del micro avanza lo que dura el eco', () => {
    const { m } = medir(1740);
    assert.ok(m.vt >= 1740, 'el tiempo del eco no cuenta: vt=' + m.vt);
  });

  await test('le pregunta al sensor por la pata del eco, y por esa', () => {
    const { pedidos } = medir(1740);
    assert.deepStrictEqual(pedidos, [10], 'no preguntó por la pata 10: ' + JSON.stringify(pedidos));
  });

  await test('sin sensor no inventa: se queda esperando y devuelve 0', () => {
    const { m, pedidos } = medir(null);
    assert.strictEqual(global(m, 'us'), 0, 'devolvió algo sin sensor');
    assert.deepStrictEqual(pedidos, [10], 'ni siquiera preguntó');
  });

  await test('un eco de 0 µs (pegado a la pared) devuelve 0 sin colgarse', () => {
    const { m } = medir(0);
    assert.strictEqual(global(m, 'us'), 0);
  });

  await test('`pulseIn(pin, LOW)` no le pregunta al sensor', () => {
    const { pedidos } = medir(1740, 'LOW');
    assert.deepStrictEqual(pedidos, [], 'preguntó por un pulso bajo');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
