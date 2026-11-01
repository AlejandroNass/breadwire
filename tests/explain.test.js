'use strict';

// Run: node tests/explain.test.js
//
// V5.15 · «cómo se resuelve»: los cinco pasos con los números del circuito.
//
// Lo que se comprueba, y por qué así:
//
//   · que estén **los cinco pasos** y en orden (impedancias, ecuaciones,
//     matriz, solución, balance);
//   · que las impedancias del paso 1 sean las del motor (`impedanceOf`);
//   · que la matriz del paso 3 sea **cuadrada** y del tamaño de las
//     incógnitas que dice;
//   · que el paso 4 **sea** la solución del motor —no una segunda
//     implementación que podría desviarse—, comparando nodo a nodo y pieza
//     a pieza;
//   · que en las filas de nudo **A·x − b = 0** (la ley de corrientes, que es
//     la ecuación que se está enseñando);
//   · y que el balance del paso 5 cierre.
//
// Se hace sobre **ocho circuitos** que entre todos usan todos los tipos de
// pieza del entorno: continua, alterna, RLC, trifásica, acoplado, fuente
// controlada, operacional y transformador. El banco de 60 problemas (V5.14)
// comprueba aparte que el motor da la respuesta correcta; aquí lo que se
// demuestra es que **lo que se enseña es lo que el motor hace**.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const cerca = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const mod = z => Math.hypot(z.re, z.im);

