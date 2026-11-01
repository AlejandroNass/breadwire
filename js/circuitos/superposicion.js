// @ts-check
/* ============================================================
   Circuitos · superposición y varias frecuencias (V5.09)
   ------------------------------------------------------------
   Con fuentes de frecuencias distintas el régimen permanente ya no es un
   fasor único: es la SUMA de varios. El teorema de superposición dice que
   se resuelve una vez por frecuencia —apagando las demás fuentes— y se
   suma **en el tiempo**, no en fasores: dos fasores de frecuencias
   distintas no se pueden sumar como números complejos.

     v(t) = Σ √2 · |V_k| · cos(ω_k·t + φ_k)        (fasores eficaces)
     v(t) = Σ |V_k| · cos(ω_k·t + φ_k)            (fasores de pico)

   El motor resuelve cada frecuencia con `analyze(circuit, { freq, soloFreq })`,
   que apaga las fuentes cuya `freq` no es la que toca.

   Puro: sin DOM.
   ============================================================ */

import { analyze } from './analysis.js';

/* Las frecuencias que hay en el circuito, ordenadas. Una fuente sin `freq`
   propio vale la del análisis (`def`). */
export function frecuencias(circuit, def = 0) {
  const out = new Set();
  const base = Number(def) || 0;
  for (const c of (circuit && circuit.comps) || []) {
    if (c.type !== 'vac' && c.type !== 'iac' && c.type !== 'trifasica') continue;
    const f = Number(c.freq) > 0 ? Number(c.freq) : base;
    if (f > 0) out.add(Math.round(f * 1e9) / 1e9);
  }
  return Array.from(out).sort((a, b) => a - b);
}

/* Una resolución por frecuencia. Devuelve `[{ f, res }]`; si el circuito no
   tiene ninguna fuente de alterna, devuelve la del análisis para que el
   error lo diga el motor y no esta función. */
export function resolver(circuit, opts = {}) {
  const def = Number(opts.freq) || 0;
  const fs = frecuencias(circuit, def);
  const lista = fs.length ? fs : [def];
  return lista.map(f => ({ f, res: analyze(circuit, { ...opts, freq: f, soloFreq: f }) }));
}

/* Valor instantáneo de una magnitud, sumando las aportaciones de cada
   frecuencia. `leer(res)` saca el fasor de esa resolución (una tensión, una
   corriente, lo que sea). `peak` dice si los fasores son de pico o
   eficaces: con eficaces hay que multiplicar por √2. */
export function enElTiempo(partes, t, leer, opts = {}) {
  const k = opts.peak ? 1 : Math.SQRT2;
  let suma = 0;
  for (const p of partes) {
    if (!p || !p.res || !p.res.ok) continue;
    const z = leer(p.res);
    if (!z || !isFinite(z.re) || !isFinite(z.im)) continue;
    const w = 2 * Math.PI * p.f;
    suma += k * (z.re * Math.cos(w * t) - z.im * Math.sin(w * t));
  }
  return suma;
}

/* El fasor de una pieza (tensión o corriente) en una resolución. Devuelve
   null si esa pieza no está resuelta en esa frecuencia. */
export function fasorDe(res, id, what = 'v') {
  const e = res && res.el && res.el.get(id);
  if (!e || e.floating) return null;
  return what === 'i' ? e.i : e.v;
}

/* ¿Hay más de una frecuencia? Es lo que decide si la pantalla tiene que
   enseñar la suma en el tiempo o basta con el fasor. */
export function hayVarias(circuit, def = 0) {
  return frecuencias(circuit, def).length > 1;
}
