/* ============================================================
   Simulador · análisis transitorio · plan 03 §R3
   ------------------------------------------------------------
   El circuito en el tiempo: cómo se carga un condensador, cómo sigue
   un filtro a un seno, qué sale de un rectificador. Es lo que necesita
   el osciloscopio y lo que el punto de trabajo en continua
   (`solver.js`) no puede dar.

   TEORÍA:
     · Condensador e inductor, ecuaciones i = C·dv/dt y v = L·di/dt;
       respuesta natural y forzada.
     · Integración numérica con MODELOS COMPAÑEROS, como SPICE: en cada
       paso el condensador es una conductancia con una fuente de
       corriente en paralelo, y el inductor igual.

       Regla trapezoidal (error O(dt²), sin amortiguamiento artificial):
         condensador  G = 2C/dt   J = G·v(t−dt) + i(t−dt)
         inductor     G = dt/2L   K = i(t−dt) + G·v(t−dt)
       El primer paso se da con Euler hacia atrás (G = C/dt, J = G·v;
       G = dt/L, K = i), que arranca bien desde el reposo.

   El circuito arranca EN REPOSO (condensadores descargados, bobinas
   sin corriente): es lo que se espera al «encender» en t = 0, y lo que
   da la curva de carga V(1 − e^(−t/RC)).

   Los diodos y LED siguen siendo no lineales: en cada paso se itera
   Newton con el mismo límite de unión que en continua. Si no hay
   ninguno, la matriz no cambia entre pasos y se factoriza UNA vez.

   El 555 (plan 06 · N-17) entra como una fuente de tensión más, con su
   onda calculada: por eso **no** rompe esa factorización. El día que
   entre con comparadores y biestable de verdad, esto habrá que revisarlo
   (está escrito en el plan, con la traza como primer paso).
   ============================================================ */

import { buildNets, fgenValue, ne555Params, ne555Cableado } from './model.js';
import { astable, astableOut } from '../parts/ne555.js';
import { createNe555, advanceNe555 } from './ne555-model.js';
import { diodeParams, diodeI, diodeG, limitJunction } from './solver.js';

const MAX_STEPS = 120000;
const MAX_ITER = 60;
const TOL = 1e-7;

/* LU con pivoteo parcial, para reutilizar la factorización. */
function luFactor(Ain, n) {
  const A = Float64Array.from(Ain);
  const piv = new Int32Array(n);
  for (let k = 0; k < n; k++) {
    let p = k, best = Math.abs(A[k * n + k]);
    for (let r = k + 1; r < n; r++) {
      const v = Math.abs(A[r * n + k]);
      if (v > best) { best = v; p = r; }
    }
    if (best < 1e-14) return null;
    piv[k] = p;
    if (p !== k) for (let c = 0; c < n; c++) { const t = A[k * n + c]; A[k * n + c] = A[p * n + c]; A[p * n + c] = t; }
    const d = A[k * n + k];
    for (let r = k + 1; r < n; r++) {
      const f = (A[r * n + k] /= d);
      if (f === 0) continue;
      for (let c = k + 1; c < n; c++) A[r * n + c] -= f * A[k * n + c];
    }
  }
  return { A, piv, n };
}

function luSolve(lu, bin) {
  const { A, piv, n } = lu;
  const b = Float64Array.from(bin);
  for (let k = 0; k < n; k++) { const p = piv[k]; if (p !== k) { const t = b[k]; b[k] = b[p]; b[p] = t; } }
  for (let r = 1; r < n; r++) { let s = b[r]; for (let c = 0; c < r; c++) s -= A[r * n + c] * b[c]; b[r] = s; }
  for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let c = r + 1; c < n; c++) s -= A[r * n + c] * b[c]; b[r] = s / A[r * n + r]; }
  return b;
}

/* Paso de tiempo por defecto: 2000 muestras en la ventana, y nunca más
   de 1/60 del periodo del generador más rápido —o del 555, que tiene su
   frecuencia en las cuentas y no en un campo—. */
