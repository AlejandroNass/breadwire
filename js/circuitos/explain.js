// @ts-check
/* ============================================================
   Circuitos · «cómo se resuelve» (V5.15)
   ------------------------------------------------------------
   El mismo análisis que hace el motor, contado en los **cinco pasos** que
   se piden en un examen:

     1. **Impedancias** — qué vale Z de cada pieza a esta frecuencia.
     2. **Ecuaciones** — una por nodo: la ley de corrientes de Kirchhoff.
     3. **Matriz** — A·x = b, con las incógnitas dichas (tensión de cada
        nodo y corriente de cada fuente).
     4. **Solución** — las tensiones y las corrientes, ya resueltas.
     5. **Balance** — lo que entregan las fuentes y lo que absorben las
        cargas, que tiene que cuadrar.

   No es una segunda implementación: **es el mismo motor**, con `trace` para
   poder enseñar la matriz. Si el motor cambia, esto cambia con él; lo que
   se comprueba es que los cinco pasos sean **coherentes entre sí** y con el
   resultado, que es lo que un alumno necesita para fiarse del método.

   Puro: sin DOM.
   ============================================================ */

import { analyze, impedanceOf } from './analysis.js';
import { abs, add, sub, mul, div, conj } from './complex.js';

/* Nombres de las incógnitas, en el orden en que las pone el motor: primero
   las tensiones de los nodos vivos, después las corrientes de las ramas. */
function incognitas(trace, nets) {
  const out = [];
  const porNodo = new Map(trace.rowIdx);
  const nodoDe = new Map();
  for (const [nd, fila] of porNodo) nodoDe.set(fila, nd);
  for (let i = 0; i < trace.nLive; i++) out.push({ tipo: 'v', nombre: 'V(N' + nodoDe.get(i) + ')' });
  let k = trace.nLive;
  for (let i = 0; i < trace.nV; i++) out.push({ tipo: 'i', nombre: 'I(fuente ' + (i + 1) + ')' });
  k += trace.nV;
  for (let i = 0; i < trace.nC; i++) out.push({ tipo: 'i', nombre: 'I(bobina acoplada ' + (i + 1) + ')' });
  k += trace.nC;
  for (let i = 0; i < trace.nE; i++) out.push({ tipo: 'i', nombre: 'I(VCVS ' + (i + 1) + ')' });
  k += trace.nE;
  for (let i = 0; i < 2 * trace.nH; i++) out.push({ tipo: 'i', nombre: 'I(CCVS ' + (i + 1) + ')' });
  k += 2 * trace.nH;
  for (let i = 0; i < trace.nF; i++) out.push({ tipo: 'i', nombre: 'I(CCCS ' + (i + 1) + ')' });
  k += trace.nF;
  for (let i = 0; i < trace.nO; i++) out.push({ tipo: 'i', nombre: 'I(operacional ' + (i + 1) + ')' });
  k += trace.nO;
  for (let i = 0; i < trace.nT; i++) out.push({ tipo: 'i', nombre: 'I(transformador ' + (i + 1) + ')' });
  return out;
}

/* Los cinco pasos. Devuelve `{ ok, pasos: [...], resultado }`, y cada paso
   lleva un título y las líneas ya escritas para poder pintarlas tal cual. */
