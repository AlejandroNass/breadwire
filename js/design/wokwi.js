/* ============================================================
   Exportar a Wokwi (plan 06 · N-18) — BASE
   ------------------------------------------------------------
   Convierte el netlist analógico del Traductor
   (`{ components: [{ ref, type, pins, value }], nets }`) en un
   `diagram.json` de Wokwi: una pieza por componente que Wokwi conoce y
   una conexión por cada pata de una red hacia la primera pata de esa
   red (estrella). Lo que Wokwi no tiene se lista en `skipped`.

   Base: faltan el botón en la pestaña «Exportar», las posiciones
   (Wokwi las recoloca a mano) y el sentido inverso; Fritzing (.fzz)
   queda para después (ver planes/ESTADO.md).
   ============================================================ */

/* tipo de breadwire → pieza de Wokwi y nombres de sus patas */
const MAP = {
  resistor: { type: 'wokwi-resistor', pins: { 1: '1', 2: '2' }, attr: c => ({ value: String(c.value || '1000') }) },
  led: { type: 'wokwi-led', pins: { A: 'A', K: 'C' }, attr: c => ({ color: c.color || 'red' }) },
  pushbutton: { type: 'wokwi-pushbutton', pins: { '1a': '1.l', '2a': '2.l', '1b': '1.r', '2b': '2.r' }, attr: () => ({}) },
  potentiometer: { type: 'wokwi-potentiometer', pins: { 1: 'GND', 2: 'SIG', 3: 'VCC' }, attr: () => ({}) },
  buzzer: { type: 'wokwi-buzzer', pins: { '+': '1', '-': '2' }, attr: () => ({}) },
  mcu: { type: 'wokwi-arduino-uno', pins: null, attr: () => ({}) }
};

const COLORS = ['green', 'blue', 'orange', 'purple', 'yellow', 'cyan', 'magenta', 'white'];

export function toWokwi(netlist) {
  const comps = (netlist && Array.isArray(netlist.components)) ? netlist.components : [];
  const parts = [];
  const skipped = [];
  const idOf = new Map();
  comps.forEach((c, i) => {
    const m = MAP[c.type];
    if (!m) { skipped.push({ ref: c.ref, type: c.type }); return; }
    const id = String(c.ref || c.type + i).toLowerCase();
    idOf.set(c.ref, { id, m });
    parts.push({ type: m.type, id, top: 40 + Math.floor(i / 4) * 110, left: 40 + (i % 4) * 140, attrs: m.attr(c) });
  });
  /* Terminales por red: «r1:1». El Arduino usa el nombre de su pata tal
     cual (13, GND.1, 5V…). */
  const byNet = new Map();
  for (const c of comps) {
    const e = idOf.get(c.ref);
    if (!e) continue;
    for (const [pin, net] of Object.entries(c.pins || {})) {
      if (!net) continue;
      const wpin = e.m.pins ? e.m.pins[pin] : pin;
      if (!wpin) continue;
      if (!byNet.has(net)) byNet.set(net, []);
      byNet.get(net).push(e.id + ':' + wpin);
    }
  }
  const connections = [];
  let k = 0;
  for (const [net, ts] of byNet) {
    const color = /gnd/i.test(net) ? 'black' : /vcc|5v|3v3/i.test(net) ? 'red' : COLORS[k++ % COLORS.length];
    for (let i = 1; i < ts.length; i++) connections.push([ts[0], ts[i], color, []]);
  }
  return { diagram: { version: 1, author: 'breadwire', editor: 'wokwi', parts, connections }, skipped };
}
