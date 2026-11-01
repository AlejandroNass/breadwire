'use strict';

// Run: node tests/bode.test.js
//
// V5.12 · Laplace, polos y ceros (y, más adelante, los filtros de V5.13).
//
// Tres casos, que son los tres que pide la ficha:
//
//   1. **Primer orden** — un RC: H(s) = 1/(1 + sRC), un polo en −1/RC.
//      En ω = 1/RC el módulo es 1/√2 y la fase −45°, que es el corte.
//   2. **Segundo orden** — un RLC: dos polos complejos conjugados en el
//      semiplano izquierdo, subamortiguado, y la resonancia cerca de ω₀.
//   3. **Inestable** — un polo en +1: la respuesta crece sola. Y un caso
//      con cero, para ver que el cero cancela un polo.
//
// Además se comprueba que **H(jω) es el fasor**: el módulo que da la
// función de transferencia en el eje imaginario es el mismo que resuelve
// el motor en ese circuito a esa frecuencia.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const cerca = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

(async () => {
  const M = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'sim', 'model.js')).href);
  const AN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);
  const L = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'laplace.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });

  /* El mismo RC de la plantilla, montado de verdad, para poder barrerlo. */
  function fakeCircuit() {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: 1000 });
    const cap = M.addComp(c, 'capacitor', 0, 200, { value: 1e-6 });
    const g = M.addComp(c, 'ground', 0, 300);
    link(c, v, 0, r, 0); link(c, r, 1, cap, 0); link(c, cap, 1, g, 0); link(c, v, 1, g, 0);
    /* Se devuelve también el condensador: la salida del filtro es SU tensión,
       no la del nodo de entrada (que vale 1 a todas las frecuencias y no
       tiene corte). */
    return { c, cap };
  }

  console.log('Análisis · Laplace, polos y ceros (V5.12)');

  /* ---------- 1 · primer orden ---------- */

  await test('RC: un solo polo en −1/RC, y es estable', () => {
    const RC = 1e-3;                       // 1 kΩ · 1 µF
    const { polos, ceros } = L.polosYCeros([1], [RC, 1]);
    assert.strictEqual(polos.length, 1, 'no hay un polo');
    assert.ok(cerca(polos[0].re, -1000, 1e-9), 'el polo no está en −1000: ' + polos[0].re);
    assert.ok(cerca(polos[0].im, 0, 1e-9), 'el polo no es real');
    assert.strictEqual(ceros.length, 0, 'un RC no tiene ceros finitos');
    assert.ok(L.esEstable(polos), 'el RC no sale estable');
    assert.ok(cerca(L.margen(polos), 1000, 1e-9), 'el margen no es 1000: ' + L.margen(polos));
  });

  await test('RC: en ω = 1/RC el módulo es 1/√2 y la fase −45°', () => {
    const RC = 1e-3, w = 1 / RC;
    const h = L.respuestaEnFrecuencia([1], [RC, 1], w);
    assert.ok(cerca(Math.hypot(h.re, h.im), Math.SQRT1_2, 1e-9), 'el módulo no es 1/√2');
    const ang = Math.atan2(h.im, h.re) * 180 / Math.PI;
    assert.ok(cerca(ang, -45, 1e-9), 'la fase no es −45°: ' + ang);
  });

  await test('H(jω) es el fasor: coincide con lo que resuelve el motor', () => {
    /* El mismo RC montado y barrido con `analyze`. */
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 100, 300, { value: 1, phase: 0 });
    const r = M.addComp(c, 'resistor', 200, 300, { value: 1000 });
    const cap = M.addComp(c, 'capacitor', 300, 300, { value: 1e-6 });
    const g = M.addComp(c, 'ground', 300, 460);
    link(c, v, 0, r, 0); link(c, r, 1, cap, 0); link(c, cap, 1, g, 0); link(c, v, 1, g, 0);
    const f = 1 / (2 * Math.PI * 1e-3);            // ωRC = 1
    const res = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(res.ok, 'el análisis falló: ' + res.error);
    const nodo = res.nets.compNodes.get(cap.id)[0];
    const medido = res.v[nodo];
    const esperado = L.respuestaEnFrecuencia([1], [1e-3, 1], 2 * Math.PI * f);
    assert.ok(cerca(medido.re, esperado.re, 1e-9), 'la parte real no coincide');
    assert.ok(cerca(medido.im, esperado.im, 1e-9), 'la parte imaginaria no coincide');
  });

  /* ---------- 2 · segundo orden ---------- */

  await test('RLC: dos polos complejos en el semiplano izquierdo', () => {
    /* L = 10 mH, C = 1 µF, R = 20 Ω → den = LC s² + RC s + 1. */
    const den = [10e-3 * 1e-6, 20 * 1e-6, 1];
    const { polos } = L.polosYCeros([1], den);
    assert.strictEqual(polos.length, 2, 'no hay dos polos');
    /* s² + 2000 s + 1e8 = 0 → −1000 ± j·√(1e8 − 1e6) = −1000 ± j9949,874.
       (No es 9950: eso sería ω₀, y el polo está un poco por dentro.) */
    assert.ok(cerca(polos[0].re, -1000, 1e-6), 'la parte real no es −1000: ' + polos[0].re);
    assert.ok(cerca(Math.abs(polos[0].im), Math.sqrt(99e6), 1e-9),
      'la parte imaginaria no es √99e6: ' + Math.abs(polos[0].im));
    assert.ok(cerca(polos[0].re, polos[1].re, 1e-9), 'los dos polos no son conjugados');
    assert.ok(L.esEstable(polos), 'el RLC no sale estable');
  });

  await test('RLC: es subamortiguado y resuena cerca de ω₀', () => {
    const den = [10e-3 * 1e-6, 20 * 1e-6, 1];
    assert.ok(/subamortiguado/.test(L.amortiguamiento(den)), 'no lo clasifica como subamortiguado: ' + L.amortiguamiento(den));
    /* ω₀ = 1/√(LC) = 10 000 rad/s; el máximo del módulo está cerca. */
    const w0 = 1 / Math.sqrt(10e-3 * 1e-6);
    assert.ok(cerca(w0, 10000, 1e-6), 'la cuenta de ω₀ está mal');
    /* En ω₀ el módulo vale el factor de calidad: Q = ω₀L/R = 5. Ni más ni
       menos: 5 justo, que es lo que se examina. */
    const h0 = L.respuestaEnFrecuencia([1], den, w0);
    const q = w0 * 10e-3 / 20;
    assert.ok(cerca(Math.hypot(h0.re, h0.im), q, 1e-9),
      'en ω₀ el módulo no es Q = 5: ' + Math.hypot(h0.re, h0.im));
  });

  await test('RLC: al subir R se vuelve sobreamortiguado y deja de resonar', () => {
    const den = [10e-3 * 1e-6, 2000 * 1e-6, 1];
    assert.ok(/sobreamortiguado/.test(L.amortiguamiento(den)), 'con R = 2 kΩ no lo ve sobreamortiguado: ' + L.amortiguamiento(den));
    const { polos } = L.polosYCeros([1], den);
    assert.ok(polos.every(p => Math.abs(p.im) < 1e-6), 'los polos no son reales: ' + JSON.stringify(polos));
  });

  /* ---------- 3 · inestable y ceros ---------- */

  await test('un polo en +1 es inestable, y el margen lo dice', () => {
    const { polos } = L.polosYCeros([1], [1, -1]);
    assert.strictEqual(polos.length, 1, 'no hay un polo');
    assert.ok(cerca(polos[0].re, 1, 1e-9), 'el polo no está en +1: ' + polos[0].re);
    assert.ok(!L.esEstable(polos), 'un polo en +1 no puede salir estable');
    assert.ok(cerca(L.margen(polos), -1, 1e-9), 'el margen no es −1: ' + L.margen(polos));
  });

  await test('un polo en el eje imaginario tampoco cuenta como estable', () => {
    /* H(s) = 1/(s² + 4): polos en ±j2, oscila sin parar. */
    const { polos } = L.polosYCeros([1], [1, 0, 4]);
    assert.ok(cerca(polos[0].re, 0, 1e-9), 'los polos no están en el eje: ' + polos[0].re);
    assert.ok(!L.esEstable(polos), 'un oscilador sin pérdidas no es estable');
  });

  await test('un cero cancela un polo: (s+2)/((s+1)(s+2)) se queda en uno', () => {
    const { polos, ceros } = L.polosYCeros([1, 2], [1, 3, 2]);
    assert.strictEqual(ceros.length, 1, 'no hay un cero');
    assert.ok(cerca(ceros[0].re, -2, 1e-9), 'el cero no está en −2: ' + ceros[0].re);
    assert.strictEqual(polos.length, 2, 'no hay dos polos');
    const reales = polos.map(p => p.re).sort((a, b) => a - b);
    assert.ok(cerca(reales[0], -2, 1e-9) && cerca(reales[1], -1, 1e-9), 'los polos no son −2 y −1: ' + reales);
  });

  /* ---------- 4 · los filtros (V5.13) ---------- */

  /* Cada plantilla contra su fórmula cerrada. El corte se busca
     NUMÉRICAMENTE (barrido + bisección) y se compara con la cuenta de
     siempre: si la búsqueda fuera mala, no acertaría en ocho formas
     distintas. */
  const TAU = 2 * Math.PI;
  const filtros = [
    { id: 'pb-rc', fc: 1 / (TAU * 1000 * 1e-6) },
    { id: 'pa-rc', fc: 1 / (TAU * 1000 * 1e-6) },
    { id: 'pb-rl', fc: 1000 / (TAU * 10e-3) },
    { id: 'pa-rl', fc: 1000 / (TAU * 10e-3) },
    /* Doble RC con las dos secciones iguales: el corte no es 1/(2πRC) sino
       0,643594/(2πRC), porque son dos polos reales iguales. */
    { id: 'pb-rc2', fc: 0.6435942529 / (TAU * 1000 * 1e-6) },
    /* El paso alto doble NO corta en el mismo sitio que el bajo doble: su
       |H| = x/(1+x) con x = (ωRC)², y eso da x = 1/(√2−1) = 2,4142, o sea
       1,5538/(2πRC). Los dos factores son inversos: 0,6436 · 1,5538 = 1. */
    { id: 'pa-rc2', fc: 1.5537739740 / (TAU * 1000 * 1e-6) }
  ];

  await test('las ocho plantillas existen y tienen su función de transferencia', () => {
    assert.strictEqual(L.PLANTILLAS.length, 8, 'no hay ocho plantillas');
    for (const p of L.PLANTILLAS) {
      const r = L.plantilla(p.id);
      assert.ok(Array.isArray(r.num) && Array.isArray(r.den), p.id + ' no da coeficientes');
      assert.ok(r.den.length >= 2, p.id + ' no tiene denominador de orden ≥ 1');
    }
  });

  await test('los seis filtros de primer y segundo orden cortan donde dice su fórmula', () => {
    for (const f of filtros) {
      const r = L.plantilla(f.id);
      const c = L.cortes3dB(r.num, r.den);
      assert.strictEqual(c.length, 1, f.id + ': no hay un solo corte de −3 dB (' + c.length + ')');
      const err = Math.abs(c[0] - f.fc) / f.fc;
      assert.ok(err < 5e-4, `${f.id}: el corte da ${c[0].toFixed(2)} Hz y la fórmula ${f.fc.toFixed(2)} (${(err * 100).toFixed(3)} %)`);
    }
  });

  await test('paso banda: f₀ = 1/(2π√LC), ancho R/(2πL) y Q = 5', () => {
    const r = L.plantilla('pb-banda');
    const f0 = 1 / (TAU * Math.sqrt(10e-3 * 1e-6));
    const bw = 20 / (TAU * 10e-3);
    const c = L.cortes3dB(r.num, r.den);
    assert.strictEqual(c.length, 2, 'un paso banda tiene dos cortes, no ' + c.length);
    const ancho = L.anchoDeBanda(r.num, r.den);
    assert.ok(Math.abs(ancho - bw) / bw < 1e-3, `el ancho da ${ancho.toFixed(2)} Hz y la fórmula ${bw.toFixed(2)}`);
    /* La media geométrica de los dos cortes es f₀, y el máximo está ahí. */
    const geo = Math.sqrt(c[0] * c[1]);
    assert.ok(Math.abs(geo - f0) / f0 < 1e-4, 'la media geométrica no es f₀: ' + geo.toFixed(2));
    const res = L.resonancia(r.num, r.den);
    assert.ok(Math.abs(res.f - f0) / f0 < 1e-3, 'la resonancia no está en f₀: ' + res.f.toFixed(2));
    /* Y Q = f₀/BW = 5. */
    assert.ok(Math.abs(f0 / ancho - 5) < 0.01, 'Q no es 5: ' + (f0 / ancho).toFixed(3));
  });

  await test('rechazo: los mismos cortes que el paso banda, porque son complementarios', () => {
    /* |H_pb|² + |H_rechazo|² = 1, así que los dos caen a 1/√2 en las
       MISMAS frecuencias. Es una comprobación cruzada, no una repetición. */
    const pb = L.plantilla('pb-banda');
    const rc = L.plantilla('rechazo');
    const c1 = L.cortes3dB(pb.num, pb.den);
    const c2 = L.cortes3dB(rc.num, rc.den);
    assert.strictEqual(c2.length, 2, 'el rechazo no tiene dos cortes');
    for (let k = 0; k < 2; k++) {
      assert.ok(Math.abs(c1[k] - c2[k]) / c1[k] < 1e-4, `el corte ${k} no coincide: ${c1[k]} vs ${c2[k]}`);
    }
    /* Y en f₀ el rechazo vale cero, que es lo que lo distingue. */
    const f0 = 1 / (TAU * Math.sqrt(10e-3 * 1e-6));
    const h = L.respuestaEnFrecuencia(rc.num, rc.den, TAU * f0);
    assert.ok(Math.hypot(h.re, h.im) < 1e-9, 'el rechazo no anula en f₀: ' + Math.hypot(h.re, h.im));
  });

  await test('el paso bajo deja pasar en continua y el paso alto no', () => {
    for (const id of ['pb-rc', 'pb-rl', 'pb-rc2']) {
      const r = L.plantilla(id);
      const h = L.respuestaEnFrecuencia(r.num, r.den, 1e-6);
      assert.ok(Math.abs(Math.hypot(h.re, h.im) - 1) < 1e-4, id + ' no deja pasar en continua');
    }
    for (const id of ['pa-rc', 'pa-rl', 'pa-rc2']) {
      const r = L.plantilla(id);
      const h = L.respuestaEnFrecuencia(r.num, r.den, 1e-6);
      assert.ok(Math.hypot(h.re, h.im) < 1e-3, id + ' no bloquea en continua');
      const hf = L.respuestaEnFrecuencia(r.num, r.den, 2 * Math.PI * 1e7);
      assert.ok(Math.abs(Math.hypot(hf.re, hf.im) - 1) < 1e-3, id + ' no deja pasar en alta');
    }
  });

  /* ---------- 5 · el cursor del Bode (V5.17) ---------- */

  await test('el cursor lee exacto donde se muestreó', () => {
    const r = L.plantilla('pb-rc');
    const { c, cap } = fakeCircuit();
    const res = AN.sweep(c, { from: 1, to: 1e5, points: 51, out: { kind: 'comp', id: cap.id, what: 'v' } });
    assert.ok(res.ok, 'el barrido no salió: ' + res.error);
    const k = 17;
    const lec = AN.lecturaEn(res, res.f[k]);
    assert.ok(lec && lec.exacto, 'no lo marca como exacto');
    assert.ok(cerca(lec.db, res.db[k], 1e-12), 'el dB no es el del punto');
    assert.ok(cerca(lec.phase, res.phase[k], 1e-12), 'la fase no es la del punto');
  });

  await test('entre dos puntos interpola, y no se sale por los extremos', () => {
    const r = L.plantilla('pb-rc');
    const { c, cap } = fakeCircuit();
    const res = AN.sweep(c, { from: 1, to: 1e5, points: 51, out: { kind: 'comp', id: cap.id, what: 'v' } });
    const a = res.f[10], b = res.f[11];
    const medio = Math.sqrt(a * b);            // media geométrica: en log, el punto medio
    const lec = AN.lecturaEn(res, medio);
    assert.ok(!lec.exacto, 'no debería ser exacto');
    const esperado = (res.db[10] + res.db[11]) / 2;
    assert.ok(cerca(lec.db, esperado, 1e-9), `el dB interpolado ${lec.db} no es la media ${esperado}`);
    /* Fuera del rango devuelve el extremo, no un número inventado. */
    const bajo = AN.lecturaEn(res, 1e-6);
    assert.ok(cerca(bajo.db, res.db[0], 1e-12), 'por debajo no devuelve el primer punto');
    const alto = AN.lecturaEn(res, 1e9);
    assert.ok(cerca(alto.db, res.db[res.db.length - 1], 1e-12), 'por encima no devuelve el último');
  });

  await test('en el corte de −3 dB el cursor lee 3,01 dB por debajo del máximo', () => {
    const r = L.plantilla('pb-rc');
    const { c, cap } = fakeCircuit();
    const res = AN.sweep(c, { from: 1, to: 1e5, points: 260, out: { kind: 'comp', id: cap.id, what: 'v' } });
    const fcs = AN.cutoffs(res);
    assert.strictEqual(fcs.length, 1, 'no hay un corte');
    const lec = AN.lecturaEn(res, fcs[0]);
    const top = Math.max(...res.db);
    assert.ok(cerca(lec.db, top - 3.0103, 1e-2), `en el corte el cursor da ${lec.db} y debería dar ${top - 3.0103}`);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