export function explicar(circuit, opts = {}) {
  const res = analyze(circuit, { ...opts, trace: true });
  if (!res.ok) return { ok: false, error: res.error, pasos: [] };
  const t = res.trace;
  const pasos = [];

  /* 1 · impedancias */
  const zs = [];
  for (const c of circuit.comps) {
    const z = impedanceOf(c, res.omega);
    if (!z) continue;
    zs.push({ ref: c.ref, tipo: c.type, z });
  }
  pasos.push({
    n: 1, titulo: 'Impedancias',
    lineas: zs.map(e => `${e.ref}: Z = ${fmt(e.z)}`)
  });

  /* 2 · ecuaciones (una fila por incógnita de tensión: KCL) */
  const inc = incognitas(t, res.nets);
  const ecs = [];
  for (let i = 0; i < t.nLive; i++) {
    const terminos = [];
    for (let j = 0; j < t.A[i].length; j++) {
      const a = t.A[i][j];
      if (!a || (Math.abs(a.re) < 1e-15 && Math.abs(a.im) < 1e-15)) continue;
      terminos.push(`${fmt(a)}·${inc[j] ? inc[j].nombre : 'x' + j}`);
    }
    ecs.push(`Nodo ${i + 1}: ${terminos.join(' + ') || '0'} = ${fmt(t.z[i] || { re: 0, im: 0 })}`);
  }
  pasos.push({ n: 2, titulo: 'Ecuaciones de nudo', lineas: ecs });

  /* 3 · matriz */
  const filas = t.A.map((fila, i) =>
    fila.map(v => fmtCorto(v)).join('  ') + '   |   ' + fmtCorto(t.z[i] || { re: 0, im: 0 }));
  pasos.push({
    n: 3, titulo: 'Matriz A·x = b',
    lineas: [`Incógnitas: ${inc.map(x => x.nombre).join(', ')}`, ...filas]
  });

  /* 4 · solución */
  const sol = [];
  for (const x of inc) {
    if (x.tipo === 'v') {
      const nd = Number(x.nombre.replace(/[^0-9]/g, ''));
      sol.push(`${x.nombre} = ${fmt(res.v[nd] || { re: 0, im: 0 })}`);
    }
  }
  for (const [id, e] of res.el) {
    if (e.floating) continue;
    const c = circuit.comps.find(k => k.id === id);
    sol.push(`${c ? c.ref : id}: V = ${fmt(e.v)}, I = ${fmt(e.i)}`);
  }
  pasos.push({ n: 4, titulo: 'Solución', lineas: sol });

  /* 5 · balance */
  const ent = res.totals.delivered, abs2 = res.totals.absorbed;
  const err = abs(sub(ent, abs2));
  pasos.push({
    n: 5, titulo: 'Balance',
    lineas: [
      `Entregado: ${fmt(ent)}`,
      `Absorbido: ${fmt(abs2)}`,
      `Diferencia: ${err.toExponential(2)} ${err < 1e-6 * Math.max(1, abs(ent)) ? '(cierra)' : '(NO cierra)'}`
    ],
    cierra: err < 1e-6 * Math.max(1, abs(ent))
  });

  return { ok: true, pasos, resultado: res, incognitas: inc, impedancias: zs };
}

/* Un complejo, escrito como se lee en la pizarra. */
function fmt(z) {
  if (!z) return '0';
  const re = z.re, im = z.im;
  if (!isFinite(re) || !isFinite(im)) return '∞';
  const f = n => (Math.abs(n) < 1e-12 ? '0' : String(Number(n.toPrecision(5))));
  if (Math.abs(im) < 1e-12) return f(re);
  if (Math.abs(re) < 1e-12) return f(im) + 'j';
  return f(re) + (im < 0 ? ' − ' : ' + ') + f(Math.abs(im)) + 'j';
}

/* Versión corta para que la matriz quepa en una línea. */
function fmtCorto(z) {
  if (!z) return '0';
  const f = n => (Math.abs(n) < 1e-12 ? '0' : Number(n.toPrecision(3)).toString());
  if (Math.abs(z.im) < 1e-12) return f(z.re);
  return f(z.re) + (z.im < 0 ? '-' : '+') + f(Math.abs(z.im)) + 'j';
}

/* Comprobación de coherencia: en las filas de NUDO, A·x − b es la suma de
   corrientes que salen de ese nodo, y tiene que ser cero. Se miran sólo esas
   filas porque son las que se pueden reconstruir sin ambigüedad desde `v`;
   las de las ramas dependen del orden interno del motor. */
export function residuo(res) {
  const t = res.trace;
  if (!t || !t.x) return Infinity;
  let peor = 0;
  for (let i = 0; i < t.A.length; i++) {
    let suma = { re: 0, im: 0 };
    for (let j = 0; j < t.A[i].length; j++) {
      const a = t.A[i][j];
      if (!a) continue;
      suma = add(suma, mul(a, t.x[j] || { re: 0, im: 0 }));
    }
    peor = Math.max(peor, abs(sub(suma, t.z[i] || { re: 0, im: 0 })));
  }
  return peor;
}