(async () => {
  const M = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'sim', 'model.js')).href);
  const AN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);
  const EX = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'explain.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
  const gnd = c => M.addComp(c, 'ground', 0, 600);

  console.log('Análisis · «cómo se resuelve» (V5.15)');

  /* ---------- los ocho circuitos ---------- */

  const circuitos = {};

  /* 1 · continua: divisor */
  circuitos.divisor = (() => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0, { value: 9 });
    const r1 = M.addComp(c, 'resistor', 0, 100, { value: 1000 });
    const r2 = M.addComp(c, 'resistor', 0, 200, { value: 2000 });
    const g = gnd(c);
    link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 1, g, 0); link(c, v, 1, g, 0);
    return { c, opts: { mode: 'dc' } };
  })();

  /* 2 · alterna: RC */
  circuitos.rc = (() => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 0, 0, { value: 10, phase: 0 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: 1000 });
    const cap = M.addComp(c, 'capacitor', 0, 200, { value: 1e-6 });
    const g = gnd(c);
    link(c, v, 0, r, 0); link(c, r, 1, cap, 0); link(c, cap, 1, g, 0); link(c, v, 1, g, 0);
    return { c, opts: { mode: 'ac', freq: 60 } };
  })();

  /* 3 · RLC serie */
  circuitos.rlc = (() => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 0, 0, { value: 5, phase: 0 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: 20 });
    const l = M.addComp(c, 'inductor', 0, 200, { value: 10e-3 });
    const cap = M.addComp(c, 'capacitor', 0, 300, { value: 1e-6 });
    const g = gnd(c);
    link(c, v, 0, r, 0); link(c, r, 1, l, 0); link(c, l, 1, cap, 0); link(c, cap, 1, g, 0); link(c, v, 1, g, 0);
    return { c, opts: { mode: 'ac', freq: 1591.5 } };
  })();

  /* 4 · trifásica en estrella */
  circuitos.trifasica = (() => {
    const c = M.newCircuit();
    const f = M.addComp(c, 'trifasica', 0, 0, { value: 220 });
    const cargas = [0, 1, 2].map(k => M.addComp(c, 'resistor', 100, 100 + k * 50, { value: 10 }));
    const g = gnd(c);
    cargas.forEach((z, k) => link(c, f, k, z, 0));
    cargas.forEach(z => link(c, z, 1, g, 0));
    link(c, f, 3, g, 0);
    return { c, opts: { mode: 'ac', freq: 50 } };
  })();

  /* 5 · bobinas acopladas */
  circuitos.acoplado = (() => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 0, 0, { value: 10, phase: 0 });
    const l1 = M.addComp(c, 'inductor', 0, 100, { value: 0.01 });
    const l2 = M.addComp(c, 'inductor', 0, 200, { value: 0.04 });
    const rl = M.addComp(c, 'resistor', 0, 300, { value: 100 });
    const g = gnd(c);
    l1.couple = l2.id; l1.k = 0.5;
    link(c, v, 0, l1, 0); link(c, l1, 1, g, 0); link(c, v, 1, g, 0);
    link(c, l2, 0, rl, 0); link(c, rl, 1, l2, 1); link(c, l2, 1, g, 0);
    return { c, opts: { mode: 'ac', freq: 1000 } };
  })();

  /* 6 · fuente controlada */
  circuitos.vcvs = (() => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0, { value: 9 });
    const r1 = M.addComp(c, 'resistor', 0, 100, { value: 1000 });
    const r2 = M.addComp(c, 'resistor', 0, 200, { value: 1000 });
    const e = M.addComp(c, 'vcvs', 0, 300, { value: 2 });
    const rl = M.addComp(c, 'resistor', 0, 400, { value: 1000 });
    const g = gnd(c);
    link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 1, g, 0); link(c, v, 1, g, 0);
    link(c, e, 2, r1, 1); link(c, e, 3, g, 0);
    link(c, e, 0, rl, 0); link(c, e, 1, g, 0); link(c, rl, 1, g, 0);
    return { c, opts: { mode: 'dc' } };
  })();

  /* 7 · operacional no inversor */
  circuitos.opamp = (() => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0, { value: 1 });
    const u = M.addComp(c, 'opamp', 0, 200, {});
    const r1 = M.addComp(c, 'resistor', 0, 300, { value: 1000 });
    const r2 = M.addComp(c, 'resistor', 0, 400, { value: 9000 });
    const g = gnd(c);
    link(c, v, 0, u, 0); link(c, v, 1, g, 0);
    link(c, u, 1, r1, 0); link(c, r1, 1, g, 0);
    link(c, u, 2, r2, 0); link(c, r2, 1, u, 1);
    return { c, opts: { mode: 'dc' } };
  })();

  /* 8 · transformador */
  circuitos.trafo = (() => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0, { value: 10 });
    const t = M.addComp(c, 'transformer', 0, 200, { value: 2 });
    const rl = M.addComp(c, 'resistor', 0, 300, { value: 100 });
    const g = gnd(c);
    link(c, v, 0, t, 0); link(c, t, 1, g, 0); link(c, v, 1, g, 0);
    link(c, t, 2, rl, 0); link(c, rl, 1, t, 3); link(c, t, 3, g, 0);
    return { c, opts: { mode: 'dc' } };
  })();

  const nombres = Object.keys(circuitos);

  /* ---------- los cinco pasos, en los ocho ---------- */

  await test('los cinco pasos están, en orden y con título', () => {
    for (const n of nombres) {
      const { c, opts } = circuitos[n];
      const ex = EX.explicar(c, opts);
      assert.ok(ex.ok, n + ': no explicó (' + ex.error + ')');
      assert.strictEqual(ex.pasos.length, 5, n + ': no hay cinco pasos');
      const titulos = ex.pasos.map(p => p.titulo);
      assert.deepStrictEqual(titulos, ['Impedancias', 'Ecuaciones de nudo', 'Matriz A·x = b', 'Solución', 'Balance'],
        n + ': los títulos no son los cinco de la ficha');
      for (const p of ex.pasos) {
        assert.ok(Array.isArray(p.lineas) && p.lineas.length > 0, n + ': el paso ' + p.n + ' está vacío');
      }
    }
  });

  await test('paso 1: las impedancias son las que calcula el motor', () => {
    for (const n of nombres) {
      const { c, opts } = circuitos[n];
      const ex = EX.explicar(c, opts);
      const omega = ex.resultado.omega;
      for (const comp of c.comps) {
        const z = AN.impedanceOf(comp, omega);
        if (!z) continue;
        const dicho = ex.impedancias.find(e => e.ref === comp.ref);
        assert.ok(dicho, n + ': falta la impedancia de ' + comp.ref);
        assert.ok(cerca(mod(dicho.z), mod(z), 1e-12) && cerca(dicho.z.re, z.re, 1e-12),
          `${n}: ${comp.ref} dice ${mod(dicho.z)} y el motor ${mod(z)}`);
      }
    }
  });

  await test('paso 3: la matriz es cuadrada y del tamaño de las incógnitas', () => {
    for (const n of nombres) {
      const { c, opts } = circuitos[n];
      const ex = EX.explicar(c, opts);
      const t = ex.resultado.trace;
      const N = t.A.length;
      assert.ok(N > 0, n + ': matriz vacía');
      assert.strictEqual(t.A[0].length, N, n + ': la matriz no es cuadrada');
      assert.strictEqual(t.z.length, N, n + ': el término independiente no mide lo mismo');
      assert.strictEqual(ex.incognitas.length, N, n + ': las incógnitas no cuadran con la matriz');
      /* Y las líneas de la matriz son N. */
      assert.strictEqual(ex.pasos[2].lineas.length, N + 1, n + ': faltan filas en el paso 3');
    }
  });

  await test('paso 4: la solución es la del motor, nodo a nodo y pieza a pieza', () => {
    for (const n of nombres) {
      const { c, opts } = circuitos[n];
      const ex = EX.explicar(c, opts);
      const directo = AN.analyze(c, opts);
      for (let i = 0; i < ex.resultado.v.length; i++) {
        const a = ex.resultado.v[i], b = directo.v[i];
        assert.ok(cerca(a.re, b.re, 1e-12) && cerca(a.im, b.im, 1e-12), n + ': el nodo ' + i + ' no coincide');
      }
      for (const [id, e] of directo.el) {
        const f = ex.resultado.el.get(id);
        assert.ok(f && cerca(mod(f.v), mod(e.v), 1e-12), n + ': la pieza ' + id + ' no coincide');
      }
    }
  });

  await test('la ley de corrientes se cumple en cada nudo: A·x − b = 0', () => {
    for (const n of nombres) {
      const { c, opts } = circuitos[n];
      const ex = EX.explicar(c, opts);
      const r = EX.residuo(ex.resultado);
      assert.ok(r < 1e-9, `${n}: el residuo de las filas de nudo es ${r}`);
    }
  });

  await test('paso 5: el balance cierra en los ocho', () => {
    for (const n of nombres) {
      const { c, opts } = circuitos[n];
      const ex = EX.explicar(c, opts);
      assert.ok(ex.pasos[4].cierra, n + ': el balance no cierra');
      assert.ok(/cierra/.test(ex.pasos[4].lineas[2]), n + ': el texto del balance no lo dice');
    }
  });

  /* ---------- los números que se enseñan ---------- */

  await test('en el divisor, el paso 4 dice 6 V y el paso 1 las dos resistencias', () => {
    const { c, opts } = circuitos.divisor;
    const ex = EX.explicar(c, opts);
    const texto = ex.pasos[3].lineas.join(' | ');
    assert.ok(/6\b/.test(texto), 'no aparece el 6 V de la salida: ' + texto.slice(0, 120));
    assert.ok(ex.pasos[0].lineas.some(l => /R1: Z = 1000/.test(l)), 'no está la impedancia de R1');
    assert.ok(ex.pasos[0].lineas.some(l => /R2: Z = 2000/.test(l)), 'no está la de R2');
  });

  await test('en el RC, el paso 1 da la impedancia compleja del condensador', () => {
    const { c, opts } = circuitos.rc;
    const ex = EX.explicar(c, opts);
    const c1 = ex.impedancias.find(e => e.tipo === 'capacitor');
    assert.ok(c1 && Math.abs(c1.z.im) > 1, 'la impedancia del condensador no es imaginaria: ' + (c1 && c1.z.im));
    const linea = ex.pasos[0].lineas.find(l => l.startsWith('C1:'));
    assert.ok(linea && /j/.test(linea), 'la línea del condensador no lleva j: ' + linea);
  });

  await test('un circuito que no resuelve lo dice, no inventa los pasos', () => {
    const c = M.newCircuit();
    const r = M.addComp(c, 'resistor', 0, 0, { value: 1000 });
    const g = gnd(c);
    link(c, r, 1, g, 0);
    const ex = EX.explicar(c, { mode: 'dc' });
    assert.strictEqual(ex.ok, false, 'debería no resolver');
    assert.strictEqual(ex.pasos.length, 0, 'no debería inventar pasos');
    assert.ok(ex.error, 'no dice por qué');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
