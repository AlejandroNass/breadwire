'use strict';

// Run: node tests/libro-ejemplos.test.js
//
// V5.14 · ejemplos resueltos de un libro, montados y comprobados contra el
// motor.
//
// `circuitos-libro.test.js` comprueba el banco de 60 problemas, pero su
// fuente dice `sin verificar`: los datos son propios y lo que se demuestra
// es que la respuesta es la correcta. Aquí se da el paso que faltaba —
// **el número sale del libro** —, con el enunciado leído de la página
// (texto y figura) y la respuesta copiada tal cual.
//
// Lo que se guarda de cada caso es lo mínimo para poder repetirlo: el
// libro, el ejemplo, la página del PDF, los valores de los componentes y la
// respuesta. Nada de prosa del libro.
//
// Dos avisos que costaron mirar dos veces:
//   · el libro REDONDEA. El ejemplo 4.16 da 9.54 V y el motor 9,538462;
//     se compara con el número exacto y se deja dicho cuál es el redondeo.
//   · en el 14.7 las frecuencias de media potencia son 49,01 y 51,01
//     krad/s, no 49 y 51: probar en el valor redondeado daría 7,035 A en
//     vez de 7,071 y se leería como un fallo del motor que no existe.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const mod = z => Math.hypot(z.re, z.im);
const cerca = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

(async () => {
  const M = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'sim', 'model.js')).href);
  const AN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
  const gnd = c => M.addComp(c, 'ground', 0, 500);

  console.log('Análisis · ejemplos resueltos del libro (V5.14)');

  /* ------------------------------------------------------------
     2.1 · una fuente de corriente sobre una resistencia
     ------------------------------------------------------------
     3 mA sobre 10 kΩ. El libro pide v, G y p y da 30 V, 100 µS y
     90 mW. Comprueba la ley de Ohm y la potencia en continua. */
  await test('ej. 2.1 · 3 mA sobre 10 kΩ: v = 30 V, p = 90 mW, G = 100 µS', () => {
    const c = M.newCircuit();
    const i = M.addComp(c, 'isource', 0, 0, { value: 3e-3 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: 10e3 });
    const g = gnd(c);
    link(c, i, 0, r, 0); link(c, i, 1, g, 0); link(c, r, 1, g, 0);
    const res = AN.analyze(c, { mode: 'dc' });
    assert.ok(cerca(mod(res.el.get(r.id).v), 30, 1e-9), 'v: ' + mod(res.el.get(r.id).v));
    assert.ok(cerca(Math.abs(res.el.get(r.id).s.re), 0.090, 1e-9),
      'p: ' + res.el.get(r.id).s.re);
    assert.ok(cerca(1 / 10e3, 100e-6, 1e-9), 'G no cuadra con 100 µS');
  });

  /* ------------------------------------------------------------
     4.16 · el equivalente de Thévenin y su carga
     ------------------------------------------------------------
     Fuente real: 12,4 V en vacío y 2,4 Ω de resistencia interna (el libro
     los obtiene de 12 V sobre 2 W). Con una carga de 8 Ω, el libro da
     9.54 V; el valor exacto es 12,4 · 8 / (2,4 + 8) = 9,538461… V. */
  await test('ej. 4.16 · Thévenin 12,4 V / 2,4 Ω con carga de 8 Ω: 9,538462 V', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0, { value: 12.4 });
    const rs = M.addComp(c, 'resistor', 0, 100, { value: 2.4 });
    const rl = M.addComp(c, 'resistor', 0, 200, { value: 8 });
    const g = gnd(c);
    link(c, v, 0, rs, 0); link(c, rs, 1, rl, 0); link(c, rl, 1, g, 0); link(c, v, 1, g, 0);
    const res = AN.analyze(c, { mode: 'dc' });
    const vL = mod(res.el.get(rl.id).v);
    assert.ok(cerca(vL, 12.4 * 8 / 10.4, 1e-9), 'v de carga: ' + vL);
    /* El libro redondea a 9.54: se deja comprobado que el redondeo es suyo. */
    assert.ok(Math.abs(vL - 9.54) < 0.005, 'el redondeo del libro no cuadra: ' + vL);
  });

  /* ------------------------------------------------------------
     14.7 · resonancia en serie
     ------------------------------------------------------------
     R = 2 Ω, L = 1 mH, C = 0,4 µF, fuente de 20 V de pico. El libro da
     ω₀ = 50 krad/s, B = 2 krad/s, Q = 25 y, en resonancia, I = 10 A.
     Las frecuencias de media potencia son ω₁ = −R/2L + √((R/2L)² + 1/LC)
     y ω₂ = R/2L + √(…), que valen 49,01 y 51,01 krad/s: el libro las
     escribe como 49 y 51 porque redondea. */
  await test('ej. 14.7 · serie RLC: ω₀ = 50 krad/s, Q = 25, I(ω₀) = 10 A, I(ω₁) = 10/√2', () => {
    const R = 2, L = 1e-3, C = 0.4e-6, V = 20;
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 0, 0, { value: V, phase: 0 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: R });
    const l = M.addComp(c, 'inductor', 0, 200, { value: L });
    const cap = M.addComp(c, 'capacitor', 0, 300, { value: C });
    const g = gnd(c);
    link(c, v, 0, r, 0); link(c, r, 1, l, 0); link(c, l, 1, cap, 0);
    link(c, cap, 1, g, 0); link(c, v, 1, g, 0);

    const w0 = 1 / Math.sqrt(L * C);
    assert.ok(cerca(w0, 50e3, 1e-9), 'ω₀: ' + w0);
    assert.ok(cerca(w0 * L / R, 25, 1e-9), 'Q: ' + (w0 * L / R));
    assert.ok(cerca(R / L, 2e3, 1e-9), 'B: ' + (R / L));

    const i0 = mod(AN.analyze(c, { mode: 'ac', freq: w0 / (2 * Math.PI) }).el.get(r.id).i);
    assert.ok(cerca(i0, 10, 1e-9), 'I(ω₀): ' + i0);

    const w1 = -R / (2 * L) + Math.sqrt(Math.pow(R / (2 * L), 2) + 1 / (L * C));
    const i1 = mod(AN.analyze(c, { mode: 'ac', freq: w1 / (2 * Math.PI) }).el.get(r.id).i);
    assert.ok(cerca(i1, 10 / Math.SQRT2, 1e-9), 'I(ω₁): ' + i1);

    /* Y el aviso, medido: en el 49 krad/s del libro el motor da 7,035 A,
       no 7,071. No es un fallo suyo, es que el libro redondea. */
    const iRedondeada = mod(AN.analyze(c, { mode: 'ac', freq: 49000 / (2 * Math.PI) }).el.get(r.id).i);
    assert.ok(Math.abs(iRedondeada - 10 / Math.SQRT2) > 0.03,
      'se esperaba que 49 krad/s NO diera media potencia, y da ' + iRedondeada);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
