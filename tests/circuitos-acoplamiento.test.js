'use strict';

// Run: node tests/circuitos-acoplamiento.test.js
//
// Bobinas acopladas en el entorno de Análisis (fase 5 · bloque 8 del
// temario, temas A8.02 a A8.10).
//
// El acoplamiento no es una pieza nueva: son dos bobinas normales, y una
// de ellas apunta a la otra (`couple`) con su `k` y su punto (`dot`). El
// motor deja de tratarlas como admitancias y les da una incógnita de
// corriente a cada una, porque su tensión depende de las DOS corrientes:
//
//     v1 = jωL1·i1 + jωM·i2        M = k·√(L1·L2)
//     v2 = jωM·i1 + jωL2·i2
//
// Las respuestas de aquí están calculadas a mano con esas dos ecuaciones,
// no copiadas de la salida del motor: si el convenio de puntos cambia de
// signo, esto se pone rojo.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const cerca = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const modulo = z => Math.hypot(z.re, z.im);

(async () => {
  const M = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'sim', 'model.js')).href);
  const AN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);
  const CX = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'complex.js')).href);
  const STORE = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'store.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });

  /* Dos bobinas en serie con una fuente. Devuelve las piezas para poder
     cambiar el punto de la segunda sin rehacer el circuito. */
  function enSerie({ la = 0.01, lb = 0.04, k = 0.5, dotB = true, valor = 10 } = {}) {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 100, 400, { value: valor, phase: 0 });
    const l1 = M.addComp(c, 'inductor', 200, 300, { value: la });
    const l2 = M.addComp(c, 'inductor', 300, 300, { value: lb, dot: dotB });
    l1.couple = l2.id;
    l1.k = k;
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, l1, 0); link(c, l1, 1, l2, 0); link(c, l2, 1, g, 0); link(c, v, 1, g, 0);
    return { c, l1, l2, v };
  }

  const f = 1000;
  const w = 2 * Math.PI * f;

  console.log('Análisis · bobinas acopladas (bloque 8)');

  /* ---------- M y el convenio de puntos ---------- */

  await test('M = k·√(L1·L2): en serie aditiva L = L1 + L2 + 2M', () => {
    const { c, l1 } = enSerie({ la: 0.01, lb: 0.04, k: 0.5, dotB: true });
    const r = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    const m = 0.5 * Math.sqrt(0.01 * 0.04);          // 0,01 H
    const leq = 0.01 + 0.04 + 2 * m;                 // 0,07 H
    const esperado = 10 / (w * leq);
    const i = modulo(r.el.get(l1.id).i);
    assert.ok(cerca(i, esperado, 1e-9),
      'la corriente no es la de L1+L2+2M: ' + i.toExponential(6) + ' frente a ' + esperado.toExponential(6));
    assert.ok(cerca(i, 0.0227364, 1e-6), 'no coincide con el valor a mano: ' + i);
  });

  await test('los dos puntos en la misma pata suman', () => {
    const uno = enSerie({ dotB: true });
    const dos = enSerie({ dotB: false });
    const conPunto = modulo(AN.analyze(uno.c, { mode: 'ac', freq: f }).el.get(uno.l1.id).i);
    const sinPunto = modulo(AN.analyze(dos.c, { mode: 'ac', freq: f }).el.get(dos.l1.id).i);
    assert.ok(conPunto < sinPunto,
      'con los puntos al mismo lado la inductancia total tiene que ser MAYOR (y la corriente menor)');
    /* Y la relación exacta: L_aditiva / L_sustractiva = (0,07 / 0,03) */
    assert.ok(cerca(sinPunto / conPunto, 0.07 / 0.03, 1e-9), 'la razón entre aditiva y sustractiva no es 7/3');
  });

  await test('un punto en la pata 1 resta: L = L1 + L2 − 2M', () => {
    const { c, l1 } = enSerie({ dotB: false });
    const r = AN.analyze(c, { mode: 'ac', freq: f });
    const leq = 0.01 + 0.04 - 2 * 0.01;              // 0,03 H
    const esperado = 10 / (w * leq);
    assert.ok(cerca(modulo(r.el.get(l1.id).i), esperado, 1e-9), 'no da la serie sustractiva');
    assert.ok(cerca(modulo(r.el.get(l1.id).i), 0.0530516, 1e-6), 'no coincide con el valor a mano');
  });

  /* ---------- el término cruzado ---------- */

  await test('secundario abierto: v2 = (M/L1)·v1', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 100, 400, { value: 10, phase: 0 });
    const l1 = M.addComp(c, 'inductor', 200, 300, { value: 0.01 });
    const l2 = M.addComp(c, 'inductor', 300, 300, { value: 0.04 });
    l1.couple = l2.id; l1.k = 0.5;
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, l1, 0); link(c, l1, 1, g, 0); link(c, l2, 0, g, 0); link(c, v, 1, g, 0);
    const r = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    const v2 = modulo(r.el.get(l2.id).v);
    const esperado = (0.01 / 0.01) * 10;             // M/L1 = 1 → 10 V
    assert.ok(cerca(v2, esperado, 1e-9), 'la tensión inducida no es (M/L1)·v1: ' + v2);
    assert.ok(modulo(r.el.get(l2.id).i) < 1e-12, 'con el secundario abierto no puede pasar corriente');
  });

  await test('impedancia reflejada: Zin = jωL1 + (ωM)²/(R + jωL2)', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 100, 400, { value: 10, phase: 0 });
    const l1 = M.addComp(c, 'inductor', 200, 300, { value: 0.01 });
    const l2 = M.addComp(c, 'inductor', 300, 300, { value: 0.04 });
    l1.couple = l2.id; l1.k = 0.5;
    const rl = M.addComp(c, 'resistor', 400, 300, { value: 100 });
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, l1, 0); link(c, l1, 1, g, 0); link(c, l2, 0, g, 0); link(c, l2, 1, rl, 0); link(c, rl, 1, g, 0); link(c, v, 1, g, 0);
    const r = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(r.ok, 'el análisis falló: ' + r.error);

    const mm = 0.5 * Math.sqrt(0.01 * 0.04);
    const z1 = { re: 0, im: w * 0.01 };
    const z2 = { re: 100, im: w * 0.04 };
    const num = { re: (w * mm) ** 2, im: 0 };
    const d = z2.re * z2.re + z2.im * z2.im;
    const ref = { re: (num.re * z2.re) / d, im: (-num.re * z2.im) / d };
    const zin = { re: z1.re + ref.re, im: z1.im + ref.im };

    const i1 = r.el.get(l1.id).i;
    const zmedida = { re: 10 / i1.re, im: 0 };        // sólo se compara el módulo
    const esperado = 10 / modulo(zin);
    assert.ok(cerca(modulo(i1), esperado, 1e-9),
      'la corriente del primario no es la de la impedancia reflejada: ' + modulo(i1) + ' frente a ' + esperado);
    assert.ok(zin.re > 0, 'la parte real reflejada tiene que ser positiva (la carga absorbe)');
    void zmedida;
  });

  /* ---------- continua y casos límite ---------- */

  await test('en continua las dos bobinas son cortos', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 100, 400, { value: 9 });
    const l1 = M.addComp(c, 'inductor', 200, 300, { value: 0.01 });
    const l2 = M.addComp(c, 'inductor', 300, 300, { value: 0.04 });
    l1.couple = l2.id; l1.k = 0.5;
    const rr = M.addComp(c, 'resistor', 400, 300, { value: 3 });
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, l1, 0); link(c, l1, 1, l2, 0); link(c, l2, 1, rr, 0); link(c, rr, 1, g, 0); link(c, v, 1, g, 0);
    const r = AN.analyze(c, { mode: 'dc' });
    assert.ok(r.ok, 'el análisis en continua falló: ' + r.error);
    assert.ok(cerca(modulo(r.el.get(rr.id).i), 3, 1e-9), 'la corriente no es 9 V / 3 Ω = 3 A');
  });

  await test('k mayor que 1 se limita al máximo físico y avisa', () => {
    const { c, l1 } = enSerie({ k: 1.4 });
    const r = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    assert.ok(r.warnings.some(x => String(x).startsWith('couplingClamped')),
      'tiene que avisar de que el acoplamiento se limitó');
    /* k = 1 → M = 0,02 → L = 0,01 + 0,04 + 0,04 = 0,09 H */
    const esperado = 10 / (w * 0.09);
    assert.ok(cerca(modulo(r.el.get(l1.id).i), esperado, 1e-9), 'no se limitó a k = 1');
  });

  await test('acoplada a una pieza que no existe: se comporta como suelta', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 100, 400, { value: 10, phase: 0 });
    const l1 = M.addComp(c, 'inductor', 200, 300, { value: 0.01, couple: 'no-existe' });
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, l1, 0); link(c, l1, 1, g, 0); link(c, v, 1, g, 0);
    const r = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    assert.ok(cerca(modulo(r.el.get(l1.id).i), 10 / (w * 0.01), 1e-9), 'no se resolvió como bobina suelta');
  });

  await test('acoplada consigo misma: se comporta como suelta', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 100, 400, { value: 10, phase: 0 });
    const l1 = M.addComp(c, 'inductor', 200, 300, { value: 0.01 });
    l1.couple = l1.id;
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, l1, 0); link(c, l1, 1, g, 0); link(c, v, 1, g, 0);
    const r = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    assert.ok(cerca(modulo(r.el.get(l1.id).i), 10 / (w * 0.01), 1e-9), 'no se resolvió como bobina suelta');
  });

  /* ---------- no se rompe lo que ya había ---------- */

  await test('sin acoplar, dos bobinas en serie siguen siendo L1 + L2', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 100, 400, { value: 10, phase: 0 });
    const l1 = M.addComp(c, 'inductor', 200, 300, { value: 0.01 });
    const l2 = M.addComp(c, 'inductor', 300, 300, { value: 0.04 });
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, l1, 0); link(c, l1, 1, l2, 0); link(c, l2, 1, g, 0); link(c, v, 1, g, 0);
    const r = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    assert.ok(cerca(modulo(r.el.get(l1.id).i), 10 / (w * 0.05), 1e-9),
      'la bobina suelta cambió de comportamiento: ' + modulo(r.el.get(l1.id).i));
  });

  await test('con acoplamiento, la potencia cuadra (Tellegen)', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 100, 400, { value: 10, phase: 0 });
    const l1 = M.addComp(c, 'inductor', 200, 300, { value: 0.01 });
    const l2 = M.addComp(c, 'inductor', 300, 300, { value: 0.04 });
    l1.couple = l2.id; l1.k = 0.5;
    const rr = M.addComp(c, 'resistor', 400, 300, { value: 100 });
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, l1, 0); link(c, l1, 1, g, 0); link(c, l2, 0, g, 0); link(c, l2, 1, rr, 0); link(c, rr, 1, g, 0); link(c, v, 1, g, 0);
    const r = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    /* `totals.error` ya viene como módulo (un número), no como complejo. */
    assert.ok(r.totals.error < 1e-9, 'lo entregado y lo absorbido no cuadran: ' + r.totals.error);
    /* La bobina acoplada puede absorber o entregar potencia reactiva, pero
       la activa la consume sólo la resistencia. */
    const p = r.el.get(rr.id).s.re;
    assert.ok(cerca(p, (modulo(r.el.get(rr.id).i) ** 2) * 100, 1e-9), 'la potencia de la resistencia no es I²R');
  });

  await test('el par acoplado informa de su M en el resultado', () => {
    const { c, l1 } = enSerie();
    const r = AN.analyze(c, { mode: 'ac', freq: f });
    const e = r.el.get(l1.id);
    assert.ok(e.coupled, 'la pieza no se marca como acoplada');
    assert.ok(cerca(e.mutual.m, 0.01, 1e-12), 'la M del resultado no es 10 mH: ' + e.mutual.m);
    assert.strictEqual(e.mutual.sign, 1, 'con los puntos al mismo lado el signo tiene que ser +');
  });

  await test('el par acoplado no deja la matriz singular al medir Thévenin', () => {
    const { c, l2 } = enSerie();
    const th = AN.theveninAcross(c, l2.id, { mode: 'ac', freq: f });
    assert.ok(th.ok, 'el Thévenin desde una bobina acoplada falló: ' + th.error);
    assert.ok(modulo(th.zth) > 0, 'la impedancia de Thévenin no puede ser cero');
  });

  await test('la calculadora sigue viendo la bobina como jωL', () => {
    const z = AN.impedanceOf({ type: 'inductor', value: 0.01 }, w);
    assert.ok(cerca(z.re, 0, 1e-12) && cerca(z.im, w * 0.01, 1e-12), 'la impedancia de la bobina cambió');
  });

  await test('el acoplamiento sobrevive al guardado', () => {
    const ST = STORE;
    const { c, l1, l2 } = enSerie({ dotB: false });
    l1.k = 0.35;
    const limpio = ST.sane(c);
    const a = limpio.comps.find(x => x.id === l1.id);
    const b = limpio.comps.find(x => x.id === l2.id);
    assert.ok(a, 'la bobina no sobrevivió al guardado');
    assert.strictEqual(a.couple, l2.id, 'se perdió el acoplamiento al guardar');
    assert.ok(cerca(a.k, 0.35, 1e-12), 'se perdió el coeficiente k');
    assert.strictEqual(b.dot, false, 'se perdió el punto de la segunda bobina');
    /* Y al volver, el motor da lo mismo que antes de guardar. */
    const r1 = AN.analyze(c, { mode: 'ac', freq: f });
    const r2 = AN.analyze(limpio, { mode: 'ac', freq: f });
    assert.ok(cerca(modulo(r2.el.get(l1.id).i), modulo(r1.el.get(l1.id).i), 1e-12),
      'el circuito guardado y releído no da la misma corriente');
  });

  await test('si se borra la pareja, la bobina queda suelta y no rota', () => {
    const { c, l1, l2 } = enSerie();
    const solo = { comps: c.comps.filter(x => x.id !== l2.id), wires: c.wires.filter(w => w.a.comp !== l2.id && w.b.comp !== l2.id) };
    const limpio = STORE.sane(solo);
    const a = limpio.comps.find(x => x.id === l1.id);
    assert.ok(a, 'la bobina desapareció');
    assert.strictEqual(a.couple, undefined, 'quedó un acoplamiento apuntando a una bobina que ya no está');
    const r = AN.analyze(limpio, { mode: 'ac', freq: f });
    assert.ok(r.ok, 'el circuito huérfano no se puede resolver: ' + r.error);
  });

  void CX;
  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
