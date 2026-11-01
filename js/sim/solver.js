/* ============================================================
   Simulador · solucionador (análisis nodal modificado)
   ------------------------------------------------------------
   Resuelve el punto de trabajo en continua de un circuito lineal con
   diodos y LED (no lineales) por el método de Newton-Raphson.

   TEORÍA:
     · Ley de Ohm y leyes de Kirchhoff.
     · Análisis nodal / MNA: tensiones de nodo y corrientes de malla.
     · Diodos: ecuación de Shockley
       I = Is·(e^(V/(n·Vt)) − 1)  con Vt ≈ 25,85 mV a 300 K.
     · LED: tensión directa nominal por color (1,8 V rojo … 3,2 V azul) y
       resistencia serie.

   MNA: incógnitas = tensiones de todos los nodos menos el de
   referencia, más la corriente de cada fuente de tensión. Se plantea
   A·x = z y se resuelve con eliminación de Gauss con pivoteo parcial.
   Los diodos se linealizan en cada iteración (modelo compañero:
   conductancia + fuente de corriente) y se limita el salto de tensión
   para que Newton no se dispare.
   ============================================================ */

import { buildNets, DEVICES, LED_COLORS, ne555Params, ne555Cableado } from './model.js';
import { astable } from '../parts/ne555.js';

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
/* Conductancia mínima en paralelo con cada condensador en continua (la
   «gmin» de SPICE): sin ella, un nodo que solo cuelga de un condensador
   deja la matriz singular. 1 pS no mueve ninguna tensión medible. */
const GMIN = 1e-12;

/* Corriente de prueba del óhmetro: la de un polímetro de bolsillo en la
   escala de 2 kΩ. Con un diodo en directa lee ~600 Ω, como uno real. */
const OHM_TEST_I = 1e-3;

