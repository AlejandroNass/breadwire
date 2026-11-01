'use strict';

// Run: node tests/cuadripolos.test.js
//
// V5.08 · los cuadripolos (temas A10.01–A10.12 del temario).
//
// La red de referencia es una **T** con 10 Ω en serie, 30 Ω en la rama
// común y 20 Ω en serie al otro lado. Sus parámetros Z se leen a ojo
// (z₁₁ = 40, z₁₂ = z₂₁ = 30, z₂₂ = 50) y de ahí salen las otras tres
// familias, que es justo lo que se comprueba: que las cuatro describen la
// misma red.
//
// Las respuestas están calculadas a mano con las definiciones, no copiadas
// de la salida del módulo.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const cerca = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const cz = (a, b = 0) => ({ re: a, im: b });

(async () => {
  const CX = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'complex.js')).href);
  const Q = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'cuadripolos.js')).href);

  const C = (a, b = 0) => CX.C(a, b);

  console.log('Análisis · cuadripolos (V5.08)');

  /* La T de referencia, con sus Z leídos del dibujo. */
  const t = Q.desdeZ(C(40), C(30), C(30), C(50));

  await test('T de 10/30/20: los Z salen del dibujo y la red es recíproca', () => {
    assert.ok(cerca(t.z[0].re, 40), 'z₁₁ no es 40');
    assert.ok(cerca(t.z[1].re, 30) && cerca(t.z[2].re, 30), 'z₁₂ y z₂₁ no son 30');
    assert.ok(cerca(t.z[3].re, 50), 'z₂₂ no es 50');
    assert.ok(Q.esReciproco(t.abcd), 'la T no sale recíproca');
  });

  await test('ABCD de la T: A = 4/3, B = 110/3, C = 1/30, D = 5/3', () => {
    const [A, B, Cc, D] = t.abcd;
    assert.ok(cerca(A.re, 40 / 30), 'A no es 4/3: ' + A.re);
    assert.ok(cerca(B.re, 1100 / 30), 'B no es 110/3: ' + B.re);
    assert.ok(cerca(Cc.re, 1 / 30), 'C no es 1/30: ' + Cc.re);
    assert.ok(cerca(D.re, 50 / 30), 'D no es 5/3: ' + D.re);
    /* Y la comprobación que lo cierra todo: AD − BC = 1. */
    const det = CX.sub(CX.mul(A, D), CX.mul(B, Cc));
    assert.ok(cerca(det.re, 1) && cerca(det.im, 0), 'AD − BC no es 1: ' + det.re);
  });

  await test('Y de la T: la inversa de Z, y Z·Y = I', () => {
    assert.ok(cerca(t.y[0].re, 50 / 1100), 'y₁₁ no es 50/1100');
    assert.ok(cerca(t.y[1].re, -30 / 1100), 'y₁₂ no es −30/1100');
    assert.ok(cerca(t.y[2].re, -30 / 1100), 'y₂₁ no es −30/1100');
    assert.ok(cerca(t.y[3].re, 40 / 1100), 'y₂₂ no es 40/1100');
    /* Producto Z·Y = I, hecho a mano. */
    const p11 = CX.add(CX.mul(t.z[0], t.y[0]), CX.mul(t.z[1], t.y[2]));
    const p22 = CX.add(CX.mul(t.z[2], t.y[1]), CX.mul(t.z[3], t.y[3]));
    assert.ok(cerca(p11.re, 1) && cerca(p11.im, 0), 'Z·Y no da 1 en (1,1): ' + p11.re);
    assert.ok(cerca(p22.re, 1) && cerca(p22.im, 0), 'Z·Y no da 1 en (2,2): ' + p22.re);
  });

  await test('h de la T: 22, 0,6, −0,6 y 0,02', () => {
    assert.ok(cerca(t.h[0].re, 22), 'h₁₁ no es 22: ' + t.h[0].re);
    assert.ok(cerca(t.h[1].re, 0.6), 'h₁₂ no es 0,6: ' + t.h[1].re);
    assert.ok(cerca(t.h[2].re, -0.6), 'h₂₁ no es −0,6: ' + t.h[2].re);
    assert.ok(cerca(t.h[3].re, 0.02), 'h₂₂ no es 0,02: ' + t.h[3].re);
  });

  await test('las cuatro familias describen la misma red: ida y vuelta sin pérdida', () => {
    const porABCD = Q.desdeABCD(...t.abcd);
    assert.ok(cerca(porABCD.z[0].re, 40, 1e-12), 'volviendo por ABCD, z₁₁ no es 40');
    const porY = Q.desdeY(...t.y);
    assert.ok(cerca(porY.z[3].re, 50, 1e-12), 'volviendo por Y, z₂₂ no es 50');
    const porH = Q.desdeH(...t.h);
    assert.ok(cerca(porH.z[1].re, 30, 1e-12), 'volviendo por h, z₁₂ no es 30');
  });

  await test('recíproca y simétrica: la T equilibrada es las dos cosas', () => {
    const sim = Q.desdeZ(C(40), C(30), C(30), C(40));
    assert.ok(Q.esReciproco(sim.abcd), 'la T equilibrada no es recíproca');
    assert.ok(Q.esSimetrico(sim.abcd), 'la T equilibrada no es simétrica');
    const noSim = Q.desdeZ(C(40), C(30), C(30), C(50));
    assert.ok(!Q.esSimetrico(noSim.abcd), 'una T desequilibrada no debería salir simétrica');
  });

  await test('con carga: Zin = (A·Z_L + B)/(C·Z_L + D)', () => {
    const r = Q.conCarga(t.abcd, C(50));
    /* (4/3·50 + 110/3)/(1/30·50 + 5/3) = (200/3 + 110/3)/(5/3 + 5/3) = 310/3 / 10/3 = 31. */
    assert.ok(cerca(r.zin.re, 31, 1e-9), 'Zin no es 31 Ω: ' + r.zin.re);
    assert.ok(cerca(r.zin.im, 0, 1e-9), 'Zin tiene parte imaginaria y no debería');
  });

  await test('una impedancia en serie y una admitancia en derivación', () => {
    const s = Q.serie(C(10));
    assert.deepStrictEqual(s.map(x => x.re), [1, 10, 0, 1], 'la serie no es [1, Z, 0, 1]');
    assert.ok(Q.esReciproco(s), 'la serie no sale recíproca');
    const d = Q.derivacion(C(0.1));
    assert.deepStrictEqual(d.map(x => x.re), [1, 0, 0.1, 1], 'la derivación no es [1, 0, Y, 1]');
    /* Una impedancia en serie no tiene parámetros Z finitos: se dice. */
    const zs = Q.desdeABCD(...s);
    assert.strictEqual(zs.z, null, 'con C = 0 los Z tienen que ser null, no un número inventado');
    assert.ok(cerca(zs.y[0].re, 0.1, 1e-12), 'su Y sí existe y y₁₁ = 1/Z = 0,1');
  });

  await test('cascada: serie de 10 Ω y luego 0,1 S dan [[2, 10], [0,1, 1]]', () => {
    const p = Q.serie(C(10));
    const q = Q.derivacion(C(0.1));
    const r = Q.cascada(p, q);
    assert.ok(cerca(r[0].re, 2), 'A no es 2: ' + r[0].re);
    assert.ok(cerca(r[1].re, 10), 'B no es 10: ' + r[1].re);
    assert.ok(cerca(r[2].re, 0.1), 'C no es 0,1: ' + r[2].re);
    assert.ok(cerca(r[3].re, 1), 'D no es 1: ' + r[3].re);
    assert.ok(Q.esReciproco(r), 'la cascada no sale recíproca');
  });

  await test('cascada de dos cuadripolos iguales: el resultado no es el doble', () => {
    /* Dos T iguales en cascada: se comprueba contra el producto hecho a
       mano de las dos matrices, no contra el módulo. */
    const [A, B, Cc, D] = t.abcd;
    const r = Q.cascada(t.abcd, t.abcd);
    assert.ok(cerca(r[0].re, (A.re * A.re + B.re * Cc.re), 1e-9), 'A² no cuadra');
    assert.ok(cerca(r[1].re, (A.re * B.re + B.re * D.re), 1e-9), 'B² no cuadra');
    assert.ok(Q.esReciproco(r), 'la cascada de dos recíprocas no es recíproca');
  });

  await test('con números complejos: la T con bobina y condensador', () => {
    /* z₁₂ = j10, z₂₂ = 5 − j20: lo que sale de una red con reactancias. */
    const c = Q.desdeZ(C(10, 5), C(0, 10), C(0, 10), C(5, -20));
    assert.ok(Q.esReciproco(c.abcd), 'la red compleja no sale recíproca');
    /* Y la impedancia de entrada con carga resistiva tiene las dos partes. */
    const r = Q.conCarga(c.abcd, C(50));
    assert.ok(r.zin.re !== 0 && r.zin.im !== 0, 'Zin debería ser compleja');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
