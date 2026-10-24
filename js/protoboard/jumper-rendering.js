import { P } from './config.js';
import { X, Y } from './geometry.js';
import { assignJumpRouting, jumperGeometry } from './routing.js';

/* ============================================================
   Recorrido del router
   ------------------------------------------------------------
   Cuando el traductor ha ruteado el puente (translator.js,
   A* + rip-up), cada jumper trae `path`: la lista de celdas de la
   rejilla por las que pasa el cable. Aquí se convierte esa
   polilínea en un camino SVG ortogonal con las esquinas
   redondeadas. Si el puente no trae recorrido (montajes hechos a
   mano, tests) se usa el trazado decorativo de siempre.
   ============================================================ */
const CORNER_R = 7;
/* ============================================================
   Carriles de cable
   ------------------------------------------------------------
   En la placa dos cables no pueden ocupar el mismo hueco, pero en
   el dibujo 2D dos recorridos que comparten celdas se pintaban uno
   encima de otro y solo se veía uno. Aquí cada cable recibe un
   carril: un desplazamiento perpendicular (en px) para que los que
   van en paralelo por el mismo tramo se distingan. Los extremos se
   desplazan solo una fracción, para que el cable siga entrando en
   su hueco. El reparto es determinista.

   La paleta de carriles es impar y simétrica alrededor del centro
   (0, ±1, ±2, ±3): con circuitos grandes una misma celda llega a
   llevar 6 o 7 cables, y con solo cinco carriles el sexto repetía
   el central y se pintaba encima de otro. El desplazamiento en el
   extremo es |carril| · LANE_STEP · LANE_END_FADE, y el test del
   montaje exige que no pase de 4,5 px, así que el fundido de los
   extremos baja a 0,4 para que el carril ±3 siga entrando en su
   hueco (3 · 3,6 · 0,4 = 4,32 px).
   ============================================================ */
const LANE_STEP = 3.6;
const LANE_END_FADE = 0.4;
const LANE_SLOTS = [0, 1, -1, 2, -2, 3, -3];

export function jumperLanes(jumpers) {
  const list = jumpers || [];
  const lanes = new Array(list.length).fill(0);
  const byCell = new Map();   /* celda -> [índices de cable] */
  const cellsOf = new Map();  /* índice -> [celdas] */
  list.forEach((j, i) => {
    if (!j || !j.path) return;
    const seen = new Set();
    j.path.forEach(p => {
      const k = p.x + '|' + p.y;
      if (seen.has(k)) return;
      seen.add(k);
      let cell = byCell.get(k);
      if (!cell) byCell.set(k, cell = []);
      cell.push(i);
      let mine = cellsOf.get(i);
      if (!mine) cellsOf.set(i, mine = []);
      mine.push(k);
    });
  });
  /* Primero los cables que pasan por celdas más apretadas: son los que
     tienen menos carriles libres. Cada uno coge el carril más cercano al
     centro que no choque con otro cable en ninguna de sus celdas. */
  const pressure = i => cellsOf.get(i).reduce((m, k) => Math.max(m, byCell.get(k).length), 0);
  const order = [...cellsOf.keys()].sort((a, b) => (pressure(b) - pressure(a)) || (a - b));
  const cellSlots = new Map();
  order.forEach(idx => {
    let chosen = 0;
    for (const slot of LANE_SLOTS) {
      let clash = false;
      for (const k of cellsOf.get(idx)) {
        const used = cellSlots.get(k);
        if (used && used.has(slot)) { clash = true; break; }
      }
      if (!clash) { chosen = slot; break; }
    }
    lanes[idx] = chosen * LANE_STEP;
    for (const k of cellsOf.get(idx)) {
      let used = cellSlots.get(k);
      if (!used) cellSlots.set(k, used = new Set());
      used.add(chosen);
    }
  });
  return lanes;
}

/* Desplaza la polilínea perpendicularmente a cada tramo. Los tramos son
   ortogonales, así que la esquina desplazada toma la coordenada de cada
   recta desplazada. Un recorrido de dos puntos es una recta: se le da una
   comba en el punto medio, para no despegar los extremos de sus huecos. */
