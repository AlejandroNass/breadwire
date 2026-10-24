import { P } from './config.js';
import { boardPad } from './board.js';
import { svg } from './dom.js';
import { state } from './state.js';

function boardInfo() {
  const b = state.board;
  if (!b) return null;
  const pad = boardPad(b.rails);
  const logicalStep = b.colsPerModule;
  const physicalStepPx = (b.colsPerModule + 1) * P;
  const rows = b.rowsPerModule;
  const mh = (rows - 1 + 2 * pad) * P;
  return { b, pad, logicalStep, physicalStepPx, rows, mh };
}

/* Origen físico (local 0,0) de un módulo concreto. */
export function moduleOrigin(mod) {
  const info = boardInfo();
  if (!info) return { x: state.OX, y: state.OY };
  const { b, physicalStepPx, mh } = info;
  return {
    x: state.OX + mod.gc * physicalStepPx,
    y: state.OY + (b.gridRows - 1 - mod.gr) * mh
  };
}

export const X = u => {
  const info = boardInfo();
  if (!info) return state.OX + u * P;
  const { b, logicalStep, physicalStepPx } = info;
  let m = u <= 0 ? 0 : Math.floor((u - 1) / logicalStep);
  if (m < 0) m = 0;
  if (m > b.modules.length - 1) m = b.modules.length - 1;
  const gc = b.modules[m].gc;
  const localC = u - m * logicalStep;
  return state.OX + gc * physicalStepPx + localC * P;
};

export const Y = v => {
  const info = boardInfo();
  if (!info) return state.OY + v * P;
  const { b, rows, mh } = info;
  if (v < 0) return state.OY + (v - (b.gridRows - 1) * rows) * P;
  if (v >= b.gridRows * rows) return state.OY + (b.gridRows - 1) * mh + v * P;
  const gr = Math.floor(v / rows);
  const localV = v - gr * rows;
  return state.OY + (b.gridRows - 1 - gr) * mh + localV * P;
};

export function boardBounds() {
  const info = boardInfo();
  if (!info) return null;
  const { b, pad, physicalStepPx, rows, mh } = info;
  const minGc = Math.min(...b.modules.map(m => m.gc));
  const maxGc = Math.max(...b.modules.map(m => m.gc));
  const maxGr = Math.max(...b.modules.map(m => m.gr));
  return {
    left: state.OX + minGc * physicalStepPx,
    right: state.OX + maxGc * physicalStepPx + (b.colsPerModule + 1) * P,
    top: state.OY + (b.gridRows - 1 - maxGr) * mh - pad * P,
    bottom: state.OY + (b.gridRows - 1) * mh + (rows - 1 + pad) * P
  };
}

export function holeFromEvent(e) {
  const m = svg.getScreenCTM(); if (!m) return null;
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(m.inverse());
  return holeAtPx(q.x, q.y);
}

export function holeAtPx(px, py) {
  const info = boardInfo();
  if (!info) return null;
  const { b, physicalStepPx, rows, mh } = info;
  for (const mod of b.modules) {
    const ox = state.OX + mod.gc * physicalStepPx;
    const oy = state.OY + (b.gridRows - 1 - mod.gr) * mh;
    const lc = Math.round((px - ox) / P);
    const lr = Math.round((py - oy) / P);
    if (lc < 1 || lc > b.colsPerModule) continue;
    if (lr < 0 || lr >= rows) continue;
    const h = b.holeAt(mod.band + lc - 1, mod.gr * rows + lr);
    if (h) return h;
  }
  return null;
}

export function svgPoint(e) {
  const m = svg.getScreenCTM(); if (!m) return null;
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  return pt.matrixTransform(m.inverse());
}
