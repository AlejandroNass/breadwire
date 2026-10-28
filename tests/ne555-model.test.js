'use strict';

// Run: node tests/ne555-model.test.js
//
// El biestable del 555 con sus dos comparadores (plan 06 · N-17), sin motor.
//
// Es la mitad que falta de N-17 y la que decide si el 555 oscila: el
// solucionador de continua no puede con él porque no tiene tiempo, así que
// el modelo vive aparte, con estado, y se enchufará al bucle del transitorio.
// Aquí se prueba solo, que es lo que permite escribirlo sin romper nada.
//
// Las cuatro reglas, en el orden de la hoja de datos:
//   1. RESET a 0 manda sobre todo.
//   2. TRIG < Vcc/3 pone el biestable, aunque THRESH esté alto.
//   3. THRESH > 2·Vcc/3 lo quita.
//   4. Entre umbral y umbral, se queda como estaba (y eso es lo que oscila).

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
  const { createNe555, stepNe555, advanceNe555, VCC_DEFAULT } = await at('js/sim/ne555-model.js');

  await test('arranca con la salida a 0 y la descarga conduciendo', () => {
    const st = createNe555(9);
    assert.equal(st.out, 0);
    assert.equal(st.disch, true);
    assert.equal(st.vcc, 9);
  });

  await test('sin tensión en las patas no cambia de idea', () => {
    const st = createNe555(5);
    const r = stepNe555(st, { trig: 5, thresh: 0, reset: 5 });
    assert.equal(r.out, 0, 'se queda a 0');
    assert.equal(r.why, 'hold');
  });

  await test('TRIG por debajo de Vcc/3 lo pone', () => {
    const st = createNe555(9);
    const r = stepNe555(st, { trig: 1, thresh: 0, reset: 9 });
    assert.equal(r.out, 1);
    assert.equal(r.disch, false, 'con la salida alta no descarga');
    assert.equal(r.why, 'set');
  });

  await test('THRESH por encima de 2·Vcc/3 lo quita', () => {
    const st = { vcc: 9, out: 1, disch: false };
    const r = stepNe555(st, { trig: 9, thresh: 7, reset: 9 });
    assert.equal(r.out, 0);
    assert.equal(r.disch, true);
    assert.equal(r.why, 'clear');
  });

  await test('entre los dos umbrales se queda como estaba', () => {
    const alto = { vcc: 9, out: 1, disch: false };
    const bajo = { vcc: 9, out: 0, disch: true };
    const medio = { trig: 4.5, thresh: 4.5, reset: 9 };   /* entre 3 y 6 V */
    assert.equal(stepNe555(alto, medio).out, 1, 'si estaba alto, sigue alto');
    assert.equal(stepNe555(bajo, medio).out, 0, 'si estaba bajo, sigue bajo');
    assert.equal(stepNe555(alto, medio).why, 'hold');
  });

  await test('RESET a 0 manda sobre todo', () => {
    const alto = { vcc: 9, out: 1, disch: false };
    /* Con TRIG disparando y RESET bajo, gana RESET. */
    const r = stepNe555(alto, { trig: 0, thresh: 9, reset: 0 });
    assert.equal(r.out, 0);
    assert.equal(r.why, 'reset');
  });

  await test('si TRIG y THRESH llegan a la vez, gana TRIG', () => {
    /* Hoja de datos: el disparo tiene prioridad sobre el umbral. */
    const st = { vcc: 9, out: 0, disch: true };
    const r = stepNe555(st, { trig: 1, thresh: 8, reset: 9 });
    assert.equal(r.out, 1);
    assert.equal(r.why, 'set');
  });

  await test('los umbrales son Vcc/3 y 2·Vcc/3, no números fijos', () => {
    /* Con 5 V: 1,67 y 3,33. Con 12 V: 4 y 8. */
    assert.equal(stepNe555({ vcc: 5, out: 0, disch: true }, { trig: 1.6, thresh: 0, reset: 5 }).out, 1);
    assert.equal(stepNe555({ vcc: 5, out: 0, disch: true }, { trig: 1.7, thresh: 0, reset: 5 }).out, 0);
    assert.equal(stepNe555({ vcc: 12, out: 1, disch: false }, { trig: 12, thresh: 8.1, reset: 12 }).out, 0);
    assert.equal(stepNe555({ vcc: 12, out: 1, disch: false }, { trig: 12, thresh: 7.9, reset: 12 }).out, 1);
  });

  await test('sin RESET conectado se supone a Vcc', () => {
    /* Es lo normal: si nadie lo baja, no está en reset. */
    const st = { vcc: 9, out: 0, disch: true };
    assert.equal(stepNe555(st, { trig: 1, thresh: 0 }).out, 1);
  });

  await test('advanceNe555 deja el estado puesto para el paso siguiente', () => {
    const st = createNe555(9);
    advanceNe555(st, { trig: 1, thresh: 0, reset: 9 });
    assert.equal(st.out, 1);
    assert.equal(st.last, 'set');
    /* Y en el paso siguiente, sin nada en las patas, sigue alto: eso es
       recordar, y es lo que hace que oscile. */
    advanceNe555(st, { trig: 9, thresh: 4.5, reset: 9 });
    assert.equal(st.out, 1, 'sigue alto entre umbrales');
  });

  await test('un ciclo completo de carga y descarga: sube y baja', () => {
    /* Se le da de comer como lo haría el condensador del astable: THRESH
       sube hasta pasar 2/3 (baja), luego TRIG baja hasta pasar 1/3 (sube). */
    const st = createNe555(9);
    const serie = [
      { trig: 9, thresh: 2, reset: 9 },   /* descargado: TRIG aún alto */
      { trig: 9, thresh: 7, reset: 9 },   /* pasa 2/3 → baja */
      { trig: 9, thresh: 5, reset: 9 },   /* entre umbrales: sigue bajo */
      { trig: 2, thresh: 1, reset: 9 },   /* pasa 1/3 → sube */
      { trig: 5, thresh: 3, reset: 9 }    /* entre umbrales: sigue alto */
    ];
    const salidas = serie.map(v => { advanceNe555(st, v); return st.out; });
    assert.deepEqual(salidas, [0, 0, 0, 1, 1]);
  });

  await test('el valor por defecto de Vcc es 5', () => {
    assert.equal(VCC_DEFAULT, 5);
    assert.equal(createNe555().vcc, 5);
    assert.equal(createNe555(-3).vcc, 5, 'un Vcc imposible cae en 5');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