export function simulate(circuit, opts = {}) {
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
  const CONDUCTS = { resistor: 1, vsource: 1, isource: 1, diode: 1, led: 1, capacitor: 1, inductor: 1, fgen: 1 };
  const conducts = c => CONDUCTS[c.type] || (c.type === 'meter' && c.mode === 'A');
  for (const c of circuit.comps) {
    const n = nodeOf(c.id);
    if (conducts(c) && n[0] !== n[1]) edge(n[0], n[1]);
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
  const caps = [];
  const meters = [];
  const vsources = [];
  const isources = [];
  const diodes = [];
  const floating = [];
  /* Qué 555 están cableados (el panel lo dice con esto). */
  const modos555 = new Map();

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
        } else if (on) vsources.push({ c, p: n[0], n: n[1], val: Number(c.value) || 0 });
        else floating.push(c);
        break;
      case 'fgen':
        /* En continua, su nivel medio. */
        if (n[0] === n[1]) {
          if (on) return fail('sourceShort', warnings);
          floating.push(c);
        } else if (on) vsources.push({ c, p: n[0], n: n[1], val: Number(c.offset) || 0 });
        else floating.push(c);
        break;
      case 'inductor':
        /* En continua una bobina ideal es un cable: una fuente de 0 V, que
           además da su corriente. */
        if (n[0] !== n[1]) {
          if (on) vsources.push({ c, p: n[0], n: n[1], val: 0 });
          else floating.push(c);
        }
        break;
      case 'capacitor':
        if (n[0] !== n[1]) {
          if (on) caps.push({ c, a: n[0], b: n[1] });
          else floating.push(c);
        }
        break;
      case 'meter':
        if (c.mode === 'A') {
          /* Amperímetro ideal: 0 V entre sus puntas. */
          if (n[0] !== n[1] && on) vsources.push({ c, p: n[0], n: n[1], val: 0 });
          else if (n[0] !== n[1]) floating.push(c);
        }
        meters.push({ c, a: n[0], b: n[1] });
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
      case 'ne555':
        /* El 555 no tiene punto de trabajo: oscila. En continua se resuelve
           su **nivel medio**, que es lo que hace el generador con su nivel
           medio y evita que pulsar «Simular» con un 555 en el montaje parezca
           que no pasa nada. Con las R y C en el panel se calcula el ciclo; si
           está **cableado**, las R y C son las del montaje y no se pueden leer
           desde aquí, así que se toma la mitad de Vcc (la media de una onda
           cuadrada simétrica). La onda de verdad se ve en el osciloscopio. */
        if (n[0] !== n[1] && n[2] !== n[0]) {
          if (on && isLive(n[2])) {
            const p = ne555Params(c);
            const cableado = ne555Cableado(c, nets, live);
            const a = cableado ? null : astable(p.r1, p.r2, p.c);
            vsources.push({ c, p: n[2], n: n[0], val: cableado ? p.vcc / 2 : (a ? p.vcc * a.duty : 0) });
            if (cableado) modos555.set(c.id, 'cableado');
          } else floating.push(c);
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
  if (!vsources.some(s => s.c.type === 'vsource' || s.c.type === 'fgen' || s.c.type === 'ne555') && !isources.length) {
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

    for (const k of caps) {
      const a = row(k.a), b = row(k.b);
      add(a, a, GMIN); add(a, b, -GMIN); add(b, a, -GMIN); add(b, b, GMIN);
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
      addZ(r, s.val);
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
    if (!x) {
      return fail('singular', warnings, culpablesDeSingular(vsources, isources, floating, nd => (adj.get(nd) || []).length));
    }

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

  for (const k of caps) {
    el.set(k.c.id, { v: v[k.a] - v[k.b], i: 0, p: 0 });
  }

  /* Polímetro: la lectura según el modo. El óhmetro no mide el circuito
     encendido (un polímetro real tampoco): repite el cálculo con las
     fuentes apagadas y una corriente de prueba entre sus puntas. */
  for (const m of meters) {
    const mode = m.c.mode || 'V';
    if (mode === 'A') {
      const k = vsources.findIndex(s => s.c === m.c);
      const cur = k >= 0 ? x[vRow(k)] : 0;
      el.set(m.c.id, { v: 0, i: cur, p: 0, reading: k >= 0 ? cur : null, mode, meter: true });
    } else if (mode === 'Ω') {
      const ohms = opts.noOhm ? null : ohmmeter(circuit, m.c);
      el.set(m.c.id, { v: 0, i: 0, p: 0, reading: ohms, mode, meter: true });
    } else {
      const ok = live.has(m.a) && live.has(m.b);
      el.set(m.c.id, { v: ok ? v[m.a] - v[m.b] : 0, i: 0, p: 0, reading: ok ? v[m.a] - v[m.b] : null, mode, meter: true });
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
    liveCount,
    modos555
  };
}

/* ------------------------------------------------------------
   ohmmeter(circuit, meter) → ohmios | Infinity (abierto)
   ------------------------------------------------------------
   Copia del circuito con las fuentes de tensión a 0 V (un cable), las
   de corriente fuera, los demás polímetros fuera, la punta negra como
   referencia y 1 mA de prueba metido por la punta roja: R = V / I.
   Las tierras del circuito siguen unidas entre sí (por un nodo propio),
   pero ya no son la referencia. */
export function ohmmeter(circuit, meter) {
  const grounds = new Set(circuit.comps.filter(c => c.type === 'ground').map(c => c.id));
  const comps = [];
  for (const c of circuit.comps) {
    if (c.id === meter.id || grounds.has(c.id)) continue;
    if (c.type === 'meter' || c.type === 'isource') continue;
    if (c.type === 'vsource') comps.push({ ...c, value: 0 });
    else if (c.type === 'fgen') comps.push({ ...c, offset: 0, amp: 0, value: 0 });
    else comps.push({ ...c });
  }
  const PROBE = '__ohm_i', REF = '__ohm_g', JOIN = '__ohm_join';
  comps.push({ id: PROBE, type: 'isource', value: OHM_TEST_I, ref: 'Iohm', x: 0, y: 0 });
  comps.push({ id: REF, type: 'ground', ref: 'GND', x: 0, y: 0 });
  if (grounds.size) comps.push({ id: JOIN, type: 'switch', closed: true, ref: 'J', x: 0, y: 0 });
  /* Las patas del polímetro pasan a ser las de la fuente de prueba
     (pata 0 = roja, por donde entra la corriente; pata 1 = negra). */
  const remap = e => (e.comp === meter.id ? { comp: PROBE, pin: e.pin }
    : grounds.has(e.comp) ? { comp: JOIN, pin: 0 } : { ...e });
  const wires = circuit.wires.map(w => ({ id: w.id, a: remap(w.a), b: remap(w.b) }));
  wires.push({ id: '__ohm_w', a: { comp: PROBE, pin: 1 }, b: { comp: REF, pin: 0 } });
  const r = simulate({ comps, wires, seq: {} }, { noOhm: true });
  if (!r.ok) return Infinity;
  const red = r.nets.of.get(PROBE + ':0');
  if (red == null) return Infinity;
  const R = (r.v[red] || 0) / OHM_TEST_I;
  return R > 1e8 ? Infinity : Math.max(0, R);
}

/* Lo que comparte el análisis transitorio (`transient.js`). */
export { diodeParams, diodeI, diodeG, limitJunction, gauss, GMIN };

function fail(code, warnings, culpables) {
  return {
    ok: false, error: code, warnings: warnings || [], culpables: culpables || [],
    el: new Map(), leds: new Map(), v: new Float64Array(1)
  };
}

/* Qué piezas tienen la culpa de una matriz singular (V5.03). Sólo se
   llama cuando `gauss` ya ha fallado, así que no cuesta nada en los
   circuitos que se resuelven. Tres causas, las de siempre:
     · dos fuentes de tensión entre el mismo par de nodos (se pelean);
     · una fuente de corriente con un extremo al aire (no hay por dónde
       volver);
     · una pieza que no llega a tierra (el motor ya las marca como
       flotantes, pero se nombran aquí también). */
function culpablesDeSingular(vsources, isources, floating, grado) {
  const ids = [];
  for (let i = 0; i < vsources.length; i++) {
    for (let j = i + 1; j < vsources.length; j++) {
      const a = vsources[i], b = vsources[j];
      if ((a.p === b.p && a.n === b.n) || (a.p === b.n && a.n === b.p)) ids.push(a.c.id, b.c.id);
    }
  }
  for (const s of isources) {
    if (grado(s.p) <= 1 || grado(s.n) <= 1) ids.push(s.c.id);
  }
  for (const c of floating) ids.push(c.id);
  return [...new Set(ids)];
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
