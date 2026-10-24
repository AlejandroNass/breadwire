import { commit, refresh } from './actions.js';
import { COLS, G, ROWS } from './config.js';
import { svg } from './dom.js';
import { state } from './state.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const rotv = (x, y, r) => [[x, y], [-y, x], [-x, -y], [y, -x]][((r % 4) + 4) % 4];

export const worldPin = (c, pd) => { const [rx, ry] = rotv(pd.x, pd.y, c.rot); return { x: c.x + rx, y: c.y + ry }; };

export const K = p => p.x + ',' + p.y;

export const eq = (a, b) => a.x === b.x && a.y === b.y;

export const segs = w => w.pts.slice(1).map((b, i) => [w.pts[i], b]);

export const lo = Math.min, hi = Math.max;

export function onSeg(p, a, b, strict) {
  if (a.x === b.x && p.x === a.x) return strict ? (p.y > lo(a.y, b.y) && p.y < hi(a.y, b.y)) : (p.y >= lo(a.y, b.y) && p.y <= hi(a.y, b.y));
  if (a.y === b.y && p.y === a.y) return strict ? (p.x > lo(a.x, b.x) && p.x < hi(a.x, b.x)) : (p.x >= lo(a.x, b.x) && p.x <= hi(a.x, b.x));
  return false;
}

export function legTo(p, t, flip) {
  if (p.x === t.x || p.y === t.y) return [{ x: t.x, y: t.y }];
  const horizFirst = (Math.abs(t.x - p.x) >= Math.abs(t.y - p.y)) !== flip;
  return horizFirst ? [{ x: t.x, y: p.y }, { x: t.x, y: t.y }] : [{ x: p.x, y: t.y }, { x: t.x, y: t.y }];
}

export function simplify(pts) {
  const out = [];
  for (const p of pts) if (!out.length || !eq(out[out.length - 1], p)) out.push({ x: p.x, y: p.y });
  for (let i = out.length - 2; i > 0; i--) {
    const a = out[i - 1], b = out[i], c = out[i + 1];
    if ((a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y)) out.splice(i, 1);
  }
  return out;
}

export function toGrid(e) {
  const m = svg.getScreenCTM(); if (!m) return state.cur;
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(m.inverse());
  return { x: clamp(Math.round(q.x / G), 1, COLS - 1), y: clamp(Math.round(q.y / G), 1, ROWS - 1), in: true };
}

export const clampC = (x, y) => ({ x: clamp(x, 4, COLS - 4), y: clamp(y, 3, ROWS - 3) });

export function routeWire(p0, mx, my, pN) {
  const target = { x: mx, y: my };
  const pts = [p0, ...legTo(p0, target, false), ...legTo(target, pN, false)];
  return simplify(pts);
}

export function isConnPoint(t) {
  return state.A.pins.some(pn => pn.x === t.x && pn.y === t.y) || state.wires.some(w => segs(w).some(([a, b]) => onSeg(t, a, b, false)));
}

export function wireClick(t) {
  if (!state.draft) { state.draft = { pts: [{ x: t.x, y: t.y }], marks: [1], flip: false }; refresh(); return; }
  const last = state.draft.pts[state.draft.pts.length - 1];
  if (eq(last, t)) { finishDraft(); return; }
  state.draft.pts.push(...legTo(last, t, state.draft.flip));
  state.draft.marks.push(state.draft.pts.length);
  if (isConnPoint(t)) finishDraft(); else refresh();
}

export function finishDraft() {
  if (state.draft) {
    const pts = simplify(state.draft.pts);
    if (pts.length >= 2) state.wires.push({ id: 'w' + (++state.uid), pts });
  }
  state.draft = null; commit();
}

export function isAnchorPoint(pt, excludeWire) {
  if (state.A.pins.some(pn => pn.x === pt.x && pn.y === pt.y)) return true;
  if (state.wires.some(o => o !== excludeWire && segs(o).some(([a, b]) => onSeg(pt, a, b, false)))) return true;
  return false;
}
