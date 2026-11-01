// @ts-check
/* ============================================================
   Circuitos · el diagrama fasorial (V5.16)
   ------------------------------------------------------------
   La geometría del dibujo, aparte de la pintura: cuánto mide un fasor en
   píxeles, dónde cae y qué ángulo tiene. Se separa porque es lo que se
   puede **probar con números**; el SVG lo único que hace es poner líneas
   donde esto dice.

   Dos decisiones que se notan al mirarlo:

     · **La escala es un número redondo** (1, 2 o 5 por década), no el
       máximo de los fasores. Si el más largo mide 12,3 V, la circunferencia
       exterior vale 20 V y se lee «20 V»; con el máximo, el número sería
       12,3 y no habría forma de medir nada de un vistazo.
     · **El ángulo se escribe** en grados, de −180 a 180, con el sentido de
       la teoría: positivo en sentido antihorario desde el eje real.

   Puro: sin DOM.
   ============================================================ */

import { abs, argDeg } from './complex.js';

/* La escalera 1-2-5: el primer escalón que no se queda corto. */
export function escalonRedondo(maximo) {
  const m = Math.abs(Number(maximo) || 0);
  if (!(m > 0) || !isFinite(m)) return 1;
  const dec = Math.pow(10, Math.floor(Math.log10(m)));
  const n = m / dec;
  const paso = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return paso * dec;
}

/* La escala del dibujo: cuántos píxeles por unidad y qué número se escribe
   en la circunferencia exterior. `px` es el radio útil. */
export function escalaDe(fasores, px) {
  const max = Math.max(1e-30, ...(fasores || []).map(z => abs(z)));
  const tope = escalonRedondo(max);
  const radio = Math.max(1, Number(px) || 1);
  return { k: radio / tope, tope, max };
}

/* Dónde cae un fasor: el eje imaginario va hacia ARRIBA, que es como se
   dibuja en la pizarra (en SVG la y crece hacia abajo). */
export function proyectar(z, k, cx, cy) {
  return { x: cx + z.re * k, y: cy - z.im * k };
}

/* El ángulo en grados, de −180 a 180. */
export function anguloDe(z) {
  const a = argDeg(z);
  return Math.abs(a) < 1e-12 ? 0 : a;
}

/* «10 V ∠ 30°» — el fasor escrito como se lee. */
export function etiqueta(z, unit = '', digitos = 3) {
  const m = abs(z);
  const g = anguloDe(z);
  const num = n => Number(n.toPrecision(digitos)).toString();
  return `${num(m)}${unit ? ' ' + unit : ''} ∠ ${num(g)}°`;
}

/* Un fasor de longitud cero no se dibuja (no tiene ángulo). */
export function dibujable(z, minimo = 1e-12) {
  return abs(z) > minimo;
}

/* El arco de ángulo, para pintarlo entre el eje real y el fasor. Devuelve
   los dos puntos y el sentido; si el ángulo es casi cero, no hay arco. */
export function arcoDeAngulo(z, k, cx, cy, radio = 34) {
  const a = anguloDe(z) * Math.PI / 180;
  if (Math.abs(a) < 1e-6) return null;
  const x1 = cx + radio, y1 = cy;
  const x2 = cx + radio * Math.cos(a), y2 = cy - radio * Math.sin(a);
  const grande = Math.abs(a) > Math.PI ? 1 : 0;
  const barrido = a > 0 ? 0 : 1;      // en SVG, 0 = antihorario
  return { x1, y1, x2, y2, grande, barrido, grados: anguloDe(z) };
}
