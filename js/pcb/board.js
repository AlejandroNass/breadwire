// @ts-check
/* ============================================================
   Del montaje a una PCB de una cara (plan 03 · R5) — BASE
   ------------------------------------------------------------
   Lo primero que necesita una placa de circuito impreso, a partir del
   netlist analógico (`{ components, nets }`):

     1. Huellas (footprints) de agujero pasante en milímetros.
     2. Colocación automática en rejilla (provisional: el usuario
        moverá las piezas).
     3. Ratsnest: las conexiones mínimas de cada red (árbol de
        expansión mínima entre sus pads).
     4. Cruces del ratsnest: en una cara, cada cruce es un puente
        (jumper) o un rodeo. Es la medida de «¿se puede hacer a una
        cara?» antes de trazar pistas.
     5. Un SVG de vista previa (contorno, pads, ratsnest, referencias).

   Falta: el trazado de pistas (enrutador), las reglas de diseño
   (anchos y separaciones) y la exportación a Gerber / KiCad PCB (ver
   planes/ESTADO.md). Sin DOM.
   ============================================================ */

const MIL = 0.0254;           // 1 mil en mm
const P = 2.54;               // paso estándar

/* Huellas: lista de pads { name, x, y } en mm respecto al centro. */
const two = (pitch, a = '1', b = '2') => [{ name: a, x: -pitch / 2, y: 0 }, { name: b, x: pitch / 2, y: 0 }];
function dip(n) {
  const pads = [];
  const half = n / 2;
  for (let i = 0; i < half; i++) pads.push({ name: String(i + 1), x: (i - (half - 1) / 2) * P, y: 300 * MIL / 2 });
  for (let i = 0; i < half; i++) pads.push({ name: String(half + i + 1), x: ((half - 1) / 2 - i) * P, y: -300 * MIL / 2 });
  return pads;
}

export const FOOTPRINTS = {
  resistor: { pads: two(400 * MIL), drill: 0.8, size: [12, 3] },
  diode: { pads: two(400 * MIL, 'A', 'K'), drill: 0.9, size: [12, 3.5] },
  led: { pads: two(P, 'A', 'K'), drill: 0.8, size: [6, 6] },
  capacitor: { pads: two(2 * P), drill: 0.8, size: [7, 5] },
  capacitor_el: { pads: two(P, '+', '-'), drill: 0.8, size: [6.3, 6.3] },
  battery: { pads: two(P, '+', '-'), drill: 1.0, size: [6, 3] },     // conector de 2 pines
  vsource: { pads: two(P, '+', '-'), drill: 1.0, size: [6, 3] },
  switch: { pads: two(P), drill: 0.9, size: [6, 4] },
  /* TO-92 (2N2222, BC547…): E-B-C en línea, paso de 1,27 mm. */
  npn: { pads: [{ name: 'E', x: -1.27, y: 0 }, { name: 'B', x: 0, y: 0 }, { name: 'C', x: 1.27, y: 0 }], drill: 0.7, size: [5, 4] },
  pnp: { pads: [{ name: 'E', x: -1.27, y: 0 }, { name: 'B', x: 0, y: 0 }, { name: 'C', x: 1.27, y: 0 }], drill: 0.7, size: [5, 4] },
  pushbutton: { pads: [{ name: '1a', x: -3.25, y: -2.25 }, { name: '2a', x: 3.25, y: -2.25 }, { name: '1b', x: -3.25, y: 2.25 }, { name: '2b', x: 3.25, y: 2.25 }], drill: 1.0, size: [6, 6] },
  dip8: { pads: dip(8), drill: 0.8, size: [10, 9] },
  dip14: { pads: dip(14), drill: 0.8, size: [18, 9] },
  dip16: { pads: dip(16), drill: 0.8, size: [21, 9] }
};

function footprintOf(c) {
  if (FOOTPRINTS[c.type]) return FOOTPRINTS[c.type];
  const n = Object.keys(c.pins || {}).length;
  if (n === 8 || n === 14 || n === 16) return FOOTPRINTS['dip' + n];
  if (n === 2) return { pads: two(P, ...Object.keys(c.pins)), drill: 0.8, size: [6, 3] };
  return null;
}

