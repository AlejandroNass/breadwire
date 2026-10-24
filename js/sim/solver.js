/* ============================================================
   Simulador · solucionador (análisis nodal modificado)
   ------------------------------------------------------------
   Resuelve el punto de trabajo en continua de un circuito lineal con
   diodos y LED (no lineales) por el método de Newton-Raphson.

   TEORÍA (carpeta `libros/` del proyecto):
     · Ley de Ohm y leyes de Kirchhoff — «Principios de circuitos
       eléctricos» (Floyd) cap. 2-3 y 9; «Análisis de circuitos en
       ingeniería» (Hayt) cap. 4.
     · Análisis nodal / MNA — Floyd cap. 9 (análisis de nodos) y
       Hayt cap. 4 (análisis nodal y de mallas).
     · Diodos — «Principios de electrónica» (Malvino) cap. 3: ecuación
       de Shockley  I = Is·(e^(V/(n·Vt)) − 1)  con Vt ≈ 25,85 mV a 300 K.
     · LED — Malvino cap. 4 y «Electrónica: teoría de circuitos y
       dispositivos electrónicos» (Boylestad) cap. 1-2: tensión directa
       nominal por color (1,8 V rojo … 3,2 V azul) y resistencia serie.

   MNA: incógnitas = tensiones de todos los nodos menos el de
   referencia, más la corriente de cada fuente de tensión. Se plantea
   A·x = z y se resuelve con eliminación de Gauss con pivoteo parcial.
   Los diodos se linealizan en cada iteración (modelo compañero:
   conductancia + fuente de corriente) y se limita el salto de tensión
   para que Newton no se dispare.
   ============================================================ */

import { buildNets, DEVICES, LED_COLORS } from './model.js';

const VT = 0.025852;          /* kT/q a 300 K, en voltios */
const MAX_ITER = 120;
const V_STEP = 0.35;          /* salto máximo de tensión por iteración (V) */
const TOL = 1e-9;             /* convergencia en tensión */

/* Parámetros del diodo a partir de su tensión directa nominal. */
function diodeParams(comp) {
  if (comp.type === 'led') {
    const c = LED_COLORS[comp.color] || LED_COLORS.red;
    const vf = Number(comp.vf) || c.vf;
    const n = 2.2;
    const rs = Number(comp.rs) || 12;
    const ifNom = 0.02;
    const nVt = n * VT;
    const vj = Math.max(0.05, vf - ifNom * rs);
    const Is = ifNom / Math.expm1(vj / nVt);
    return { n, rs, nVt, Is, vf, vj, vcrit: vj };
  }
  const vf = Number(comp.value) || 0.7;
  const n = 1.8;
  const rs = 1;
  const ifNom = 0.01;
  const nVt = n * VT;
  const vj = Math.max(0.05, vf - ifNom * rs);
  const Is = ifNom / Math.expm1(vj / nVt);
  return { n, rs, nVt, Is, vf, vj, vcrit: vj };
}

/* Corriente del diodo y su derivada (para la linealización). */
function diodeI(V, p) {
  const ex = Math.exp(Math.min(V / p.nVt, 60));
  return p.Is * (ex - 1);
}
function diodeG(V, p) {
  const ex = Math.exp(Math.min(V / p.nVt, 60));
  return (p.Is / p.nVt) * ex;
}

/* ------------------------------------------------------------
   limitJunction — límite de tensión de unión (el «pnjlim» de SPICE)
   ------------------------------------------------------------
   Sin esto, Newton se dispara: la exponencial del diodo crece un
   factor e^6 por cada 0,35 V, así que un paso «normal» multiplica la
   corriente por 400 y el circuito se va a infinito. Se limita el
   punto de linealización, no la solución: en cada iteración se avanza
   como mucho ~2·nVt en la zona exponencial.
   ------------------------------------------------------------ */
function limitJunction(vNew, vOld, nVt, vcrit) {
  if (vNew > vcrit && Math.abs(vNew - vOld) > 2 * nVt) {
    if (vOld > 0) {
      const arg = 1 + (vNew - vOld) / nVt;
      return arg > 0 ? vOld + nVt * Math.log(arg) : vcrit;
    }
    return nVt * Math.log(vNew / nVt);
  }
  return vNew;
}

