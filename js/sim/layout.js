/* ============================================================
   Simulador · colocación automática (2D y 3D)
   ------------------------------------------------------------
   El mismo montaje se ve en 2D y en 3D, así que la colocación se
   calcula UNA vez aquí y las dos vistas dibujan lo mismo.

   Criterio (sencillo y estable, que es lo que pide una beta):
     1. se ordenan las piezas por «qué hace» —fuentes y tierra primero,
        luego lo que consume— y por referencia;
     2. se colocan en una rejilla en serpentina, con las patas a
        izquierda y derecha;
     3. cada cable se rutea en Z (vertical, horizontal, vertical) con un
        pequeño desfase por cable para que no se monten unos encima de
        otros.
   ============================================================ */

import { buildNets, pinsOf } from './model.js';
import { pinWorld } from './symbols.js';

const CELL_W = 180;
const CELL_H = 152;
const MARGIN = 50;
const LEAD = 54;          /* media longitud de la pieza, en unidades del tablero */

const ORDER = {
  vsource: 0, fgen: 0.5, isource: 1, ground: 2, resistor: 3, capacitor: 3.4, inductor: 3.6,
  diode: 4, led: 5, switch: 6, meter: 7
};

export function layout(circuit) {
  const comps = circuit.comps.slice();
  comps.sort((a, b) => {
    const oa = ORDER[a.type] ?? 9;
    const ob = ORDER[b.type] ?? 9;
    if (oa !== ob) return oa - ob;
    return a.ref.localeCompare(b.ref, 'es', { numeric: true });
  });

  const n = comps.length;
  /* Rejilla lo más cuadrada posible: con 4 piezas son 2×2, no 3×2 (así
     la placa no queda con media superficie vacía). */
  const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
  const rows = Math.max(1, Math.ceil(n / cols));

  const W = cols * CELL_W + MARGIN * 2;
  const H = rows * CELL_H + MARGIN * 2;

  const items = [];
  const pos = new Map();

  comps.forEach((c, i) => {
    const r = Math.floor(i / cols);
    const col = i % cols;
    /* Serpentina: la fila impar se recorre al revés, así el cableado
       entre filas es corto en vez de cruzar todo el tablero. */
    const x = MARGIN + CELL_W / 2 + (r % 2 ? (cols - 1 - col) : col) * CELL_W;
    const y = MARGIN + CELL_H / 2 + r * CELL_H;
    items.push({ comp: c, x, y, rot: 0 });
    pos.set(c.id, { x, y });
  });

  /* Posición de cada pata en el tablero (misma geometría que el
     símbolo, pero estirada a la escala del montaje). */
  const pins = new Map();
  const pinXY = (comp, i) => {
    const p = pinWorld({ ...comp, x: 0, y: 0 }, i);
    const k = LEAD / 30;
    const it = pos.get(comp.id) || { x: 0, y: 0 };
    return { x: it.x + p.x * k, y: it.y + p.y * k };
  };
  for (const c of circuit.comps) {
    /* Todas las patas que el modelo conoce, no dos: el 555 tiene ocho y con
       el `2` de antes sus seis patas de más no existían en el tablero, así
       que un cable a ellas se perdía en silencio. */
    const np = pinsOf(c).length;
    for (let i = 0; i < np; i++) pins.set(c.id + ':' + i, pinXY(c, i));
  }

  /* Rutas. */
  const routes = [];
  circuit.wires.forEach((w, i) => {
    const a = pins.get(w.a.comp + ':' + w.a.pin);
    const b = pins.get(w.b.comp + ':' + w.b.pin);
    if (!a || !b) return;
    const off = 10 + (i % 4) * 9;
    let pts;
    if (Math.abs(a.y - b.y) < 1.5) {
      pts = [a, b];
    } else if (Math.abs(a.x - b.x) < 1.5) {
      pts = [a, b];
    } else {
      const mid = (a.y + b.y) / 2 + (i % 2 ? off : -off);
      pts = [a, { x: a.x, y: mid }, { x: b.x, y: mid }, b];
    }
    routes.push({ wire: w, points: pts });
  });

  let nets = null;
  try { nets = buildNets(circuit); } catch (_) { nets = null; }

  return { W, H, items, pins, routes, nets, cell: { w: CELL_W, h: CELL_H }, lead: LEAD };
}