function offsetPolyline(pts, o) {
  const n = pts.length;
  const normal = i => {
    const dx = Math.sign(pts[i + 1].x - pts[i].x), dy = Math.sign(pts[i + 1].y - pts[i].y);
    return { x: -dy, y: dx };
  };
  if (n === 2) {
    const s = normal(0);
    return [{ x: pts[0].x, y: pts[0].y },
            { x: (pts[0].x + pts[1].x) / 2 + s.x * o, y: (pts[0].y + pts[1].y) / 2 + s.y * o },
            { x: pts[1].x, y: pts[1].y }];
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    if (i === 0 || i === n - 1) {
      const s = normal(i === 0 ? 0 : n - 2);
      out.push({ x: pts[i].x + s.x * o * LANE_END_FADE, y: pts[i].y + s.y * o * LANE_END_FADE });
      continue;
    }
    const a = normal(i - 1), b = normal(i);
    const ax = pts[i].x + a.x * o, ay = pts[i].y + a.y * o;
    const bx = pts[i].x + b.x * o, by = pts[i].y + b.y * o;
    const aHoriz = a.y !== 0, bHoriz = b.y !== 0;
    out.push(aHoriz === bHoriz ? { x: (ax + bx) / 2, y: (ay + by) / 2 } : (aHoriz ? { x: bx, y: ay } : { x: ax, y: by }));
  }
  return out;
}

export function routedPathD(j, lane) {
  const path = j && j.path;
  if (!path || path.length < 2) return null;
  let pts = [];
  for (const p of path) {
    const q = { x: X(p.x), y: Y(p.y) };
    const last = pts[pts.length - 1];
    if (last && Math.abs(last.x - q.x) < 0.01 && Math.abs(last.y - q.y) < 0.01) continue;
    pts.push(q);
  }
  if (pts.length < 2) return null;
  if (lane) pts = offsetPolyline(pts, lane);
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1], p = pts[i], next = pts[i + 1];
    const lenIn = Math.hypot(p.x - prev.x, p.y - prev.y) || 1;
    const lenOut = Math.hypot(next.x - p.x, next.y - p.y) || 1;
    const r = Math.min(CORNER_R, lenIn / 2, lenOut / 2);
    const ax = p.x - (p.x - prev.x) / lenIn * r, ay = p.y - (p.y - prev.y) / lenIn * r;
    const bx = p.x + (next.x - p.x) / lenOut * r, by = p.y + (next.y - p.y) / lenOut * r;
    d += ` L${ax},${ay} Q${p.x},${p.y} ${bx},${by}`;
  }
  const end = pts[pts.length - 1];
  return d + ` L${end.x},${end.y}`;
}

export function renderJumpers(jumpers, colors, boxes) {
  let s = '';
  const geoms = jumpers.map(j => jumperGeometry(j));
  const routing = assignJumpRouting(geoms, boxes, P, 2 * P);
  const lanes = jumperLanes(jumpers);
  const jcols = jumpers.map(j => (j && j.color) || (j && j.net && colors[j.net]) || '#8899aa');
  jumpers.forEach((j, i) => {
    const g = geoms[i];
    if (!g) return;
    const col = jcols[i];
    const routed = routedPathD(j, lanes[i]);
    if (routed) {
      s += `<g data-jumper="${i}" style="color:${col}">`;
      s += `<path class="jumper" style="stroke:${col}" d="${routed}"/>`;
      s += `<circle class="jumper-dot" cx="${g.x1}" cy="${g.y1}" r="4.5" fill="${col}"/>`;
      s += `<circle class="jumper-dot" cx="${g.x2}" cy="${g.y2}" r="4.5" fill="${col}"/>`;
      s += `</g>`;
      return;
    }
    const r = routing.get(i) || { kind: 'h', dir: 'up', offset: 12 };
    let d;
    if (r.kind === 'v') {
    // Despejamos xCtrl para que el vértice (t = 0.5) caiga en r.xRoute:
    //   x(t=0.5) = 0.5*mx + 0.5*xCtrl  →  xCtrl = 2*r.xRoute − mx
    const mx = (g.x1 + g.x2) / 2;
    const xCtrl = (r.xRoute !== undefined) ? (2 * r.xRoute - mx) : (mx + r.side * r.offset);
    const my = (g.y1 + g.y2) / 2;
    d = `M${g.x1},${g.y1} Q${xCtrl},${my} ${g.x2},${g.y2}`;
  } else {
      const mx = (g.x1 + g.x2) / 2;
      const peak = r.dir === 'up' ? Math.min(g.y1, g.y2) - r.offset : Math.max(g.y1, g.y2) + r.offset;
      d = `M${g.x1},${g.y1} Q${mx},${peak} ${g.x2},${g.y2}`;
    }
    s += `<g data-jumper="${i}" style="color:${col}">`;
    s += `<path class="jumper" style="stroke:${col}" d="${d}"/>`;
    s += `<circle class="jumper-dot" cx="${g.x1}" cy="${g.y1}" r="4.5" fill="${col}"/>`;
    s += `<circle class="jumper-dot" cx="${g.x2}" cy="${g.y2}" r="4.5" fill="${col}"/>`;
    s += `</g>`;
  });
  return s;
}
