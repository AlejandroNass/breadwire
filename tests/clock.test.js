'use strict';

/* Run: node tests/clock.test.js
 *
 * El «temporizador» del 097 no era un reloj único: cada pieza tenía su
 * periodo y convivían en la misma placa. Aquí se comprueba que
 * `tickClocks` respeta la frecuencia de cada reloj y que el paso a mano
 * (`tick`) sigue conmutando todos una sola vez.
 */

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', 'lab', name)).href;

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message));
  }
}

/* Cuenta los flancos con una propiedad observada en vez de muestrear el
   valor: un número par de flancos entre dos lecturas deja el reloj donde
   estaba y el muestreo diría que no se ha movido. */
function flips(L, hz, dt, total) {
  const lab = L.createLab();
  const c = L.addClock(lab, hz);
  let n = 0;
  let v = c.value;
  Object.defineProperty(c, 'value', {
    get: () => v,
    set: x => { if (x !== v) n++; v = x; },
    configurable: true
  });
  for (let t = 0; t < total; t += dt) L.tickClocks(lab, dt);
  return n;
}

(async () => {
  const L = await import(mod('engine.js'));

  test('reloj: cada frecuencia da los flancos que le tocan en un segundo', () => {
    assert.equal(flips(L, 0.5, 100, 4000), 4, '0,5 Hz → 4 flancos en 4 s');
    assert.equal(flips(L, 1, 100, 1000), 2, '1 Hz → 2 flancos');
    assert.equal(flips(L, 2, 100, 1000), 4, '2 Hz → 4 flancos');
    assert.equal(flips(L, 5, 100, 1000), 10, '5 Hz → 10 flancos');
    assert.equal(flips(L, 10, 30, 1000), 20, '10 Hz → 20 flancos');
  });

  test('reloj: dos relojes distintos no se arrastran entre sí', () => {
    const lab = L.createLab();
    const slow = L.addClock(lab, 1);
    const fast = L.addClock(lab, 5);
    let s = 0, f = 0, sv = slow.value, fv = fast.value;
    Object.defineProperty(slow, 'value', {
      get: () => sv, set: x => { if (x !== sv) s++; sv = x; }, configurable: true
    });
    Object.defineProperty(fast, 'value', {
      get: () => fv, set: x => { if (x !== fv) f++; fv = x; }, configurable: true
    });
    for (let t = 0; t < 1000; t += 50) L.tickClocks(lab, 50);
    assert.equal(s, 2, 'el de 1 Hz hace dos flancos');
    assert.equal(f, 10, 'el de 5 Hz hace diez');
  });

  test('reloj: un paso largo pone al día al rápido sin desbocarse', () => {
    /* Un paso de 1,2 s con un reloj de 10 Hz son 24 flancos, no dos. */
    assert.equal(flips(L, 10, 1200, 2400), 48, 'dos pasos de 1,2 s → 48');
  });

  test('reloj: un reloj sin frecuencia declarada va a 1 Hz', () => {
    const lab = L.createLab();
    const c = L.addClock(lab, 0);
    c.hz = 0;
    let n = 0, v = c.value;
    Object.defineProperty(c, 'value', {
      get: () => v, set: x => { if (x !== v) n++; v = x; }, configurable: true
    });
    for (let t = 0; t < 1000; t += 100) L.tickClocks(lab, 100);
    assert.equal(n, 2, 'sin hz vale 1 Hz');
  });

  test('reloj: el botón Paso conmuta todos una sola vez', () => {
    const lab = L.createLab();
    const a = L.addClock(lab, 1);
    const b = L.addClock(lab, 10);
    L.tick(lab);
    assert.equal(a.value, 1, 'el lento conmuta');
    assert.equal(b.value, 1, 'el rápido también, una sola vez');
    L.tick(lab);
    assert.equal(a.value, 0, 'y vuelve');
    assert.equal(b.value, 0, 'y vuelve');
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
