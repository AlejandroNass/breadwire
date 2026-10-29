'use strict';

// Run: node tests/limits.test.js
//
// Las piezas que se pasan de su hoja de datos (plan 09 · IF-08), sin navegador.
//
// El Simulador ya avisaba en el panel de la pieza, pero había que ir a
// leerlo. Ahora el mismo juicio se reduce a un mapa `id → 'warn' | 'error'`
// que las dos vistas (esquemático y 2D) pintan igual: rojo y humo para el
// máximo absoluto, ámbar para «vas por encima de lo recomendado».
//
// Lo que se comprueba aquí es el juicio, que es donde se puede mentir:
//
//   · sin resultado, o con un resultado roto, no se marca nada;
//   · una resistencia que disipa de más es `error`, y a media potencia `warn`;
//   · un LED por encima de su máximo absoluto es `error`;
//   · los medidores, las piezas al aire y las conexiones ideales no se marcan;
//   · un tipo que no está en el catálogo no se marca (no hay ficha que comparar).

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

const CAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'js/parts/catalog.json'), 'utf8')).items;

/* Circuito mínimo con lo que haga falta. */
const circuit = comps => ({ comps, wires: [] });
const comp = (id, type) => ({ id, type, ref: id });

/* Resultado del solucionador con las medidas que se le digan. */
function result(measures) {
  const el = new Map();
  for (const [id, m] of Object.entries(measures)) el.set(id, { v: 0, i: 0, p: 0, ...m });
  return { ok: true, el, leds: new Map() };
}

(async () => {
  const { overLimits, partOfType, measuredOf } = await at('js/sim/limits.js');

  await test('`measuredOf` recoge lo medido, en absoluto y sin medidores', () => {
    const c = circuit([comp('R1', 'resistor'), comp('M1', 'meter'), comp('D1', 'led')]);
    const res = result({ R1: { i: -0.02, v: 5, p: 0.1 }, M1: { i: 1, v: 1, p: 1, meter: true }, D1: { i: 0.02, v: 2, p: 0.04, floating: true } });
    const m = measuredOf(c, res);
    assert.deepEqual([...m.keys()], ['R1'], 'entró algo que no se mide');
    assert.deepEqual(m.get('R1'), { i: 0.02, v: 5, p: 0.1 }, 'no recogió los valores en absoluto');
    assert.equal(measuredOf(c, null).size, 0);
    assert.equal(measuredOf(c, { ok: false, el: new Map() }).size, 0);
  });

  await test('sin catálogo no se marca nada', () => {
    const c = circuit([comp('R1', 'resistor')]);
    assert.equal(overLimits(c, result({ R1: { p: 9 } }), []).size, 0);
    assert.equal(overLimits(c, result({ R1: { p: 9 } }), null).size, 0);
  });

  await test('sin resultado, o con el resultado roto, no se marca nada', () => {
    const c = circuit([comp('R1', 'resistor')]);
    assert.equal(overLimits(c, null, CAT).size, 0);
    assert.equal(overLimits(c, { ok: false, el: new Map() }, CAT).size, 0);
  });

  await test('una resistencia que disipa 1,1 W en un cuarto de vatio es error', () => {
    /* Es el caso del ejemplo del LED con la resistencia a 10 Ω. */
    const c = circuit([comp('R1', 'resistor')]);
    const m = overLimits(c, result({ R1: { p: 1.1 } }), CAT);
    assert.equal(m.get('R1'), 'error');
  });

  await test('a media potencia sólo avisa', () => {
    /* El catálogo dice: por encima de la mitad ya se calienta. */
    const c = circuit([comp('R1', 'resistor')]);
    assert.equal(overLimits(c, result({ R1: { p: 0.2 } }), CAT).get('R1'), 'warn');
  });

  await test('por debajo de la mitad no dice nada', () => {
    const c = circuit([comp('R1', 'resistor')]);
    assert.equal(overLimits(c, result({ R1: { p: 0.05 } }), CAT).size, 0);
  });

  await test('un LED con 35 mA se pasa del máximo absoluto', () => {
    const c = circuit([comp('D1', 'led')]);
    assert.equal(overLimits(c, result({ D1: { i: 0.035, p: 0.07 } }), CAT).get('D1'), 'error');
  });

  await test('un LED con 25 mA pasa de lo recomendado pero no del absoluto', () => {
    const c = circuit([comp('D1', 'led')]);
    assert.equal(overLimits(c, result({ D1: { i: 0.025 } }), CAT).get('D1'), 'warn');
  });

  await test('medidores, piezas al aire e ideales no se marcan', () => {
    const c = circuit([comp('M1', 'meter'), comp('R1', 'resistor'), comp('R2', 'resistor')]);
    const m = overLimits(c, result({
      M1: { p: 9, meter: true },
      R1: { p: 9, floating: true },
      R2: { p: 9, ideal: true }
    }), CAT);
    assert.equal(m.size, 0);
  });

  await test('un tipo sin ficha en el catálogo no se marca', () => {
    const c = circuit([comp('S1', 'switch')]);
    assert.equal(overLimits(c, result({ S1: { p: 9 } }), CAT).size, 0);
  });

  await test('la corriente en negativo cuenta igual: se mira el valor absoluto', () => {
    const c = circuit([comp('D1', 'led')]);
    assert.equal(overLimits(c, result({ D1: { i: -0.035 } }), CAT).get('D1'), 'error');
  });

  await test('una pieza que no está en el resultado se salta sin romper', () => {
    const c = circuit([comp('R1', 'resistor'), comp('R2', 'resistor')]);
    const m = overLimits(c, result({ R1: { p: 1.1 } }), CAT);
    assert.equal(m.size, 1);
    assert.equal(m.get('R1'), 'error');
  });

  await test('partOfType encuentra la ficha y devuelve null si no está', () => {
    assert.equal(partOfType(CAT, 'led').id, 'led-5mm-red');
    assert.equal(partOfType(CAT, 'no-existe'), null);
    assert.equal(partOfType(null, 'led'), null);
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
