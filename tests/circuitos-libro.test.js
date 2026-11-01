'use strict';

// Run: node tests/circuitos-libro.test.js
//
// V5.14 · el banco de 60 problemas (A-series del temario).
//
// Cada problema trae sus **datos**, su **respuesta** y su **fuente**. La
// respuesta está calculada a mano —con la fórmula de siempre, escrita en el
// generador del banco— y aquí se comprueba **contra el motor**: se monta el
// circuito, se resuelve y se compara.
//
// **La fuente va como `sin verificar`, con motivo, en los 60.** En este
// equipo no hay extractor de PDF, así que no se copia un enunciado ni se
// inventa una cita: los datos son propios, del mismo tipo que los de clase,
// y lo que se demuestra es que la respuesta es la correcta. Cuando haya
// forma de leer los libros, se sustituye la fuente y el número por el del
// libro, uno a uno.

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const cerca = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const mod = z => Math.hypot(z.re, z.im);
const ang = z => (Math.atan2(z.im, z.re) * 180) / Math.PI;

(async () => {
  const M = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'sim', 'model.js')).href);
  const AN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);

  const banco = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'banco-problemas.json'), 'utf8'));
  const P = banco.problemas;

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
  const gnd = c => M.addComp(c, 'ground', 0, 500);
  const dc = { mode: 'dc' };
  const ac = f => ({ mode: 'ac', freq: f });

  console.log('Análisis · el banco de 60 problemas (V5.14)');

  /* ------------------------------------------------------------
     Cada familia sabe montar su circuito y devolver la magnitud que el
     problema pregunta. Nada de casos especiales dentro del bucle.
     ------------------------------------------------------------ */
  const montajes = {
    divisor(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vsource', 0, 0, { value: d.vs });
      const r1 = M.addComp(c, 'resistor', 0, 100, { value: d.r1 });
      const r2 = M.addComp(c, 'resistor', 0, 200, { value: d.r2 });
      const g = gnd(c);
      link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 1, g, 0); link(c, v, 1, g, 0);
      const r = AN.analyze(c, dc);
      return mod(r.el.get(r2.id).v);
    },
    paralelo(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vsource', 0, 0, { value: d.vs });
      const r1 = M.addComp(c, 'resistor', 0, 100, { value: d.r1 });
      const r2 = M.addComp(c, 'resistor', 0, 200, { value: d.r2 });
      const g = gnd(c);
      link(c, v, 0, r1, 0); link(c, r1, 0, r2, 0);
      link(c, r1, 1, g, 0); link(c, r2, 1, g, 0); link(c, v, 1, g, 0);
      const r = AN.analyze(c, dc);
      return mod(r.el.get(v.id).i);          // lo que entrega la fuente
    },
    escalera(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vsource', 0, 0, { value: d.vs });
      const r1 = M.addComp(c, 'resistor', 0, 100, { value: d.r1 });
      const r2 = M.addComp(c, 'resistor', 0, 200, { value: d.r2 });
      const r3 = M.addComp(c, 'resistor', 0, 300, { value: d.r3 });
      const g = gnd(c);
      link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 1, g, 0);
      link(c, r1, 1, r3, 0); link(c, r3, 1, g, 0); link(c, v, 1, g, 0);
      const r = AN.analyze(c, dc);
      return mod(r.el.get(r2.id).v);
    },
    fuenteCorriente(d) {
      const c = M.newCircuit();
      const i = M.addComp(c, 'isource', 0, 0, { value: d.is });
      const r1 = M.addComp(c, 'resistor', 0, 100, { value: d.r1 });
      const r2 = M.addComp(c, 'resistor', 0, 200, { value: d.r2 });
      const g = gnd(c);
      link(c, i, 0, r1, 0); link(c, r1, 0, r2, 0);
      link(c, r1, 1, g, 0); link(c, r2, 1, g, 0); link(c, i, 1, g, 0);
      const r = AN.analyze(c, dc);
      return mod(r.el.get(r1.id).v);
    },
    thevenin(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vsource', 0, 0, { value: d.vs });
      const r1 = M.addComp(c, 'resistor', 0, 100, { value: d.r1 });
      const r2 = M.addComp(c, 'resistor', 0, 200, { value: d.r2 });
      const g = gnd(c);
      link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 1, g, 0); link(c, v, 1, g, 0);
      const r = AN.analyze(c, dc);
      return mod(r.el.get(r2.id).v);
    },
    maximaTransferencia(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vsource', 0, 0, { value: d.vs });
      const r1 = M.addComp(c, 'resistor', 0, 100, { value: d.r1 });
      const r2 = M.addComp(c, 'resistor', 0, 200, { value: d.r2 });
      const g = gnd(c);
      link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 1, g, 0); link(c, v, 1, g, 0);
      /* La carga que extrae el máximo es Rth = R1 ∥ R2. */
      const rth = d.r1 * d.r2 / (d.r1 + d.r2);
      const rl = M.addComp(c, 'resistor', 0, 300, { value: rth });
      link(c, r1, 1, rl, 0); link(c, rl, 1, g, 0);
      const r = AN.analyze(c, dc);
      return mod(r.el.get(rl.id).s);
    },
    superposicion(d) {
      const c = M.newCircuit();
      const v1 = M.addComp(c, 'vsource', 0, 0, { value: d.v1 });
      const r1 = M.addComp(c, 'resistor', 0, 100, { value: d.r1 });
      const v2 = M.addComp(c, 'vsource', 0, 200, { value: d.v2 });
      const r2 = M.addComp(c, 'resistor', 0, 300, { value: d.r2 });
      const g = gnd(c);
      /* Millman de dos ramas: tierra — fuente — resistencia — nodo común,
         en las dos. Poner las fuentes en paralelo sería un cortocircuito
         entre dos tensiones distintas, y el motor lo diría. */
      link(c, v1, 1, g, 0); link(c, v1, 0, r1, 1);
      link(c, v2, 1, g, 0); link(c, v2, 0, r2, 1);
      link(c, r1, 0, r2, 0);
      const r = AN.analyze(c, dc);
      const nodo = r.nets.compNodes.get(r1.id)[0];      // el nodo común
      return mod(r.v[nodo]);
    },
    impedanciaL(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });
      const r = M.addComp(c, 'resistor', 0, 100, { value: d.r });
      const l = M.addComp(c, 'inductor', 0, 200, { value: d.l });
      const g = gnd(c);
      link(c, v, 0, r, 0); link(c, r, 1, l, 0); link(c, l, 1, g, 0); link(c, v, 1, g, 0);
      const res = AN.analyze(c, ac(d.f));
      return 1 / mod(res.el.get(l.id).i);       // |Z| con 1 V aplicado
    },
    impedanciaC(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });
      const r = M.addComp(c, 'resistor', 0, 100, { value: d.r });
      const cap = M.addComp(c, 'capacitor', 0, 200, { value: d.c });
      const g = gnd(c);
      link(c, v, 0, r, 0); link(c, r, 1, cap, 0); link(c, cap, 1, g, 0); link(c, v, 1, g, 0);
      const res = AN.analyze(c, ac(d.f));
      return 1 / mod(res.el.get(cap.id).i);
    },
    divisorCA(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: d.vs, phase: 0 });
      const r = M.addComp(c, 'resistor', 0, 100, { value: d.r });
      const cap = M.addComp(c, 'capacitor', 0, 200, { value: d.c });
      const g = gnd(c);
      link(c, v, 0, r, 0); link(c, r, 1, cap, 0); link(c, cap, 1, g, 0); link(c, v, 1, g, 0);
      const res = AN.analyze(c, ac(d.f));
      return mod(res.el.get(cap.id).v);
    },
    resonancia(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });
      const r = M.addComp(c, 'resistor', 0, 100, { value: 1 });
      const l = M.addComp(c, 'inductor', 0, 200, { value: d.l });
      const cap = M.addComp(c, 'capacitor', 0, 300, { value: d.c });
      const g = gnd(c);
      link(c, v, 0, r, 0); link(c, r, 1, l, 0); link(c, l, 1, cap, 0); link(c, cap, 1, g, 0); link(c, v, 1, g, 0);
      /* La respuesta del problema es f₀. Aquí se DEMUESTRA midiendo: en f₀
         las tensiones de la bobina y del condensador son iguales en módulo
         (se cancelan), que es lo que define la resonancia. */
      const f0 = 1 / (2 * Math.PI * Math.sqrt(d.l * d.c));
      const res = AN.analyze(c, ac(f0));
      const vl = mod(res.el.get(l.id).v);
      const vc = mod(res.el.get(cap.id).v);
      return Math.abs(vl - vc) <= 1e-9 * Math.max(vl, vc) ? f0 : NaN;
    },
    factorPotencia(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });
      const r = M.addComp(c, 'resistor', 0, 100, { value: d.r });
      const l = M.addComp(c, 'inductor', 0, 200, { value: d.l });
      const g = gnd(c);
      link(c, v, 0, r, 0); link(c, r, 1, l, 0); link(c, l, 1, g, 0); link(c, v, 1, g, 0);
      const res = AN.analyze(c, ac(d.f));
      /* El fp es el coseno del ángulo de la impedancia TOTAL: se suman las
         tensiones de R y de L (están en serie) y se divide por la corriente. */
      const vr = res.el.get(r.id).v, vl = res.el.get(l.id).v;
      const i = res.el.get(r.id).i;
      const z = {
        re: (vr.re + vl.re) * i.re + (vr.im + vl.im) * i.im,
        im: (vr.im + vl.im) * i.re - (vr.re + vl.re) * i.im
      };
      const d2 = i.re * i.re + i.im * i.im;
      const zr = { re: z.re / d2, im: z.im / d2 };
      return Math.abs(zr.re) / mod(zr);
    },
    corteRC(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });
      const r = M.addComp(c, 'resistor', 0, 100, { value: d.r });
      const cap = M.addComp(c, 'capacitor', 0, 200, { value: d.c });
      const g = gnd(c);
      link(c, v, 0, r, 0); link(c, r, 1, cap, 0); link(c, cap, 1, g, 0); link(c, v, 1, g, 0);
      /* A la frecuencia de corte el módulo es 1/√2: el problema pregunta
         justo eso, y el número esperado es la frecuencia. */
      const fc = 1 / (2 * Math.PI * d.r * d.c);
      const res = AN.analyze(c, ac(fc));
      const h = mod(res.el.get(cap.id).v);
      return Math.abs(h - Math.SQRT1_2) < 1e-9 ? fc : -1;
    },
    factorQ(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });
      const r = M.addComp(c, 'resistor', 0, 100, { value: d.r });
      const l = M.addComp(c, 'inductor', 0, 200, { value: d.l });
      const cap = M.addComp(c, 'capacitor', 0, 300, { value: d.c });
      const g = gnd(c);
      link(c, v, 0, r, 0); link(c, r, 1, l, 0); link(c, l, 1, cap, 0); link(c, cap, 1, g, 0); link(c, v, 1, g, 0);
      const f0 = 1 / (2 * Math.PI * Math.sqrt(d.l * d.c));
      const res = AN.analyze(c, ac(f0));
      /* En resonancia la tensión en la bobina es Q veces la de la fuente. */
      return mod(res.el.get(l.id).v);
    },
    corrienteCA(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: d.vs, phase: 0 });
      const r = M.addComp(c, 'resistor', 0, 100, { value: d.r });
      const l = M.addComp(c, 'inductor', 0, 200, { value: d.l });
      const g = gnd(c);
      link(c, v, 0, r, 0); link(c, r, 1, l, 0); link(c, l, 1, g, 0); link(c, v, 1, g, 0);
      const res = AN.analyze(c, ac(d.f));
      return mod(res.el.get(r.id).i);
    },
    potenciaMedia(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: d.v, phase: 0 });
      const r = M.addComp(c, 'resistor', 0, 100, { value: d.r });
      const g = gnd(c);
      link(c, v, 0, r, 0); link(c, r, 1, g, 0); link(c, v, 1, g, 0);
      const res = AN.analyze(c, ac(50));
      return res.el.get(r.id).s.re;
    },
    estrella(d) {
      const c = M.newCircuit();
      const f = M.addComp(c, 'trifasica', 0, 0, { value: d.vf });
      const cargas = [0, 1, 2].map(k => M.addComp(c, 'resistor', 100, 100 + k * 50, { value: d.z }));
      const g = gnd(c);
      cargas.forEach((z, k) => link(c, f, k, z, 0));
      cargas.forEach(z => link(c, z, 1, g, 0));
      link(c, f, 3, g, 0);
      const res = AN.analyze(c, ac(50));
      return mod(res.el.get(cargas[0].id).i);
    },
    triangulo(d) {
      const c = M.newCircuit();
      const f = M.addComp(c, 'trifasica', 0, 0, { value: d.vl / Math.sqrt(3) });
      const ab = M.addComp(c, 'resistor', 100, 100, { value: d.z });
      const bc = M.addComp(c, 'resistor', 100, 200, { value: d.z });
      const ca = M.addComp(c, 'resistor', 100, 300, { value: d.z });
      const g = gnd(c);
      link(c, f, 0, ab, 0); link(c, ab, 1, f, 1);
      link(c, f, 1, bc, 0); link(c, bc, 1, f, 2);
      link(c, f, 2, ca, 0); link(c, ca, 1, f, 0);
      link(c, f, 3, g, 0);
      const res = AN.analyze(c, ac(50));
      return mod(res.el.get(f.id).i);           // corriente de línea de la fase a
    },
    potenciaTrifasica(d) {
      const c = M.newCircuit();
      const f = M.addComp(c, 'trifasica', 0, 0, { value: d.vf });
      const cargas = [0, 1, 2].map(k => M.addComp(c, 'resistor', 100, 100 + k * 50, { value: d.z }));
      const g = gnd(c);
      cargas.forEach((z, k) => link(c, f, k, z, 0));
      cargas.forEach(z => link(c, z, 1, g, 0));
      link(c, f, 3, g, 0);
      const res = AN.analyze(c, ac(50));
      return cargas.reduce((s, z) => s + res.el.get(z.id).s.re, 0);
    },
    mutua(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });
      const l1 = M.addComp(c, 'inductor', 0, 100, { value: d.l1 });
      const l2 = M.addComp(c, 'inductor', 0, 200, { value: d.l2 });
      const g = gnd(c);
      l1.couple = l2.id; l1.k = d.k;
      link(c, v, 0, l1, 0); link(c, l1, 1, g, 0); link(c, v, 1, g, 0);
      /* El secundario tiene que colgar de dos nodos DISTINTOS: si se corta
         con un cable, el par acoplado no existe y no hay M que leer. Se
         cierra con 1 MΩ, que es un secundario en vacío. */
      const rl = M.addComp(c, 'resistor', 0, 300, { value: 1e6 });
      link(c, l2, 0, g, 0); link(c, l2, 1, rl, 0); link(c, rl, 1, g, 0);
      const res = AN.analyze(c, ac(50));
      return Math.abs(res.el.get(l1.id).mutual.m);
    },
    serieAditiva(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });
      const l1 = M.addComp(c, 'inductor', 0, 100, { value: d.l1 });
      const l2 = M.addComp(c, 'inductor', 0, 200, { value: d.l2 });
      const g = gnd(c);
      l1.couple = l2.id; l1.k = d.k;
      link(c, v, 0, l1, 0); link(c, l1, 1, l2, 0); link(c, l2, 1, g, 0); link(c, v, 1, g, 0);
      const f = 50;
      const res = AN.analyze(c, ac(f));
      /* |Z| = ω·Leq, y con 1 V aplicado |Z| = 1/|I|. */
      return (1 / mod(res.el.get(l1.id).i)) / (2 * Math.PI * f);
    },
    reflejada(d) {
      const c = M.newCircuit();
      const v = M.addComp(c, 'vac', 0, 0, { value: 1, phase: 0 });
      const l1 = M.addComp(c, 'inductor', 0, 100, { value: d.l1 });
      const l2 = M.addComp(c, 'inductor', 0, 200, { value: d.l2 });
      const rl = M.addComp(c, 'resistor', 0, 300, { value: d.r });
      const g = gnd(c);
      l1.couple = l2.id; l1.k = d.k;
      link(c, v, 0, l1, 0); link(c, l1, 1, g, 0); link(c, v, 1, g, 0);
      link(c, l2, 0, rl, 0); link(c, rl, 1, l2, 1); link(c, l2, 1, g, 0);
      const res = AN.analyze(c, ac(d.f));
      return 1 / mod(res.el.get(l1.id).i);      // |Zin| con 1 V aplicado
    }
  };

  /* ---------- el banco, entero ---------- */

  await test('el banco tiene 60 problemas: 20 de CC, 25 de CA, 10 trifásicos y 5 de acoplamiento', () => {
    assert.strictEqual(P.length, 60, 'no hay 60 problemas');
    const cuenta = P.reduce((m, p) => { m[p.bloque] = (m[p.bloque] || 0) + 1; return m; }, {});
    assert.strictEqual(cuenta.cc, 20, 'no hay 20 de continua');
    assert.strictEqual(cuenta.ca, 25, 'no hay 25 de alterna');
    assert.strictEqual(cuenta.tf, 10, 'no hay 10 trifásicos');
    assert.strictEqual(cuenta.ac, 5, 'no hay 5 de acoplamiento');
  });

  await test('los 60 tienen datos, respuesta y fuente (y la fuente dice por qué no está verificada)', () => {
    for (const p of P) {
      assert.ok(p.id && p.familia && p.datos && typeof p.esperado === 'number', p.id + ': le falta algo');
      assert.ok(p.fuente, p.id + ': no tiene fuente');
      if (p.fuente === 'sin verificar') {
        assert.ok(/extractor de PDF/.test(p.motivo || ''), p.id + ': dice «sin verificar» y no dice por qué');
      }
    }
  });

  await test('los 60 se resuelven y dan lo que dice su respuesta', () => {
    const malos = [];
    for (const p of P) {
      const monta = montajes[p.familia];
      if (!monta) { malos.push(p.id + ': no hay montaje para «' + p.familia + '»'); continue; }
      let v;
      try { v = monta(p.datos); }
      catch (e) { malos.push(p.id + ' (' + p.familia + ') lanzó: ' + e.message); continue; }
      if (!cerca(v, p.esperado, 1e-5)) {
        malos.push(`${p.id} (${p.familia}): da ${v} y la respuesta es ${p.esperado}`);
      }
    }
    assert.deepStrictEqual(malos.slice(0, 10), [], `${malos.length} de 60 mal`);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
