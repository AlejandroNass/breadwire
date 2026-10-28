'use strict';

// Run: node tests/flow3d.test.js
//
// Repartir la corriente de una red entre sus puentes (plan 08 · C-10), sin
// navegador. Es la mitad difícil de la corriente en el 3D: la vista sólo
// tiene que mover los puntos con lo que salga de aquí.
//
// Lo que se comprueba:
//
//   · una red con dos puentes en serie y una pila: la misma corriente en los
//     dos, y con el sentido de la pila al otro extremo;
//   · una red con un puente de más (un lazo): el de más lleva 0 A;
//   · dos ramas que se reparten la corriente: cada una lleva su parte y la
//     suma cuadra;
//   · un puente entre dos nodos sin inyección no lleva nada;
//   · y la velocidad crece con la corriente, con un suelo y un techo.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

(async () => {
  const { jumperCurrents, flowSpeed } = await at('js/protoboard/flow3d.js');

  await test('dos puentes en serie llevan la misma corriente, con su sentido', () => {
    /* Pila: mete 10 mA en A y los saca en C. Dos puentes: A→B y B→C. */
    const m = jumperCurrents({
      jumpers: [{ idx: 0, a: 'A', b: 'B' }, { idx: 1, a: 'B', b: 'C' }],
      injections: [{ node: 'A', amps: 0.010 }, { node: 'C', amps: -0.010 }]
    });
    assert.equal(m.get(0).amps, 0.010);
    assert.equal(m.get(0).dir, 1, 'de A a B');
    assert.equal(m.get(1).amps, 0.010);
    assert.equal(m.get(1).dir, 1, 'de B a C');
  });

  await test('si la pila va al revés, el sentido también', () => {
    const m = jumperCurrents({
      jumpers: [{ idx: 0, a: 'A', b: 'B' }],
      injections: [{ node: 'B', amps: 0.010 }, { node: 'A', amps: -0.010 }]
    });
    assert.equal(m.get(0).amps, 0.010);
    assert.equal(m.get(0).dir, -1, 'de B a A, o sea al revés del cable');
  });

  await test('un puente de más en paralelo lleva 0 A', () => {
    /* A—B por el puente 0 y también por el 1: la corriente elige uno. */
    const m = jumperCurrents({
      jumpers: [{ idx: 0, a: 'A', b: 'B' }, { idx: 1, a: 'A', b: 'B' }],
      injections: [{ node: 'A', amps: 0.02 }, { node: 'B', amps: -0.02 }]
    });
    const suma = m.get(0).amps + m.get(1).amps;
    assert.ok(Math.abs(suma - 0.02) < 1e-9, 'la suma tiene que dar los 20 mA: ' + suma);
    assert.ok(m.get(0).amps === 0 || m.get(1).amps === 0, 'uno de los dos va sin corriente');
  });

  await test('dos ramas se reparten la corriente y la suma cuadra', () => {
    /* A reparte 40 mA entre dos ramas: 30 mA se los lleva la pieza de B y
       10 mA la de C. Las corrientes suman cero, que es lo que pasa en un
       circuito de verdad. */
    const m = jumperCurrents({
      jumpers: [{ idx: 0, a: 'A', b: 'B' }, { idx: 1, a: 'A', b: 'C' }],
      injections: [
        { node: 'A', amps: 0.04 },
        { node: 'B', amps: -0.03 },
        { node: 'C', amps: -0.01 }
      ]
    });
    assert.ok(Math.abs(m.get(0).amps - 0.03) < 1e-9, 'la rama de B lleva 30 mA: ' + m.get(0).amps);
    assert.ok(Math.abs(m.get(1).amps - 0.01) < 1e-9, 'la de C lleva 10 mA: ' + m.get(1).amps);
    assert.equal(m.get(0).dir, 1);
    assert.equal(m.get(1).dir, 1);
    const porA = m.get(0).amps + m.get(1).amps;
    assert.ok(Math.abs(porA - 0.04) < 1e-9, 'y entre las dos, los 40 mA de A: ' + porA);
  });

  await test('si las corrientes no cuadran, no se inventa ninguna', () => {
    /* Falta la pieza que se lleva la corriente: 20 mA entran en A y no
       salen por ningún sitio. El descuadre se queda en la raíz, así que el
       puente no lleva nada. Es lo honesto: mejor no pintar que pintar una
       corriente que no existe. */
    const m = jumperCurrents({
      jumpers: [{ idx: 0, a: 'A', b: 'B' }],
      injections: [{ node: 'A', amps: 0.02 }]
    });
    assert.equal(m.get(0).amps, 0);
  });

  await test('un puente entre dos nodos sin corriente no lleva nada', () => {
    const m = jumperCurrents({
      jumpers: [{ idx: 0, a: 'X', b: 'Y' }],
      injections: [{ node: 'A', amps: 0.01 }, { node: 'B', amps: -0.01 }]
    });
    assert.equal(m.get(0).amps, 0);
  });

  await test('sin puentes no hay nada que repartir', () => {
    assert.equal(jumperCurrents({ jumpers: [], injections: [{ node: 'A', amps: 1 }] }).size, 0);
    assert.equal(jumperCurrents().size, 0);
  });

  await test('un puente con los dos extremos en el mismo nodo no revienta', () => {
    const m = jumperCurrents({
      jumpers: [{ idx: 0, a: 'A', b: 'A' }, { idx: 1, a: 'A', b: 'B' }],
      injections: [{ node: 'A', amps: 0.01 }, { node: 'B', amps: -0.01 }]
    });
    assert.equal(m.get(1).amps, 0.01);
    assert.ok(!m.has(0) || m.get(0).amps === 0);
  });

  await test('la velocidad crece con la corriente, con suelo y techo', () => {
    const cero = flowSpeed(0);
    const uno = flowSpeed(0.001);
    const medio = flowSpeed(0.02);
    const mucho = flowSpeed(0.5);
    const burrada = flowSpeed(50);
    assert.equal(cero, 0, 'sin corriente no se mueve');
    assert.ok(uno > 0, 'con 1 mA ya se mueve');
    assert.ok(medio > uno, '20 mA más rápido que 1 mA');
    assert.ok(mucho > medio, '0,5 A más rápido que 20 mA');
    assert.ok(burrada >= mucho, 'a partir de 50 mA ya no sube más');
    assert.ok(burrada < 0.06, 'y no se desmadra');
  });

  await test('la velocidad no depende del signo', () => {
    assert.equal(flowSpeed(-0.02), flowSpeed(0.02));
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
