// @ts-check
/* ============================================================
   Circuitos · análisis en CC y en CA (fasores)
   ------------------------------------------------------------
   Análisis nodal modificado (MNA) con números complejos. El mismo
   código sirve para los dos cursos:

     · CC (Circuitos 1): ω = 0. El condensador es un circuito abierto,
       la bobina un cable. Sólo cuentan las fuentes de continua.
     · CA (Circuitos 2): régimen permanente senoidal a una frecuencia
       f (ω = 2πf). Cada elemento es una impedancia:
           Z_R = R      Z_L = jωL      Z_C = 1 / (jωC)      Z = R + jX
       y cada fuente de alterna es un fasor M∠θ. Sólo cuentan las
       fuentes de alterna (las de continua se apagan: superposición).

   Incógnitas: la tensión de cada nodo vivo (la tierra es 0) y la
   corriente de cada fuente de tensión (y de cada bobina en CC, que
   es una fuente de 0 V).

   CONVENIOS (los mismos que el Simulador):
     · La corriente de un elemento va de su pata 0 a su pata 1 POR
       DENTRO del elemento. Su tensión es V(pata 0) − V(pata 1).
     · Fuente de tensión: la pata 0 es el «+».
     · Fuente de corriente: inyecta su corriente en el nodo de la
       pata 0 (la flecha del símbolo apunta a esa pata).
     · Potencia ABSORBIDA con el convenio pasivo: S = V · I*. Negativa
       en un elemento que entrega. Con valores de pico, S = ½ · V · I*.

   Puro: sin DOM.
   ============================================================ */

import { buildNets } from '../sim/model.js';
import { C, ZERO, add, sub, mul, div, conj, scale, neg, abs, polar, inv, isZero } from './complex.js';

/* Conductancia mínima que se pone en paralelo con los condensadores en
   continua: un nodo que sólo cuelga de un condensador no deja la
   matriz singular (y vale lo que el circuito le deje). */
const GMIN = 1e-12;

export const MODES = ['dc', 'ac'];

/* Impedancia de un elemento pasivo a la pulsación ω. null = no es
   pasivo. En continua el condensador es abierto (Infinity) y la bobina
   un corto (0). */
export function impedanceOf(c, omega) {
  const v = Number(c.value);
  switch (c.type) {
    case 'resistor': return C(Math.max(v || 0, 1e-12), 0);
    case 'inductor': return omega > 0 ? C(0, omega * (v || 0)) : C(0, 0);
    case 'capacitor': return omega > 0 && v > 0 ? C(0, -1 / (omega * v)) : C(Infinity, 0);
    case 'impedance': return C(Number(c.value) || 0, Number(c.reac) || 0);
    default: return null;
  }
}

/* Valor de una fuente en el modo pedido (apagada → 0). */
export function sourceValue(c, mode) {
  const mag = Number(c.value) || 0;
  switch (c.type) {
    case 'vsource': case 'isource': return mode === 'dc' ? C(mag, 0) : ZERO;
    case 'vac': case 'iac': return mode === 'ac' ? polar(mag, Number(c.phase) || 0) : ZERO;
    default: return ZERO;
  }
}

const VOLT = new Set(['vsource', 'vac']);
const CURR = new Set(['isource', 'iac']);
const PASSIVE = new Set(['resistor', 'inductor', 'capacitor', 'impedance']);

/* Resolución de A·x = z con eliminación gaussiana y pivoteo parcial.
   Devuelve null si la matriz es singular. */
export function solveComplex(A, z, n) {
  const M = A.map(r => r.slice());
  const b = z.slice();
  for (let k = 0; k < n; k++) {
    let p = k, best = abs(M[k][k]);
    for (let i = k + 1; i < n; i++) {
      const m = abs(M[i][k]);
      if (m > best) { best = m; p = i; }
    }
    if (!(best > 1e-18)) return null;
    if (p !== k) { [M[k], M[p]] = [M[p], M[k]]; [b[k], b[p]] = [b[p], b[k]]; }
    for (let i = k + 1; i < n; i++) {
      if (isZero(M[i][k])) continue;
      const f = div(M[i][k], M[k][k]);
      for (let j = k; j < n; j++) M[i][j] = sub(M[i][j], mul(f, M[k][j]));
      b[i] = sub(b[i], mul(f, b[k]));
    }
  }
  const x = new Array(n).fill(ZERO);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let j = i + 1; j < n; j++) s = sub(s, mul(M[i][j], x[j]));
    x[i] = div(s, M[i][i]);
    if (!isFinite(x[i].re) || !isFinite(x[i].im)) return null;
  }
  return x;
}

