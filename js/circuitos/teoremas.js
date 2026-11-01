// @ts-check
/* ============================================================
   Circuitos · teoremas menores (V5.10)
   ------------------------------------------------------------
   Cinco resultados que no son «el motor» pero sí son la teoría que se
   examina, y que se pueden comprobar contra el motor:

     · **Millman**: n ramas en paralelo, cada una con su fuente y su
       impedancia, se reducen a UNA fuente con UNA impedancia:

           V = Σ(V_k / Z_k) / Σ(1 / Z_k)

     · **Reciprocidad**: en una red recíproca (sólo R, L, C y fuentes),
       poner la fuente en la rama 1 y medir en la 2 da lo mismo que al
       revés. Es la misma propiedad que AD − BC = 1 del cuadripolo.

     · **Sustitución**: una rama que lleva una tensión V se puede cambiar
       por una fuente de tensión V **sin que cambie nada más** del
       circuito.

     · **Compensación**: si la impedancia de una rama cambia en ΔZ, la
       corriente de esa rama cambia como si se hubiera metido una fuente
       de −I·ΔZ en serie, con las fuentes apagadas:

           ΔI = −I · ΔZ / (Z_th + Z + ΔZ)

     · **Dualidad**: a cada red le corresponde otra con R↔G, L↔C, serie↔
       paralelo, y su **admitancia** es la **impedancia** de la primera.

   Puro: sin DOM. Lo que necesita del motor se le pasa ya resuelto, para
   que este módulo se pueda probar sin montar nada.
   ============================================================ */

import { C, add, div, mul, neg, inv, sub, abs, isZero } from './complex.js';

/* Millman: reduce n ramas en paralelo a una sola fuente. `ramas` es
   [{ v, z }] con la tensión de la fuente y la impedancia EN SERIE de cada
   rama. Devuelve { v, z } del equivalente. */
export function millman(ramas) {
  let num = C(0, 0), den = C(0, 0);
  for (const r of ramas || []) {
    if (!r || isZero(r.z)) continue;          // una rama en corto manda: V = 0
    const y = inv(r.z);
    num = add(num, mul(r.v, y));
    den = add(den, y);
  }
  if (isZero(den)) return { v: C(0, 0), z: C(Infinity, 0) };
  const v = div(num, den);
  return { v, z: inv(den) };
}

/* Compensación: lo que cambia la corriente de una rama al cambiar su
   impedancia en `dz`. `zth` es la impedancia de Thévenin vista desde la
   rama con las fuentes apagadas, `z` la impedancia original e `i` la
   corriente que llevaba. */
export function compensacion({ zth, z, dz, i }) {
  const den = add(add(zth, z), dz);
  if (isZero(den)) return C(Infinity, 0);
  return div(neg(mul(i, dz)), den);
}

/* La impedancia de una rama serie R-L-C a la pulsación dada. */
export function zSerieRLC({ r = 0, l = 0, c = 0 }, omega) {
  const w = Number(omega) || 0;
  const zl = w > 0 ? C(0, w * l) : C(0, 0);
  const zc = w > 0 && c > 0 ? C(0, -1 / (w * c)) : C(Infinity, 0);
  return add(C(r, 0), add(zl, zc));
}

/* El dual de una rama serie R-L-C es una rama en paralelo con G = R,
   C' = L y L' = C. No es un parecido: es la correspondencia que hace que
   la admitancia del dual sea la impedancia del original. */
export function dualDeSerieRLC({ r = 0, l = 0, c = 0 }) {
  return { g: r, c: l, l: c };
}

/* Admitancia de una rama en paralelo G-C-L. */
export function yParalelaGCL({ g = 0, c = 0, l = 0 }, omega) {
  const w = Number(omega) || 0;
  const yc = C(0, w * c);
  const yl = w > 0 && l > 0 ? C(0, -1 / (w * l)) : C(0, 0);
  return add(C(g, 0), add(yc, yl));
}

/* Comprobación de dualidad: |Y_dual − Z_original| relativo. Cero es que
   son la misma red vista desde el otro lado. */
export function errorDualidad(serie, omega) {
  const z = zSerieRLC(serie, omega);
  const y = yParalelaGCL(dualDeSerieRLC(serie), omega);
  const d = sub(y, z);
  const escala = Math.max(1, abs(z));
  return abs(d) / escala;
}

/* ¿Es recíproca una red? Se comprueba con las dos medidas: la corriente
   que llega a la rama 2 con la fuente en la 1, y al revés. `ida` y
   `vuelta` son esos dos fasores ya medidos. */
export function esReciproca(ida, vuelta, tol = 1e-9) {
  const d = sub(ida, vuelta);
  return abs(d) <= tol * Math.max(1, abs(ida), abs(vuelta));
}