/* Eliminación de Gauss con pivoteo parcial. Devuelve null si es
   singular (nodo flotante, fuente de tensión en corto…). */
function gauss(Ain, bin, n) {
  const A = Float64Array.from(Ain);
  const b = Float64Array.from(bin);

  for (let col = 0; col < n; col++) {
    let piv = col;
    let best = Math.abs(A[col * n + col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(A[r * n + col]);
      if (v > best) { best = v; piv = r; }
    }
    if (best < 1e-13) return null;

    if (piv !== col) {
      for (let c = col; c < n; c++) {
        const tmp = A[col * n + c];
        A[col * n + c] = A[piv * n + c];
        A[piv * n + c] = tmp;
      }
      const tb = b[col]; b[col] = b[piv]; b[piv] = tb;
    }

    const d = A[col * n + col];
    for (let r = col + 1; r < n; r++) {
      const f = A[r * n + col] / d;
      if (f === 0) continue;
      A[r * n + col] = 0;
      for (let c = col + 1; c < n; c++) A[r * n + c] -= f * A[col * n + c];
      b[r] -= f * b[col];
    }
  }

  const x = new Float64Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r];
    for (let c = r + 1; c < n; c++) s -= A[r * n + c] * x[c];
    x[r] = s / A[r * n + r];
  }
  return x;
}

/* ------------------------------------------------------------
   simulate(circuit)
   ------------------------------------------------------------
   Devuelve:
     { ok, error, warnings, iterations, v: Float64Array,
       el: Map(id → {v, i, p}), leds: Map(id → {i, glow}) }
   ------------------------------------------------------------ */
