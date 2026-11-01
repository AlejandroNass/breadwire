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
    /* La bobina lleva su resistencia de devanado (`r`): Z = r + jωL. Es la
       misma `r` que convierte un par acoplado en un transformador real. */
    case 'inductor': return C(Number(c.r) || 0, omega > 0 ? omega * (v || 0) : 0);
    case 'capacitor': return omega > 0 && v > 0 ? C(0, -1 / (omega * v)) : C(Infinity, 0);
    case 'impedance': return C(Number(c.value) || 0, Number(c.reac) || 0);
    /* Admitancia: se guarda Y en siemens y aquí se devuelve Z = 1/Y. Una
       Y de 0 es un circuito abierto (Z infinita), no un corto. */
    case 'admittance': return v > 0 ? C(1 / v, 0) : C(Infinity, 0);
    /* El polímetro, según su modo: en paralelo (V) o en serie (A y W). */
    case 'meter': return C(c.mode === 'A' || c.mode === 'W' ? RA : RV, 0);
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
const PASSIVE = new Set(['resistor', 'inductor', 'capacitor', 'impedance', 'admittance', 'meter']);

/* ------------------------------------------------------------
   Instrumentos (V5.18)
   ------------------------------------------------------------
   Un instrumento real NO es ideal, y esa es toda la lección: el
   voltímetro se pone EN PARALELO y su resistencia finita se lleva algo de
   corriente; el amperímetro se pone EN SERIE y su resistencia pequeña
   añade una caída. Aquí se modelan con su impedancia interna:

     · voltímetro  Rv = 10 MΩ   (el de un polímetro de 10 MΩ/V, en la
                                 escala que se esté usando)
     · amperímetro Ra = 0,1 Ω
     · vatímetro   Ra = 0,1 Ω   (la bobina de corriente) y mide P = Re(V·I*)

   El error que introducen se puede calcular y por eso se puede exigir en
   la prueba: no es «más o menos lo mismo», es una cuenta.
   ------------------------------------------------------------ */
const RV = 10e6;      // Ω del voltímetro
const RA = 0.1;       // Ω del amperímetro y de la bobina de corriente

/* ------------------------------------------------------------
   Fuentes controladas y amplificador operacional (V5.04)
   ------------------------------------------------------------
   Cuatro patas: 0 y 1 son la SALIDA (0 = «+»), 2 y 3 el CONTROL
   (2 = «+»). El nombre y la unidad son los de la teoría:

     · vcvs (E)  v₁₀ = μ · v₃₂        μ adimensional
     · vccs (G)  i₁₀ = g · v₃₂        g en siemens (transconductancia)
     · ccvs (H)  v₁₀ = r · i_ctrl     r en ohmios (transresistencia)
     · cccs (F)  i₁₀ = β · i_ctrl     β adimensional

   La corriente de control de H y F **no se inventa**: sus patas 2 y 3
   son un cortocircuito de 0 V que se pone EN SERIE con la rama que se
   quiere medir —que es como se dibuja en la teoría y como se hace en el
   laboratorio— y la corriente que lo atraviesa es la de control. No hay
   que elegir nada en el panel: se cablea.

   El operacional es el modelo de nullor: v(+)=v(−) y la corriente de
   salida es libre. No hay corriente de entrada, y su alimentación no se
   modela (el mundo de la señal, no el de la fuente de alimentación).
   ------------------------------------------------------------ */
const CTRL4 = new Set(['vcvs', 'vccs', 'ccvs', 'cccs']);

/* ------------------------------------------------------------
   Transformador ideal (V5.06)
   ------------------------------------------------------------
   Cuatro patas: 0 y 1 el primario, 2 y 3 el secundario. Las dos
   bobinas están **galvánicamente separadas**: lo único que las une es
   el núcleo, y eso son dos ecuaciones, no un cable.

     v₁ = σ · n · v₂          (tensiones en la misma proporción que espiras)
     i₁ = −σ · i₂ / n         (potencias iguales: v₁i₁ + v₂i₂ = 0)

   con n = N₁/N₂ y σ = +1 si los dos puntos están en la pata 0 (el caso
   normal) y σ = −1 si el punto del secundario está en la pata 3.

   Una sola incógnita —la corriente del secundario— y una sola ecuación
   de restricción: la corriente del primario se escribe en función de
   ella en las filas de KCL. Es exacto, no una bobina enorme con k = 1.

   **El transformador real no es otra pieza**: es un par de bobinas
   acopladas con su resistencia de devanado (`r`), que el motor ya
   resuelve. Y el autotransformador es ese mismo par cableado en serie.
   Por eso aquí sólo hay una pieza nueva.
   ------------------------------------------------------------ */
