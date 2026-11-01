'use strict';

// Run: node tests/calc.test.js
//
// V5.20 · la calculadora de fasores, con 100 expresiones.
//
// Lo que se prueba es lo que el alumno escribe en clase: rectangular,
// polar, paralelo, precedencia, funciones y los errores que tienen que
// dar mensaje en vez de un número. Las respuestas están calculadas aquí,
// con la aritmética del propio test, no copiadas del evaluador.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const CA = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'calc.js')).href);
  const CX = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'complex.js')).href);

  console.log('Calculadora de fasores (V5.20)');

  const cerca = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

  /* ---------- la tabla de las 100 ---------- */
  const casos = [];

  /* A · aritmética y precedencia: 40. Se calculan con la aritmética normal
     de JavaScript sobre números reales, que es la referencia. */
  const a = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  for (const x of a) {
    casos.push([`${x}+${x}`, 2 * x, 0]);
    casos.push([`${x}*${x}`, x * x, 0]);
    casos.push([`${x}*2+1`, 2 * x + 1, 0]);          // × antes que +
    casos.push([`1+${x}*2`, 1 + 2 * x, 0]);
  }

  /* B · polar a rectangular: 20. */
  for (const [m, deg] of [[10, 30], [10, 45], [10, 60], [10, 90], [5, 180],
    [2, 0], [120, 0], [1, -90], [3, 30], [4, 60]]) {
    const r = (deg * Math.PI) / 180;
    casos.push([`${m}∠${deg}`, m * Math.cos(r), m * Math.sin(r)]);
    casos.push([`${m}<${deg}`, m * Math.cos(r), m * Math.sin(r)]);
  }

  /* C · rectangulares y su conjugado: 20. */
  for (const [re, im] of [[3, 4], [1, -1], [-2, 5], [0, 2], [7, 0], [1, 1], [5, -12], [-3, -4], [2, 2], [10, 10]]) {
    casos.push([`${re}+${im}j`, re, im]);
    casos.push([`conj(${re}+${im}j)`, re, -im]);
  }

  /* D · paralelo: 10. par(R, R) = R/2 y par(R, R, R) = R/3. */
  for (const r of [10, 100, 1000, 4700, 220, 33, 1000, 250, 680, 1]) {
    casos.push([`par(${r}, ${r})`, r / 2, 0]);
  }

  /* E · funciones: 10. */
  casos.push(['sqrt(9)', 3, 0]);
  casos.push(['inv(4)', 0.25, 0]);
  casos.push(['abs(3+4j)', 5, 0]);
  casos.push(['ang(0+1j)', 90, 0]);
  casos.push(['re(3+4j)', 3, 0]);
  casos.push(['im(3+4j)', 4, 0]);
  casos.push(['2^10', 1024, 0]);
  casos.push(['polar(10, 90)', 0, 10]);
  casos.push(['rad(180)', Math.PI, 0]);
  casos.push(['deg(1)', 180 / Math.PI, 0]);

  await test(`la tabla tiene 100 expresiones (tiene ${casos.length})`, () => {
    assert.strictEqual(casos.length, 100);
  });

  await test('las 100 dan el valor que dicen', () => {
    const malos = [];
    for (const [src, re, im] of casos) {
      let v;
      try { v = CA.evaluate(src); }
      catch (e) { malos.push(`${src} → ${e.message}`); continue; }
      if (!cerca(v.re, re) || !cerca(v.im, im)) {
        malos.push(`${src} → ${v.re}${v.im >= 0 ? '+' : ''}${v.im}j, se esperaba ${re}${im >= 0 ? '+' : ''}${im}j`);
      }
    }
    assert.deepStrictEqual(malos.slice(0, 8), [], `${malos.length} de 100 mal`);
  });

  /* ---------- rectangular ↔ polar ---------- */

  await test('rectangular ↔ polar: ida y vuelta sin pérdida', () => {
    const originales = [[3, 4], [-2, 7], [0, -5], [12, 0], [-1, -1]];
    for (const [re, im] of originales) {
      const z = CX.C(re, im);
      const m = CX.abs(z), d = CX.argDeg(z);
      const vuelta = CX.polar(m, d);
      assert.ok(cerca(vuelta.re, re, 1e-12) && cerca(vuelta.im, im, 1e-12),
        `${re}+${im}j vuelve como ${vuelta.re}+${vuelta.im}j`);
    }
  });

  await test('el módulo y el ángulo de 3+4j son 5 y 53,13°', () => {
    const z = CA.evaluate('3+4j');
    assert.ok(cerca(CX.abs(z), 5), 'el módulo no es 5');
    assert.ok(cerca(CX.argDeg(z), 53.13010235415598, 1e-12), 'el ángulo no es 53,13°: ' + CX.argDeg(z));
  });

  /* ---------- el «ans» y la frecuencia ---------- */

  await test('ans es el resultado anterior y ω sale de la frecuencia', () => {
    const ans = CX.C(2, 3);
    const doble = CA.evaluate('ans*2', { ans });
    assert.ok(cerca(doble.re, 4) && cerca(doble.im, 6), 'ans*2 no da 4+6j');
    const w = CA.evaluate('w', { f: 50 });
    assert.ok(cerca(w.re, 2 * Math.PI * 50), 'ω a 50 Hz no es 314,16: ' + w.re);
  });

  await test('sin ans, «ans» avisa en vez de dar cero', () => {
    assert.throws(() => CA.evaluate('ans*2'), /anterior/i);
  });

  /* ---------- errores con mensaje ---------- */

  await test('los errores dicen qué pasa, no devuelven un número', () => {
    const casosMalo = ['', '2+', '(1+2', '1/0', 'x+1', '10max', '2^^3', 'par(1)'];
    for (const src of casosMalo) {
      assert.throws(() => CA.evaluate(src), (e) => {
        assert.ok(e instanceof CA.CalcError, `«${src}» no dio un CalcError`);
        assert.ok(typeof e.message === 'string' && e.message.length > 3, `«${src}» no trae mensaje`);
        return true;
      }, `«${src}» no falló`);
    }
  });

  await test('una expresión vacía no es un cero silencioso', () => {
    assert.throws(() => CA.evaluate('   '), /Escribe/i);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
