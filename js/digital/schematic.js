/* ============================================================
   Electrónica digital · esquemático de compuertas
   ------------------------------------------------------------
   Dibuja el netlist como un diagrama lógico de libro: entradas a la
   izquierda, compuertas por NIVELES (cada columna es una etapa de
   propagación) y la salida a la derecha.

   Los símbolos son los IEEE distintivos, que son los de Floyd y
   Tocci:
     · AND/NAND — cuerpo en «D» (recto atrás, semicírculo delante)
     · OR/NOR   — cuerpo curvo con punta
     · XOR/XNOR — el mismo curvo con un arco extra a la entrada
     · NOT      — triángulo con burbuja
   La burbuja de salida marca la negación (NAND, NOR, XNOR, NOT).

   El dibujo se rehace entero en cada cambio: con las compuertas de
   una práctica (decenas) es instantáneo.
   ============================================================ */

import { GATES, gateLabel, gateHasBubble } from './gates.js';
import { t } from '../i18n.js';

const W = 62;              /* ancho del cuerpo */
const PIN = 26;            /* largo de las patas */
const GAP_X = 74;          /* hueco entre columnas */
const GAP_Y = 34;          /* hueco vertical entre compuertas */
const PAD = 46;

/* ---------- geometría ---------- */
function gateHeight(nIns) {
  return Math.max(40, 22 + nIns * 16);
}

function inPin(g, i, x, y, h) {
  const n = g.ins.length;
  const step = 16;
  return { x: x - PIN, y: y + (i - (n - 1) / 2) * step };
}

/* Cuerpo del símbolo. `bubble` añade el círculo de salida. */
function bodyPath(type, x, y, h) {
  const top = y - h / 2;
  const bot = y + h / 2;
  const mid = y;

  if (type === 'not') {
    /* Triángulo. */
    return `M${x} ${top} L${x + W - 8} ${mid} L${x} ${bot} Z`;
  }

  const bulge = h / 2;
  const nose = x + W - 10;

  if (type === 'and' || type === 'nand') {
    /* Recto por detrás, semicírculo por delante. */
    return `M${x} ${top} H${nose - bulge} A${bulge} ${bulge} 0 0 1 ${nose - bulge} ${bot} H${x} Z`;
  }

  /* OR / NOR / XOR / XNOR: dos curvas. */
  const back = x + 10;
  return `M${back} ${top} Q${x + W * 0.52} ${mid} ${back} ${bot} ` +
         `Q${x + W * 0.66} ${mid + bulge * 0.55} ${nose} ${mid} ` +
         `Q${x + W * 0.66} ${mid - bulge * 0.55} ${back} ${top} Z`;
}

function drawGate(g, x, y, value) {
  const n = g.ins.length;
  const h = gateHeight(n);
  const neg = gateHasBubble(g.type);
  const body = bodyPath(g.type, x, y, h);
  const outX = g.type === 'not' ? x + W - 8 : x + W - 10;
  const bubbleX = outX + 5;

  let extra = '';
  if (g.type === 'xor' || g.type === 'xnor') {
    /* Arco extra de la entrada: lo que distingue XOR de OR. */
    extra = `<path class="dg-xarc" d="M${x - 7} ${y - h / 2} Q${x + 3} ${y} ${x - 7} ${y + h / 2}"/>`;
  }

  const pins = g.ins.map((net, i) => {
    const p = inPin(g, i, x, y, h);
    return `<path class="dg-wire" d="M${p.x} ${p.y} H${x + 4}" data-net="${net}"/>`;
  }).join('');

  const outY = y;
  const outLen = neg ? 9 : 0;

  return `<g class="dg-gate" data-id="${g.id}" data-type="${g.type}" data-out="${g.out}">
    <path class="dg-body${value ? ' on' : ''}" d="${body}"/>
    ${extra}
    ${neg ? `<circle class="dg-bubble" cx="${bubbleX}" cy="${outY}" r="5"/>` : ''}
    ${pins}
    <path class="dg-wire" d="M${bubbleX + (neg ? 5 : 0)} ${outY} H${x + W + PIN - 8}" data-net="${g.out}"/>
    <text class="dg-tag" x="${x + 10}" y="${y + h / 2 + 13}">${gateLabel(g.type, n)}</text>
  </g>`;
}

/* ---------- colocación ---------- */
export function layoutSchematic(nl) {
  const byNet = new Map(nl.gates.map(g => [g.out, g]));
  const level = new Map();

  function levelOf(g, seen) {
    if (level.has(g.id)) return level.get(g.id);
    if (seen.has(g.id)) return 0;             /* realimentación */
    seen.add(g.id);
    let l = 0;
    for (const net of g.ins) {
      const src = byNet.get(net);
      if (src) l = Math.max(l, levelOf(src, seen) + 1);
    }
    seen.delete(g.id);
    level.set(g.id, l);
    return l;
  }

  for (const g of nl.gates) levelOf(g, new Set());

  const cols = [];
  for (const g of nl.gates) {
    const l = level.get(g.id);
    (cols[l] = cols[l] || []).push(g);
  }

  /* Baricentro: dentro de cada nivel se ordena por la altura media de
     sus predecesoras, que es lo que descruza el dibujo. */
  const yOf = new Map();
  cols.forEach((list, li) => {
    if (li > 0) {
      list.sort((a, b) => bary(a, yOf, byNet) - bary(b, yOf, byNet));
    }
    list.forEach((g, i) => yOf.set(g.id, i));
  });

  const maxRows = Math.max(1, ...cols.map(c => c.length));
  const rowH = 78;
  const height = PAD * 2 + Math.max(maxRows * rowH, 150);
  const width = PAD * 2 + 120 + Math.max(1, cols.length) * (W + PIN + GAP_X);

  const pos = new Map();
  cols.forEach((list, li) => {
    const total = list.length;
    list.forEach((g, i) => {
      const cy = height / 2 + (i - (total - 1) / 2) * rowH;
      pos.set(g.id, { x: PAD + 120 + li * (W + PIN + GAP_X), y: cy });
    });
  });

  return { cols, pos, width, height, level, yOf };
}

