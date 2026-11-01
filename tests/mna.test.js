'use strict';

/* ============================================================
   breadwire · V5.01: el motor MNA, con su residuo
   ------------------------------------------------------------
   Uso:  node tests/mna.test.js

   Lo que pide la ficha, y cómo se demuestra aquí:

     · **una incógnita por nodo y una por fuente de tensión**: se cuenta
       en los ocho ejemplos y tiene que dar `(nodos vivos − tierra) +
       fuentes de tensión + diodos`;
     · **LU con pivoteo**: `gauss()` resuelve un sistema que **necesita
       cambiar filas** (un cero en la diagonal) y el residuo ‖A·x − b‖
       se queda en 1e-12;
     · **residuo < 1e-10**: en cada ejemplo, la **ley de corrientes de
       Kirchhoff** nodo a nodo, con las corrientes que el motor ya
       devuelve. `A·x − b` en las filas de nodo *es* la suma de
       corrientes que salen de ese nodo, así que medir KCL es medir el
       residuo sin tocar el motor ni pedirle la matriz.

   No se toca `solver.js`: la prueba usa lo que ya devuelve (`v`, `el`,
   `unknowns`, `liveCount`) y `gauss`, que ya estaba exportada.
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
  const S = await at('js/sim/solver.js');
  const E = await at('js/sim/examples.js');

  console.log('Motor MNA: incógnitas, pivoteo y residuo (V5.01)');

  /* ---------- 1 · gauss con pivoteo ---------- */
  await test('gauss resuelve un sistema que necesita cambiar filas', () => {
    /* La primera fila empieza por 0: sin pivoteo, el primer paso divide
       entre cero. La solución se comprueba por el residuo, que no
       necesita saberse de antemano. */
    const A = [
      0, 2, 1,
      1, 1, 1,
      2, 1, 3
    ];
    const b = [5, 6, 10];
    const x = S.gauss(A, b, 3);
    assert.ok(x && x.length === 3, 'gauss no devolvió tres incógnitas');
    assert.ok(Array.from(x).every(Number.isFinite), `hay un valor no finito: ${Array.from(x)}`);
    /* Residuo máximo, fila a fila. */
    let peor = 0;
    for (let i = 0; i < 3; i++) {
      let suma = 0;
      for (let j = 0; j < 3; j++) suma += A[i * 3 + j] * x[j];
      peor = Math.max(peor, Math.abs(suma - b[i]));
    }
    assert.ok(peor < 1e-12, `residuo ${peor} en un sistema 3×3 con pivoteo`);
  });

  await test('gauss no se rompe con una matriz que ya es triangular', () => {
    const A = [2, 1, 0, 3];
    const b = [3, 3];
    const x = S.gauss(A, b, 2);
    /* 2x + y = 3, 3y = 3 → y = 1, x = 1. */
    assert.ok(Math.abs(x[0] - 1) < 1e-12 && Math.abs(x[1] - 1) < 1e-12, `dio ${Array.from(x)}`);
  });

  /* ---------- 2 y 3 · los ocho ejemplos ---------- */
  /* Cómo se cuenta una incógnita más por fuente: las de tensión (y el
     generador en continua y la bobina, que el motor mete como fuente de
     0 V) llevan su corriente; los diodos y LED, su linealización. */
  const ES_FUENTE = new Set(['vsource', 'fgen', 'inductor']);
  const esFuente = c => ES_FUENTE.has(c.type) || (c.type === 'meter' && c.mode === 'A');
  const esDiodo = c => c.type === 'diode' || c.type === 'led';

  /* El signo es el mismo para todas las piezas: la corriente que devuelve
     el motor va de la pata 0 a la pata 1, así que sale del nodo 0 y entra
     en el 1. En una fuente de tensión eso da un valor **negativo** (la
     corriente entra por el positivo y sale por el negativo), y por eso
     cuadra el divisor: +4,5 mA por R1 y −4,5 mA por la fuente.
     Invertirla «porque es una fuente» la cuenta dos veces —costó un
     intento darse cuenta: el residuo salía justo el doble—. */
  const signo = (tipo, a) => (a === 0 ? +1 : -1);

  await test('cada ejemplo: una incógnita por nodo y una por fuente, y KCL a 1e-10', () => {
    const fallos = [];
    const resumen = [];
    for (const ex of E.EXAMPLES) {
      const c = ex.build();
      const r = S.simulate(c, {});
      if (!r.ok) { fallos.push(`${ex.id}: no resolvió (${r.error})`); continue; }

      /* Incógnitas: nodos vivos menos tierra, más fuentes, más diodos. */
      const fuentes = c.comps.filter(esFuente).length;
      const diodos = c.comps.filter(esDiodo).length;
      const esperadas = (r.liveCount - 1) + fuentes + diodos;
      if (r.unknowns !== esperadas) {
        fallos.push(`${ex.id}: ${r.unknowns} incógnitas y tocaban ${esperadas} ` +
          `(${r.liveCount - 1} nodos + ${fuentes} fuentes + ${diodos} diodos)`);
      }

      /* KCL nodo a nodo, con las corrientes que devuelve el motor. */
      const suma = new Map();
      for (const comp of c.comps) {
        const e = r.el.get(comp.id);
        const nodos = r.nets.compNodes.get(comp.id);
        if (!e || !nodos || nodos[0] === nodos[1]) continue;
        if (e.i === undefined || e.i === null) continue;
        if (comp.type === 'ground' || comp.type === 'switch') continue;
        for (let k = 0; k < 2; k++) {
          const nd = nodos[k];
          if (nd === 0) continue;                 /* la tierra es el retorno */
          suma.set(nd, (suma.get(nd) || 0) + signo(comp.type, k) * e.i);
        }
      }
      let peor = 0, donde = 0;
      for (const [nd, s] of suma) {
        if (Math.abs(s) > peor) { peor = Math.abs(s); donde = nd; }
      }
      if (peor > 1e-10) fallos.push(`${ex.id}: KCL de ${peor.toExponential(2)} A en el nodo ${donde}`);
      resumen.push(`${ex.id} ${peor === 0 ? '0' : peor.toExponential(1)}`);
    }
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
    console.log('         residuo por ejemplo (A): ' + resumen.join(' · '));
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
