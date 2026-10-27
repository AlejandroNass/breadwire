/* ============================================================
   Simulador · trazado de cables del esquemático
   ------------------------------------------------------------
   Antes cada cable iba en «Z» o en línea recta sin mirar qué había en
   medio. En el ejemplo del LED, el cable cátodo → «−» de la pila corría
   a la altura del LED: atravesaba el propio LED y se montaba encima del
   cable del ánodo, y el esquema parecía estar mal (plan 09).

   Ahora cada cable prueba varias rutas ortogonales y se queda con la que
   menos estorba, por este orden de culpa:
     1. atravesar una pieza (su caja, sin el borde donde están las patas);
     2. ir por encima de un cable de OTRA red (dos redes distintas
        dibujadas en la misma línea parecen una sola);
     3. cruzar un cable de otra red;
     4. codos y longitud.
   Los cables ya trazados cuentan para los siguientes, así que el orden
   de `circuit.wires` decide en los empates: es estable entre dibujos.

   Puro: sin DOM. Lo prueba `tests/sim-route.test.js`.
   ============================================================ */

import { pinWorld, compBox } from './symbols.js';
import { buildNets, pinKey } from './model.js';

const DETOUR = 34;     /* separación de un rodeo respecto a las piezas */
const INSET = 2;       /* el borde de la caja no cuenta: ahí están las patas */

const pts = list => list.filter((p, i) => i === 0 || p.x !== list[i - 1].x || p.y !== list[i - 1].y);

function segments(path) {
  const out = [];
  for (let i = 1; i < path.length; i++) out.push([path[i - 1], path[i]]);
  return out;
}

/* ¿El segmento ortogonal pasa por el interior de la caja? */
function hitsBox([p, q], b) {
  const x0 = b.x + INSET, x1 = b.x + b.w - INSET, y0 = b.y + INSET, y1 = b.y + b.h - INSET;
  if (x1 <= x0 || y1 <= y0) return false;
  if (p.y === q.y) {
    if (!(p.y > y0 && p.y < y1)) return false;
    const a = Math.min(p.x, q.x), c = Math.max(p.x, q.x);
    return Math.min(c, x1) - Math.max(a, x0) > 0.5;
  }
  if (p.x === q.x) {
    if (!(p.x > x0 && p.x < x1)) return false;
    const a = Math.min(p.y, q.y), c = Math.max(p.y, q.y);
    return Math.min(c, y1) - Math.max(a, y0) > 0.5;
  }
  return false;
}

/* Longitud que dos segmentos ortogonales comparten sobre la misma línea. */
function overlap([p, q], [r, s]) {
  if (p.y === q.y && r.y === s.y && p.y === r.y) {
    return Math.max(0, Math.min(Math.max(p.x, q.x), Math.max(r.x, s.x)) - Math.max(Math.min(p.x, q.x), Math.min(r.x, s.x)));
  }
  if (p.x === q.x && r.x === s.x && p.x === r.x) {
    return Math.max(0, Math.min(Math.max(p.y, q.y), Math.max(r.y, s.y)) - Math.max(Math.min(p.y, q.y), Math.min(r.y, s.y)));
  }
  return 0;
}

/* ¿Se cruzan en aspa (uno horizontal y otro vertical, por dentro)? */
function crosses([p, q], [r, s]) {
  const h = p.y === q.y ? [p, q] : r.y === s.y ? [r, s] : null;
  const v = p.x === q.x ? [p, q] : r.x === s.x ? [r, s] : null;
  if (!h || !v || h === v) return false;
  const [a, b] = h, [c, d] = v;
  const x = c.x, y = a.y;
  return x > Math.min(a.x, b.x) && x < Math.max(a.x, b.x) && y > Math.min(c.y, d.y) && y < Math.max(c.y, d.y);
}