const IDEAL_TRAFO = 'transformer';

/* Los pares de nodos de un elemento controlado, ya resueltos. Devuelve
   null si alguno de sus nodos no está vivo (la pieza queda flotante) o si
   la salida está cortocircuitada consigo misma. */
function nodes4(nodeOf, live, c) {
  const n = nodeOf(c.id);
  if (n.length !== 4) return null;
  if (n[0] === n[1]) return null;
  if (!live.has(n[0]) || !live.has(n[1])) return null;
  if (!live.has(n[2]) || !live.has(n[3])) return null;
  return { p: n[0], q: n[1], cp: n[2], cn: n[3] };
}


/* ------------------------------------------------------------
   Bobinas acopladas
   ------------------------------------------------------------
   Dos bobinas normales (dos patas, sin piezas nuevas) se acoplan
   poniendo en UNA de ellas:

     · `couple`: el id de la otra bobina;
     · `mutual`: M en henrios, o `k` (coeficiente de acoplamiento),
       del que sale M = k·√(L1·L2);
     · `dot`: en qué pata está el punto. Por omisión, la pata 0.

   CONVENIO DE PUNTOS: las dos corrientes de rama entran por la pata 0.
   Si los dos puntos están en la misma pata (las dos en 0 o las dos en
   1), las corrientes entran las dos por el punto y M es POSITIVA. Si
   están en patas distintas, una entra por el punto y la otra sale, y
   M es NEGATIVA. Es el convenio de Sadiku (cap. 13) y de Hayt (cap. 13).

   En la matriz, una bobina acoplada NO es una admitancia: su corriente
   es una incógnita más, como la de una fuente de tensión, porque su
   tensión depende de DOS corrientes:

     v_a = jωL_a·i_a + jωM·i_b
     v_b = jωM·i_a + jωL_b·i_b

   En continua (ω = 0) las dos ecuaciones se quedan en v_a = 0 y
   v_b = 0: dos cortos, que es lo que es una bobina en continua.
   ------------------------------------------------------------ */

/* Pares acoplados que de verdad se pueden resolver: las dos bobinas
   existen, tienen dos nodos distintos y vivos, y ninguna está quitada
   (el Thévenin de un elemento se mide sin él). */
function coupledPairs(circuit, nodeOf, live, skip) {
  const pairs = [];
  const used = new Set();
  const vale = c => {
    if (!c || c.type !== 'inductor' || used.has(c.id) || skip(c)) return null;
    const n = nodeOf(c.id);
    if (n.length !== 2 || n[0] === n[1]) return null;
    if (!live.has(n[0]) || !live.has(n[1])) return null;
    return n;
  };
  for (const a of circuit.comps) {
    if (a.type !== 'inductor' || !a.couple || used.has(a.id)) continue;
    const b = circuit.comps.find(x => x.id === a.couple && x.type === 'inductor');
    if (!b || b.id === a.id) continue;
    const na = vale(a), nb = vale(b);
    if (!na || !nb) continue;
    used.add(a.id); used.add(b.id);
    pairs.push({ a, b, na, nb });
  }
  return pairs;
}

/* M con signo del par. Se limita al máximo físico √(L1·L2): un M mayor
   no existe, y dejarlo pasar rompería la energía del conjunto. */