function bary(g, yOf, byNet) {
  let s = 0, n = 0;
  for (const net of g.ins) {
    const src = byNet.get(net);
    if (src && yOf.has(src.id)) { s += yOf.get(src.id); n++; }
  }
  return n ? s / n : 0;
}

/* ---------- dibujo completo ---------- */
export function renderSchematic(svg, nl, values, opts = {}) {
  const lay = layoutSchematic(nl);
  const val = net => (values && values.get(net) ? 1 : 0);
  const byNet = new Map(nl.gates.map(g => [g.out, g]));

  const outNet = nl.outputs.length ? nl.outputs[0].net : null;
  const outVal = outNet ? val(outNet) : 0;

  /* --- cables --- */
  let wires = '';
  for (const g of nl.gates) {
    const p = lay.pos.get(g.id);
    g.ins.forEach((net, i) => {
      const src = byNet.get(net);
      let sx, sy;
      if (src) {
        const sp = lay.pos.get(src.id);
        sx = sp.x + W + PIN - 8;
        sy = sp.y;
      } else {
        /* Entrada primaria. */
        const idx = nl.inputs.findIndex(x => x.net === net);
        sx = PAD + 100;
        sy = inputY(nl, lay, idx);
      }
      const d = lay.pos.get(g.id);
      const dy = d.y + (i - (g.ins.length - 1) / 2) * 16;
      wires += wirePath(sx, sy, p.x - PIN + 4, dy, val(net));
    });
  }

  /* --- entradas --- */
  let ins = '';
  nl.inputs.forEach((inp, i) => {
    const y = inputY(nl, lay, i);
    const on = val(inp.net);
    ins += `<g class="dg-in" data-var="${inp.name}">
      <rect class="dg-inbox${on ? ' on' : ''}" x="${PAD}" y="${y - 15}" width="34" height="30" rx="7"/>
      <text class="dg-intxt" x="${PAD + 17}" y="${y + 5}">${on ? '1' : '0'}</text>
      <text class="dg-name" x="${PAD + 42}" y="${y + 5}">${inp.name}</text>
      <path class="dg-wire${on ? ' on' : ''}" d="M${PAD + 52} ${y} H${PAD + 100}"/>
    </g>`;
  });

  /* --- salida --- */
  let out = '';
  if (outNet) {
    const src = byNet.get(outNet);
    const sp = src ? lay.pos.get(src.id) : null;
    const y = sp ? sp.y : lay.height / 2;
    const x0 = sp ? sp.x + W + PIN - 8 : lay.width - PAD - 40;
    out = `<g class="dg-out">
      <path class="dg-wire${outVal ? ' on' : ''}" d="M${x0} ${y} H${lay.width - PAD - 44}"/>
      <circle class="dg-lamp${outVal ? ' on' : ''}" cx="${lay.width - PAD - 30}" cy="${y}" r="13"/>
      <text class="dg-outtxt" x="${lay.width - PAD - 30}" y="${y + 5}">${outVal ? '1' : '0'}</text>
      <text class="dg-name" x="${lay.width - PAD - 30}" y="${y + 32}">Y</text>
    </g>`;
  }

  /* --- compuertas --- */
  let gates = '';
  for (const g of nl.gates) {
    const p = lay.pos.get(g.id);
    gates += drawGate(g, p.x, p.y, val(g.out));
  }

  svg.setAttribute('viewBox', `0 0 ${lay.width} ${lay.height}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.innerHTML = `
    <rect class="dg-sheet" x="0" y="0" width="${lay.width}" height="${lay.height}"/>
    <g class="dg-wires">${wires}</g>
    <g class="dg-gates">${gates}</g>
    <g class="dg-ios">${ins}${out}</g>`;

  return lay;
}

function inputY(nl, lay, idx) {
  const n = Math.max(nl.inputs.length, 1);
  const span = Math.min(lay.height - PAD * 2, 260);
  const top = lay.height / 2 - span / 2;
  return n === 1 ? lay.height / 2 : top + (span / (n - 1)) * idx;
}

/* Codo ortogonal con un pequeño desplazamiento por cable para que dos
   conexiones que van al mismo sitio no se monten. */
function wirePath(x0, y0, x1, y1, on) {
  const cls = 'dg-wire' + (on ? ' on' : '');
  if (Math.abs(y0 - y1) < 1) return `<path class="${cls}" d="M${x0} ${y0} H${x1}"/>`;
  const mx = x0 + Math.max(14, (x1 - x0) * 0.45);
  return `<path class="${cls}" d="M${x0} ${y0} H${mx} V${y1} H${x1}"/>`;
}

/* Caja del esquemático (para encuadrar / exportar). */
export function schematicSize(nl) {
  const lay = layoutSchematic(nl);
  return { w: lay.width, h: lay.height };
}

export { GATES };
