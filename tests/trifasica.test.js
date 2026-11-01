'use strict';

// Run: node tests/trifasica.test.js
//
// V5.07 · el sistema trifásico (temas A9.01–A9.14 del temario).
//
// Dos capas, las dos probadas:
//   · `js/circuitos/trifasica.js` — la teoría: secuencias, tensiones de
//     línea y de fase, potencias, el método de los dos vatímetros y las
//     conversiones Y ↔ Δ.
//   · el **motor**, con la fuente trifásica de cuatro patas, resolviendo
//     una carga en estrella equilibrada, desequilibrada, sin neutro y en
//     triángulo.
//
// Las respuestas están calculadas a mano con las fórmulas de siempre
// (V_L = √3·V_F, S = 3·V_F·I_F*, W1 + W2 = P, √3(W1 − W2) = Q), no
// copiadas de la salida.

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
const grados = z => (Math.atan2(z.im, z.re) * 180) / Math.PI;
const RAD = Math.PI / 180;

(async () => {
  const M = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'sim', 'model.js')).href);
  const AN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);
  const CX = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'complex.js')).href);
  const TR = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'trifasica.js')).href);
  const STORE = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'store.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });

  console.log('Análisis · trifásica (V5.07)');

  /* ---------- la teoría ---------- */

  await test('secuencia abc: las tres fases a 120°, b detrás y c delante', () => {
    const [a, b, c] = TR.fases({ v: 220, angle: 0, seq: 'abc' });
    assert.ok(cerca(modulo(a), 220) && cerca(modulo(b), 220) && cerca(modulo(c), 220), 'los módulos no son 220');
    assert.ok(cerca(grados(a), 0), 'a no está en 0°: ' + grados(a));
    assert.ok(cerca(grados(b), -120), 'b no está en −120°: ' + grados(b));
    assert.ok(cerca(grados(c), 120), 'c no está en 120°: ' + grados(c));
    /* Y suman cero: eso es lo que hace que el neutro no lleve corriente. */
    const s = CX.add(CX.add(a, b), c);
    assert.ok(modulo(s) < 1e-9, 'las tres fases no suman cero: ' + modulo(s));
  });

  await test('secuencia acb: b y c se intercambian', () => {
    const [a, b, c] = TR.fases({ v: 100, seq: 'acb' });
    assert.ok(cerca(grados(a), 0), 'a no está en 0°');
    assert.ok(cerca(grados(b), 120), 'en acb, b va delante: ' + grados(b));
    assert.ok(cerca(grados(c), -120), 'en acb, c va detrás: ' + grados(c));
  });

  await test('tensión de línea: √3 veces la de fase y 30° por delante', () => {
    const vf = TR.fases({ v: 220, angle: 0, seq: 'abc' });
    const [vab] = TR.tensionesLinea(vf);
    assert.ok(cerca(modulo(vab), 220 * Math.sqrt(3), 1e-9), 'V_ab no es √3·220: ' + modulo(vab));
    assert.ok(cerca(grados(vab), 30, 1e-9), 'V_ab no va 30° por delante de V_a: ' + grados(vab));
  });

  await test('potencias: 220 V y 22 A por fase con fp 0,866 dan 14 520 VA', () => {
    const z = CX.polar(10, 30);
    const vf = TR.fases({ v: 220, angle: 0 });
    const i = vf.map(v => CX.div(v, z));
    const p = TR.potencias(vf, i);
    assert.ok(cerca(modulo(i[0]), 22, 1e-9), 'la corriente de fase no es 22 A');
    assert.ok(cerca(p.s, 3 * 220 * 22, 1e-9), 'S total no es 14 520 VA: ' + p.s);
    assert.ok(cerca(p.p, 3 * 220 * 22 * Math.cos(30 * RAD), 1e-9), 'P no cuadra');
    assert.ok(cerca(p.q, 3 * 220 * 22 * Math.sin(30 * RAD), 1e-9), 'Q no cuadra');
    assert.ok(cerca(p.fp, Math.cos(30 * RAD), 1e-9), 'el fp no es 0,866: ' + p.fp);
    assert.strictEqual(p.kind, 'lag', 'no lo detecta como inductivo');
  });

  await test('dos vatímetros: con φ = 30° uno marca el doble que el otro', () => {
    const z = CX.polar(10, 30);
    const r = TR.lecturasVatimetros({ vLinea: 220 * Math.sqrt(3), z });
    const vl = 220 * Math.sqrt(3), il = 22;
    assert.ok(cerca(r.w1, vl * il * Math.cos(0), 1e-9), 'W1 no es V·I·cos(0°): ' + r.w1);
    assert.ok(cerca(r.w2, vl * il * Math.cos(60 * RAD), 1e-9), 'W2 no es V·I·cos(60°): ' + r.w2);
    assert.ok(cerca(r.p, r.w1 + r.w2, 1e-9), 'P no es W1 + W2');
    assert.ok(cerca(r.q, Math.sqrt(3) * (r.w1 - r.w2), 1e-9), 'Q no es √3·(W1 − W2)');
    assert.ok(cerca(r.p, 3 * 220 * 22 * Math.cos(30 * RAD), 1e-9), 'P no coincide con la cuenta directa');
  });

  await test('dos vatímetros con φ = 90°: uno marca negativo, y sigue cuadrando', () => {
    const r = TR.lecturasVatimetros({ vLinea: 380, z: CX.polar(10, 90) });
    assert.ok(r.w2 < 0, 'con φ = 90° el segundo vatímetro tiene que leer negativo: ' + r.w2);
    assert.ok(cerca(r.p, r.w1 + r.w2, 1e-9), 'P no es la suma');
    assert.ok(cerca(r.p, 0, 1e-9), 'una carga puramente reactiva no consume P: ' + r.p);
  });

  await test('Y ↔ Δ: la misma carga trifásica, con Z_Δ = 3·Z_Y', () => {
    const zy = CX.polar(10, 30);
    const zd = TR.estrellaADelta(zy);
    assert.ok(cerca(modulo(zd), 30, 1e-9), 'Z_Δ no es 3·Z_Y');
    assert.ok(cerca(modulo(TR.deltaAEstrella(zd)), 10, 1e-9), 'la vuelta no da Z_Y');
    /* Y la impedancia vista desde la línea es la misma: por eso las dos
       conexiones dan la misma potencia con esa equivalencia. */
    assert.ok(cerca(modulo(TR.impedanciaDeLinea('delta', zd)), modulo(zy), 1e-9), 'la impedancia de línea no coincide');
  });

  /* ---------- el motor ---------- */

  /* Carga en estrella: cada fase, su impedancia al neutro común. */
  function estrella({ za, zb, zc, v = 220, conNeutro = true, seq = 'abc' }) {
    const c = M.newCircuit();
    const f = M.addComp(c, 'trifasica', 80, 300, { value: v });
    f.seq = seq;
    const g = M.addComp(c, 'ground', 300, 560);
    const cargas = [za, zb, zc].map((z, k) => M.addComp(c, 'impedance', 260, 200 + k * 80, { value: z.re, reac: z.im }));
    const n = M.addComp(c, 'ground', 420, 480);
    cargas.forEach((z, k) => link(c, f, k, z, 0));
    cargas.forEach(z => link(c, z, 1, n, 0));
    link(c, f, 3, n, 0);
    if (conNeutro) link(c, n, 0, g, 0);
    return { c, f, cargas, n, g };
  }

  await test('motor · estrella equilibrada: 22 A por fase y nada por el neutro', () => {
    const z = CX.polar(10, 30);
    const { c, f, cargas } = estrella({ za: z, zb: z, zc: z });
    const a = AN.analyze(c, { mode: 'ac', freq: 50 });
    assert.ok(a.ok, 'el análisis falló: ' + a.error);
    const i = cargas.map(x => a.el.get(x.id).i);
    for (let k = 0; k < 3; k++) {
      assert.ok(cerca(modulo(i[k]), 22, 1e-9), `la fase ${k} no lleva 22 A: ` + modulo(i[k]));
    }
    assert.ok(cerca(grados(i[0]), -30, 1e-9), 'la corriente de a no va 30° detrás: ' + grados(i[0]));
    /* Las tres corrientes están a 120° y suman cero. */
    assert.ok(modulo(TR.corrienteDeNeutro(i)) < 1e-9, 'el neutro lleva corriente en una carga equilibrada');
    /* Y la fuente entrega lo que dice la teoría. */
    const e = a.el.get(f.id);
    assert.ok(cerca(modulo(e.v), 220, 1e-9), 'la tensión de fase no es 220 V');
    assert.ok(cerca(modulo(e.phases[1].v), 220, 1e-9), 'la fase b no da 220 V');
  });

  await test('motor · sin el neutro cableado, la carga equilibrada da lo mismo', () => {
    const z = CX.polar(10, 30);
    const { c, cargas } = estrella({ za: z, zb: z, zc: z, conNeutro: false });
    const a = AN.analyze(c, { mode: 'ac', freq: 50 });
    assert.ok(a.ok, 'el análisis falló: ' + a.error);
    for (let k = 0; k < 3; k++) {
      assert.ok(cerca(modulo(a.el.get(cargas[k].id).i), 22, 1e-9), `sin neutro la fase ${k} no lleva 22 A`);
    }
  });

  await test('motor · desequilibrada con neutro: cada fase lo suyo y el neutro, la suma', () => {
    const za = CX.C(10, 0), zb = CX.C(20, 0), zc = CX.C(40, 0);
    const { c, cargas } = estrella({ za, zb, zc });
    const a = AN.analyze(c, { mode: 'ac', freq: 50 });
    assert.ok(a.ok, 'el análisis falló: ' + a.error);
    const i = cargas.map(x => a.el.get(x.id).i);
    assert.ok(cerca(modulo(i[0]), 22, 1e-9), 'a no lleva 22 A');
    assert.ok(cerca(modulo(i[1]), 11, 1e-9), 'b no lleva 11 A');
    assert.ok(cerca(modulo(i[2]), 5.5, 1e-9), 'c no lleva 5,5 A');
    /* La de neutro es menos la suma, y su módulo se calcula a mano:
       |22 + 11∠−120 + 5,5∠120| = 14,5526… */
    const suma = CX.add(CX.add(i[0], i[1]), i[2]);
    const neutro = TR.corrienteDeNeutro(i);
    assert.ok(modulo(CX.add(suma, neutro)) < 1e-9, 'la de neutro no es menos la suma');
    assert.ok(cerca(modulo(neutro), 14.5526, 1e-4), 'la corriente de neutro no es 14,55 A: ' + modulo(neutro));
  });

  await test('motor · en triángulo, la corriente de línea es √3 la de fase', () => {
    /* Tres impedancias entre fases (A-B, B-C, C-A), sin neutro. */
    const c = M.newCircuit();
    const f = M.addComp(c, 'trifasica', 80, 300, { value: 220 });
    const z = CX.polar(30, 0);          // Z_Δ = 3·Z_Y de la estrella de 10 Ω
    const ab = M.addComp(c, 'impedance', 300, 200, { value: z.re, reac: z.im });
    const bc = M.addComp(c, 'impedance', 300, 320, { value: z.re, reac: z.im });
    const ca = M.addComp(c, 'impedance', 300, 440, { value: z.re, reac: z.im });
    const g = M.addComp(c, 'ground', 520, 300);
    link(c, f, 0, ab, 0); link(c, ab, 1, f, 1);
    link(c, f, 1, bc, 0); link(c, bc, 1, f, 2);
    link(c, f, 2, ca, 0); link(c, ca, 1, f, 0);
    link(c, f, 3, g, 0);
    const a = AN.analyze(c, { mode: 'ac', freq: 50 });
    assert.ok(a.ok, 'el análisis falló: ' + a.error);
    /* V_F = 220, V_L = 381,05; la corriente de fase es V_L/30 = 12,70 A y
       la de línea √3 veces: 22 A — la misma que en la estrella equivalente. */
    const iFase = modulo(a.el.get(ab.id).i);
    assert.ok(cerca(iFase, 220 * Math.sqrt(3) / 30, 1e-9), 'la corriente de fase no es V_L/30: ' + iFase);
    const iLinea = modulo(a.el.get(f.id).i);
    assert.ok(cerca(iLinea, Math.sqrt(3) * iFase, 1e-9), 'la de línea no es √3 la de fase: ' + iLinea);
    assert.ok(cerca(iLinea, 22, 1e-9), 'la de línea no es 22 A, como la estrella equivalente: ' + iLinea);
  });

  await test('motor · la secuencia acb gira al revés', () => {
    const z = CX.polar(10, 30);
    const { c, cargas } = estrella({ za: z, zb: z, zc: z, seq: 'acb' });
    const a = AN.analyze(c, { mode: 'ac', freq: 50 });
    assert.ok(a.ok, 'el análisis falló: ' + a.error);
    const i = cargas.map(x => a.el.get(x.id).i);
    /* En acb, V_b va 120° por DELANTE: 120° − 30° de la carga = 90°. La
       primera versión de esta prueba pedía −150° y estaba mal —el motor
       tenía razón—: −150° es lo que sale con la secuencia abc. */
    assert.ok(cerca(grados(i[1]), 90, 1e-9), 'con acb, la corriente de b no va en 90°: ' + grados(i[1]));
    assert.ok(cerca(grados(i[2]), -150, 1e-9), 'con acb, la de c no va en −150°: ' + grados(i[2]));
  });

  await test('motor · en continua la fuente trifásica se apaga, como cualquier alterna', () => {
    const z = CX.polar(10, 30);
    const { c } = estrella({ za: z, zb: z, zc: z });
    const a = AN.analyze(c, { mode: 'dc' });
    /* No hay fuente de continua: el motor lo dice en vez de inventar 0 V. */
    assert.strictEqual(a.ok, false);
    assert.strictEqual(a.error, 'noDcSource');
  });

  await test('la secuencia sobrevive al guardado', () => {
    const c = M.newCircuit();
    const f = M.addComp(c, 'trifasica', 100, 100, { value: 380 });
    f.seq = 'acb';
    const sano = STORE.sane({ comps: c.comps, wires: [] });
    const sf = sano.comps.find(x => x.id === f.id);
    assert.ok(sf, 'la fuente no sobrevivió');
    assert.strictEqual(sf.seq, 'acb', 'la secuencia no sobrevivió');
    assert.strictEqual(sf.value, 380, 'la tensión no sobrevivió');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
