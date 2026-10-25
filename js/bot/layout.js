/* ============================================================
   Netlist → dibujo del editor · plan 04 · B-08
   ============================================================
   Lo que propone el asistente es un netlist (piezas y redes). Para
   «Aplicar al lienzo» hace falta un DIBUJO del que el editor saque
   exactamente ese netlist: piezas colocadas en la cuadrícula y cables
   que unan lo que tienen que unir y NADA MÁS.

   Las reglas del editor (js/editor/netlist.js) son las que mandan:
     · un cable une sus puntos; dos cables se unen si el extremo de uno
       cae sobre el otro (una T), no si solo se cruzan;
     · una pata que cae sobre un cable queda unida a él.

   Disposición (pensada para que esas reglas no unan nada por error):
     · las piezas en una fila, sin girar, fuentes a la izquierda;
     · cada red con su BUS horizontal propio por encima de la fila, a
       una altura distinta;
     · de cada pata sale un tramo corto hacia fuera y luego una bajada
       vertical hasta su bus. Cada bajada tiene su propia columna, y las
       patas más bajas de un integrado salen más lejos que las de
       arriba, así que ninguna bajada pasa por encima de otra pata.
   Los cruces entre bajadas y buses de otras redes son solo cruces: el
   editor no los une.

   `tests/bot.test.js` lo comprueba pasando el dibujo por el `analyze()`
   del editor y comparando las redes con las pedidas.
   ============================================================ */

import { refOrder } from '../design/erc.js';

const SOURCE_FIRST = { battery: 0, vsource: 0, vsource_ac: 0, isource: 1, isource_ac: 1, regulator: 2 };
const LAST = { mcu: 9, display: 9 };

/* ------------------------------------------------------------
   netlistToDrawing(netlist, DEFS, opts) → { comps, wires, uid }
   opts.decorate(comp, src)  añade bandas, color, encapsulado…
   ------------------------------------------------------------ */
