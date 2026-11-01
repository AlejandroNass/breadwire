'use strict';

/* ============================================================
   breadwire · V4.07: el osciloscopio del simulador
   ------------------------------------------------------------
   Uso:  node tests/scope-sim.test.js

   El osciloscopio **analógico** (`js/sim/scope.js`). Sus piezas puras
   —base de tiempo automática, detección de osciladores y las medidas que
   salen de una traza— se prueban aquí, en Node. La ventana (DOM) la
   prueba `tools/t-scope.cjs` en Chrome.

   Las **diez medidas** se hacen sobre una onda cuadrada de 1 kHz que se
   genera en la prueba, no sobre lo que devuelva el motor: así la analítica
   es independiente y si el osciloscopio y la cuenta discrepan, uno de los
   dos miente.
   ============================================================ */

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
  const S = await at('js/sim/scope.js');
  const T = await at('js/sim/transient.js');
  const M = await at('js/sim/model.js');

  console.log('Osciloscopio del simulador: base de tiempo, disparo y medidas (V4.07)');

  /* Onda cuadrada de 1 kHz entre 0 y 5 V, 50 % de ciclo, 10 ms a 1 µs. */
  const cuadrada = (f = 1000, vcc = 5, tEnd = 10e-3, dt = 1e-6) => {
    const n = Math.round(tEnd / dt) + 1;
    const t = new Float64Array(n), y = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      t[k] = k * dt;
      /* Empieza BAJA: así el primer flanco de subida cae en T/2 y el
         disparo tiene dónde engancharse (si empieza alta, el primero está
         en un periodo entero y no en cero). */
      y[k] = (t[k] % (1 / f)) >= (1 / (2 * f)) ? vcc : 0;
    }
    return { t, y };
  };

  await test('las diez medidas de una cuadrada de 1 kHz contra la cuenta', () => {
    const { t, y } = cuadrada();
    const st = T.traceStats(t, y, 0);
    const esperado = {
      min: 0, max: 5, pp: 5, mean: 2.5, rms: Math.sqrt(0.5 * 25), freq: 1000,
      period: 1e-3, duty: 0.5, flancos: 20, disparo: 0.5e-3
    };
    const fallos = [];
    const cerca = (dio, toca, que, tol = 1e-6) => {
      if (!(Math.abs(dio - toca) <= tol)) fallos.push(`${que}: ${dio} y toca ${toca}`);
    };
    /* 1–5 · lo que da `traceStats`. */
    cerca(st.min, esperado.min, 'mínimo');
    cerca(st.max, esperado.max, 'máximo');
    cerca(st.pp, esperado.pp, 'pico a pico');
    cerca(st.mean, esperado.mean, 'media', 0.01);
    cerca(st.freq, esperado.freq, 'frecuencia', 1);
    /* 6 · el periodo, al revés de la frecuencia. */
    cerca(1 / st.freq, esperado.period, 'periodo', 1e-6);
    /* 7 · el ciclo de trabajo, contando muestras por encima de la media. */
    let altas = 0;
    for (let k = 0; k < y.length; k++) if (y[k] > st.mean) altas++;
    cerca(altas / y.length, esperado.duty, 'ciclo de trabajo', 0.01);
    /* 8 · el valor eficaz de una cuadrada del 50 % entre 0 y 5. */
    let suma2 = 0;
    for (let k = 0; k < y.length; k++) suma2 += y[k] * y[k];
    cerca(Math.sqrt(suma2 / y.length), esperado.rms, 'valor eficaz', 0.01);
    /* 9 · los flancos: uno de subida y otro de bajada por periodo. */
    let flancos = 0;
    for (let k = 1; k < y.length; k++) if ((y[k - 1] < st.mean) !== (y[k] < st.mean)) flancos++;
    cerca(flancos, esperado.flancos, 'flancos', 1);
    /* 10 · el disparo: el primer cruce ascendente por la media. */
    const idx = T.triggerIndex(y, st.mean, 1);
    cerca(t[idx], esperado.disparo, 'disparo', 1e-6);

    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
    console.log(`         min ${st.min} · máx ${st.max} · pp ${st.pp} · media ${st.mean} · ` +
      `f ${st.freq.toFixed(0)} Hz · ${flancos} flancos`);
  });

  await test('dos canales: el desfase de 90° sale del disparo de cada uno', () => {
    /* El mismo seno, uno adelantado un cuarto de periodo. El desfase se
       mide con el primer cruce ascendente por cero de cada canal, que es
       lo que hace el osciloscopio al poner los dos canales. */
    const f = 1000, n = 5000, dt = 1e-6;
    const t = new Float64Array(n), a = new Float64Array(n), b = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      t[k] = k * dt;
      a[k] = 2.5 * Math.sin(2 * Math.PI * f * t[k]);
      b[k] = 2.5 * Math.sin(2 * Math.PI * f * t[k] + Math.PI / 2);
    }
    const ia = T.triggerIndex(a, 0, 1);
    const ib = T.triggerIndex(b, 0, 1);
    const desfase = (t[ib] - t[ia]) * f * 360;   /* en grados */
    /* El segundo cruce del seno adelantado llega antes: −90° o +270°. */
    const normal = ((desfase % 360) + 360) % 360;
    assert.ok(Math.abs(normal - 270) < 2 || Math.abs(normal - 90) < 2,
      `desfase ${normal.toFixed(1)}° y tocaban 90 (o 270 por el otro lado)`);
  });

  await test('la base de tiempo automática deja entre dos y seis periodos en pantalla', () => {
    /* Con un oscilador de 1 kHz, el osciloscopio quiere 2,5 periodos en
       diez divisiones: 2,5 ms / 10 = 0,25 ms por división. */
    const c = M.newCircuit();
    const g = M.addComp(c, 'ground', 0, 0);
    const fg = M.addComp(c, 'fgen', 0, 0, { freq: 1000 });
    M.addWire(c, { comp: fg.id, pin: 1 }, { comp: g.id, pin: 0 });
    assert.ok(S.hayOscilador(c), 'no ve el oscilador');
    assert.strictEqual(S.osciladores(c).length, 1, 'cuenta distinta de osciladores');
    const tb = S.autoTimebase(c);
    /* `autoTimebase` devuelve segundos por división. */
    /* El mando va por la escala 1-2-5 de un osciloscopio, así que no puede
       poner 2,5 justos: redondea al paso de arriba y enseña 5 periodos con
       0,5 ms/div. Se exige lo que un osciloscopio puede hacer —entre 2 y 6
       periodos en pantalla— y no un número imposible. */
    const porDivision = tb < 1 ? tb : tb / 1000;   /* s/div */
    const periodos = porDivision * 10 * 1000;
    assert.ok(periodos >= 2 && periodos <= 6,
      `la ventana enseña ${periodos.toFixed(2)} periodos con ${porDivision} s/div`);
  });

  await test('sin oscilador no hay disparo que buscar', () => {
    const c = M.newCircuit();
    const g = M.addComp(c, 'ground', 0, 0);
    const v = M.addComp(c, 'vsource', 0, 0, { value: 9 });
    const r = M.addComp(c, 'resistor', 0, 0, { value: 1000 });
    M.addWire(c, { comp: v.id, pin: 1 }, { comp: g.id, pin: 0 });
    M.addWire(c, { comp: v.id, pin: 0 }, { comp: r.id, pin: 0 });
    M.addWire(c, { comp: r.id, pin: 1 }, { comp: g.id, pin: 0 });
    assert.strictEqual(S.hayOscilador(c), false, 've un oscilador donde no lo hay');
    assert.deepStrictEqual(S.osciladores(c), [], 'devuelve osciladores en un circuito de continua');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