export function pickStep(circuit, tEnd) {
  let dt = tEnd / 2000;
  for (const c of circuit.comps) {
    if (c.type === 'fgen' && Number(c.freq) > 0) dt = Math.min(dt, 1 / (60 * Number(c.freq)));
    if (c.type === 'ne555') {
      const p = ne555Params(c);
      const a = astable(p.r1, p.r2, p.c);
      if (a) dt = Math.min(dt, 1 / (60 * a.freq));
    }
  }
  /* Con un 555 cableado el periodo lo marcan las R y C **del montaje**, no un
     campo: se toma la constante de tiempo más corta que se pueda formar con un
     condensador y la resistencia más pequeña que no sea un cable. Sin esto, un
     astable de 4,8 kHz sale un 6 % bajo: cada cambio de estado se retrasa
     hasta un paso entero. */
  if (circuit.comps.some(c => c.type === 'ne555')) {
    const caps = circuit.comps.filter(c => c.type === 'capacitor')
      .map(c => Math.max(Number(c.value) || 0, 1e-15));
    const rs = circuit.comps.filter(c => c.type === 'resistor')
      .map(c => Number(c.value) || 0).filter(r => r > 10);
    if (caps.length && rs.length) dt = Math.min(dt, Math.min(...caps) * Math.min(...rs) / 100);
  }
  return Math.max(dt, tEnd / MAX_STEPS);
}

/* ------------------------------------------------------------
   transient(circuit, { tEnd, dt, points })
   ------------------------------------------------------------
   Devuelve:
     { ok, error, t: Float64Array, v: [Float64Array por nodo],
       i: Map(compId → Float64Array), nets, dt, steps }
   `points`: cuántas muestras se guardan como mucho (las demás se
   calculan pero no se apuntan). */