export function netlistToDrawing(netlist, DEFS, opts = {}) {
  const src = (netlist && netlist.components) || [];
  const nets = {};
  for (const c of src) for (const [p, n] of Object.entries(c.pins || {})) if (n) (nets[n] = nets[n] || []).push(c.ref + '.' + p);
  const live = new Set(Object.keys(nets).filter(n => nets[n].length >= 2));

  const order = src.slice().sort((a, b) => ((SOURCE_FIRST[a.type] ?? (LAST[a.type] ?? 5)) - (SOURCE_FIRST[b.type] ?? (LAST[b.type] ?? 5))) || refOrder(a.ref, b.ref));

  const comps = [];
  const routes = [];            /* { net, pts: [{x,y}…] } desde la pata hasta su bajada */
  let cursor = 0;
  let uid = 0;
  let minPinY = 0;

  for (const c of order) {
    const def = DEFS[c.type];
    if (!def) continue;
    const pds = def.pins;
    const xs = pds.map(p => p.x), ys = pds.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const used = pds.filter(p => live.has((c.pins || {})[p.n]));

    /* Lado de cada pata usada. Una pata interior (ni a la izquierda ni a
       la derecha del todo) sube si nada le tapa por arriba; si no, sale
       por la izquierda a su altura. */
    const L = [], R = [], T = [], B = [];
    for (const p of used) {
      if (p.x === minX && minX < maxX) L.push(p);
      else if (p.x === maxX && minX < maxX) R.push(p);
      else {
        const above = pds.some(q => q !== p && q.x === p.x && q.y < p.y);
        const below = pds.some(q => q !== p && q.x === p.x && q.y > p.y);
        if (p.y <= 0 && !above) T.push(p);
        else if (p.y > 0 && !below) B.push(p);
        else {
          /* Encerrada por arriba y por abajo (el conector ICSP del
             Arduino): sale de lado, por el más cercano cuyo camino a su
             altura no pase por encima de otra pata. */
          const clear = side => !pds.some(q => q !== p && q.y === p.y &&
            (side === 'R' ? q.x > p.x && q.x <= maxX : q.x < p.x && q.x >= minX));
          const sides = p.x > 0 ? ['R', 'L'] : ['L', 'R'];
          const side = sides.find(clear);
          if (side) (side === 'R' ? R : L).push(p);
          else if (!above) T.push(p);
          else if (!below) B.push(p);
          else (sides[0] === 'R' ? R : L).push(p);
        }
      }
    }
    /* Más abajo → bajada más lejos: así no cruza ninguna pata. */
    L.sort((a, b) => a.y - b.y);
    R.sort((a, b) => a.y - b.y);

    const compX = cursor + L.length + 2 - minX;
    const comp = { id: 'c' + (++uid), type: c.type, ref: c.ref, x: compX, y: 0, rot: 0 };
    if (def.pinout) comp.pinout = [...def.pinout];
    if (def.subtype) comp.subtype = def.subtype;
    if (def.package) comp.package = def.package;
    if (opts.decorate) opts.decorate(comp, c);
    comps.push(comp);

    let rightMost = compX + maxX;
    L.forEach((p, i) => {
      const px = compX + p.x, py = p.y;
      const vx = compX + minX - 1 - i;
      routes.push({ net: c.pins[p.n], pts: [{ x: px, y: py }, { x: vx, y: py }], vx });
    });
    R.forEach((p, i) => {
      const px = compX + p.x, py = p.y;
      const vx = compX + maxX + 1 + i;
      rightMost = Math.max(rightMost, vx);
      routes.push({ net: c.pins[p.n], pts: [{ x: px, y: py }, { x: vx, y: py }], vx });
    });
    T.forEach(p => {
      const px = compX + p.x;
      routes.push({ net: c.pins[p.n], pts: [{ x: px, y: p.y }], vx: px });
    });
    /* Las que bajan pasan POR DEBAJO de todas las patas de la pieza (cada
       una a su altura) antes de girar: así el tramo horizontal no puede
       caer sobre ninguna. */
    const maxY = Math.max(...ys);
    B.forEach((p, j) => {
      const px = compX + p.x, py = p.y;
      const vx = compX + maxX + 1 + R.length + j;
      const by = maxY + 1 + j;
      rightMost = Math.max(rightMost, vx);
      routes.push({ net: c.pins[p.n], pts: [{ x: px, y: py }, { x: px, y: by }, { x: vx, y: by }], vx });
    });
    minPinY = Math.min(minPinY, ...ys);
    cursor = rightMost + 3;
  }

  /* Buses: uno por red, por encima de todo, del más corto (cerca de la
     fila) al más largo, para que los cables queden recogidos. */
  const netList = [...live].sort((a, b) => {
    const span = n => { const v = routes.filter(r => r.net === n).map(r => r.vx); return Math.max(...v) - Math.min(...v); };
    return span(a) - span(b) || refOrder(a, b);
  });
  const laneOf = new Map();
  netList.forEach((n, k) => laneOf.set(n, minPinY - 3 - 2 * k));

  const wires = [];
  let wid = 0;
  for (const r of routes) {
    const y = laneOf.get(r.net);
    const last = r.pts[r.pts.length - 1];
    r.pts.push({ x: last.x, y });
    wires.push({ id: 'w' + (++wid), pts: r.pts });
  }
  for (const n of netList) {
    const vs = routes.filter(r => r.net === n).map(r => r.vx);
    const x0 = Math.min(...vs), x1 = Math.max(...vs);
    if (x1 > x0) wires.push({ id: 'w' + (++wid), pts: [{ x: x0, y: laneOf.get(n) }, { x: x1, y: laneOf.get(n) }] });
  }

  /* Todo a coordenadas positivas, con margen. */
  let mx = Infinity, my = Infinity;
  for (const c of comps) { mx = Math.min(mx, c.x - 8); my = Math.min(my, c.y - 2); }
  for (const w of wires) for (const p of w.pts) { mx = Math.min(mx, p.x); my = Math.min(my, p.y); }
  const dx = 4 - mx, dy = 4 - my;
  for (const c of comps) { c.x += dx; c.y += dy; }
  for (const w of wires) for (const p of w.pts) { p.x += dx; p.y += dy; }
  /* Tramos de longitud cero (una pata justo en su columna) fuera. */
  for (const w of wires) w.pts = w.pts.filter((p, i, a) => i === 0 || p.x !== a[i - 1].x || p.y !== a[i - 1].y);

  return { comps, wires: wires.filter(w => w.pts.length >= 2), uid: Math.max(uid, wid) + 1 };
}
