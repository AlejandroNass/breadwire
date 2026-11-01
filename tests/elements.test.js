'use strict';

// Run: node tests/elements.test.js
//
// V5.04 · los elementos que faltaban en Análisis: la admitancia y las
// cuatro fuentes controladas, más el operacional ideal.
//
// Cada respuesta de aquí está **calculada a mano** y escrita al lado, no
// copiada de la salida del motor. Si el convenio de signos de una fuente
// dependiente cambia, o si el mando deja de ser un corto de 0 V en serie
// con la rama medida, esto se pone rojo.
//
//   · admitancia    I = V · Y
//   · VCVS (E)      v_out = μ · v_ctrl
//   · VCCS (G)      i_out = g · v_ctrl
//   · CCVS (H)      v_out = r · i_ctrl, con el mando en serie (patas 2–3)
//   · CCCS (F)      i_out = β · i_ctrl, ídem
//   · operacional   v(+) = v(−): seguidor y no inversor con ganancia 1+R2/R1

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
  const STORE = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'store.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
  const DC = { mode: 'dc' };

  console.log('Análisis · elementos que faltaban (V5.04)');

  /* ---------- admitancia ---------- */

  await test('admitancia: 9 V sobre 1 mS dan 9 mA, y su tensión es la de la fuente', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 100, 300, { value: 9 });
    const y = M.addComp(c, 'admittance', 250, 300, { value: 1e-3 });
    const g = M.addComp(c, 'ground', 250, 450);
    link(c, v, 0, y, 0); link(c, y, 1, g, 0); link(c, v, 1, g, 0);
    const r = AN.analyze(c, DC);
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    const e = r.el.get(y.id);
    assert.ok(cerca(e.v.re, 9), 'la tensión no es 9 V: ' + e.v.re);
    assert.ok(cerca(modulo(e.i), 9e-3), 'la corriente no es 9 mA: ' + modulo(e.i));
  });

  await test('admitancia: dos en serie reparten como dos resistencias invertidas', () => {
    /* 9 V, Y₁ = 1 mS y Y₂ = 2 mS en serie → Z₁ = 1 k, Z₂ = 500 → 6 V en Y₁. */
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 100, 300, { value: 9 });
    const y1 = M.addComp(c, 'admittance', 200, 300, { value: 1e-3 });
    const y2 = M.addComp(c, 'admittance', 300, 300, { value: 2e-3 });
    const g = M.addComp(c, 'ground', 300, 450);
    link(c, v, 0, y1, 0); link(c, y1, 1, y2, 0); link(c, y2, 1, g, 0); link(c, v, 1, g, 0);
    const r = AN.analyze(c, DC);
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    assert.ok(cerca(r.el.get(y1.id).v.re, 6), 'Y₁ no ve 6 V: ' + r.el.get(y1.id).v.re);
    assert.ok(cerca(r.el.get(y2.id).v.re, 3), 'Y₂ no ve 3 V: ' + r.el.get(y2.id).v.re);
    assert.ok(cerca(modulo(r.el.get(y1.id).i), 6e-3), 'no pasan 6 mA');
  });

  /* ---------- VCVS ---------- */

  await test('VCVS: μ = 2 sobre un divisor de 4,5 V da 9 V', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 60, 300, { value: 9 });
    const r1 = M.addComp(c, 'resistor', 150, 300, { value: 1000 });
    const r2 = M.addComp(c, 'resistor', 240, 300, { value: 1000 });
    const e = M.addComp(c, 'vcvs', 380, 300, { value: 2 });
    const rl = M.addComp(c, 'resistor', 480, 300, { value: 1000 });
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 1, g, 0); link(c, v, 1, g, 0);
    link(c, e, 2, r1, 1); link(c, e, 3, g, 0);          // el mando: 4,5 V
    link(c, e, 0, rl, 0); link(c, e, 1, g, 0); link(c, rl, 1, g, 0);
    const r = AN.analyze(c, DC);
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    assert.ok(cerca(r.el.get(r1.id).v.re, 4.5), 'el mando no está a 4,5 V');
    assert.ok(cerca(r.el.get(e.id).v.re, 9), 'la salida no es 9 V: ' + r.el.get(e.id).v.re);
    assert.ok(cerca(modulo(r.el.get(e.id).i), 9e-3), 'la salida no da 9 mA en 1 k');
  });

  await test('VCVS: en CA multiplica el fasor, no sólo el módulo', () => {
    /* Fuente de 10 V a 1 kHz con un condensador en serie elegido para que
       ωRC = 1: el mando es un fasor de 10/(1+j), es decir 10/√2 y −45°.
       Con μ = 3 la salida lleva el mismo ángulo. */
    const f = 1000, w = 2 * Math.PI * f;
    const cf = 1 / (w * 1000);                       // ωRC = 1 con R = 1 k
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 60, 300, { value: 10, phase: 0 });
    const r1 = M.addComp(c, 'resistor', 150, 300, { value: 1000 });
    const c1 = M.addComp(c, 'capacitor', 240, 300, { value: cf });
    const e = M.addComp(c, 'vcvs', 380, 300, { value: 3 });
    const rl = M.addComp(c, 'resistor', 480, 300, { value: 1000 });
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, r1, 0); link(c, r1, 1, c1, 0); link(c, c1, 1, g, 0); link(c, v, 1, g, 0);
    link(c, e, 2, r1, 1); link(c, e, 3, g, 0);
    link(c, e, 0, rl, 0); link(c, e, 1, g, 0); link(c, rl, 1, g, 0);
    const r = AN.analyze(c, { mode: 'ac', freq: f });
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    const salida = r.el.get(e.id).v;
    assert.ok(cerca(modulo(salida), 3 * 10 * Math.SQRT1_2, 1e-9), 'el módulo no es 3·10/√2: ' + modulo(salida));
    const ang = Math.atan2(salida.im, salida.re) * 180 / Math.PI;
    assert.ok(cerca(ang, -45, 1e-9), 'el ángulo no es −45°: ' + ang);
  });

  /* ---------- VCCS ---------- */

  await test('VCCS: g = 1 mS con 4,5 V de mando mete 4,5 mA en 1 kΩ', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 60, 300, { value: 9 });
    const r1 = M.addComp(c, 'resistor', 150, 300, { value: 1000 });
    const r2 = M.addComp(c, 'resistor', 240, 300, { value: 1000 });
    const gsrc = M.addComp(c, 'vccs', 380, 300, { value: 1e-3 });
    const rl = M.addComp(c, 'resistor', 480, 300, { value: 1000 });
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 1, g, 0); link(c, v, 1, g, 0);
    link(c, gsrc, 2, r1, 1); link(c, gsrc, 3, g, 0);
    link(c, gsrc, 0, rl, 0); link(c, gsrc, 1, g, 0); link(c, rl, 1, g, 0);
    const r = AN.analyze(c, DC);
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    assert.ok(cerca(modulo(r.el.get(gsrc.id).i), 4.5e-3), 'la corriente no es 4,5 mA: ' + modulo(r.el.get(gsrc.id).i));
    assert.ok(cerca(r.el.get(rl.id).v.re, 4.5), 'la carga no ve 4,5 V: ' + r.el.get(rl.id).v.re);
  });

  /* ---------- CCVS ---------- */

  await test('CCVS: r = 1 kΩ con 3 mA de mando da 3 V', () => {
    /* 9 V → 3 kΩ → el corto de mando (patas 2–3) → tierra: i_ctrl = 3 mA.
       La salida, 3 V sobre la carga de 1 kΩ. */
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 60, 300, { value: 9 });
    const r1 = M.addComp(c, 'resistor', 150, 300, { value: 3000 });
    const h = M.addComp(c, 'ccvs', 300, 300, { value: 1000 });
    const rl = M.addComp(c, 'resistor', 460, 300, { value: 1000 });
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, r1, 0); link(c, r1, 1, h, 2); link(c, h, 3, g, 0); link(c, v, 1, g, 0);
    link(c, h, 0, rl, 0); link(c, h, 1, g, 0); link(c, rl, 1, g, 0);
    const r = AN.analyze(c, DC);
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    assert.ok(cerca(modulo(r.el.get(r1.id).i), 3e-3), 'el mando no lleva 3 mA: ' + modulo(r.el.get(r1.id).i));
    assert.ok(cerca(r.el.get(h.id).v.re, 3), 'la salida no es 3 V: ' + r.el.get(h.id).v.re);
    assert.ok(cerca(modulo(r.el.get(h.id).ctrl), 3e-3), 'la corriente de control medida no es 3 mA');
  });

  await test('CCVS: el mando no puede pasar de largo — el corto de 2–3 obliga a 0 V', () => {
    /* Si las patas 2 y 3 se cablean entre dos nodos con tensión, el
       circuito no se puede resolver como se ha dibujado: el corto las
       iguala y la fuente de al lado se queda sin camino. Lo que importa
       aquí es que el corto existe: sin él, el mando mediría otra cosa. */
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 60, 300, { value: 9 });
    const r1 = M.addComp(c, 'resistor', 150, 300, { value: 1000 });
    const h = M.addComp(c, 'ccvs', 300, 300, { value: 1000 });
    const rl = M.addComp(c, 'resistor', 460, 300, { value: 1000 });
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, r1, 0); link(c, r1, 1, h, 2); link(c, h, 3, g, 0); link(c, v, 1, g, 0);
    link(c, h, 0, rl, 0); link(c, h, 1, g, 0); link(c, rl, 1, g, 0);
    const r = AN.analyze(c, DC);
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    /* v(2) − v(3) tiene que ser 0 aunque la salida valga 9 V. */
    const n2 = r.nets.compNodes.get(h.id)[2], n3 = r.nets.compNodes.get(h.id)[3];
    assert.ok(cerca(r.v[n2].re - r.v[n3].re, 0, 1e-12), 'el corto de mando no está a 0 V');
  });

  /* ---------- CCCS ---------- */

  await test('CCCS: β = 2 con 3 mA de mando mete 6 mA en la carga', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 60, 300, { value: 9 });
    const r1 = M.addComp(c, 'resistor', 150, 300, { value: 3000 });
    const fsrc = M.addComp(c, 'cccs', 300, 300, { value: 2 });
    const rl = M.addComp(c, 'resistor', 460, 300, { value: 1000 });
    const g = M.addComp(c, 'ground', 300, 500);
    link(c, v, 0, r1, 0); link(c, r1, 1, fsrc, 2); link(c, fsrc, 3, g, 0); link(c, v, 1, g, 0);
    link(c, fsrc, 0, rl, 0); link(c, fsrc, 1, g, 0); link(c, rl, 1, g, 0);
    const r = AN.analyze(c, DC);
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    assert.ok(cerca(modulo(r.el.get(fsrc.id).ctrl), 3e-3), 'el mando no lleva 3 mA');
    assert.ok(cerca(modulo(r.el.get(fsrc.id).i), 6e-3), 'la salida no son 6 mA: ' + modulo(r.el.get(fsrc.id).i));
    assert.ok(cerca(r.el.get(rl.id).v.re, 6), 'la carga no ve 6 V: ' + r.el.get(rl.id).v.re);
  });

  /* ---------- operacional ideal ---------- */

  await test('operacional: el seguidor copia la entrada', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 60, 300, { value: 2.5 });
    const u = M.addComp(c, 'opamp', 260, 300, {});
    const g = M.addComp(c, 'ground', 200, 500);
    link(c, v, 0, u, 0); link(c, v, 1, g, 0);            // la entrada, en +
    link(c, u, 1, u, 2);                                 // la salida, unida a −
    const r = AN.analyze(c, DC);
    assert.ok(r.ok, 'el seguidor no resolvió: ' + r.error);
    assert.ok(cerca(r.el.get(u.id).v.re, 2.5), 'el seguidor no copia 2,5 V: ' + r.el.get(u.id).v.re);
  });

  await test('operacional: el no inversor da 1 + R2/R1', () => {
    /* 1 V en +, R1 = 1 k de − a tierra, R2 = 9 k de la salida a −:
       v_out = 1 · (1 + 9) = 10 V, y por R1 pasan 1 mA. */
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 60, 300, { value: 1 });
    const u = M.addComp(c, 'opamp', 300, 300, {});
    const r1 = M.addComp(c, 'resistor', 200, 420, { value: 1000 });
    const r2 = M.addComp(c, 'resistor', 420, 200, { value: 9000 });
    const g = M.addComp(c, 'ground', 300, 520);
    link(c, v, 0, u, 0); link(c, v, 1, g, 0);
    link(c, u, 1, r1, 0); link(c, r1, 1, g, 0);
    link(c, u, 2, r2, 0); link(c, r2, 1, u, 1);
    const r = AN.analyze(c, DC);
    assert.ok(r.ok, 'el no inversor no resolvió: ' + r.error);
    assert.ok(cerca(r.el.get(u.id).v.re, 10), 'la salida no es 10 V: ' + r.el.get(u.id).v.re);
    assert.ok(cerca(modulo(r.el.get(r1.id).i), 1e-3), 'por R1 no pasa 1 mA');
    /* Y la realimentación se lleva 1 mA: la salida del operacional da eso. */
    assert.ok(cerca(modulo(r.el.get(u.id).i), 1e-3), 'el operacional no entrega 1 mA');
  });

  /* ---------- guardado ---------- */

  await test('los seis tipos sobreviven al guardado, y el que no está se cae', () => {
    const c = M.newCircuit();
    const piezas = [
      M.addComp(c, 'admittance', 100, 100, { value: 2e-3 }),
      M.addComp(c, 'vcvs', 200, 100, { value: 4 }),
      M.addComp(c, 'vccs', 300, 100, { value: 5e-3 }),
      M.addComp(c, 'ccvs', 400, 100, { value: 2000 }),
      M.addComp(c, 'cccs', 500, 100, { value: 3 }),
      M.addComp(c, 'opamp', 600, 100, {})
    ];
    const sano = STORE.sane({ comps: c.comps, wires: [] });
    assert.ok(sano, 'el circuito no pasó el saneado');
    assert.strictEqual(sano.comps.length, 6, 'se perdió alguna pieza');
    for (const p of piezas) {
      const q = sano.comps.find(x => x.id === p.id);
      assert.ok(q, 'falta ' + p.type);
      assert.strictEqual(q.type, p.type);
    }
    const adm = sano.comps.find(x => x.type === 'admittance');
    assert.ok(cerca(adm.value, 2e-3), 'la admitancia no sobrevivió');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