/* ------------------------------------------------------------
   analyze(circuit, { mode, freq, peak, zeroSources, inject })
   ------------------------------------------------------------
   · mode: 'dc' | 'ac'      · freq: Hz (sólo CA)
   · peak: true si las magnitudes son de pico (potencia ×½)
   · zeroSources: apaga TODAS las fuentes (para Thévenin)
   · inject: { node, value } corriente de prueba que entra al nodo
   Devuelve { ok, error, warnings, nets, omega, v[], el: Map, totals }.
   ------------------------------------------------------------ */
export function analyze(circuit, opts = {}) {
  const mode = opts.mode === 'ac' ? 'ac' : 'dc';
  const freq = Math.max(0, Number(opts.freq) || 0);
  const omega = mode === 'ac' ? 2 * Math.PI * freq : 0;
  const k = opts.peak ? 0.5 : 1;
  const warnings = [];
  const fail = error => ({ ok: false, error, warnings, el: new Map(), v: [], nets: null, omega });

  if (!circuit || !circuit.comps || !circuit.comps.length) return fail('empty');
  if (mode === 'ac' && !(freq > 0)) return fail('noFreq');

  const nets = buildNets(circuit);
  if (nets.autoGrounded) warnings.push('autoGround');
  const nodeOf = id => nets.compNodes.get(id) || [];

  /* Nodos vivos: los que cuelgan de la tierra por elementos que
     conducen. Lo demás queda fuera de la matriz (flotante). */
  const adj = new Map();
  const edge = (a, b) => {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a).push(b); adj.get(b).push(a);
  };
  const conducts = c => PASSIVE.has(c.type) || VOLT.has(c.type) || CURR.has(c.type);
  const skip = c => opts.exclude && c.id === opts.exclude;   // la carga que se quita (Thévenin)
  for (const c of circuit.comps) {
    const n = nodeOf(c.id);
    if (!skip(c) && conducts(c) && n.length === 2 && n[0] !== n[1]) edge(n[0], n[1]);
  }
  const live = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const nd = stack.pop();
    for (const nb of adj.get(nd) || []) if (!live.has(nb)) { live.add(nb); stack.push(nb); }
  }

  const vbranches = [];   // { c, p, n, val }
  const passives = [];    // { c, a, b, z }
  const currents = [];    // { c, p, n, val }
  const floating = [];
  let anySource = false;

  for (const c of circuit.comps) {
    const n = nodeOf(c.id);
    if (n.length !== 2 || skip(c)) continue;          // tierra, o la carga quitada
    const on = live.has(n[0]) && live.has(n[1]);
    if (n[0] === n[1]) {
      if (VOLT.has(c.type) && on && !isZero(opts.zeroSources ? ZERO : sourceValue(c, mode))) return fail('sourceShort');
      if (PASSIVE.has(c.type) || VOLT.has(c.type) || CURR.has(c.type)) warnings.push('shorted:' + c.id);
      continue;
    }
    if (!on) { if (conducts(c)) floating.push(c); continue; }
    if (VOLT.has(c.type)) {
      const val = opts.zeroSources ? ZERO : sourceValue(c, mode);
      if (!isZero(val)) anySource = true;
      vbranches.push({ c, p: n[0], n: n[1], val });
    } else if (CURR.has(c.type)) {
      const val = opts.zeroSources ? ZERO : sourceValue(c, mode);
      if (!isZero(val)) anySource = true;
      currents.push({ c, p: n[0], n: n[1], val });
    } else if (PASSIVE.has(c.type)) {
      const z = impedanceOf(c, omega);
      if (isZero(z)) vbranches.push({ c, p: n[0], n: n[1], val: ZERO, wire: true });   // corto (bobina en CC, Z = 0)
      else passives.push({ c, a: n[0], b: n[1], z });
    }
  }
  if (floating.length) warnings.push('floating');
  if (!anySource && !opts.inject) return fail(mode === 'ac' ? 'noAcSource' : 'noDcSource');

  /* Filas de la matriz. */
  const rowIdx = new Map();
  let nLive = 0;
  for (let i = 1; i < nets.count; i++) if (live.has(i)) rowIdx.set(i, nLive++);
  const nV = vbranches.length;
  const N = nLive + nV;
  if (N <= 0) return fail('nothingToSolve');
  const row = nd => (nd === 0 ? -1 : rowIdx.has(nd) ? rowIdx.get(nd) : -1);

  const A = Array.from({ length: N }, () => new Array(N).fill(ZERO));
  const z = new Array(N).fill(ZERO);
  const put = (i, j, v) => { if (i >= 0 && j >= 0) A[i][j] = add(A[i][j], v); };
  const putZ = (i, v) => { if (i >= 0) z[i] = add(z[i], v); };

  for (const e of passives) {
    const y = isFinite(e.z.re) ? inv(e.z) : C(GMIN, 0);   // abierto → GMIN
    const a = row(e.a), b = row(e.b);
    put(a, a, y); put(a, b, neg(y)); put(b, a, neg(y)); put(b, b, y);
  }
  for (const s of currents) {           // entra en la pata 0
    putZ(row(s.p), s.val);
    putZ(row(s.n), neg(s.val));
  }
  /* Corriente de prueba: entra en `node` (o en `a`) y sale por `b`. */
  if (opts.inject) {
    const val = opts.inject.value || C(1, 0);
    const a = opts.inject.node != null ? opts.inject.node : opts.inject.a;
    putZ(row(a), val);
    if (opts.inject.b != null) putZ(row(opts.inject.b), neg(val));
  }
  vbranches.forEach((s, i) => {
    const r = nLive + i;
    put(r, row(s.p), C(1, 0)); put(r, row(s.n), C(-1, 0));
    put(row(s.p), r, C(1, 0)); put(row(s.n), r, C(-1, 0));
    putZ(r, s.val);
  });

  const x = solveComplex(A, z, N);
  if (!x) return fail('singular');

  const v = new Array(nets.count).fill(ZERO);
  for (const [nd, r] of rowIdx) v[nd] = x[r];

  /* Resultados por elemento. */
  const el = new Map();
  const record = (c, V, I, extra = {}) => {
    el.set(c.id, { v: V, i: I, s: scale(mul(V, conj(I)), k), ...extra });
  };
  for (const e of passives) {
    const V = sub(v[e.a], v[e.b]);
    const I = isFinite(e.z.re) ? div(V, e.z) : ZERO;
    record(e.c, V, I, { z: e.z });
  }
  vbranches.forEach((s, i) => {
    const V = sub(v[s.p], v[s.n]);
    record(s.c, V, x[nLive + i], s.wire ? { z: ZERO } : { source: true });
  });
  for (const s of currents) {
    const V = sub(v[s.p], v[s.n]);
    record(s.c, V, neg(s.val), { source: true });   // por dentro va de la pata 1 a la 0
  }
  for (const c of floating) el.set(c.id, { floating: true });

  /* Balance: lo que entregan las fuentes = lo que absorben los demás. */
  let Ssrc = ZERO, Sload = ZERO;
  for (const [id, r] of el) {
    if (r.floating) continue;
    const c = circuit.comps.find(x => x.id === id);
    if (VOLT.has(c.type) || CURR.has(c.type)) Ssrc = add(Ssrc, neg(r.s));
    else Sload = add(Sload, r.s);
  }

  return {
    ok: true, warnings, nets, omega, freq, mode, peak: !!opts.peak, v, el,
    liveNodes: Array.from({ length: nets.count }, (_, i) => live.has(i)),
    totals: { delivered: Ssrc, absorbed: Sload, error: abs(sub(Ssrc, Sload)) }
  };
}

