'use strict';

// Run: node tests/trafo.test.js
//
// V5.06 · el transformador, en las tres formas que pide la ficha.
//
//   · **Ideal** (`transformer`, cuatro patas): v₁ = σ·n·v₂ y
//     v₁i₁ + v₂i₂ = 0. La impedancia que ve el primario es n²·Z_L.
//   · **Real**: dos bobinas acopladas con su **resistencia de devanado**
//     (`r`), que es lo que el motor ya resuelve. Aquí se comprueba que la
//     `r` entra en la ecuación v = (r + jωL)·i y no en otro sitio.
//   · **Autotransformador**: esas dos bobinas cableadas en serie. Con
//     N₁ = N₂ el punto medio da la mitad, que es lo que se mide.
//
// Las respuestas están calculadas a mano con esas fórmulas, no copiadas
// del motor.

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
  const STORE = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'store.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
  const DC = { mode: 'dc' };

  /* Transformador con una carga resistiva en el secundario. Devuelve las
     piezas para poder cambiar n o el punto sin rehacer el circuito. */
  function trafo({ n = 2, rl = 100, dot = true, v = 10, ac = false } = {}) {
    const c = M.newCircuit();
    const src = ac
      ? M.addComp(c, 'vac', 60, 300, { value: v, phase: 0 })
      : M.addComp(c, 'vsource', 60, 300, { value: v });
    const t = M.addComp(c, 'transformer', 240, 300, { value: n });
    if (!dot) t.dot = false;
    const r = M.addComp(c, 'resistor', 420, 300, { value: rl });
    const g = M.addComp(c, 'ground', 240, 520);
    link(c, src, 0, t, 0); link(c, t, 1, g, 0); link(c, src, 1, g, 0);
    link(c, t, 2, r, 0); link(c, r, 1, t, 3); link(c, t, 3, g, 0);
    return { c, src, t, r, g };
  }

  console.log('Análisis · el transformador (V5.06)');

  /* ---------- ideal ---------- */

  await test('ideal n = 2: 10 V en el primario dan 5 V en el secundario', () => {
    const { c, t, r } = trafo({ n: 2, rl: 100, v: 10 });
    const a = AN.analyze(c, DC);
    assert.ok(a.ok, 'el análisis falló: ' + a.error);
    const e = a.el.get(t.id);
    assert.ok(cerca(e.v.re, 10), 'el primario no ve 10 V: ' + e.v.re);
    assert.ok(cerca(e.v2.re, 5), 'el secundario no ve 5 V: ' + e.v2.re);
    assert.ok(cerca(a.el.get(r.id).v.re, 5), 'la carga no ve 5 V');
  });

  await test('ideal n = 2: la corriente del primario es la mitad de la del secundario', () => {
    const { c, t, r } = trafo({ n: 2, rl: 100, v: 10 });
    const a = AN.analyze(c, DC);
    const e = a.el.get(t.id);
    /* 5 V sobre 100 Ω son 50 mA por la carga; el primario, 25 mA. */
    assert.ok(cerca(modulo(a.el.get(r.id).i), 50e-3), 'la carga no lleva 50 mA');
    assert.ok(cerca(modulo(e.i2), 50e-3), 'el secundario no lleva 50 mA: ' + modulo(e.i2));
    assert.ok(cerca(modulo(e.i), 25e-3), 'el primario no lleva 25 mA: ' + modulo(e.i));
  });

  await test('ideal: la potencia que entra es la que sale (v₁i₁ + v₂i₂ = 0)', () => {
    for (const n of [0.5, 1, 2, 10]) {
      const { c, t } = trafo({ n, rl: 47, v: 10 });
      const a = AN.analyze(c, DC);
      const e = a.el.get(t.id);
      const s = CX.add(CX.mul(e.v, CX.conj(e.i)), CX.mul(e.v2, CX.conj(e.i2)));
      assert.ok(modulo(s) < 1e-9, `con n = ${n} el balance no cierra: ${modulo(s)} W`);
    }
  });

  await test('ideal: la impedancia que ve el primario es n²·Z_L', () => {
    /* n = 2 y 100 Ω → 400 Ω, así que el primario chupa 25 mA con 10 V. */
    const { c, t } = trafo({ n: 2, rl: 100, v: 10 });
    const a = AN.analyze(c, DC);
    const e = a.el.get(t.id);
    const zin = CX.div(e.v, e.i);
    assert.ok(cerca(zin.re, 400), 'Zin no es 400 Ω: ' + zin.re);
    assert.ok(cerca(zin.re, 4 * 100, 1e-12), 'Zin no es n²·Z_L');
  });

  await test('ideal n = 0,5: eleva al doble y pide cuatro veces la corriente', () => {
    const { c, t, r } = trafo({ n: 0.5, rl: 100, v: 10 });
    const a = AN.analyze(c, DC);
    const e = a.el.get(t.id);
    assert.ok(cerca(e.v2.re, 20), 'no eleva a 20 V: ' + e.v2.re);
    assert.ok(cerca(modulo(a.el.get(r.id).i), 200e-3), 'la carga no lleva 200 mA');
    assert.ok(cerca(modulo(e.i), 400e-3), 'el primario no lleva 400 mA: ' + modulo(e.i));
  });

  await test('ideal con el punto del secundario al revés: la tensión cambia de signo', () => {
    const { c, t } = trafo({ n: 2, rl: 100, v: 10, dot: false });
    const a = AN.analyze(c, DC);
    const e = a.el.get(t.id);
    assert.ok(cerca(e.v2.re, -5), 'con el punto invertido el secundario no da −5 V: ' + e.v2.re);
    /* La corriente del secundario también cambia de signo, así que la del
       primario **no**: sigue entregando la misma potencia, que es lo que
       tiene que pasar. Lo que se comprueba es eso, no un signo suelto. */
    assert.ok(cerca(e.i2.re, 50e-3), 'la corriente del secundario no cambió de signo: ' + e.i2.re);
    assert.ok(cerca(e.i.re, 25e-3), 'el primario debería seguir dando 25 mA: ' + e.i.re);
    /* Y la potencia sigue cuadrando: es un signo, no una pérdida. */
    const s = CX.add(CX.mul(e.v, CX.conj(e.i)), CX.mul(e.v2, CX.conj(e.i2)));
    assert.ok(modulo(s) < 1e-9, 'el balance no cierra con el punto invertido');
  });

  await test('ideal en CA: el fasor sale con el mismo ángulo, escalado', () => {
    const f = 1000;
    const { c, t } = trafo({ n: 4, rl: 50, v: 10, ac: true });
    const a = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(a.ok, 'el análisis en CA falló: ' + a.error);
    const e = a.el.get(t.id);
    assert.ok(cerca(modulo(e.v2), 2.5, 1e-9), 'no da 2,5 V: ' + modulo(e.v2));
    assert.ok(cerca(Math.atan2(e.v2.im, e.v2.re), 0, 1e-9), 'el secundario no está en fase');
  });

  await test('un n que no es positivo no rompe: se toma 1 y se dice', () => {
    for (const n of [0, -3]) {
      const { c, t } = trafo({ n, rl: 100, v: 10 });
      const a = AN.analyze(c, DC);
      assert.ok(a.ok, `con n = ${n} el análisis falló: ` + a.error);
      assert.ok(cerca(a.el.get(t.id).v2.re, 10), `con n = ${n} no se comporta como n = 1`);
    }
  });

  /* ---------- real: la resistencia de devanado ---------- */

  await test('real: la r del devanado entra en v = (r + jωL)·i', () => {
    const f = 1000, w = 2 * Math.PI * f;
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 60, 300, { value: 10, phase: 0 });
    const l = M.addComp(c, 'inductor', 240, 300, { value: 10e-3, r: 100 });
    const g = M.addComp(c, 'ground', 240, 520);
    link(c, v, 0, l, 0); link(c, l, 1, g, 0); link(c, v, 1, g, 0);
    const a = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(a.ok, 'el análisis falló: ' + a.error);
    const e = a.el.get(l.id);
    /* Z = 100 + j·62,83 → I = 10/Z. */
    const z = CX.C(100, w * 10e-3);
    const esperado = CX.div(CX.C(10, 0), z);
    assert.ok(cerca(e.i.re, esperado.re, 1e-9), 'la parte real de I no es la de 10/(100+j62,83)');
    assert.ok(cerca(e.i.im, esperado.im, 1e-9), 'la parte imaginaria de I no es la de 10/(100+j62,83)');
  });

  await test('real: dos bobinas acopladas con r y k = 1 se comportan como un transformador', () => {
    /* N₁ = N₂ (mismas L) con k = 1: la tensión del secundario es la del
       primario y la corriente se reparte según la carga. */
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 60, 300, { value: 10, phase: 0 });
    const l1 = M.addComp(c, 'inductor', 200, 300, { value: 0.1, r: 1 });
    const l2 = M.addComp(c, 'inductor', 320, 300, { value: 0.1, r: 1 });
    const rl = M.addComp(c, 'resistor', 460, 300, { value: 100 });
    const g = M.addComp(c, 'ground', 300, 520);
    l1.couple = l2.id; l1.k = 1;
    link(c, v, 0, l1, 0); link(c, l1, 1, g, 0); link(c, v, 1, g, 0);
    link(c, l2, 0, rl, 0); link(c, rl, 1, l2, 1); link(c, l2, 1, g, 0);
    const a = AN.analyze(c, { mode: 'ac', freq: 1000 });
    assert.ok(a.ok, 'el análisis falló: ' + a.error);
    /* Con k = 1 y las mismas L la relación es 1:1, pero **no** son iguales:
       las dos resistencias de devanado (1 Ω + 1 Ω) caen sobre la carga de
       100 Ω, así que v₂ = 10 · 100/102 = 9,804 V. Esa es justo la
       diferencia entre el transformador ideal y el real, y se mide. */
    const v1 = a.el.get(l1.id).v, v2 = a.el.get(l2.id).v;
    const esperado = 10 * 100 / 102;
    /* 9,8039 y no 9,80392 exacto: la diferencia —1,2·10⁻⁵— es la corriente
       de magnetización, que con L = 0,1 H a 1 kHz no es cero. Es lo que
       distingue el modelo real del ideal, y se dice en vez de taparlo. */
    assert.ok(cerca(modulo(v2), esperado, 1e-4), 'v₂ no es 10·100/102: ' + modulo(v2));
    assert.ok(Math.abs(modulo(v2) - esperado) < 2e-4, 'la diferencia con la cuenta sencilla no es la de la magnetización');
    assert.ok(modulo(v2) < modulo(v1), 'con pérdidas el secundario no puede dar más que el primario');
  });

  /* ---------- autotransformador ---------- */

  await test('autotransformador: dos bobinas en serie con k = 1 parten la tensión por la mitad', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 60, 300, { value: 10, phase: 0 });
    const l1 = M.addComp(c, 'inductor', 200, 300, { value: 0.1 });
    const l2 = M.addComp(c, 'inductor', 320, 300, { value: 0.1 });
    const g = M.addComp(c, 'ground', 300, 520);
    l1.couple = l2.id; l1.k = 1;
    link(c, v, 0, l1, 0); link(c, l1, 1, l2, 0); link(c, l2, 1, g, 0); link(c, v, 1, g, 0);
    const a = AN.analyze(c, { mode: 'ac', freq: 1000 });
    assert.ok(a.ok, 'el análisis falló: ' + a.error);
    /* M = 0,1 H; en serie aditiva L = 0,1 + 0,1 + 0,2 = 0,4 H, y cada
       devanado ve (L + M) = 0,2 H: la mitad. */
    const v1 = a.el.get(l1.id).v, v2 = a.el.get(l2.id).v;
    assert.ok(cerca(modulo(v1), 5, 1e-9), 'el primer devanado no ve 5 V: ' + modulo(v1));
    assert.ok(cerca(modulo(v2), 5, 1e-9), 'el segundo devanado no ve 5 V: ' + modulo(v2));
  });

  /* ---------- guardado ---------- */

  await test('el transformador y la r del devanado sobreviven al guardado', () => {
    const c = M.newCircuit();
    const t = M.addComp(c, 'transformer', 100, 100, { value: 3 });
    t.dot = false;
    const l = M.addComp(c, 'inductor', 200, 100, { value: 0.05, r: 12 });
    const sano = STORE.sane({ comps: c.comps, wires: [] });
    assert.ok(sano, 'el circuito no pasó el saneado');
    const st = sano.comps.find(x => x.id === t.id);
    const sl = sano.comps.find(x => x.id === l.id);
    assert.ok(st && st.type === 'transformer', 'el transformador no sobrevivió');
    assert.strictEqual(st.value, 3, 'la relación de espiras no sobrevivió');
    assert.strictEqual(st.dot, false, 'el punto invertido no sobrevivió');
    assert.ok(sl && cerca(sl.r, 12), 'la resistencia de devanado no sobrevivió');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
