/* ============================================================
   Puente de vuelta: de la placa al esquemático
   ------------------------------------------------------------
   El camino de ida (circuito → netlist → placa) ya existía en
   `board.js`. Éste es el de vuelta, el que hace que las cuatro vistas
   sean el mismo circuito y no cuatro dibujos:

     · cada pata de un integrado de la placa apunta a la pata del
       circuito que la alimenta o que lee de ella (`linkLabToCircuit`);
     · un cable tendido a mano en el 2D o en el 3D se convierte en cable
       del esquemático (`wireToCircuit`);
     · y al borrarlo, desaparece también del plano (`wireFromCircuit`).

   Hay patas que no tienen vuelta y es correcto que no la tengan:

     · las de un integrado añadido a mano, que no implementa ninguna
       compuerta del circuito;
     · las que caen en una red intermedia, porque una compuerta de tres
       o más entradas se parte en dos en la placa y ese cable de en medio
       no existe en el plano.

   En los dos casos la función devuelve `false` y el cable se queda en la
   placa, que es exactamente lo que el usuario ha hecho.
   ============================================================ */

import { analyze, pinKind, pinCount, compById as circuitCompById, addWire as addCircuitWire } from '../circuit.js';

/* Rellena `comp._cpin` en cada pieza del laboratorio: pata de la placa →
   pata del circuito. Se llama después de cada recálculo, porque el
   circuito puede haber cambiado y con él los nombres de las redes. */
export function linkLabToCircuit(circuit, lab) {
  if (!circuit || !lab) return;

  /* Un integrado dibujado en el plano y montado en la placa es la MISMA
     pieza, así que su enlace no pasa por las redes: la pata p de la placa
     es la pata p-1 del circuito (el índice del plano es el número de pata
     menos uno). Es más corto y más fiable que buscar por red, que además
     se renombra al partir compuertas anchas. */
  for (const comp of lab.comps) {
    if (comp.kind !== 'chip' || !comp.link) continue;
    const src = circuitCompById(circuit, comp.link);
    if (!src || src.kind !== 'chip') continue;
    const map = {};
    for (let p = 1; p <= pinCount(src); p++) {
      if (pinKind(src, p - 1) !== 'none') map[p] = { comp: src.id, pin: p - 1 };
    }
    comp._cpin = map;
  }

  const diag = analyze(circuit);
  if (!diag || !diag.ok) {
    for (const comp of lab.comps) if (comp.kind !== 'chip' || !comp.link) comp._cpin = null;
    return;
  }

  /* Red del circuito → una pata de salida y otra de entrada. Cualquiera
     de ellas sirve para volver a tender el cable: la red es la misma. */
  const byNet = new Map();
  for (const [key, net] of diag.nets.netOf) {
    const cut = key.lastIndexOf(':');
    const comp = circuitCompById(circuit, key.slice(0, cut));
    if (!comp) continue;
    const pin = Number(key.slice(cut + 1));
    const slot = byNet.get(net) || { out: null, in: null };
    const side = pinKind(comp, pin) === 'out' ? 'out' : 'in';
    if (!slot[side]) slot[side] = { comp: comp.id, pin };
    byNet.set(net, slot);
  }

  const back = lab.netBack || {};
  for (const comp of lab.comps) {
    /* Los integrados ya están enlazados por número de pata. */
    if (comp.kind === 'chip' && comp.link) continue;
    if (!comp.pinNet) { comp._cpin = null; continue; }
    const map = {};
    for (const [pin, net] of Object.entries(comp.pinNet)) {
      /* `back` sólo tiene las redes que el reparto renombró; las que
         faltan son las intermedias de una compuerta partida, y ésas no
         existen en el plano. */
      const orig = back[net] || net;
      const slot = byNet.get(orig);
      if (!slot) continue;
      const side = (comp.pinSide || {})[pin] || 'in';
      if (slot[side]) map[pin] = slot[side];
    }
    comp._cpin = map;
  }
}

const pataDeCircuito = (lab, p) => {
  const comp = lab.comps.find(c => c.id === p.comp);
  return (comp && comp._cpin && comp._cpin[p.pin]) || null;
};

/* Cable tendido en la placa → cable del esquemático.
   Devuelve `true` si el plano ha cambiado. */
export function wireToCircuit(circuit, lab, a, b) {
  const pa = pataDeCircuito(lab, a);
  const pb = pataDeCircuito(lab, b);
  if (!pa || !pb) return false;
  return !!addCircuitWire(circuit, pa, pb);
}

/* Cable borrado en la placa → fuera del esquemático. */
export function wireFromCircuit(circuit, lab, a, b) {
  const pa = pataDeCircuito(lab, a);
  const pb = pataDeCircuito(lab, b);
  if (!pa || !pb) return false;
  const igual = (x, y) => x.comp === y.comp && x.pin === y.pin;
  const antes = circuit.wires.length;
  circuit.wires = circuit.wires.filter(w =>
    !((igual(w.a, pa) && igual(w.b, pb)) || (igual(w.a, pb) && igual(w.b, pa))));
  return circuit.wires.length !== antes;
}