/* ------------------------------------------------------------
   Equivalente de Thévenin entre un nodo y la tierra
   ------------------------------------------------------------
   Vth = tensión del nodo en vacío (el circuito tal cual).
   Zth = tensión del nodo con todas las fuentes apagadas y 1 A de
         prueba entrando en él.
   Norton: In = Vth / Zth.
   ------------------------------------------------------------ */
export function thevenin(circuit, node, opts = {}) {
  if (!(node > 0)) return { ok: false, error: 'groundNode' };
  const r = analyze(circuit, opts);
  if (!r.ok) return { ok: false, error: r.error };
  const t = analyze(circuit, { ...opts, zeroSources: true, inject: { node, value: C(1, 0) } });
  if (!t.ok) return { ok: false, error: t.error };
  const vth = r.v[node] || ZERO;
  const zth = t.v[node] || ZERO;
  const isc = isZero(zth) ? C(Infinity, 0) : div(vth, zth);
  return { ok: true, vth, zth, in: isc, zLoadMax: conj(zth) };
}

/* Thévenin visto desde un elemento: se quita el elemento y se mira
   entre sus dos patas (pata 0 = «+» de Vth). Es lo que se hace en clase
   con la carga. */
export function theveninAcross(circuit, compId, opts = {}) {
  const r = analyze(circuit, { ...opts, exclude: compId });
  if (!r.ok) return { ok: false, error: r.error };
  const n = r.nets.compNodes.get(compId) || [];
  if (n.length !== 2 || n[0] === n[1]) return { ok: false, error: 'notTwoNodes' };
  if (!r.liveNodes[n[0]] || !r.liveNodes[n[1]]) return { ok: false, error: 'notLive' };
  const t = analyze(circuit, { ...opts, exclude: compId, zeroSources: true, inject: { a: n[0], b: n[1], value: C(1, 0) } });
  if (!t.ok) return { ok: false, error: t.error };
  const vth = sub(r.v[n[0]], r.v[n[1]]);
  const zth = sub(t.v[n[0]], t.v[n[1]]);
  return { ok: true, vth, zth, in: isZero(zth) ? C(Infinity, 0) : div(vth, zth), zLoadMax: conj(zth) };
}