/* Coloca las piezas en una rejilla y devuelve los pads en coordenadas
   de la placa, con su red. */
export function placeBoard(netlist, { cols = 4, cell = [22, 16], margin = 6 } = {}) {
  const comps = (netlist && netlist.components) || [];
  const parts = [], skipped = [], pads = [];
  let k = 0;
  for (const c of comps) {
    const fp = footprintOf(c);
    if (!fp) { skipped.push(c.ref); continue; }
    const x = margin + cell[0] / 2 + (k % cols) * cell[0];
    const y = margin + cell[1] / 2 + Math.floor(k / cols) * cell[1];
    k++;
    parts.push({ ref: c.ref, type: c.type, x, y, fp });
    for (const pd of fp.pads) {
      const net = (c.pins || {})[pd.name] || null;
      pads.push({ ref: c.ref, pin: pd.name, x: x + pd.x, y: y + pd.y, net, drill: fp.drill });
    }
  }
  const rows = Math.max(1, Math.ceil(k / cols));
  return { width: margin * 2 + Math.min(cols, Math.max(1, k)) * cell[0], height: margin * 2 + rows * cell[1], parts, pads, skipped };
}

/* Árbol de expansión mínima (Prim) de los pads de cada red. */
export function ratsnest(pads) {
  const byNet = new Map();
  for (const p of pads) if (p.net) { if (!byNet.has(p.net)) byNet.set(p.net, []); byNet.get(p.net).push(p); }
  const lines = [];
  for (const [net, ps] of byNet) {
    if (ps.length < 2) continue;
    const inT = new Set([0]);
    while (inT.size < ps.length) {
      let best = null;
      for (const i of inT) for (let j = 0; j < ps.length; j++) {
        if (inT.has(j)) continue;
        const d = Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y);
        if (!best || d < best.d) best = { i, j, d };
      }
      inT.add(best.j);
      lines.push({ net, a: ps[best.i], b: ps[best.j], len: best.d });
    }
  }
  return lines;
}

/* ¿Se cortan dos segmentos? (sin contar los que comparten extremo) */
function cross(s, t) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  if ([s.a, s.b].some(p => p === t.a || p === t.b)) return false;
  return o(s.a, s.b, t.a) !== o(s.a, s.b, t.b) && o(t.a, t.b, s.a) !== o(t.a, t.b, s.b);
}

/* Cruces entre conexiones de redes distintas: una cota de los puentes
   que haría falta en una placa de una cara si se trazara en línea recta. */
export function crossings(lines) {
  let n = 0;
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    if (lines[i].net !== lines[j].net && cross(lines[i], lines[j])) n++;
  }
  return n;
}

export function pcbFromNetlist(netlist, opts) {
  const b = placeBoard(netlist, opts);
  const lines = ratsnest(b.pads);
  return { ...b, ratsnest: lines, crossings: crossings(lines), length: lines.reduce((s, l) => s + l.len, 0) };
}

/* Vista previa en SVG (1 unidad = 1 mm). */
export function pcbSvg(pcb) {
  const pad = p => `<circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${(p.drill / 2 + 0.5).toFixed(2)}" fill="#d4a24c"/><circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${(p.drill / 2).toFixed(2)}" fill="#0b2b1d"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ${pcb.width + 4} ${pcb.height + 4}" width="${(pcb.width + 4) * 4}" height="${(pcb.height + 4) * 4}">
  <rect x="0" y="0" width="${pcb.width}" height="${pcb.height}" rx="1.5" fill="#0f5132" stroke="#c9d6c1" stroke-width=".4"/>
  ${pcb.ratsnest.map(l => `<line x1="${l.a.x.toFixed(2)}" y1="${l.a.y.toFixed(2)}" x2="${l.b.x.toFixed(2)}" y2="${l.b.y.toFixed(2)}" stroke="#ffe066" stroke-width=".25" stroke-dasharray="1 .6"/>`).join('')}
  ${pcb.pads.map(pad).join('')}
  ${pcb.parts.map(p => `<text x="${p.x.toFixed(2)}" y="${(p.y - p.fp.size[1] / 2 - 0.8).toFixed(2)}" font-size="2" fill="#f2f2f2" text-anchor="middle" font-family="monospace">${p.ref}</text>`).join('')}
</svg>`;
}