export function simulate(circuit) {
  const warnings = [];
  const nets = buildNets(circuit);

  if (!circuit.comps.length) {
    return { ok: false, error: 'empty', warnings, el: new Map(), leds: new Map(), v: new Float64Array(1) };
  }
  if (nets.autoGrounded) warnings.push('autoGround');

  const nodeOf = id => nets.compNodes.get(id) || [];

  /* ------------------------------------------------------------
     Nodos «vivos»
     ------------------------------------------------------------
     Mientras se dibuja, media práctica está sin conectar. Si esas
     islas entraran en la matriz el sistema saldría singular y el
     circuito ENTERO se quedaría sin resolver por una resistencia
     suelta. Se recorre el grafo desde la tierra y sólo se resuelve
     lo que cuelga de ella; lo demás queda a 0 V y marcado como
     flotante (la pieza se ve, pero no cuenta). */
  const adj = new Map();
  const edge = (a, b) => {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a).push(b);
    adj.get(b).push(a);
  };
  const CONDUCTS = { resistor: 1, vsource: 1, isource: 1, diode: 1, led: 1 };
  for (const c of circuit.comps) {
    const n = nodeOf(c.id);
    if (CONDUCTS[c.type] && n[0] !== n[1]) edge(n[0], n[1]);
  }

  const live = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const nd = stack.pop();
    for (const nb of adj.get(nd) || []) {
      if (!live.has(nb)) { live.add(nb); stack.push(nb); }
    }
  }
  const isLive = nd => live.has(nd);

  const resistors = [];
  const vsources = [];
  const isources = [];
  const diodes = [];
  const floating = [];

  for (const c of circuit.comps) {
    const n = nodeOf(c.id);
    const on = isLive(n[0]);
    switch (c.type) {
      case 'resistor':
        if (n[0] === n[1]) warnings.push('shorted:' + c.id);
        else if (on) resistors.push({ c, a: n[0], b: n[1] });
        else floating.push(c);
        break;
      case 'vsource':
        if (n[0] === n[1]) {
          if (on) return fail('sourceShort', warnings);
          floating.push(c);
        } else if (on) vsources.push({ c, p: n[0], n: n[1] });
        else floating.push(c);
        break;
      case 'isource':
        if (n[0] !== n[1]) {
          if (on) isources.push({ c, p: n[0], n: n[1] });
          else floating.push(c);
        }
        break;
      case 'diode':
      case 'led':
        if (n[0] !== n[1]) {
          if (on) diodes.push({ c, a: n[0], k: n[1], p: diodeParams(c) });
          else floating.push(c);
        }
        break;
      default:
        break;   /* switch cerrado = cable, tierra = referencia */
    }
  }
  if (floating.length) warnings.push('floating');

  /* Sin ninguna fuente conectada no hay nada que resolver: todas las
     tensiones serían cero. Es más honesto decirlo que enseñar un
     «resuelto» con todo a 0 V. */
  if (!vsources.length && !isources.length) {
    return fail('nothingToSolve', warnings);
  }

  /* Filas de la matriz: una por nodo vivo. Los nodos muertos valen −1,
     igual que la tierra, y `add()` los ignora. */
  const rowIdx = new Map();
  let nLive = 0;
  for (let i = 1; i < nets.count; i++) if (live.has(i)) rowIdx.set(i, nLive++);

  const nReal = nets.count;
  const nV = vsources.length;
  const nD = diodes.length;
  const nUnk = nLive + nV + nD;

  if (nUnk <= 0) {
    return fail('nothingToSolve', warnings);
  }

  const row = nd => (nd === 0 ? -1 : (rowIdx.has(nd) ? rowIdx.get(nd) : -1));
  const vRow = i => nLive + i;
  const dRow = i => nLive + nV + i;

  /* Valor inicial: la tensión de unión a la corriente nominal. Arrancar
     en la tensión directa «de placa» (1,8 V en un LED) deja la
     exponencial 60 veces por encima de la nominal y desestabiliza. */
  const vd = diodes.map(d => d.p.vj);

  let x = null;
  let iterations = 0;

  for (let iter = 0; iter < MAX_ITER; iter++) {
    iterations = iter + 1;

    const A = new Float64Array(nUnk * nUnk);
    const z = new Float64Array(nUnk);
    const add = (i, j, v) => { if (i >= 0 && j >= 0) A[i * nUnk + j] += v; };
    const addZ = (i, v) => { if (i >= 0) z[i] += v; };

    for (const r of resistors) {
      const g = 1 / Math.max(Number(r.c.value) || 0, 1e-9);
      const a = row(r.a), b = row(r.b);
      add(a, a, g); add(a, b, -g); add(b, a, -g); add(b, b, g);
    }

    for (const s of isources) {
      const I = Number(s.c.value) || 0;
      addZ(row(s.p), I);
      addZ(row(s.n), -I);
    }

    for (let i = 0; i < vsources.length; i++) {
      const s = vsources[i];
      const r = vRow(i);
      add(r, row(s.p), 1);
      add(r, row(s.n), -1);
      add(row(s.p), r, 1);
      add(row(s.n), r, -1);
      addZ(r, Number(s.c.value) || 0);
    }

    for (let i = 0; i < diodes.length; i++) {
      const d = diodes[i];
      const a = row(d.a), m = dRow(i), k = row(d.k);

      /* Resistencia serie entre el ánodo y el codo del diodo. */
      const gs = 1 / Math.max(d.p.rs, 1e-6);
      add(a, a, gs); add(a, m, -gs); add(m, a, -gs); add(m, m, gs);

      /* Unión no lineal entre el codo y el cátodo. */
      const V = vd[i];
      const gd = Math.max(diodeG(V, d.p), 1e-12);
      const Ieq = diodeI(V, d.p) - gd * V;
      add(m, m, gd); add(m, k, -gd); add(k, m, -gd); add(k, k, gd);
      addZ(m, -Ieq);
      addZ(k, Ieq);
    }

    x = gauss(A, z, nUnk);
    if (!x) return fail('singular', warnings);

    /* Tensión en cada diodo y salto limitado (Newton amortiguado). */
    let maxDelta = 0;
    const nodeV = nd => (rowIdx.has(nd) ? x[rowIdx.get(nd)] : 0);
    for (let i = 0; i < diodes.length; i++) {
      const d = diodes[i];
      /* V de la unión = V(codo) − V(cátodo). (Antes se leía V(ánodo) −
         V(codo), que es la caída en Rs: el diodo nunca conducía.) */
      const vNew = x[dRow(i)] - nodeV(d.k);
      const delta = vNew - vd[i];
      maxDelta = Math.max(maxDelta, Math.abs(delta));
      vd[i] = limitJunction(vNew, vd[i], d.p.nVt, d.p.vcrit);
    }

    if (maxDelta < TOL) break;
    if (iter === MAX_ITER - 1) return fail('noConverge', warnings);
  }

  /* ---------- Resultados ---------- */
  const nodeV = nd => (rowIdx.has(nd) ? x[rowIdx.get(nd)] : 0);
  const v = new Float64Array(nReal);
  for (let i = 0; i < nReal; i++) v[i] = nodeV(i);

  const el = new Map();
  const leds = new Map();
  let pTotal = 0;

  for (const r of resistors) {
    const dv = v[r.a] - v[r.b];
    const R = Math.max(Number(r.c.value) || 0, 1e-9);
    const i = dv / R;
    const p = dv * i;
    pTotal += p;
    el.set(r.c.id, { v: dv, i, p });
  }

  for (let i = 0; i < vsources.length; i++) {
    const s = vsources[i];
    const dv = v[s.p] - v[s.n];
    const cur = x[vRow(i)];            /* de + a − por dentro */
    const p = dv * cur;
    pTotal += p;
    el.set(s.c.id, { v: dv, i: cur, p });
  }

  for (const s of isources) {
    const dv = v[s.p] - v[s.n];
    const cur = -(Number(s.c.value) || 0);
    const p = dv * cur;
    pTotal += p;
    el.set(s.c.id, { v: dv, i: cur, p });
  }

  for (let i = 0; i < diodes.length; i++) {
    const d = diodes[i];
    const dv = v[d.a] - v[d.k];
    const ij = diodeI(vd[i], d.p);
    const p = dv * ij;
    pTotal += p;
    el.set(d.c.id, { v: dv, i: ij, p });
    if (d.c.type === 'led') {
      const glow = Math.max(0, Math.min(1.35, ij / 0.02));
      leds.set(d.c.id, { i: ij, glow });
    }
  }

  for (const c of circuit.comps) {
    if (c.type === 'switch') el.set(c.id, { v: 0, i: 0, p: 0, ideal: true });
    if (c.type === 'ground') el.set(c.id, { v: 0, i: 0, p: 0, ideal: true });
  }

  /* Piezas que no cuelgan de la tierra: no hay nada que medir en ellas. */
  for (const c of floating) el.set(c.id, { v: 0, i: 0, p: 0, floating: true });

  /* Qué nodos existen de verdad: los que cuelgan de la tierra. Los de las
     islas sueltas no tienen tensión definida, así que el panel los oculta
     en vez de enseñar un 0 V que no significa nada. */
  const liveNodes = [];
  let liveCount = 0;
  for (let i = 0; i < nReal; i++) {
    const on = live.has(i);
    liveNodes.push(on);
    if (on) liveCount++;
  }

  return {
    ok: true,
    warnings,
    iterations,
    v,
    el,
    leds,
    nets,
    pTotal,
    unknowns: nUnk,
    floating: floating.length,
    liveNodes,
    liveCount
  };
}

function fail(code, warnings) {
  return { ok: false, error: code, warnings: warnings || [], el: new Map(), leds: new Map(), v: new Float64Array(1) };
}

/* Texto corto para el panel de estado, ya traducido por quien llama. */
export function errorText(code) {
  switch (code) {
    case 'empty': return 'Añade componentes para simular.';
    case 'sourceShort': return 'Una fuente tiene sus dos patas en el mismo nodo (cortocircuito).';
    case 'singular': return 'Sin solución: hay un nodo flotante o una fuente mal conectada.';
    case 'noConverge': return 'El circuito no converge: revisa las resistencias serie y los diodos.';
    case 'nothingToSolve': return 'No hay nada que resolver: falta cerrar el circuito.';
    default: return 'No se pudo simular.';
  }
}
