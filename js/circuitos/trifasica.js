// @ts-check
/* ============================================================
   Circuitos · trifásica (V5.07)
   ------------------------------------------------------------
   La teoría del sistema trifásico equilibrado y desequilibrado, aparte
   del motor: aquí están las cuentas que el alumno tiene que poder hacer
   y comprobar, y el motor sólo se encarga de resolver la red.

   CONVENIOS (los de Sadiku cap. 12 y Hayt cap. 12):
     · Una fase es un fasor de **valor eficaz** (RMS), como en el resto
       del entorno. El ángulo va en grados.
     · Secuencia **abc** (positiva): V_b va 120° por DETRÁS de V_a y V_c
       120° por delante. Secuencia **acb** (negativa): al revés.
     · Tensión de fase es la de cada bobina respecto del neutro; tensión
       de línea es entre dos fases. En estrella, V_L = √3·V_F y la de
       línea va **30° por delante** de la de fase. En triángulo, V_L = V_F
       y I_L = √3·I_F, también 30° por delante.
     · Potencia: S = 3·V_F·I_F* en estrella y en triángulo (por eso la
       fórmula S = √3·V_L·I_L* vale para las dos).

   Puro: sin DOM.
   ============================================================ */

import { C, add, mul, conj, div, abs, argDeg, polar, scale, sub } from './complex.js';

export const SECUENCIAS = ['abc', 'acb'];

/* Las tres fases de una fuente. `v` es el valor eficaz de FASE (respecto
   del neutro) y `angle` el de la fase a. */
export function fases({ v = 220, angle = 0, seq = 'abc' } = {}) {
  const s = seq === 'acb' ? -1 : 1;
  const mag = Number(v) || 0;
  const a0 = Number(angle) || 0;
  return [polar(mag, a0), polar(mag, a0 - s * 120), polar(mag, a0 + s * 120)];
}

/* Tensiones de línea a partir de las de fase: V_ab = V_a − V_b, etc. */
export function tensionesLinea(vf) {
  const [a, b, c] = vf;
  return [sub(a, b), sub(b, c), sub(c, a)];
}

/* Potencia de cada fase y total. `vf` e `i` son los fasores de fase. */
export function potencias(vf, i) {
  const por = vf.map((v, k) => mul(v, conj(i[k])));
  const total = por.reduce((s, x) => add(s, x), C(0, 0));
  return {
    por,
    total,
    p: total.re,
    q: total.im,
    s: abs(total),
    fp: abs(total) > 0 ? Math.abs(total.re) / abs(total) : 1,
    kind: Math.abs(total.im) < 1e-9 * Math.max(1, abs(total)) ? 'unit'
      : total.im > 0 ? 'lag' : 'lead'
  };
}

/* Corrientes de fase a partir de las de línea en una carga en triángulo.
   I_a = I_ab − I_ca, y con carga equilibrada |I_L| = √3·|I_F|. */
export function corrientesDeFaseEnDelta(il) {
  const [a, b, c] = il;
  /* Reparto equilibrado: cada corriente de fase es la de línea dividida
     por √3 y girada −30°. */
  return [a, b, c].map(x => div(x, polar(Math.sqrt(3), 30)));
}

/* De triángulo a estrella y al revés, para una impedancia por fase. */
export function deltaAEstrella(z) { return div(z, C(3, 0)); }
export function estrellaADelta(z) { return mul(z, C(3, 0)); }

/* Impedancia equivalente de una carga equilibrada vista desde la línea:
   en estrella es Z_F; en triángulo, Z_F/3. */
export function impedanciaDeLinea(conexion, zFase) {
  return conexion === 'delta' ? deltaAEstrella(zFase) : zFase;
}

/* Método de los dos vatímetros. Con las lecturas W1 y W2:
     P = W1 + W2        Q = √3·(W1 − W2)        fp = cos(atan(Q/P))
   y en una carga equilibrada W1 = V_L·I_L·cos(φ−30°), W2 = V_L·I_L·cos(φ+30°).
   Las lecturas pueden ser negativas: eso es información, no un error. */
export function dosVatimetros(w1, w2) {
  const p = w1 + w2;
  const q = Math.sqrt(3) * (w1 - w2);
  const s = Math.hypot(p, q);
  return {
    p, q, s,
    fp: s > 0 ? Math.abs(p) / s : 1,
    kind: Math.abs(q) < 1e-9 * Math.max(1, s) ? 'unit' : q > 0 ? 'lag' : 'lead'
  };
}

/* Lo que leerían los dos vatímetros en una carga equilibrada de impedancia
   Z por fase, colgada de una línea de tensión V_L. Devuelve las dos
   lecturas y el contraste con la cuenta directa. */
export function lecturasVatimetros({ vLinea, z, seq = 'abc' } = {}) {
  const vl = Number(vLinea) || 0;
  const vf = vl / Math.sqrt(3);
  const i = div(C(vf, 0), z);
  const il = abs(i);
  const phi = argDeg(z);                    // desfase tensión-corriente
  const s = seq === 'acb' ? -1 : 1;
  const w1 = vl * il * Math.cos((phi - s * 30) * Math.PI / 180);
  const w2 = vl * il * Math.cos((phi + s * 30) * Math.PI / 180);
  return { w1, w2, ...dosVatimetros(w1, w2), iFase: il, phi };
}

/* Texto corto de una secuencia, para el panel. */
export function nombreSecuencia(seq) {
  return seq === 'acb' ? 'acb' : 'abc';
}

/* Corriente de neutro: la suma de las tres de línea, con el signo de la
   real (lo que vuelve por el neutro). En una carga equilibrada es 0. */
export function corrienteDeNeutro(i) {
  return scale(i.reduce((s, x) => add(s, x), C(0, 0)), -1);
}
