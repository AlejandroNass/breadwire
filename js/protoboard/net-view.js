/* ============================================================
   Vista «Sólo conexiones» (plan 08 · C-08)
   ------------------------------------------------------------
   Quita el ruido de la protoboard y dibuja cada red como una
   estrella de un color: un punto central con el nombre de la red y
   un radio hasta cada pata (pines de los componentes y extremos de
   los puentes). Sirve para comprobar el montaje de un vistazo: dos
   patas unidas por error quedan en la misma estrella.

   Módulo puro: entra la traducción y los colores, sale SVG. Las
   pruebas corren en Node, sin DOM: las funciones de rejilla a píxeles
   (`X`, `Y`) se pasan como `opts.x` / `opts.y`, porque dependen del
   tablero montado.
   ============================================================ */

import { P } from './config.js';

/* netViewData(translation, colors) → [{ net, color, points, cx, cy }]
   `points` son huecos en coordenadas de rejilla, sin repetidos. Las
   redes de un solo punto no se devuelven: no hay nada que trazar. */
export function netViewData(translation, colors) {
  const byNet = new Map();
  const add = (net, hole) => {
    if (!net || !hole) return;
    if (!byNet.has(net)) byNet.set(net, new Map());
    byNet.get(net).set(hole.x + ',' + hole.y, { x: hole.x, y: hole.y });
  };
  ((translation && translation.placements) || []).forEach(pl => {
    Object.keys(pl.pins || {}).forEach(name => {
      const h = pl.pins[name];
      add(h && h.net, h);
    });
  });
  ((translation && translation.jumpers) || []).forEach(j => {
    add(j && j.net, j && j.a && j.a.hole);
    add(j && j.net, j && j.b && j.b.hole);
  });

  const nets = [];
  byNet.forEach((pts, net) => {
    const points = [...pts.values()];
    if (points.length < 2) return;
    const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
    const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
    nets.push({ net, color: (colors && colors[net]) || '#00e0ff', points, cx, cy });
  });
  nets.sort((a, b) => (a.net < b.net ? -1 : a.net > b.net ? 1 : 0));
  return nets;
}

/* El dibujo: radios del centro a cada pata, un punto en cada pata y el
   nombre de la red en el centro. El color viaja en `--c` para que el
   CSS no tenga que conocer la paleta. */
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

export function netViewSvg(nets, opts = {}) {
  const fx = opts.x || (u => u);
  const fy = opts.y || (v => v);
  let s = '';
  for (const n of nets || []) {
    const cx = fx(n.cx), cy = fy(n.cy);
    for (const p of n.points) {
      s += `<line class="netview-spoke" x1="${cx}" y1="${cy}" x2="${fx(p.x)}" y2="${fy(p.y)}" style="--c:${n.color}"/>`;
    }
    s += `<circle class="netview-hub" cx="${cx}" cy="${cy}" r="${0.14 * P}" style="--c:${n.color}"/>`;
    for (const p of n.points) {
      s += `<circle class="netview-pin" cx="${fx(p.x)}" cy="${fy(p.y)}" r="${0.19 * P}" style="--c:${n.color}"/>`;
    }
    s += `<text class="netview-lbl" x="${cx}" y="${cy - 0.38 * P}" text-anchor="middle" style="--c:${n.color}">${esc(n.net)}</text>`;
  }
  return s;
}