export function transient(circuit, opts = {}) {
  const tEnd = Math.max(1e-9, Number(opts.tEnd) || 0.01);
  const dt = Math.max(tEnd / MAX_STEPS, Number(opts.dt) || pickStep(circuit, tEnd));
  const steps = Math.min(MAX_STEPS, Math.ceil(tEnd / dt));
  const maxPoints = Math.max(50, Number(opts.points) || 4000);
  const stride = Math.max(1, Math.ceil(steps / maxPoints));

  const nets = buildNets(circuit);
  if (!circuit.comps.length) return { ok: false, error: 'empty' };
  const nodeOf = id => nets.compNodes.get(id) || [];

  /* Nodos vivos: los que cuelgan de la tierra por algo que conduce. */
  const CONDUCTS = { resistor: 1, vsource: 1, isource: 1, diode: 1, led: 1, capacitor: 1, inductor: 1, fgen: 1 };
  const adj = new Map();
  const edge = (a, b) => {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a).push(b); adj.get(b).push(a);
  };
  for (const c of circuit.comps) {
    const n = nodeOf(c.id);
    if ((CONDUCTS[c.type] || (c.type === 'meter' && c.mode === 'A')) && n[0] !== n[1]) edge(n[0], n[1]);
  }
  const live = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const nd = stack.pop();
    for (const nb of adj.get(nd) || []) if (!live.has(nb)) { live.add(nb); stack.push(nb); }
  }

  const R = [], C = [], L = [], V = [], I = [], D = [];
  /* Los 555 en modo cableado: su estado (biestable y descarga) vive aquí,
     como la tensión de los condensadores, y sobrevive entre pasos. */
  const NE = [];
  for (const c of circuit.comps) {
    const n = nodeOf(c.id);
    if (c.type === 'ne555') {
      const nGnd = n[0], nTrig = n[1], nOut = n[2], nRst = n[3], nThr = n[5], nDis = n[6], nVcc = n[7];
      const vivo = nd => nd !== undefined && live.has(nd);
      if (!vivo(nGnd)) continue;
      if (nOut === nGnd && vivo(nOut)) return { ok: false, error: 'sourceShort' };
      const p = ne555Params(c);
      /* **Cableado o comportamiento lo dice el montaje, no un ajuste**: si
         están puestas las tres patas del astable (TRIG, THRESH y DISCH), el
         555 es el de verdad —comparadores y biestable con el condensador de
         fuera cargándose—. Si no, es la caja negra que saca la onda de las
         fórmulas con las R y C del panel. El panel enseña cuál está activo. */
      const cableado = ne555Cableado(c, nets, live);
      if (!cableado) {
        if (vivo(nOut) && nOut !== nGnd) {
          V.push({ c, p: nOut, n: nGnd, at: t => (astableOut(t, p) ? p.vcc : 0) });
        }
        continue;
      }
      const st = createNe555(p.vcc);
      /* El transistor de descarga es una **resistencia a masa que cambia de
         valor** entre pasos (1 Ω conduciendo, 1 GΩ al aire). Eso sí cambia la
         matriz —y por eso, cuando hay un 555 cableado, se vuelve a factorizar
         al cambiar de estado—. Un diodo interruptor se probó y no vale: al
         aire ve los 9 V de la pata y la exponencial de Shockley se dispara. */
      const sw = { c, a: nDis, b: nGnd, g: 1e-9 };
      R.push(sw);
      NE.push({ c, st, p, nTrig, nThr, nRst, nVcc, sw, nOut });
      V.push({ c, p: nOut, n: nGnd, at: () => (st.out ? st.vcc : 0) });
      continue;
    }
    if (!live.has(n[0]) || n[0] === n[1]) {
      if ((c.type === 'vsource' || c.type === 'fgen') && n[0] === n[1] && live.has(n[0])) return { ok: false, error: 'sourceShort' };
      continue;
    }
    switch (c.type) {
      case 'resistor': R.push({ c, a: n[0], b: n[1], g: 1 / Math.max(Number(c.value) || 0, 1e-9) }); break;
      case 'capacitor': C.push({ c, a: n[0], b: n[1], C: Math.max(Number(c.value) || 0, 1e-15), v: 0, i: 0 }); break;
      case 'inductor': L.push({ c, a: n[0], b: n[1], L: Math.max(Number(c.value) || 0, 1e-12), v: 0, i: 0 }); break;
      case 'vsource': V.push({ c, p: n[0], n: n[1], at: () => Number(c.value) || 0 }); break;
      case 'fgen': V.push({ c, p: n[0], n: n[1], at: t => fgenValue(c, t) }); break;
      case 'meter': if (c.mode === 'A') V.push({ c, p: n[0], n: n[1], at: () => 0 }); break;
      case 'isource': I.push({ c, p: n[0], n: n[1], val: Number(c.value) || 0 }); break;
      case 'diode': case 'led': D.push({ c, a: n[0], k: n[1], p: diodeParams(c), vd: 0 }); break;
      default: break;
    }
  }
  if (!V.some(s => s.c.type !== 'meter') && !I.length) return { ok: false, error: 'nothingToSolve' };
  for (const d of D) d.vd = d.p.vj;

  const rowIdx = new Map();
  let nLive = 0;
  for (let k = 1; k < nets.count; k++) if (live.has(k)) rowIdx.set(k, nLive++);
  const nV = V.length, nD = D.length;
  const N = nLive + nV + nD;
  const row = nd => (nd === 0 ? -1 : (rowIdx.has(nd) ? rowIdx.get(nd) : -1));
  const vRow = k => nLive + k;
  const dRow = k => nLive + nV + k;

  /* Matriz de la parte lineal para un tipo de paso (BE o trapecio). */
  function linearMatrix(be) {
    const A = new Float64Array(N * N);
    const add = (i, j, x) => { if (i >= 0 && j >= 0) A[i * N + j] += x; };
    const g2 = (a, b, g) => { add(a, a, g); add(a, b, -g); add(b, a, -g); add(b, b, g); };
    for (const r of R) g2(row(r.a), row(r.b), r.g);
    for (const k of C) g2(row(k.a), row(k.b), be ? k.C / dt : 2 * k.C / dt);
    for (const k of L) g2(row(k.a), row(k.b), be ? dt / k.L : dt / (2 * k.L));
    V.forEach((s, k) => {
      const r = vRow(k);
      add(r, row(s.p), 1); add(r, row(s.n), -1);
      add(row(s.p), r, 1); add(row(s.n), r, -1);
    });
    D.forEach((d, k) => g2(row(d.a), dRow(k), 1 / Math.max(d.p.rs, 1e-6)));
    return A;
  }

  /* Lado derecho: fuentes en el instante t y las corrientes de los
     modelos compañeros (que dependen del paso anterior). */
  function rhs(t, be) {
    const z = new Float64Array(N);
    const addZ = (i, x) => { if (i >= 0) z[i] += x; };
    for (const s of I) { addZ(row(s.p), s.val); addZ(row(s.n), -s.val); }
    V.forEach((s, k) => { z[vRow(k)] += s.at(t); });
    for (const k of C) {
      const G = be ? k.C / dt : 2 * k.C / dt;
      const J = be ? G * k.v : G * k.v + k.i;
      addZ(row(k.a), J); addZ(row(k.b), -J);
    }
    for (const k of L) {
      const G = be ? dt / k.L : dt / (2 * k.L);
      const K = be ? k.i : k.i + G * k.v;
      addZ(row(k.a), -K); addZ(row(k.b), K);
    }
    return z;
  }

  const nodeV = (x, nd) => (rowIdx.has(nd) ? x[rowIdx.get(nd)] : 0);

  /* Salida. */
  const nOut = Math.floor(steps / stride) + 1;
  const tOut = new Float64Array(nOut);
  const vOut = [];
  for (let k = 0; k < nets.count; k++) vOut.push(new Float64Array(nOut));
  const iOut = new Map();
  for (const s of V) iOut.set(s.c.id, new Float64Array(nOut));
  for (const k of C) iOut.set(k.c.id, new Float64Array(nOut));
  for (const k of L) iOut.set(k.c.id, new Float64Array(nOut));
  for (const r of R) iOut.set(r.c.id, new Float64Array(nOut));
  for (const d of D) iOut.set(d.c.id, new Float64Array(nOut));
  let w = 1; /* la muestra 0 es t = 0, todo en reposo */

  let linBE = linearMatrix(true);
  let linTR = linearMatrix(false);
  let luBE = null, luTR = null;
  /* Con un 555 cableado la matriz **sí** cambia entre pasos: la descarga se
     abre y se cierra. Ahí se rehace y se vuelve a factorizar, que es barato
     (son seis incógnitas y pasa dos veces por periodo). Sin 555 se factoriza
     una sola vez, como siempre: el camino rápido de los circuitos de hoy no
     se toca. */
  const refactor = () => {
    linBE = linearMatrix(true);
    linTR = linearMatrix(false);
    luBE = luFactor(linBE, N);
    luTR = luFactor(linTR, N);
    return !!(luBE && luTR);
  };
  if (!nD) {
    if (!refactor()) return { ok: false, error: 'singular' };
  }

  let x = new Float64Array(N);
  for (let step = 1; step <= steps; step++) {
    const t = step * dt;
    const be = step === 1;
    /* El 555 cableado, antes de resolver: el biestable mira las tensiones del
       paso ANTERIOR —eso es lo que le hace recordar, y sin recordar no hay
       oscilador— y abre o cierra la descarga. El estado del primer paso se
       resuelve con todo a cero, que es como arranca un 555 de verdad: TRIG a
       0, biestable puesto, salida a Vcc. */
    if (NE.length) {
      let cambio = false;
      for (const q of NE) {
        const vccPrev = q.nVcc != null && live.has(q.nVcc) ? nodeV(x, q.nVcc) : 0;
        if (vccPrev > 0.5) q.st.vcc = vccPrev;
        const antes = q.st.disch;
        advanceNe555(q.st, {
          trig: live.has(q.nTrig) ? nodeV(x, q.nTrig) : q.st.vcc,
          thresh: live.has(q.nThr) ? nodeV(x, q.nThr) : 0,
          reset: q.nRst != null && live.has(q.nRst) ? nodeV(x, q.nRst) : q.st.vcc
        });
        if (q.st.disch !== antes) cambio = true;
        q.sw.g = q.st.disch ? 1 : 1e-9;
      }
      if (cambio && !nD && !refactor()) return { ok: false, error: 'singular' };
    }
    if (!nD) {
      x = luSolve(be ? luBE : luTR, rhs(t, be));
    } else {
      const base = be ? linBE : linTR;
      const z0 = rhs(t, be);
      let ok = false;
      for (let it = 0; it < MAX_ITER; it++) {
        const A = Float64Array.from(base);
        const z = Float64Array.from(z0);
        D.forEach((d, k) => {
          const m = dRow(k), kk = row(d.k);
          const gd = Math.max(diodeG(d.vd, d.p), 1e-12);
          const Ieq = diodeI(d.vd, d.p) - gd * d.vd;
          const add = (i, j, v) => { if (i >= 0 && j >= 0) A[i * N + j] += v; };
          add(m, m, gd); add(m, kk, -gd); add(kk, m, -gd); add(kk, kk, gd);
          z[m] -= Ieq; if (kk >= 0) z[kk] += Ieq;
        });
        const lu = luFactor(A, N);
        if (!lu) return { ok: false, error: 'singular' };
        x = luSolve(lu, z);
        let maxDelta = 0;
        D.forEach((d, k) => {
          const vNew = x[dRow(k)] - nodeV(x, d.k);
          maxDelta = Math.max(maxDelta, Math.abs(vNew - d.vd));
          d.vd = limitJunction(vNew, d.vd, d.p.nVt, d.p.vcrit);
        });
        if (maxDelta < TOL) { ok = true; break; }
      }
      if (!ok) return { ok: false, error: 'noConverge', t: tOut.subarray(0, w), v: vOut.map(a => a.subarray(0, w)) };
    }

    /* Estado nuevo de condensadores y bobinas. */
    for (const k of C) {
      const vNew = nodeV(x, k.a) - nodeV(x, k.b);
      const G = be ? k.C / dt : 2 * k.C / dt;
      k.i = be ? G * (vNew - k.v) : G * (vNew - k.v) - k.i;
      k.v = vNew;
    }
    for (const k of L) {
      const vNew = nodeV(x, k.a) - nodeV(x, k.b);
      k.i = be ? k.i + (dt / k.L) * vNew : k.i + (dt / (2 * k.L)) * (vNew + k.v);
      k.v = vNew;
    }

    if (step % stride === 0 && w < nOut) {
      tOut[w] = t;
      for (let nd = 1; nd < nets.count; nd++) vOut[nd][w] = nodeV(x, nd);
      V.forEach((s, k) => { iOut.get(s.c.id)[w] = x[vRow(k)]; });
      for (const k of C) iOut.get(k.c.id)[w] = k.i;
      for (const k of L) iOut.get(k.c.id)[w] = k.i;
      for (const r of R) iOut.get(r.c.id)[w] = (nodeV(x, r.a) - nodeV(x, r.b)) * r.g;
      for (const d of D) iOut.get(d.c.id)[w] = diodeI(d.vd, d.p);
      w++;
    }
  }

  return {
    ok: true,
    t: tOut.subarray(0, w),
    v: vOut.map(a => a.subarray(0, w)),
    i: new Map([...iOut].map(([k, a]) => [k, a.subarray(0, w)])),
    nets,
    live,
    dt,
    steps
  };
}

