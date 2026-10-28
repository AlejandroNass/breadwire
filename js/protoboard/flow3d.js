/* ============================================================
   Qué corriente lleva cada puente (plan 08 · C-10)
   ============================================================
   En el esquemático y en el 2D los puntos que corren por un cable ya
   llevan la corriente de verdad (`js/sim/flow.js`, ley de nudos). En el 3D
   faltaba: los puntos corrían siempre igual, sin saber por dónde va la
   corriente ni cuánta.

   Esto resuelve la mitad difícil y sin DOM: **repartir** la corriente de
   una red entre los puentes que la forman.

   El modelo del laboratorio no es «un cable por red»: una red es un
   conjunto de agujeros unidos por **nodos** de la placa (las tiras) y por
   **puentes**. Los pines de las piezas meten o sacan corriente en algunos
   de esos nodos. Con eso, la corriente de cada puente sale de la ley de
   nudos: se toma un árbol del grafo y se va devolviendo por él lo que pide
   cada rama.

   Dos cosas que importan y no son obvias:

     · **Los puentes que no están en el árbol llevan 0 A.** No es un
       descarte: en un lazo la corriente elige un camino, y el árbol es el
       camino que se recorre. Un puente de más, en paralelo, no lleva nada
       si el otro ya cierra el circuito.
     · **Si las corrientes no suman cero** (falta una pieza, el netlist no
       cubre todo), el descuadre se absorbe en la raíz. La alternativa
       sería no pintar nada, y es peor: el montaje se ve, pero sin
       corriente.
   ============================================================ */

/**
 * jumperCurrents({ jumpers, injections })
 *
 *   jumpers:    [{ idx, a, b }]  — `a`/`b` son ids de NODO (no de agujero)
 *   injections: [{ node, amps }] — amperios que ENTRAN en ese nodo
 *                (negativo = salen)
 *
 * Devuelve `Map(idx → { amps, dir })`, con `dir = +1` si la corriente va
 * de `a` a `b`, y `-1` al revés. `amps` es cuánta corriente pasa por ese
 * cable, en valor absoluto.
 */
export function jumperCurrents({ jumpers = [], injections = [] } = {}) {
  const out = new Map();
  if (!jumpers.length) return out;

  /* Lo que SALE de cada nodo (el signo de la inyección). */
  const demand = new Map();
  for (const inj of injections) {
    if (!inj || inj.node == null) continue;
    const a = Number(inj.amps) || 0;
    demand.set(inj.node, (demand.get(inj.node) || 0) - a);
  }

  /* Grafo: nodo → [{ idx, to }]. */
  const adj = new Map();
  const byIdx = new Map();
  const touch = n => { if (!adj.has(n)) adj.set(n, []); };
  for (const j of jumpers) {
    if (!j || j.a == null || j.b == null || j.a === j.b) continue;
    touch(j.a); touch(j.b);
    adj.get(j.a).push({ idx: j.idx, to: j.b });
    adj.get(j.b).push({ idx: j.idx, to: j.a });
    byIdx.set(j.idx, j);
  }
  for (const n of demand.keys()) touch(n);

  /* Un árbol por cada trozo conexo. */
  const visto = new Set();
  for (const raiz of [...adj.keys()]) {
    if (visto.has(raiz)) continue;

    const padre = new Map([[raiz, null]]);
    const orden = [];
    const cola = [raiz];
    visto.add(raiz);
    while (cola.length) {
      const n = cola.shift();
      orden.push(n);
      for (const e of adj.get(n)) {
        if (padre.has(e.to)) continue;
        padre.set(e.to, { de: n, idx: e.idx });
        visto.add(e.to);
        cola.push(e.to);
      }
    }

    /* De las hojas hacia la raíz: cada nodo devuelve lo que le sobra. */
    const acum = new Map();
    for (let i = orden.length - 1; i >= 0; i--) {
      const n = orden[i];
      let neto = demand.get(n) || 0;
      for (const e of adj.get(n)) {
        const p = padre.get(e.to);
        if (p && p.idx === e.idx) neto += acum.get(e.to) || 0;
      }
      acum.set(n, neto);
      const p = padre.get(n);
      if (!p) continue;
      /* `neto` es lo que este nodo pide a su padre, o sea la corriente que
         va del padre al hijo por ese puente. */
      const j = byIdx.get(p.idx);
      const haciaB = j && j.a === p.de;
      out.set(p.idx, { amps: Math.abs(neto), dir: neto >= 0 ? (haciaB ? 1 : -1) : (haciaB ? -1 : 1) });
    }
  }

  /* Los que no están en ningún árbol (o forman un lazo) llevan 0 A. */
  for (const j of jumpers) {
    if (!j || j.a == null || j.b == null) continue;
    if (!out.has(j.idx)) out.set(j.idx, { amps: 0, dir: 1 });
  }
  return out;
}

/* Cuánto avanza la textura por segundo, según la corriente.
   El suelo son **0,2 mA** y no 1 mA: un LED con 0,76 mA (el ejemplo con
   10 kΩ) se ve encendido y sus puntos tienen que moverse, aunque sea
   despacio. Por debajo de eso no se pinta nada, y a partir de 50 mA va al
   tope. La escala es logarítmica a propósito: entre 5 y 50 mA hay mucha
   diferencia visual y entre 0,5 y 1 A casi ninguna. */
export function flowSpeed(amps) {
  const a = Math.abs(Number(amps) || 0);
  if (a < 0.0002) return 0;
  const k = Math.min(1, Math.log10(1 + a / 0.0002) / Math.log10(1 + 250));
  return 0.006 + 0.05 * k;
}