function mutualOf(p) {
  const la = Math.max(0, Number(p.a.value) || 0);
  const lb = Math.max(0, Number(p.b.value) || 0);
  const tope = Math.sqrt(la * lb);
  let m = Number(p.a.mutual);
  if (!(m >= 0)) m = Number(p.b.mutual);
  if (!(m >= 0)) {
    const k = Number.isFinite(Number(p.a.k)) ? Number(p.a.k) : Number(p.b.k);
    m = (Number.isFinite(k) ? Math.abs(k) : 0) * tope;
  }
  const clamped = m > tope * (1 + 1e-9);
  const da = p.a.dot !== false;      // por omisión, el punto en la pata 0
  const db = p.b.dot !== false;
  return { m: Math.min(m, tope), sign: da === db ? 1 : -1, clamped };
}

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
  const conducts = c => PASSIVE.has(c.type) || VOLT.has(c.type) || CURR.has(c.type) ||
    CTRL4.has(c.type) || c.type === 'opamp' || c.type === IDEAL_TRAFO ||
    c.type === 'trifasica';
  const skip = c => opts.exclude && c.id === opts.exclude;   // la carga que se quita (Thévenin)
  for (const c of circuit.comps) {
    const n = nodeOf(c.id);
    if (skip(c) || !conducts(c)) continue;
    if (n.length === 2) { if (n[0] !== n[1]) edge(n[0], n[1]); }
    /* El transformador: cada devanado por dentro, y los dos unidos por el
       núcleo. Sin ese segundo par de aristas, una carga aislada en el
       secundario quedaría «flotante» aunque su tensión esté definida. */
    else if (c.type === IDEAL_TRAFO) {
      if (n[0] !== n[1]) edge(n[0], n[1]);
      if (n[2] !== n[3]) edge(n[2], n[3]);
      if (n[0] !== n[2]) edge(n[0], n[2]);
    }
    /* La fuente trifásica: las tres fases y el neutro son el mismo
       generador, así que van juntos para decidir si algo está vivo. */
    else if (c.type === 'trifasica') {
      for (let i = 1; i < n.length; i++) if (n[0] !== n[i]) edge(n[0], n[i]);
    }
    /* El operacional ata sus tres patas (el nullator iguala las entradas y
       la salida cuelga de ellas). */
    else if (c.type === 'opamp') {
      for (let i = 1; i < n.length; i++) if (n[0] !== n[i]) edge(n[0], n[i]);
    }
    /* Una fuente controlada NO ata su mando a su salida: son dos puertos
       separados. El mando tiene que llegar a la tierra por su cuenta, o la
       pieza queda flotante y se avisa. */
    else if (n[0] !== n[1]) edge(n[0], n[1]);
  }
  const live = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const nd = stack.pop();
    for (const nb of adj.get(nd) || []) if (!live.has(nb)) { live.add(nb); stack.push(nb); }
  }

  /* Los pares acoplados, antes del bucle: el bucle tiene que saber qué
     bobinas resuelve el par y no meterlas como admitancia suelta. */
  const pairs = coupledPairs(circuit, nodeOf, live, skip);
  const pairedIds = new Set();
  for (const p of pairs) {
    pairedIds.add(p.a.id); pairedIds.add(p.b.id);
    p.mutual = mutualOf(p);
    if (p.mutual.clamped) warnings.push('couplingClamped:' + p.a.id);
  }

  /* V5.09: una fuente puede llevar SU frecuencia (`c.freq`); si no la
     lleva, vale la del análisis. Con `soloFreq` se apagan las que no son
     de esa frecuencia, que es exactamente lo que hace la superposición:
     una resolución por frecuencia y la suma se hace después, en el tiempo. */
  const atFreq = c => {
    if (opts.soloFreq == null) return true;
    const own = Number(c.freq) > 0 ? Number(c.freq) : freq;
    return Math.abs(own - opts.soloFreq) <= 1e-9 * Math.max(1, own);
  };
  const valOf = c => (opts.zeroSources || !atFreq(c) ? ZERO : sourceValue(c, mode));

  const vbranches = [];   // { c, p, n, val }
  const passives = [];    // { c, a, b, z }
  const currents = [];    // { c, p, n, val }
  const floating = [];
  let anySource = false;

  /* Fuentes controladas y operacionales: se recogen aparte porque no son
     de dos patas. `ctrl` (en H y F) es el id de la fuente de tensión que
     mide la corriente de control. */
  const vcvs = [], vccs = [], ccvs = [], cccs = [], opamps = [], trafos = [], tri = [];
  const ctrl4 = { vcvs, vccs, ccvs, cccs };
  for (const c of circuit.comps) {
    if (skip(c)) continue;
    /* Fuente trifásica (V5.07): tres fuentes de tensión que comparten el
       neutro. En continua se apagan, como cualquier fuente de alterna. */
    if (c.type === 'trifasica') {
      const n = nodeOf(c.id);
      if (n.length !== 4) continue;
      if (!n.every(nd => live.has(nd))) { floating.push(c); continue; }
      const [A, B, C3, N] = n;
      const mag = Number(c.value) || 0;
      const ph = Number(c.phase) || 0;
      const sgn = c.seq === 'acb' ? -1 : 1;
      const vals = mode === 'ac' && atFreq(c)
        ? [polar(mag, ph), polar(mag, ph - sgn * 120), polar(mag, ph + sgn * 120)]
        : [ZERO, ZERO, ZERO];
      if (vals.some(x => !isZero(x))) anySource = true;
      const idx = [];
      const nodos = [A, B, C3];
      vals.forEach((val, k) => {
        idx.push(vbranches.length);
        vbranches.push({ c, p: nodos[k], n: N, val });
      });
      tri.push({ c, nodos, N, idx });
      continue;
    }
    if (c.type === IDEAL_TRAFO) {
      const n = nodeOf(c.id);
      if (n.length !== 4) continue;
      if (n[0] === n[1] || n[2] === n[3]) { floating.push(c); continue; }
      if (!n.every(nd => live.has(nd))) { floating.push(c); continue; }
      trafos.push({ c, p: n[0], q: n[1], s: n[2], t: n[3] });
      continue;
    }
    if (c.type === 'opamp') {
      const n = nodeOf(c.id);
      if (n.length !== 3) continue;
      if (!n.every(nd => live.has(nd))) { floating.push(c); continue; }
      opamps.push({ c, inp: n[0], inn: n[1], out: n[2] });
      continue;
    }
    if (!CTRL4.has(c.type)) continue;
    const q = nodes4(nodeOf, live, c);
    if (!q) { floating.push(c); continue; }
    ctrl4[c.type].push({ c, ...q });
  }

  for (const c of circuit.comps) {
    const n = nodeOf(c.id);
    if (n.length !== 2 || skip(c)) continue;          // tierra, o la carga quitada
    if (CTRL4.has(c.type) || c.type === 'opamp' || c.type === IDEAL_TRAFO ||
      c.type === 'trifasica') continue;   // ya recogidos arriba
    const on = live.has(n[0]) && live.has(n[1]);
    if (n[0] === n[1]) {
      if (VOLT.has(c.type) && on && !isZero(valOf(c))) return fail('sourceShort');
      if (PASSIVE.has(c.type) || VOLT.has(c.type) || CURR.has(c.type)) warnings.push('shorted:' + c.id);
      continue;
    }
    if (!on) { if (conducts(c)) floating.push(c); continue; }
    if (VOLT.has(c.type)) {
      const val = valOf(c);
      if (!isZero(val)) anySource = true;
      vbranches.push({ c, p: n[0], n: n[1], val });
    } else if (CURR.has(c.type)) {
      const val = valOf(c);
      if (!isZero(val)) anySource = true;
      currents.push({ c, p: n[0], n: n[1], val });
    } else if (PASSIVE.has(c.type)) {
      if (pairedIds.has(c.id)) continue;      // la resuelve su par acoplado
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
  const nC = pairs.length * 2;              // una incógnita de corriente por bobina acoplada
  const nE = vcvs.length;                   // corriente de salida de cada VCVS
  const nH = ccvs.length;                   // por CCVS: la del corto de mando y la de salida
  const nF = cccs.length;                   // por CCCS: la del corto de mando
  const nO = opamps.length;                 // corriente de salida de cada operacional
  const nT = trafos.length;                 // corriente del secundario de cada transformador
  const N = nLive + nV + nC + nE + 2 * nH + nF + nO + nT;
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

  /* Bobinas acopladas: dos incógnitas de corriente por par y las dos
     ecuaciones de acoplamiento. El término cruzado va en la fila de una
     bobina y en la columna de la otra; los dos, con el signo del punto. */
  const pairIndex = new Map();     // id de bobina → índice de su corriente
  pairs.forEach((p, i) => {
    const ra = nLive + nV + 2 * i, rb = ra + 1;
    /* La resistencia de devanado (`r`) va en la diagonal: la ecuación es
       v = (r + jωL)·i, así que el transformador REAL se modela con este
       mismo par, sin pieza nueva. */
    const za = C(Number(p.a.r) || 0, omega * (Number(p.a.value) || 0));
    const zb = C(Number(p.b.r) || 0, omega * (Number(p.b.value) || 0));
    const zm = C(0, omega * p.mutual.m * p.mutual.sign);
    const [pa, na] = p.na, [pb, nb] = p.nb;
    pairIndex.set(p.a.id, ra); pairIndex.set(p.b.id, rb);

    put(ra, row(pa), C(1, 0)); put(ra, row(na), C(-1, 0));
    put(ra, ra, neg(za));      put(ra, rb, neg(zm));

    put(rb, row(pb), C(1, 0)); put(rb, row(nb), C(-1, 0));
    put(rb, ra, neg(zm));      put(rb, rb, neg(zb));

    put(row(pa), ra, C(1, 0)); put(row(na), ra, C(-1, 0));
    put(row(pb), rb, C(1, 0)); put(row(nb), rb, C(-1, 0));
  });

  /* ------------------------------------------------------------
     Fuentes controladas y operacional (V5.04)
     ------------------------------------------------------------
     La corriente de control de H y F es la que atraviesa un
     cortocircuito de 0 V entre sus patas 2 y 3: se cablea en serie con
     la rama que se quiere medir, como en el dibujo de la teoría. */
  const baseE = nLive + nV + nC;
  const baseH = baseE + nE;
  const baseF = baseH + 2 * nH;
  const baseO = baseF + nF;
  const baseT = baseO + nO;

  /* VCVS: v(p) − v(q) = μ·(v(cp) − v(cn)), con su corriente de salida
     como incógnita (como una fuente de tensión). */
  vcvs.forEach((e, i) => {
    const r = baseE + i;
    const mu = C(Number(e.c.value) || 0, 0);
    put(r, row(e.p), C(1, 0)); put(r, row(e.q), C(-1, 0));
    put(r, row(e.cp), neg(mu)); put(r, row(e.cn), mu);
    put(row(e.p), r, C(1, 0)); put(row(e.q), r, C(-1, 0));
  });

  /* VCCS: i = g·(v(cp) − v(cn)) y **entra por la pata 0**, como una fuente
     de corriente normal de este motor (la flecha apunta a esa pata). Por
     dentro, la corriente va de la 1 a la 0: por eso el signo. */
  for (const e of vccs) {
    const g = C(Number(e.c.value) || 0, 0);
    put(row(e.p), row(e.cp), neg(g));  put(row(e.p), row(e.cn), g);
    put(row(e.q), row(e.cp), g);       put(row(e.q), row(e.cn), neg(g));
  }

  /* CCVS: el corto de mando (v(cp) = v(cn), con su corriente como
     incógnita) y la salida v(p) − v(q) = r·i_ctrl. */
  ccvs.forEach((e, i) => {
    const rc = baseH + 2 * i, ro = rc + 1;
    const rm = C(Number(e.c.value) || 0, 0);
    put(rc, row(e.cp), C(1, 0)); put(rc, row(e.cn), C(-1, 0));
    put(row(e.cp), rc, C(1, 0)); put(row(e.cn), rc, C(-1, 0));
    put(ro, row(e.p), C(1, 0)); put(ro, row(e.q), C(-1, 0));
    put(ro, rc, neg(rm));
    put(row(e.p), ro, C(1, 0)); put(row(e.q), ro, C(-1, 0));
  });

  /* CCCS: el mismo corto de mando, y la salida como una fuente de
     corriente de valor β·i_ctrl que entra por la pata 0. El acoplamiento
     es lineal, así que entra directo en la matriz: no hace falta iterar. */
  cccs.forEach((e, i) => {
    const rc = baseF + i;
    const beta = C(Number(e.c.value) || 0, 0);
    put(rc, row(e.cp), C(1, 0)); put(rc, row(e.cn), C(-1, 0));
    put(row(e.cp), rc, C(1, 0)); put(row(e.cn), rc, C(-1, 0));
    put(row(e.p), rc, neg(beta));
    put(row(e.q), rc, beta);
  });

  /* Operacional ideal (nullor): v(+) = v(−) y la corriente de salida es
     libre; sólo aparece en el nodo de salida, porque la alimentación no
     se modela. */
  opamps.forEach((e, i) => {
    const r = baseO + i;
    put(r, row(e.inp), C(1, 0)); put(r, row(e.inn), C(-1, 0));
    put(row(e.out), r, C(1, 0));
  });

  /* Transformador ideal: una incógnita, la corriente del secundario. La del
     primario se escribe en función de ella (i₁ = −σ·i₂/n), y la restricción
     es v₁ = σ·n·v₂. Nada de bobinas enormes con k = 1: es exacto. */
  trafos.forEach((e, i) => {
    const r = baseT + i;
    const n = Number(e.c.value);
    const rel = n > 0 ? n : 1;                       // un n ≤ 0 no es un transformador
    const sigma = e.c.dot === false ? -1 : 1;
    const k1 = -sigma / rel;                          // i₁ por unidad de i₂
    put(row(e.p), r, C(k1, 0));
    put(row(e.q), r, C(-k1, 0));
    put(row(e.s), r, C(1, 0));
    put(row(e.t), r, C(-1, 0));
    put(r, row(e.p), C(1, 0)); put(r, row(e.q), C(-1, 0));
    put(r, row(e.s), C(-sigma * rel, 0)); put(r, row(e.t), C(sigma * rel, 0));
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
  /* V5.18 · el vatímetro. Su bobina de corriente es de 0,1 Ω, así que su
     propia caída no es lo que mide: mide la potencia del ramal, que es la
     tensión del nudo por donde entra —respecto de la tierra, que es donde
     vuelve la carga— por la corriente que lo atraviesa. Se guarda aparte,
     en `watt`, para no confundirlo con lo que disipa su bobina. */
  for (const e of passives) {
    if (e.c.type !== 'meter' || e.c.mode !== 'W') continue;
    const r0 = el.get(e.c.id);
    if (!r0 || r0.floating) continue;
    const Vn = v[e.a] || ZERO;
    r0.watt = scale(mul(Vn, conj(r0.i)), k);
  }

  for (const p of pairs) {
    const [pa, na] = p.na, [pb, nb] = p.nb;
    record(p.a, sub(v[pa], v[na]), x[pairIndex.get(p.a.id)], {
      z: C(Number(p.a.r) || 0, omega * (Number(p.a.value) || 0)), coupled: true, mutual: p.mutual
    });
    record(p.b, sub(v[pb], v[nb]), x[pairIndex.get(p.b.id)], {
      z: C(Number(p.b.r) || 0, omega * (Number(p.b.value) || 0)), coupled: true, mutual: p.mutual
    });
  }
  vbranches.forEach((s, i) => {
    const V = sub(v[s.p], v[s.n]);
    record(s.c, V, x[nLive + i], s.wire ? { z: ZERO } : { source: true });
  });
  for (const s of currents) {
    const V = sub(v[s.p], v[s.n]);
    record(s.c, V, neg(s.val), { source: true });   // por dentro va de la pata 1 a la 0
  }

  /* Los controlados: la tensión es la de su salida y la corriente, la que
     de verdad circula por ella (la incógnita, o la que impone el mando). */
  vcvs.forEach((e, i) => {
    record(e.c, sub(v[e.p], v[e.q]), x[baseE + i], { source: true, controlled: 'vcvs' });
  });
  for (const e of vccs) {
    const I = scale(sub(v[e.cp], v[e.cn]), -(Number(e.c.value) || 0));
    record(e.c, sub(v[e.p], v[e.q]), I, { source: true, controlled: 'vccs' });
  }
  ccvs.forEach((e, i) => {
    record(e.c, sub(v[e.p], v[e.q]), x[baseH + 2 * i + 1], {
      source: true, controlled: 'ccvs', ctrl: x[baseH + 2 * i]
    });
  });
  cccs.forEach((e, i) => {
    const I = scale(x[baseF + i], -(Number(e.c.value) || 0));
    record(e.c, sub(v[e.p], v[e.q]), I, {
      source: true, controlled: 'cccs', ctrl: x[baseF + i]
    });
  });
  /* El operacional no tiene una «vuelta»: su tensión es la del nodo de
     salida respecto de la tierra, que es lo que se mide con el polímetro. */
  opamps.forEach((e, i) => {
    record(e.c, v[e.out] || ZERO, x[baseO + i], { source: true, controlled: 'opamp' });
  });
  /* El transformador se mide por el primario (tensión y corriente de
     entrada) y se guardan también los del secundario, que es lo que se
     comprueba a mano: v₁/v₂ = n y v₁i₁ + v₂i₂ = 0. */
  trafos.forEach((e, i) => {
    const n = Number(e.c.value);
    const rel = n > 0 ? n : 1;
    const sigma = e.c.dot === false ? -1 : 1;
    const i2 = x[baseT + i];
    const i1 = scale(i2, -sigma / rel);
    const v1 = sub(v[e.p], v[e.q]);
    const v2 = sub(v[e.s], v[e.t]);
    /* Un transformador IDEAL no absorbe ni entrega: transmite. Su potencia
       neta es cero (v₁i₁ + v₂i₂ = 0), así que se registra a cero para que el
       balance del circuito no lo cuente dos veces. */
    record(e.c, v1, i1, { source: true, transformer: true, ratio: rel, v2, i2, sigma, s: ZERO });
  });
  /* La fuente trifásica se mide entera: tensión y corriente de la fase a,
     y las tres parejas para poder comprobar que están a 120°. */
  for (const t of tri) {
    const per = t.idx.map((k, j) => ({ v: sub(v[t.nodos[j]], v[t.N]), i: x[nLive + k] }));
    /* La potencia de una fuente trifásica es la de sus TRES fases: si se
       registra sólo la de la fase a, el balance del circuito sale con un
       tercio de lo entregado y no cierra. */
    const st = per.reduce((acc, f) => add(acc, scale(mul(f.v, conj(f.i)), k)), ZERO);
    record(t.c, per[0].v, per[0].i, { source: true, threePhase: true, phases: per, s: st });
  }
  for (const c of floating) el.set(c.id, { floating: true });

  /* Balance: lo que entregan las fuentes = lo que absorben los demás. Las
     controladas son activas: entregan (o absorben) como una fuente. */
  const ACTIVE = new Set(['vcvs', 'vccs', 'ccvs', 'cccs', 'opamp', 'transformer', 'trifasica']);
  let Ssrc = ZERO, Sload = ZERO;
  for (const [id, r] of el) {
    if (r.floating) continue;
    const c = circuit.comps.find(x => x.id === id);
    if (VOLT.has(c.type) || CURR.has(c.type) || ACTIVE.has(c.type)) Ssrc = add(Ssrc, neg(r.s));
    else Sload = add(Sload, r.s);
  }

  const salida = {
    ok: true, warnings, nets, omega, freq, mode, peak: !!opts.peak, v, el,
    liveNodes: Array.from({ length: nets.count }, (_, i) => live.has(i)),
    totals: { delivered: Ssrc, absorbed: Sload, error: abs(sub(Ssrc, Sload)) }
  };
  /* V5.15 · «cómo se resuelve»: con `trace` se devuelve también la matriz y
     el término independiente, que es lo que hay que poder ENSEÑAR. Sólo se
     calcula si se pide: no cuesta nada en el camino normal. */
  if (opts.trace) {
    salida.trace = {
      A, z, x, nLive, nV, nC, nE, nH, nF, nO, nT,
      rowIdx: Array.from(rowIdx.entries())
    };
  }
  return salida;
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

/* V5.17 · lo que vale H en una frecuencia cualquiera, interpolando en log(f)
   entre los dos puntos del barrido que la rodean. Es lo que necesita un
   cursor: poder leer en cualquier sitio, no sólo donde se muestreó. */
export function lecturaEn(res, f) {
  if (!res || !res.ok || !res.f || !res.f.length) return null;
  const xs = res.f;
  const F = Number(f);
  if (!(F > 0)) return null;
  const fin = (k) => ({ f: xs[k], db: res.db[k], phase: res.phase[k], mag: res.mag[k], exacto: true });
  if (F <= xs[0]) return { ...fin(0), f: F };
  if (F >= xs[xs.length - 1]) return { ...fin(xs.length - 1), f: F };
  let lo = 0, hi = xs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= F) lo = mid; else hi = mid;
  }
  const l0 = Math.log10(xs[lo]), l1 = Math.log10(xs[hi]);
  const lf = Math.log10(F);
  /* Si cae JUSTO encima de un punto del barrido, se devuelve ese punto tal
     cual: el cursor tiene que poder decir «esto es un dato», no una
     interpolación que casualmente coincide. */
  if (Math.abs(lf - l0) < 1e-12) return fin(lo);
  if (Math.abs(lf - l1) < 1e-12) return fin(hi);
  const t = (lf - l0) / (l1 - l0);
  return {
    f: F,
    db: res.db[lo] + t * (res.db[hi] - res.db[lo]),
    phase: res.phase[lo] + t * (res.phase[hi] - res.phase[lo]),
    mag: res.mag[lo] + t * (res.mag[hi] - res.mag[lo]),
    exacto: false
  };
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
