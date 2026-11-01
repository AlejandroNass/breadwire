'use strict';

// Run: node tests/teoremas.test.js
//
// V5.10 · los teoremas menores, comprobados contra el motor.
//
//   · **Millman** — tres ramas en paralelo se reducen a una fuente; el
//     resultado se contrasta con lo que resuelve `analyze` en el mismo
//     circuito.
//   · **Reciprocidad** — la fuente en la puerta 1 y la medida en la 2 dan
//     lo mismo que al revés.
//   · **Sustitución** — cambiar una rama por una fuente de su misma tensión
//     no cambia nada más.
//   · **Compensación** — cambiar una R en ΔR cambia la corriente como dice
//     la fórmula, con la impedancia de Thévenin medida aparte.
//   · **Dualidad** — la admitancia del dual es la impedancia del original.
//
// Todas las respuestas están calculadas a mano.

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
  const AN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);
  const CX = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'complex.js')).href);
  const T = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'teoremas.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
  const C = (a, b = 0) => CX.C(a, b);

  console.log('Análisis · teoremas menores (V5.10)');

  /* ---------- Millman ---------- */

  /* Tres ramas en paralelo al nodo A: 10 V/1 k, 5 V/2 k y 0 V/1 k. */
  function tresRamas() {
    const c = M.newCircuit();
    const a = M.addComp(c, 'vsource', 100, 200, { value: 10 });
    const r1 = M.addComp(c, 'resistor', 100, 300, { value: 1000 });
    const b = M.addComp(c, 'vsource', 220, 200, { value: 5 });
    const r2 = M.addComp(c, 'resistor', 220, 300, { value: 2000 });
    const d = M.addComp(c, 'vsource', 340, 200, { value: 0 });
    const r3 = M.addComp(c, 'resistor', 340, 300, { value: 1000 });
    const g = M.addComp(c, 'ground', 220, 460);
    /* Las tres fuentes con el + en el nodo común (arriba). */
    link(c, a, 0, b, 0); link(c, b, 0, d, 0);
    link(c, a, 1, r1, 0); link(c, b, 1, r2, 0); link(c, d, 1, r3, 0);
    link(c, r1, 1, g, 0); link(c, r2, 1, g, 0); link(c, r3, 1, g, 0);
    return { c, a, r1, g };
  }

  await test('Millman: 10/1k, 5/2k y 0/1k en paralelo dan 5 V', () => {
    const r = T.millman([
      { v: C(10), z: C(1000) },
      { v: C(5), z: C(2000) },
      { v: C(0), z: C(1000) }
    ]);
    assert.ok(cerca(r.v.re, 5), 'la tensión de Millman no es 5 V: ' + r.v.re);
    assert.ok(cerca(r.z.re, 400, 1e-9), 'la impedancia equivalente no es 400 Ω: ' + r.z.re);
  });

  await test('Millman coincide con lo que resuelve el motor', () => {
    const { c, a } = tresRamas();
    const res = AN.analyze(c, { mode: 'dc' });
    assert.ok(res.ok, 'el análisis falló: ' + res.error);
    const n = res.nets.compNodes.get(a.id)[0];
    assert.ok(cerca(res.v[n].re, 5, 1e-9), 'el nodo común no está a 5 V: ' + res.v[n].re);
  });

  /* ---------- reciprocidad ---------- */

  /* T con Ra y Rb en serie y Rc a tierra por el punto medio. Las dos
     puertas son los extremos, y en cada una va una fuente: la de 10 V que
     excita y una de 0 V que **mide** la corriente que entra por esa puerta.
     Esa es la formulación correcta de la reciprocidad: se compara la
     corriente de la puerta cortocircuitada, no la de una rama interna. */
  function redT({ fuenteEn = 1 } = {}) {
    const c = M.newCircuit();
    const ra = M.addComp(c, 'resistor', 180, 200, { value: 1000 });
    const rb = M.addComp(c, 'resistor', 300, 200, { value: 1000 });
    const rc = M.addComp(c, 'resistor', 240, 320, { value: 1000 });
    const g = M.addComp(c, 'ground', 240, 460);
    link(c, ra, 1, rb, 0); link(c, ra, 1, rc, 0); link(c, rc, 1, g, 0);
    const excit = M.addComp(c, 'vsource', 100, 200, { value: 10 });
    const mide = M.addComp(c, 'vsource', 400, 200, { value: 0 });
    if (fuenteEn === 1) {
      link(c, excit, 0, ra, 0); link(c, excit, 1, g, 0);
      link(c, mide, 0, rb, 1); link(c, mide, 1, g, 0);
    } else {
      link(c, excit, 0, rb, 1); link(c, excit, 1, g, 0);
      link(c, mide, 0, ra, 0); link(c, mide, 1, g, 0);
    }
    return { c, ra, rb, rc, g, excit, mide };
  }

  await test('reciprocidad: la corriente que entra por la puerta es la misma al revés', () => {
    const uno = redT({ fuenteEn: 1 });
    const dos = redT({ fuenteEn: 2 });
    const r1 = AN.analyze(uno.c, { mode: 'dc' });
    const r2 = AN.analyze(dos.c, { mode: 'dc' });
    assert.ok(r1.ok, 'la ida no resolvió: ' + r1.error);
    assert.ok(r2.ok, 'la vuelta no resolvió: ' + r2.error);
    const i1 = r1.el.get(uno.mide.id).i;
    const i2 = r2.el.get(dos.mide.id).i;
    /* 10 V repartidos entre 1 k y (1 k + 1 k ∥ 1 k) → 3,333 mA por la puerta. */
    assert.ok(cerca(modulo(i1), 10 / 3000, 1e-9), 'la ida no da 3,333 mA: ' + modulo(i1));
    assert.ok(T.esReciproca(i1, i2), 'la red no sale recíproca: ' + modulo(i1) + ' vs ' + modulo(i2));
  });

  /* ---------- sustitución ---------- */

  await test('sustitución: cambiar Rc por una fuente de su tensión no cambia el resto', () => {
    const antes = redT({ fuenteEn: 1 });
    const r1 = AN.analyze(antes.c, { mode: 'dc' });
    assert.ok(r1.ok, 'el análisis falló: ' + r1.error);
    const vRc = r1.el.get(antes.rc.id).v;          // 3,333 V
    assert.ok(cerca(vRc.re, 10 / 3, 1e-9), 'la tensión de Rc no es 3,333 V: ' + vRc.re);

    /* El mismo circuito con Rc cambiada por una fuente de ese valor. */
    const despues = redT({ fuenteEn: 1 });
    despues.c.comps = despues.c.comps.filter(x => x.id !== despues.rc.id);
    despues.c.wires = despues.c.wires.filter(w => w.a.comp !== despues.rc.id && w.b.comp !== despues.rc.id);
    const vs = M.addComp(despues.c, 'vsource', 240, 320, { value: 10 / 3 });
    const nM = despues.c.comps.find(x => x.id === despues.ra.id);
    link(despues.c, vs, 0, nM, 1); link(despues.c, vs, 1, despues.g, 0);
    const r2 = AN.analyze(despues.c, { mode: 'dc' });
    assert.ok(r2.ok, 'la sustitución no resolvió: ' + r2.error);
    const i2 = r2.el.get(despues.rb.id).i;
    const i1 = r1.el.get(antes.rb.id).i;
    assert.ok(T.esReciproca(i1, i2, 1e-9), 'el resto del circuito cambió: ' + modulo(i1) + ' vs ' + modulo(i2));
  });

  /* ---------- compensación ---------- */

  await test('compensación: +100 Ω en Ra cambia la corriente lo que dice la fórmula', () => {
    const uno = redT({ fuenteEn: 1 });
    const r1 = AN.analyze(uno.c, { mode: 'dc' });
    const i = r1.el.get(uno.ra.id).i;
    assert.ok(cerca(modulo(i), 10 / 1500, 1e-9), 'la corriente de Ra no es 6,667 mA: ' + modulo(i));

    /* La impedancia de Thévenin vista desde Ra con las fuentes apagadas:
       Rb en paralelo con Rc = 500 Ω. */
    const zth = C(500);
    const dz = C(100);
    const di = T.compensacion({ zth, z: C(1000), dz, i });

    /* Y el motor, con la resistencia cambiada a 1 100 Ω. */
    const dos = redT({ fuenteEn: 1 });
    dos.ra.value = 1100;
    const r2 = AN.analyze(dos.c, { mode: 'dc' });
    const i2 = r2.el.get(dos.ra.id).i;
    const real = CX.sub(i2, i);

    assert.ok(cerca(modulo(real), 0.4166666e-3, 1e-6), 'el cambio real no es 0,4167 mA: ' + modulo(real));
    assert.ok(cerca(modulo(di), modulo(real), 1e-6), 'la compensación no acierta: ' + modulo(di) + ' vs ' + modulo(real));
  });

  /* ---------- dualidad ---------- */

  await test('dualidad: la admitancia del dual es la impedancia del original', () => {
    const serie = { r: 10, l: 0.01, c: 1e-6 };
    for (const f of [50, 100, 1000, 5000]) {
      const w = 2 * Math.PI * f;
      const err = T.errorDualidad(serie, w);
      assert.ok(err < 1e-12, `a ${f} Hz el dual no coincide: error ${err}`);
    }
    /* Y con la cuenta escrita al lado, a ω = 1000 rad/s:
       Z = 10 + j10 − j1000 = 10 − j990. */
    const z = T.zSerieRLC(serie, 1000);
    assert.ok(cerca(z.re, 10) && cerca(z.im, 10 - 1000), 'Z no es 10 − j990: ' + z.re + ' ' + z.im);
    const y = T.yParalelaGCL(T.dualDeSerieRLC(serie), 1000);
    assert.ok(cerca(y.re, 10) && cerca(y.im, 10 - 1000), 'Y del dual no es 10 − j990');
  });

  await test('dualidad: en la resonancia las dos son resistivas puras', () => {
    const serie = { r: 10, l: 0.01, c: 1e-6 };
    const w0 = 1 / Math.sqrt(serie.l * serie.c);       // 10 000 rad/s
    const z = T.zSerieRLC(serie, w0);
    assert.ok(cerca(z.im, 0, 1e-9), 'en resonancia Z no es real: ' + z.im);
    assert.ok(cerca(z.re, 10), 'en resonancia Z no es 10 Ω: ' + z.re);
    assert.ok(T.errorDualidad(serie, w0) < 1e-12, 'el dual no coincide en resonancia');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