function candidates(a, b, bounds) {
  const out = [];
  if (a.x === b.x || a.y === b.y) out.push([a, b]);
  const mx = Math.round((a.x + b.x) / 2), my = Math.round((a.y + b.y) / 2);
  out.push([a, { x: mx, y: a.y }, { x: mx, y: b.y }, b]);
  out.push([a, { x: a.x, y: my }, { x: b.x, y: my }, b]);
  out.push([a, { x: b.x, y: a.y }, b]);
  out.push([a, { x: a.x, y: b.y }, b]);
  const below = bounds.y1 + DETOUR, above = bounds.y0 - DETOUR;
  const right = bounds.x1 + DETOUR, left = bounds.x0 - DETOUR;
  out.push([a, { x: a.x, y: below }, { x: b.x, y: below }, b]);
  out.push([a, { x: a.x, y: above }, { x: b.x, y: above }, b]);
  out.push([a, { x: right, y: a.y }, { x: right, y: b.y }, b]);
  out.push([a, { x: left, y: a.y }, { x: left, y: b.y }, b]);
  return out.map(pts);
}

/* ------------------------------------------------------------
   routeWires(circuit) → Map(id del cable → [{x, y}, …])
   ------------------------------------------------------------ */
export function routeWires(circuit) {
  const comps = circuit.comps || [];
  const byId = new Map(comps.map(c => [c.id, c]));
  const boxes = comps.map(c => ({ id: c.id, box: compBox(c) }));
  let nets = null;
  try { nets = buildNets(circuit); } catch (_) { nets = null; }
  const netOf = (comp, pin) => (nets ? nets.of.get(pinKey(comp, pin)) : comp + ':' + pin);

  const placed = [];        /* { seg, net } */
  const routes = new Map();
  for (const w of circuit.wires || []) {
    const ca = byId.get(w.a.comp), cb = byId.get(w.b.comp);
    if (!ca || !cb) continue;
    const a = pinWorld(ca, w.a.pin), b = pinWorld(cb, w.b.pin);
    a.x = Math.round(a.x); a.y = Math.round(a.y); b.x = Math.round(b.x); b.y = Math.round(b.y);
    const net = netOf(w.a.comp, w.a.pin);

    /* El rodeo pasa por fuera de las piezas que hay entre las dos patas. */
    const near = boxes.filter(({ box }) =>
      box.x < Math.max(a.x, b.x) + DETOUR && box.x + box.w > Math.min(a.x, b.x) - DETOUR &&
      box.y < Math.max(a.y, b.y) + DETOUR && box.y + box.h > Math.min(a.y, b.y) - DETOUR);
    const bounds = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) };
    for (const { box } of near) {
      bounds.x0 = Math.min(bounds.x0, box.x); bounds.x1 = Math.max(bounds.x1, box.x + box.w);
      bounds.y0 = Math.min(bounds.y0, box.y); bounds.y1 = Math.max(bounds.y1, box.y + box.h);
    }

    let best = null;
    for (const path of candidates(a, b, bounds)) {
      const segs = segments(path);
      let cost = (path.length - 2) * 6;
      for (const s of segs) {
        cost += (Math.abs(s[1].x - s[0].x) + Math.abs(s[1].y - s[0].y)) * 0.02;
        for (const { box } of boxes) if (hitsBox(s, box)) cost += 1000;
        for (const o of placed) {
          if (o.net === net) continue;
          const ov = overlap(s, o.seg);
          if (ov > 1) cost += 300 + ov;
          else if (crosses(s, o.seg)) cost += 25;
        }
      }
      if (!best || cost < best.cost) best = { path, cost };
    }
    routes.set(w.id, best.path);
    for (const seg of segments(best.path)) placed.push({ seg, net });
  }
  return routes;
}

/* Para las pruebas: cuánto estorba un trazado ya hecho. */
export function routeIssues(circuit, routes) {
  const comps = circuit.comps || [];
  const boxes = comps.map(c => compBox(c));
  let nets = null;
  try { nets = buildNets(circuit); } catch (_) { nets = null; }
  const segs = [];
  for (const w of circuit.wires || []) {
    const r = routes.get(w.id);
    if (!r) continue;
    const net = nets ? nets.of.get(pinKey(w.a.comp, w.a.pin)) : w.id;
    for (const s of segments(r)) segs.push({ s, net, id: w.id });
  }
  let throughParts = 0, sharedLines = 0;
  for (const { s } of segs) for (const b of boxes) if (hitsBox(s, b)) throughParts++;
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    if (segs[i].net !== segs[j].net && overlap(segs[i].s, segs[j].s) > 1) sharedLines++;
  }
  return { throughParts, sharedLines };
}