/* Factor de potencia de una potencia compleja S = P + jQ. */
export function powerFactor(S) {
  const m = abs(S);
  if (!(m > 0)) return { pf: 1, kind: 'unit' };
  const pf = Math.abs(S.re) / m;
  const kind = Math.abs(S.im) < 1e-9 * m ? 'unit' : S.im > 0 ? 'lag' : 'lead';
  return { pf, kind };
}

export const ERRORS = {
  empty: 'Coloca piezas en la hoja para empezar.',
  noFreq: 'Pon una frecuencia mayor que 0 para el análisis en CA.',
  noAcSource: 'No hay ninguna fuente de alterna conectada: en CA las fuentes de continua se apagan.',
  noDcSource: 'No hay ninguna fuente de continua conectada: en CC las fuentes de alterna se apagan.',
  nothingToSolve: 'No hay nada que resolver: conecta las piezas a la tierra.',
  sourceShort: 'Hay una fuente de tensión en cortocircuito.',
  singular: 'El circuito no tiene solución única: revisa si hay un lazo de fuentes de tensión o un nodo suelto.',
  groundNode: 'Elige un nodo distinto de la tierra.',
  notTwoNodes: 'Ese elemento no tiene dos nodos distintos.',
  notLive: 'Sin ese elemento, una de sus patas queda suelta: no hay Thévenin que medir.',
  noOutput: 'Elige qué medir a la salida.'
};

/* ------------------------------------------------------------
   Barrido en frecuencia (diagrama de Bode)
   ------------------------------------------------------------
   Resuelve el circuito en CA a `points` frecuencias repartidas en
   escala logarítmica entre `from` y `to` y devuelve la función de
   transferencia H(f) = salida / entrada:
     · salida: { kind: 'node', id: n } (tensión del nodo) o
               { kind: 'comp', id, what: 'v' | 'i' } (de una pieza);
     · entrada: el fasor de la primera fuente de alterna conectada.
   Devuelve { ok, f[], mag[] (|H|), db[], phase[] (grados), ref }.
   La fase se «desenrolla» para que no salte de +180 a −180.
   ------------------------------------------------------------ */
export function sweep(circuit, opts = {}) {
  const from = Math.max(1e-3, Number(opts.from) || 1);
  const to = Math.max(from * 1.001, Number(opts.to) || 1e6);
  const N = Math.max(8, Math.min(600, opts.points | 0 || 200));
  const src = circuit.comps.find(c => c.type === 'vac' || c.type === 'iac');
  if (!src) return { ok: false, error: 'noAcSource' };
  const out = opts.out || null;
  if (!out) return { ok: false, error: 'noOutput' };
  const f = [], mag = [], db = [], phase = [];
  let prev = null, unwrap = 0;
  for (let k = 0; k < N; k++) {
    const fk = from * Math.pow(to / from, k / (N - 1));
    const r = analyze(circuit, { mode: 'ac', freq: fk });
    if (!r.ok) return { ok: false, error: r.error };
    const ref = sourceValue(src, 'ac');
    if (isZero(ref)) return { ok: false, error: 'noAcSource' };
    let y;
    if (out.kind === 'node') y = r.v[out.id] || ZERO;
    else {
      const e = r.el.get(out.id);
      if (!e || e.floating) return { ok: false, error: 'noOutput' };
      y = out.what === 'i' ? e.i : e.v;
    }
    const h = div(y, ref);
    const m = abs(h);
    let ph = Math.atan2(h.im, h.re) * 180 / Math.PI;
    if (prev != null) {
      const d = ph + unwrap - prev;
      if (d > 180) unwrap -= 360; else if (d < -180) unwrap += 360;
    }
    ph += unwrap;
    prev = ph;
    f.push(fk); mag.push(m); db.push(m > 0 ? 20 * Math.log10(m) : -400); phase.push(ph);
  }
  return { ok: true, f, mag, db, phase, ref: src.ref, refKind: src.type };
}

/* Frecuencias de corte: donde |H| cae 3 dB por debajo de su máximo
   (interpolando en escala logarítmica). */
export function cutoffs(res) {
  if (!res || !res.ok) return [];
  const top = Math.max(...res.db);
  const lvl = top - 3.0103;
  const out = [];
  for (let k = 1; k < res.f.length; k++) {
    const a = res.db[k - 1] - lvl, b = res.db[k] - lvl;
    if ((a > 0) !== (b > 0)) {
      const t = a / (a - b);
      out.push(Math.pow(10, Math.log10(res.f[k - 1]) + t * (Math.log10(res.f[k]) - Math.log10(res.f[k - 1]))));
    }
  }
  return out;
}
