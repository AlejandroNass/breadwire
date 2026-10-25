import { RAIL_DEFS, ROWS_BOT, ROWS_TOP } from './config.js';

export function boardLayout(rails) {
  let y = 0; const L = {};
  if (rails) { L.railTopOuter = y++; L.railTopInner = y++; y++; }
  ROWS_TOP.forEach(r => { L[r] = y++; });
  L.trench = y++;
  ROWS_BOT.forEach(r => { L[r] = y++; });
  if (rails) { y++; L.railBotInner = y++; L.railBotOuter = y++; }
  L.height = y;
  return L;
}

export const MAX_MODULES = 3;

export const DEFAULT_MODULES = [{ gc: 0, gr: 0 }];

export function modulesRect(rows, cols) {
  const R = Math.max(1, Math.min(MAX_MODULES, Math.round(+rows) || 1));
  const C = Math.max(1, Math.min(MAX_MODULES, Math.round(+cols) || 1));
  const out = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) out.push({ gc: c, gr: r });
  return out;
}

export function normalizeModules(modules) {
  if (!Array.isArray(modules) || modules.length === 0) return DEFAULT_MODULES.map(m => ({ ...m }));
  const seen = new Set();
  const out = [];
  for (const m of modules) {
    if (!m || typeof m !== 'object') continue;
    const gc = Math.max(0, Math.min(MAX_MODULES - 1, Math.round(+m.gc) || 0));
    const gr = Math.max(0, Math.min(MAX_MODULES - 1, Math.round(+m.gr) || 0));
    const key = gc + ':' + gr;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ gc, gr });
  }
  if (!seen.has('0:0')) out.unshift({ gc: 0, gr: 0 });
  if (!out.length) out.push({ gc: 0, gr: 0 });
  out.sort((a, b) => (a.gr - b.gr) || (a.gc - b.gc));
  return out;
}

export function boardPad(rails) { return rails ? 0.9 : 1.7; }

/* Id del nodo de un riel (`top+`, `bot-`…) en la placa `mi`. */
export function railNodeId(rid, mi) { return mi ? `rail-${rid}@${mi}` : `rail-${rid}`; }

export function makeBoard({ cols = 30, rails = true, modules } = {}) {
  const mods = normalizeModules(modules);
  const L = boardLayout(rails);
  const rowsPerModule = L.height;
  const gridRows = Math.max(...mods.map(m => m.gr)) + 1;
  const gridCols = Math.max(...mods.map(m => m.gc)) + 1;
  const step = cols;                           // bandas compactas, igual que la vista 3D
  const bandStart = m => m * step + 1;
  const moduleMeta = mods.map((m, mi) => ({ gc: m.gc, gr: m.gr, band: bandStart(mi) }));

  const holes = [], nodes = new Map(), byId = new Map(), byPos = new Map();
  const addNode = (id, label, kind, extra) => { const n = { id, label, kind, holes: [], ...extra }; nodes.set(id, n); return n; };
  const addHole = (id, x, y, node, extra) => {
    const h = { id, x, y, node: node.id, ...extra };
    holes.push(h); byId.set(id, h); byPos.set(x + ',' + y, h); node.holes.push(h);
  };

  mods.forEach((m, mi) => {
    const x0 = bandStart(mi) - 1;              // columna lógica del borde local 0
    for (let c = 1; c <= cols; c++) {
      const x = x0 + c;
      const labelCol = `${c} · módulo ${m.gc + 1},${m.gr + 1}`;
      const top = addNode(`col${x}-fj`, `Columna ${labelCol} f–j`, 'strip', { col: x, half: 'f–j', gc: m.gc, gr: m.gr, module: mi });
      const bot = addNode(`col${x}-ae`, `Columna ${labelCol} a–e`, 'strip', { col: x, half: 'a–e', gc: m.gc, gr: m.gr, module: mi });
      ROWS_TOP.forEach(r => addHole(`${x}${r}`, x, m.gr * rowsPerModule + L[r], top, { col: x, row: r, gc: m.gc, gr: m.gr, lx: c, ly: L[r], module: mi }));
      ROWS_BOT.forEach(r => addHole(`${x}${r}`, x, m.gr * rowsPerModule + L[r], bot, { col: x, row: r, gc: m.gc, gr: m.gr, lx: c, ly: L[r], module: mi }));
    }
  });

  /* Cada placa trae SUS cuatro rieles: el + de la placa 1 y el de la
     placa 2 no se tocan, igual que en la mesa (hace falta un cable). La
     placa 0 conserva el id de siempre (`rail-top+`) y las demás llevan su
     número (`rail-top+@1`): con una sola placa no cambia nada. */
  if (rails) {
    RAIL_DEFS.forEach(d => {
      mods.forEach((m, mi) => {
        const n = addNode(railNodeId(d.id, mi), `Riel ${d.side} ${d.pol === '+' ? '+' : '−'}`, 'rail', { polarity: d.pol, rail: d.id, module: mi, gc: m.gc, gr: m.gr });
        for (let g = 0; 6 * g + 5 <= cols; g++) {
          for (let j = 0; j < 5; j++) {
            const k = g * 5 + j;
            const lx = 1 + k + g;                       // columna local del riel
            const x = bandStart(mi) - 1 + lx;
            addHole(`${mi}-${d.id}:${k + 1}`, x, m.gr * rowsPerModule + L[d.rowKey], n, { rail: d.id, k: k + 1, gc: m.gc, gr: m.gr, lx, ly: L[d.rowKey], module: mi });
          }
        }
      });
    });
  }

  const layout = Object.assign({}, L);
  layout.height = gridRows * rowsPerModule;

  return {
    cols: mods.length * step,
    rails,
    layout,
    holes,
    nodes,
    holeById: id => byId.get(id) || null,
    holeAt: (x, y) => byPos.get(x + ',' + y) || null,
    modules: moduleMeta,
    colsPerModule: cols,
    rowsPerModule,
    gridRows,
    gridCols,
    bandStart,
    moduleOfCol: col => {
      let m = col <= 0 ? 0 : Math.floor((col - 1) / step);
      if (m < 0) m = 0;
      if (m > moduleMeta.length - 1) m = moduleMeta.length - 1;
      return moduleMeta[m];
    }
  };
}
