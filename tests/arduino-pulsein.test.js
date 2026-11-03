'use strict';

// Run: node tests/arduino-pulsein.test.js
//
// V7.08 (sigue) · `pulseIn` con un sensor del montaje.
//
// `pulseIn` es un generador: el sketch se queda esperando un flanco y el
// motor avanza el tiempo mientras tanto. Con un HC-SR04 cableado no hay que
// esperar nada —el sensor dice cuánto dura su eco, 58 µs por centímetro— y
// el motor lo aprovecha para no quedarse mirando un flanco que no va a
// llegar. Esa rama es la que se prueba aquí, más el caso de que el sensor
// conteste «no hay eco».
//
// El generador se corre a mano, avanzando el reloj virtual en cada paso:
// es exactamente lo que hace el motor con el sketch, sin compilar nada.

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
  const { createMcu } = await at('js/digital/arduino/runtime.js');

  const micro = (io = {}) => {
    const prog = compile('void setup() {}\nvoid loop() {}', { board: 'uno' });
    return createMcu(prog, io);
  };

  /* Corre un generador de la API avanzando el reloj virtual, que es lo que
     hace el motor con el sketch: cada `yield` es un turno que pasa. */
  const correr = (m, gen, paso = 50) => {
    let r = gen.next();
    let guardia = 0;
    while (!r.done && guardia++ < 20000) {
      m.vt += paso;
      r = gen.next();
    }
    return r.done ? r.value : null;
  };

  console.log('Arduino · pulseIn con sensor (V7.08)');

  await test('con un sensor que contesta, devuelve su medida sin esperar un flanco', () => {
    const m = micro({ pulse: () => 580 });
    const us = correr(m, m.rt.pulseIn(2, 1, 1000000));
    assert.equal(us, 580, 'no devolvió la medida del sensor');
  });

  await test('el tiempo que dura el eco se le suma al reloj del micro', () => {
    const m = micro({ pulse: () => 580 });
    const antes = m.vt;
    correr(m, m.rt.pulseIn(2, 1, 1000000), 1);
    assert.ok(m.vt > antes, 'el reloj no avanzó durante el eco');
  });

  await test('un sensor que dice «no hay eco» devuelve 0 y no cuelga', () => {
    const m = micro({ pulse: () => null });
    /* Sin eco y sin flanco que esperar, el generador tiene que rendirse al
       agotarse el plazo en vez de dar vueltas para siempre. */
    const us = correr(m, m.rt.pulseIn(2, 1, 2000), 100);
    assert.equal(us, 0, 'debería rendirse con 0, no ' + us);
  });

  await test('un eco de 0 µs también es una medida válida', () => {
    const m = micro({ pulse: () => 0 });
    const us = correr(m, m.rt.pulseIn(2, 1, 1000000));
    assert.equal(us, 0, 'no aceptó el eco de 0');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
