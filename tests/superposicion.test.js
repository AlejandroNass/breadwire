'use strict';

// Run: node tests/superposicion.test.js
//
// V5.09 · superposición y varias frecuencias.
//
// El circuito de prueba son **dos fuentes en serie con una resistencia**:
// 10 V a 60 Hz y 5 V a 180 Hz, que es el caso clásico de «dos fuentes de
// frecuencias distintas» (y el que no se puede resolver con un solo fasor).
//
// Lo que se comprueba:
//   · que el motor apaga la fuente que no toca (`soloFreq`) y por tanto
//     cada frecuencia se resuelve **sola**;
//   · que la suma se hace **en el tiempo** y no en fasores —dos fasores de
//     frecuencias distintas no se suman—, contra la cuenta escrita a mano:
//     v(t) = √2·(10·cos ω₁t + 5·cos ω₂t);
//   · que en t = 1/240 s las dos valen cero a la vez (ω₁t = π/2 y
//     ω₂t = 3π/2), que es un punto que una suma de módulos no acertaría.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const cerca = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const modulo = z => Math.hypot(z.re, z.im);

(async () => {
  const M = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'sim', 'model.js')).href);
  const SP = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'superposicion.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });

  console.log('Análisis · superposición y varias frecuencias (V5.09)');

  /* Las dos fuentes en serie con R, cableadas para que sus tensiones SUMEN
     en la resistencia: V2 va con el + hacia el lado de la tierra. */
  function dosFrecuencias({ v1 = 10, f1 = 60, v2 = 5, f2 = 180, r = 1000 } = {}) {
    const c = M.newCircuit();
    const s1 = M.addComp(c, 'vac', 100, 300, { value: v1, phase: 0 });
    s1.freq = f1;
    const s2 = M.addComp(c, 'vac', 300, 300, { value: v2, phase: 0 });
    s2.freq = f2;
    const rr = M.addComp(c, 'resistor', 200, 200, { value: r });
    const g = M.addComp(c, 'ground', 200, 460);
    link(c, s1, 0, rr, 0);
    link(c, rr, 1, s2, 1);
    link(c, s2, 0, s1, 1);
    link(c, s1, 1, g, 0);
    return { c, s1, s2, r: rr };
  }

  const w1 = 2 * Math.PI * 60, w2 = 2 * Math.PI * 180;

  await test('las dos frecuencias del circuito se leen y salen ordenadas', () => {
    const { c } = dosFrecuencias();
    assert.deepStrictEqual(SP.frecuencias(c, 60), [60, 180]);
    assert.ok(SP.hayVarias(c, 60), 'no ve que hay más de una frecuencia');
    const una = dosFrecuencias({ f2: 60 });
    assert.ok(!SP.hayVarias(una.c, 60), 'con las dos a 60 Hz no hay varias');
  });

  await test('cada frecuencia se resuelve sola: 10 V a 60 Hz y 5 V a 180 Hz', () => {
    const { c, r } = dosFrecuencias();
    const partes = SP.resolver(c, { mode: 'ac', freq: 60 });
    assert.strictEqual(partes.length, 2, 'no ha resuelto dos veces');
    assert.strictEqual(partes[0].f, 60);
    assert.strictEqual(partes[1].f, 180);
    const v60 = SP.fasorDe(partes[0].res, r.id, 'v');
    const v180 = SP.fasorDe(partes[1].res, r.id, 'v');
    assert.ok(cerca(modulo(v60), 10), 'a 60 Hz la resistencia no ve 10 V: ' + modulo(v60));
    assert.ok(cerca(modulo(v180), 5), 'a 180 Hz la resistencia no ve 5 V: ' + modulo(v180));
    /* Y la corriente, con su ley de Ohm en cada frecuencia. */
    const i60 = SP.fasorDe(partes[0].res, r.id, 'i');
    assert.ok(cerca(modulo(i60), 10 / 1000), 'la corriente a 60 Hz no es 10 mA');
  });

  await test('apagar la fuente que no toca es lo que hace que cada una salga sola', () => {
    /* Sin `soloFreq` el motor resuelve a una frecuencia y las dos fuentes
       están encendidas: a 60 Hz el resultado es 15 V, no 10. Es la
       diferencia entre «resolver una vez» y «superponer». */
    const { c, r } = dosFrecuencias();
    const todo = SP.resolver(c, { mode: 'ac', freq: 60 });
    const juntas = SP.fasorDe(todo[0].res, r.id, 'v');
    assert.ok(cerca(modulo(juntas), 10), 'con soloFreq a 60 Hz deberían ser 10 V, no ' + modulo(juntas));
  });

  await test('la suma es en el tiempo: v(0) = √2·(10 + 5) = 21,21 V', () => {
    const { c, r } = dosFrecuencias();
    const partes = SP.resolver(c, { mode: 'ac', freq: 60 });
    const v0 = SP.enElTiempo(partes, 0, res => SP.fasorDe(res, r.id, 'v'));
    assert.ok(cerca(v0, Math.SQRT2 * 15, 1e-9), 'v(0) no es √2·15: ' + v0);
  });

  await test('en t = 1/240 s las dos valen cero a la vez', () => {
    /* ω₁t = π/2 y ω₂t = 3π/2: los dos cosenos son cero. Una suma de
       módulos daría 15; la suma en el tiempo da 0. */
    const { c, r } = dosFrecuencias();
    const partes = SP.resolver(c, { mode: 'ac', freq: 60 });
    const t = 1 / 240;
    assert.ok(cerca(Math.cos(w1 * t), 0, 1e-12), 'la cuenta de referencia está mal (ω₁t)');
    assert.ok(cerca(Math.cos(w2 * t), 0, 1e-12), 'la cuenta de referencia está mal (ω₂t)');
    const v = SP.enElTiempo(partes, t, res => SP.fasorDe(res, r.id, 'v'));
    assert.ok(cerca(v, 0, 1e-9), 'en 1/240 s no da 0: ' + v);
  });

  await test('con fasores de pico no se multiplica por √2', () => {
    const { c, r } = dosFrecuencias();
    const partes = SP.resolver(c, { mode: 'ac', freq: 60 });
    const v0 = SP.enElTiempo(partes, 0, res => SP.fasorDe(res, r.id, 'v'), { peak: true });
    assert.ok(cerca(v0, 15, 1e-9), 'con pico, v(0) no es 15: ' + v0);
  });

  await test('el instante de máximo de la suma no es el de ninguna de las dos', () => {
    /* Se barre un periodo de la fundamental y se comprueba que el máximo
       supera a la fundamental sola (10√2 = 14,14) y que está donde dice la
       cuenta hecha a mano. */
    const { c, r } = dosFrecuencias();
    const partes = SP.resolver(c, { mode: 'ac', freq: 60 });
    let max = -Infinity, tMax = 0;
    for (let k = 0; k <= 2000; k++) {
      const t = (k / 2000) / 60;
      const v = SP.enElTiempo(partes, t, res => SP.fasorDe(res, r.id, 'v'));
      if (v > max) { max = v; tMax = t; }
    }
    assert.ok(max > Math.SQRT2 * 10, 'el máximo no supera a la fundamental sola: ' + max);
    assert.ok(max <= Math.SQRT2 * 15 + 1e-9, 'el máximo pasa de la suma de las amplitudes: ' + max);
    /* En ese instante, la cuenta cerrada tiene que dar lo mismo. */
    const v = Math.SQRT2 * (10 * Math.cos(w1 * tMax) + 5 * Math.cos(w2 * tMax));
    assert.ok(cerca(v, max, 1e-6), 'el máximo no coincide con la fórmula: ' + v + ' vs ' + max);
  });

  await test('sin fuentes de alterna, `resolver` no inventa: lo dice el motor', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 100, 300, { value: 9 });
    const r = M.addComp(c, 'resistor', 200, 300, { value: 1000 });
    const g = M.addComp(c, 'ground', 200, 460);
    link(c, v, 0, r, 0); link(c, r, 1, g, 0); link(c, v, 1, g, 0);
    const partes = SP.resolver(c, { mode: 'ac', freq: 60 });
    assert.strictEqual(partes.length, 1, 'debería haber una sola resolución');
    assert.strictEqual(partes[0].res.ok, false, 'no debería resolver sin fuente de alterna');
    assert.strictEqual(partes[0].res.error, 'noAcSource');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
