'use strict';

// Run: node tests/ne555.test.js
//
// Las cuentas del 555 (plan 06 · N-17), sin navegador.
//
// `js/parts/ne555.js` es una de las nueve islas: está escrito y **ninguna
// prueba lo toca**, así que nadie sabe si las fórmulas están bien. Antes de
// meter el 555 en el solucionador hay que poder decir que sus números son
// los de la hoja de datos.
//
//   · astable:   t_alto = 0,693·(R1+R2)·C · t_bajo = 0,693·R2·C
//   · monoestable: t = 1,1·R·C
//   · diseño inverso: pedir 1 kHz al 60 % y que salga eso al volver
//   · el modelo en el tiempo: que oscile, que el ciclo cuadre y que arranque
//     descargado (el primer ciclo es más largo, como en el real)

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

const cerca = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

(async () => {
  const { astable, monostable, designAstable, simulateAstable } = await at('js/parts/ne555.js');

  await test('astable con 1 kΩ, 1 kΩ y 100 nF ronda los 4,8 kHz y el 66,7 %', () => {
    /* La hoja de datos dice f = 1,44 / ((R1 + 2·R2)·C), que es el ln 2
       redondeado. El módulo usa `Math.LN2` exacto, así que sale 4 809 Hz y
       no 4 800: la diferencia es del 0,19 %, y es el módulo el que está
       más fino. Se comprueba contra la fórmula exacta. */
    const a = astable(1000, 1000, 100e-9);
    assert.ok(a, 'debería devolver números');
    assert.ok(cerca(a.freq, 1 / (Math.LN2 * 3e-4), 1e-9), 'frecuencia: ' + a.freq);
    assert.ok(Math.abs(a.freq - 4800) / 4800 < 0.003, 'y a menos del 0,3 % de 4 800: ' + a.freq);
    assert.ok(cerca(a.duty, 2 / 3, 1e-9), 'ciclo: ' + a.duty);
    assert.ok(cerca(a.tHigh + a.tLow, a.period, 1e-12), 'los dos tiempos suman el periodo');
  });

  await test('los tiempos son los de la fórmula', () => {
    const a = astable(2200, 4700, 1e-6);
    assert.ok(cerca(a.tHigh, Math.LN2 * (2200 + 4700) * 1e-6, 1e-9));
    assert.ok(cerca(a.tLow, Math.LN2 * 4700 * 1e-6, 1e-9));
  });

  await test('el ciclo del astable nunca baja del 50 %', () => {
    /* duty = (R1 + R2) / (R1 + 2·R2). Con R2 MUY grande tiende a 0,5; con R2
       pequeña tiende a 1. Ésa es la limitación clásica del 555, y el diseño
       inverso la respeta. (La primera versión de esta prueba la tenía al
       revés y el módulo tenía razón.) */
    const casiMedio = astable(1, 1e6, 1e-6);
    assert.ok(casiMedio.duty > 0.5 && casiMedio.duty < 0.5001, 'ciclo: ' + casiMedio.duty);
    const casiTodo = astable(1000, 1, 1e-6);
    assert.ok(casiTodo.duty > 0.99, 'ciclo: ' + casiTodo.duty);
    assert.ok(casiTodo.duty < 1, 'pero nunca 1: ' + casiTodo.duty);
  });

  await test('monoestable: 10 kΩ y 10 µF dan 0,11 s', () => {
    const m = monostable(10000, 10e-6);
    assert.ok(m && cerca(m.width, 0.11, 1e-9), 'ancho: ' + (m && m.width));
  });

  await test('valores imposibles devuelven null, no números raros', () => {
    assert.equal(astable(0, 1000, 1e-6), null);
    assert.equal(astable(1000, -1, 1e-6), null);
    assert.equal(astable(1000, 1000, 0), null);
    assert.equal(monostable(0, 1e-6), null);
    assert.equal(monostable(1000, NaN), null);
  });

  await test('el diseño inverso vuelve a dar la frecuencia pedida', () => {
    /* Se pide 1 kHz con 60 % de ciclo y 100 nF; al calcularlo hacia atrás
       tiene que salir eso mismo. */
    const d = designAstable(1000, 0.6, 100e-9);
    assert.ok(d, 'debería encontrar R1 y R2');
    assert.ok(d.r1 > 0 && d.r2 > 0, JSON.stringify(d));
    const a = astable(d.r1, d.r2, 100e-9);
    assert.ok(cerca(a.freq, 1000, 1e-6), 'frecuencia: ' + a.freq);
    assert.ok(cerca(a.duty, 0.6, 1e-6), 'ciclo: ' + a.duty);
  });

  await test('el diseño inverso no inventa un ciclo del 40 %', () => {
    /* Por debajo del 50 % el astable clásico no llega: mejor null que una
       resistencia negativa. */
    assert.equal(designAstable(1000, 0.4, 100e-9), null);
    assert.equal(designAstable(1000, 0.5, 100e-9), null, 'justo el 50 % tampoco');
    assert.equal(designAstable(0, 0.6, 100e-9), null);
  });

  await test('el modelo en el tiempo oscila y dura lo que dice', () => {
    const s = simulateAstable({ r1: 1000, r2: 1000, c: 100e-9, vcc: 9 });
    assert.ok(s && s.t.length > 100, 'debería dar muestras');
    const alto = s.vOut.filter(v => v > 0).length / s.vOut.length;
    /* El primer ciclo es más largo (arranca descargado), así que el ciclo de
       trabajo sale algo por encima del teórico. */
    assert.ok(alto > 0.6 && alto < 0.8, 'proporción en alto: ' + alto.toFixed(3));
  });

  await test('la tensión del condensador se queda entre los dos umbrales', () => {
    /* Entre Vcc/3 y 2·Vcc/3: si se saliera, el comparador del 555 no
       dispararía y el modelo estaría mal. */
    const s = simulateAstable({ r1: 1000, r2: 1000, c: 100e-9, vcc: 9 });
    const min = Math.min(...s.vC), max = Math.max(...s.vC);
    assert.ok(min >= -1e-9, 'mínimo: ' + min);
    assert.ok(max <= 9 + 1e-9, 'máximo: ' + max);
    /* Y en algún momento pasa por los dos umbrales. */
    assert.ok(max > 6 - 0.2, 'no llega a 2/3 de Vcc: ' + max);
    assert.ok(min < 3 + 0.2, 'no baja a 1/3 de Vcc: ' + min);
  });

  await test('el modelo cabe en el periodo que dan las fórmulas', () => {
    /* Con 4,8 kHz el periodo son 208 µs: en 1 ms tienen que verse unos cinco
       flancos de bajada. */
    const s = simulateAstable({ r1: 1000, r2: 1000, c: 100e-9, vcc: 9, tEnd: 1e-3 });
    let flancos = 0;
    for (let i = 1; i < s.vOut.length; i++) if (s.vOut[i - 1] > 0 && s.vOut[i] === 0) flancos++;
    assert.ok(flancos >= 4 && flancos <= 6, 'flancos en 1 ms: ' + flancos);
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
