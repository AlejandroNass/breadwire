'use strict';

// Run: node tests/banco-generado.test.js
//
// V5.15 · el banco generado: miles de circuitos con respuesta escrita de
// antemano.
//
// Los ejemplos de libro (`libro-ejemplos.test.js`) demuestran que el motor
// acierta en los casos que un autor eligió a mano. Esto demuestra lo otro:
// que acierta **siempre**, también en los circuitos que nadie eligió. Se
// generan con una semilla fija —para que el fallo se pueda repetir— y la
// respuesta se calcula con la fórmula cerrada, no con el motor: si los dos
// coinciden, o los dos son el mismo error o los dos están bien, y como la
// fórmula es de tres líneas y el motor es un nodal modificado, lo segundo es
// lo probable.
//
// La semilla es fija a propósito: un banco que cambia en cada ejecución no
// se puede reproducir cuando falla.
//
// Nada de esto sustituye a los libros: los libros dicen **qué** es correcto,
// esto dice **cuántas veces** se cumple.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

/* Un generador congruencial lineal: reproducible, sin dependencias y
   suficiente para repartir valores. */
function azar(semilla) {
  let s = semilla >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

const cerca = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

(async () => {
  const M = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'sim', 'model.js')).href);
  const AN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
  const gnd = c => M.addComp(c, 'ground', 0, 500);
  const z = v => (typeof v === 'number' ? { re: v, im: 0 } : v);

  console.log('Banco generado · miles de circuitos con la respuesta escrita de antemano (V5.15)');

  /* ------------------------------------------------------------
     Divisor resistivo · 1 000 casos
     ------------------------------------------------------------
     Vout = Vs · R2 / (R1 + R2), y la corriente I = Vs / (R1 + R2). Es la
     ley de Ohm y nada más; si el nodal falla aquí, falla en todo. */
  await test('1 000 divisores resistivos dan Vs·R2/(R1+R2)', () => {
    const r = azar(20261103);
    for (let k = 0; k < 1000; k++) {
      const vs = 1 + r() * 23;                 // 1 … 24 V
      const r1 = 10 + r() * 9990;              // 10 Ω … 10 kΩ
      const r2 = 10 + r() * 9990;
      const c = M.newCircuit();
      const v = M.addComp(c, 'vsource', 0, 0, { value: vs });
      const a = M.addComp(c, 'resistor', 100, 100, { value: r1 });
      const b = M.addComp(c, 'resistor', 200, 100, { value: r2 });
      const g = gnd(c);
      link(c, v, 0, a, 0); link(c, a, 1, b, 0); link(c, b, 1, g, 0); link(c, v, 1, g, 0);
      const res = AN.analyze(c, { mode: 'dc' });
      const vout = z(res.el.get(b.id).v).re;
      const esperado = vs * r2 / (r1 + r2);
      if (!cerca(vout, esperado, 1e-9)) {
        assert.fail('caso ' + k + ': ' + vout + ' en vez de ' + esperado);
      }
      const i = z(res.el.get(a.id).i).re;
      if (!cerca(Math.abs(i), vs / (r1 + r2), 1e-9)) {
        assert.fail('caso ' + k + ': la corriente no es Vs/(R1+R2)');
      }
    }
  });

  /* ------------------------------------------------------------
     RC en serie · 1 000 casos
     ------------------------------------------------------------
     Vc = Vs / (1 + jωRC): módulo Vs/√(1+(ωRC)²) y fase −arctan(ωRC). Se
     comprueban las dos, porque un motor puede acertar el módulo y equivocar
     el signo del desfase. */
  await test('1 000 RC en serie dan el módulo y la fase de 1/(1+jωRC)', () => {
    const r = azar(7);
    for (let k = 0; k < 1000; k++) {
      const vs = 1 + r() * 9;
      const R = 10 + r() * 9990;
      const C = 1e-9 + r() * 1e-5;
      const f = 10 + r() * 9990;
      const w = 2 * Math.PI * f;
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: vs, phase: 0 });
      const a = M.addComp(c, 'resistor', 100, 100, { value: R });
      const b = M.addComp(c, 'capacitor', 200, 100, { value: C });
      const g = gnd(c);
      link(c, v, 0, a, 0); link(c, a, 1, b, 0); link(c, b, 1, g, 0); link(c, v, 1, g, 0);
      const res = AN.analyze(c, { mode: 'ac', freq: f });
      const vc = z(res.el.get(b.id).v);
      const modulo = Math.hypot(vc.re, vc.im);
      const fase = Math.atan2(vc.im, vc.re);
      const x = w * R * C;
      const moduloEsperado = vs / Math.sqrt(1 + x * x);
      const faseEsperada = -Math.atan(x);
      if (!cerca(modulo, moduloEsperado, 1e-7)) {
        assert.fail('caso ' + k + ': |Vc| = ' + modulo + ' en vez de ' + moduloEsperado);
      }
      if (!cerca(fase, faseEsperada, 1e-6)) {
        assert.fail('caso ' + k + ': fase ' + fase + ' en vez de ' + faseEsperada);
      }
    }
  });

  /* ------------------------------------------------------------
     RLC en serie · 1 000 casos
     ------------------------------------------------------------
     I = Vs / (R + j(ωL − 1/(ωC))). Es el caso que más se rompe: la resta de
     las reactancias, el signo y la resonancia. Se generan valores a los dos
     lados de la resonancia a propósito. */
  await test('1 000 RLC en serie dan I = Vs/(R + j(ωL − 1/ωC))', () => {
    const r = azar(99);
    for (let k = 0; k < 1000; k++) {
      const vs = 1 + r() * 9;
      const R = 1 + r() * 99;
      const L = 1e-3 + r() * 0.5;
      const C = 1e-9 + r() * 1e-5;
      const f = 10 + r() * 9990;
      const w = 2 * Math.PI * f;
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: vs, phase: 0 });
      const a = M.addComp(c, 'resistor', 100, 100, { value: R });
      const b = M.addComp(c, 'inductor', 200, 100, { value: L });
      const d = M.addComp(c, 'capacitor', 300, 100, { value: C });
      const g = gnd(c);
      link(c, v, 0, a, 0); link(c, a, 1, b, 0); link(c, b, 1, d, 0); link(c, d, 1, g, 0); link(c, v, 1, g, 0);
      const res = AN.analyze(c, { mode: 'ac', freq: f });
      /* La corriente que da el motor para la fuente es la que **entra** en
         ella; la que el circuito recibe es la contraria. Se mide esa. */
      const i = z(res.el.get(v.id).i);
      const x = w * L - 1 / (w * C);
      const den = R * R + x * x;
      /* I = Vs / Z, con Z = R + jx. */
      const ir = vs * R / den;
      const ii = -vs * x / den;
      if (!cerca(-i.re, ir, 1e-6) || !cerca(-i.im, ii, 1e-6)) {
        assert.fail('caso ' + k + ': I = ' + (-i.re) + ' + j' + (-i.im) +
          ' en vez de ' + ir + ' + j' + ii);
      }
    }
  });

  /* ------------------------------------------------------------
     Puente de Wheatstone equilibrado · 200 casos
     ------------------------------------------------------------
     Con R1/R2 = R3/R4, la tensión entre los dos puntos medios es **cero**.
     No es una fórmula bonita: es una propiedad que se rompe en cuanto una
     rama se cablea mal, y por eso vale como prueba de topología. */
  await test('200 puentes equilibrados dan 0 V entre los puntos medios', () => {
    const r = azar(4242);
    for (let k = 0; k < 200; k++) {
      const vs = 1 + r() * 9;
      const r1 = 10 + r() * 990;
      const factor = 1 + r() * 9;
      const r2 = r1 / factor;
      const r3 = 10 + r() * 990;
      const r4 = r3 / factor;
      const c = M.newCircuit();
      const v = M.addComp(c, 'vsource', 0, 0, { value: vs });
      const a = M.addComp(c, 'resistor', 100, 100, { value: r1 });
      const b = M.addComp(c, 'resistor', 200, 100, { value: r2 });
      const d = M.addComp(c, 'resistor', 100, 200, { value: r3 });
      const e = M.addComp(c, 'resistor', 200, 200, { value: r4 });
      const g = gnd(c);
      /* Nodo alto: v+; los dos divisores cuelgan de él. */
      link(c, v, 0, a, 0); link(c, v, 1, g, 0);
      link(c, a, 1, b, 0); link(c, b, 1, g, 0);          // punto medio 1
      link(c, a, 0, d, 0); link(c, d, 1, e, 0); link(c, e, 1, g, 0);  // punto medio 2
      const res = AN.analyze(c, { mode: 'dc' });
      const v1 = z(res.el.get(b.id).v).re;
      const v2 = z(res.el.get(e.id).v).re;
      if (Math.abs(v1 - v2) > 1e-9 * Math.max(1, vs)) {
        assert.fail('caso ' + k + ': el puente no está a cero (' + v1 + ' y ' + v2 + ')');
      }
    }
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