/* ------------------------------------------------------------
   Medidas de una traza (lo que enseña el osciloscopio al lado)
   ------------------------------------------------------------ */
export function traceStats(t, y, from = 0) {
  let min = Infinity, max = -Infinity, sum = 0, n = 0;
  for (let k = from; k < y.length; k++) {
    const v = y[k];
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v; n++;
  }
  if (!n) return { min: 0, max: 0, mean: 0, pp: 0, freq: null };
  const mean = sum / n;
  /* Frecuencia: tiempo medio entre cruces ascendentes por la media, si
     la señal oscila de verdad (al menos un 2 % de su escala). */
  let freq = null;
  if (max - min > 1e-6 && (max - min) > 0.02 * Math.max(Math.abs(max), Math.abs(min), 1e-9)) {
    const cross = [];
    for (let k = Math.max(from, 1); k < y.length; k++) {
      if (y[k - 1] < mean && y[k] >= mean) {
        const f = (mean - y[k - 1]) / ((y[k] - y[k - 1]) || 1);
        cross.push(t[k - 1] + f * (t[k] - t[k - 1]));
      }
    }
    if (cross.length >= 2) freq = (cross.length - 1) / (cross[cross.length - 1] - cross[0]);
  }
  return { min, max, mean, pp: max - min, freq };
}

/* Primer flanco ascendente por `level` a partir de la muestra `from`. */
export function triggerIndex(y, level, from = 1) {
  for (let k = Math.max(1, from); k < y.length; k++) if (y[k - 1] < level && y[k] >= level) return k;
  return -1;
}
