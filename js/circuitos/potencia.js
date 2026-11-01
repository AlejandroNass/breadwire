// @ts-check
/* ============================================================
   Circuitos · corrección del factor de potencia (V5.11)
   ------------------------------------------------------------
   Una carga inductiva chupa más corriente de la que necesita para la
   potencia que consume: la que se va y vuelve en el campo magnético. Un
   condensador en paralelo la devuelve, y el factor de potencia sube sin
   tocar la potencia activa.

   Las cuentas, con P la potencia activa, Q la reactiva, V la tensión y f
   la frecuencia:

     φ₁ = atan(Q / P)                    el desfase que hay
     φ₂ = acos(fp_objetivo)              el que se quiere
     Q_C = P · (tan φ₁ − tan φ₂)         lo que tiene que aportar el condensador
     C = Q_C / (ω · V²)                  y su capacidad

   La potencia activa **no cambia**; lo que baja es la corriente:
   I = P / (V · fp). Por eso la corrección interesa: menos corriente para
   la misma potencia es menos pérdida en los cables y menos recibo.

   Puro: sin DOM.
   ============================================================ */

import { powerFactor } from './analysis.js';

/* Corrige el factor de potencia de una carga. `p` y `q` en vatios y
   voltamperios reactivos (q > 0 inductivo, q < 0 capacitivo), `v` en
   voltios eficaces y `f` en hercios. Devuelve el condensador necesario y
   el antes/después. */
export function corregirFP({ p, q, f, v, objetivo = 0.95 } = {}) {
  const P = Math.max(0, Number(p) || 0);
  const Q = Number(q) || 0;
  const V = Math.max(0, Number(v) || 0);
  const F = Math.max(0, Number(f) || 0);
  const fpObj = Math.min(1, Math.max(0.01, Number(objetivo) || 0.95));

  const antes = { p: P, q: Q, s: Math.hypot(P, Q) };
  const pf = powerFactor({ re: P, im: Q });
  const iAntes = V > 0 ? antes.s / V : 0;

  /* Sin carga activa, sin tensión o sin frecuencia no hay nada que
     corregir: se devuelve el estado tal cual, no un condensador inventado. */
  if (!(P > 0) || !(V > 0) || !(F > 0) || !(Math.abs(Q) > 0)) {
    return {
      c: 0, qc: 0, fpAntes: pf.pf, kindAntes: pf.kind, fpDespues: pf.pf,
      iAntes, iDespues: iAntes, yaEsta: true, phi1: 0, phi2: 0
    };
  }

  const phi1 = Math.atan2(Q, P);                       // radianes, signo de Q
  const phi2 = Math.acos(fpObj) * Math.sign(phi1 || 1);
  /* Lo que hay que corregir es el MÓDULO del desfase, no su signo: una
     carga capacitiva con |φ| menor que el objetivo ya está mejor que lo
     pedido y no se toca. Comparar las tangentes con signo daba un
     condensador para una carga capacitiva, que la empeoraría. */
  const w = 2 * Math.PI * F;
  const necesita = Math.abs(phi1) > Math.abs(phi2) + 1e-12;
  const qc = necesita ? P * (Math.tan(phi1) - Math.tan(phi2)) : 0;
  const c = qc > 0 ? qc / (w * V * V) : 0;

  const sDespues = c > 0 ? Math.hypot(P, Q - qc) : antes.s;
  const iDespues = V > 0 ? sDespues / V : 0;

  return {
    c, qc: Math.max(0, qc),
    fpAntes: pf.pf, kindAntes: pf.kind,
    fpDespues: c > 0 ? P / sDespues : pf.pf,
    iAntes, iDespues,
    yaEsta: !(c > 0),
    phi1: (phi1 * 180) / Math.PI,
    phi2: (phi2 * 180) / Math.PI
  };
}

/* La corriente que se ahorra la instalación, en amperios y en porcentaje. */
export function ahorroCorriente(r) {
  if (!r || !(r.iAntes > 0)) return { a: 0, pct: 0 };
  const a = r.iAntes - r.iDespues;
  return { a, pct: (100 * a) / r.iAntes };
}
