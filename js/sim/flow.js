/* ============================================================
   Simulador · corriente por cable · plan 08 · C-10
   ------------------------------------------------------------
   El solucionador da la corriente de cada PIEZA (de su pata 0 a su pata
   1 por dentro, el mismo convenio para todas). Para animar la corriente
   hace falta la de cada CABLE, y sale de la ley de nudos:

     · cada red es un grafo: las patas son nudos; los cables, los
       interruptores cerrados y la tierra común son las aristas;
     · cada pata saca de la red lo que entra en su pieza
       (pata 0: +i; pata 1: −i), y la red entera suma cero;
     · si los cables de la red forman un árbol, la corriente de cada
       cable es lo que pide el lado al que apunta: la suma de lo que
       sacan las patas de ese lado.

   Si los cables forman un lazo (dos caminos entre los mismos puntos) el
   reparto no es único sin más datos: esos cables se quedan sin animar
   en vez de enseñar una corriente inventada.

   Puro: sin DOM. Lo prueba `tests/sim-flow.test.js`.
   ============================================================ */

import { pinKey, pinsOf } from './model.js';

const HUB = '⏚';   /* nudo virtual que une todas las tierras */

/* wireCurrents(circuit, result) → Map(id del cable → amperios, de a → b) */
export function wireCurrents(circuit, result) {
  const out = new Map();
  if (!result || !result.ok) return out;
  const comps = circuit.comps || [];

  /* Lo que cada pata saca de su red. */
  const draw = new Map();
  for (const c of comps) {
    const el = result.el.get(c.id);
    const i = el && Number.isFinite(el.i) ? el.i : 0;
    const pins = pinsOf(c);
    if (pins.length === 2 && c.type !== 'switch') {
      draw.set(pinKey(c.id, 0), i);
      draw.set(pinKey(c.id, 1), -i);
    } else {
      for (const p of pins) draw.set(pinKey(c.id, p), 0);
    }
  }

  /* Grafo: nudos = patas (+ el nudo de tierra); aristas con su cable. */
  const adj = new Map();
  const link = (u, v, wireId, dir) => {
    if (!adj.has(u)) adj.set(u, []);
    if (!adj.has(v)) adj.set(v, []);
    adj.get(u).push({ to: v, wireId, dir });
    adj.get(v).push({ to: u, wireId, dir: -dir });
  };
  for (const k of draw.keys()) if (!adj.has(k)) adj.set(k, []);
  for (const w of circuit.wires || []) {
    const ka = pinKey(w.a.comp, w.a.pin), kb = pinKey(w.b.comp, w.b.pin);
    if (!draw.has(ka) || !draw.has(kb) || ka === kb) continue;
    link(ka, kb, w.id, 1);
  }
  for (const c of comps) {
    if (c.type === 'switch' && c.closed) link(pinKey(c.id, 0), pinKey(c.id, 1), null, 1);
    if (c.type === 'ground') link(pinKey(c.id, 0), HUB, null, 1);
  }
  if (adj.has(HUB)) draw.set(HUB, 0);

  /* Cada trozo conexo, por separado. */
  const seen = new Set();
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    const nodes = [];
    const edges = new Set();
    const stack = [start];
    seen.add(start);
    while (stack.length) {
      const u = stack.pop();
      nodes.push(u);
      for (const e of adj.get(u)) {
        edges.add([u, e.to].sort().join('|') + '|' + (e.wireId || 'x'));
        if (!seen.has(e.to)) { seen.add(e.to); stack.push(e.to); }
      }
    }
    if (edges.size !== nodes.length - 1) continue;   /* hay un lazo */

    /* Árbol: suma de lo que saca cada subárbol, desde una raíz. */
    const parent = new Map([[start, null]]);
    const order = [];
    const q = [start];
    while (q.length) {
      const u = q.pop();
      order.push(u);
      for (const e of adj.get(u)) {
        if (parent.has(e.to)) continue;
        parent.set(e.to, { from: u, edge: e });
        q.push(e.to);
      }
    }
    const sub = new Map();
    for (let i = order.length - 1; i >= 0; i--) {
      const u = order[i];
      let s = draw.get(u) || 0;
      for (const e of adj.get(u)) {
        const p = parent.get(e.to);
        if (p && p.from === u) s += sub.get(e.to);
      }
      sub.set(u, s);
      const p = parent.get(u);
      /* Por la arista padre → u pasa, hacia u, lo que pide el subárbol de u.
         `dir` dice si eso va de a → b del cable (+1) o al revés (−1). */
      if (p && p.edge.wireId) out.set(p.edge.wireId, s * p.edge.dir);
    }
  }
  return out;
}

/* Duración de una vuelta de la animación para una corriente: más
   corriente, más deprisa. Escala logarítmica, de 1 µA (lento) a 100 mA
   (rápido). Por debajo de 1 µA no se anima. */
export function flowDuration(amps) {
  const a = Math.abs(amps);
  if (!(a >= 1e-6)) return 0;
  const t = Math.min(1, Math.max(0, (Math.log10(a) + 6) / 5));   /* 1 µA → 0, 100 mA → 1 */
  return +(3.2 - 2.85 * t).toFixed(2);
}
