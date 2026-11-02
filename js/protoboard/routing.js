import { cajaDibujada } from '../parts/packages.js';
import { DIP_TYPES, P, ROWS_BOTTOM_HALF, TRANS_TYPES, WIRE_CLEARANCE, isExternalType, isSourceType } from './config.js';
import { X, Y } from './geometry.js';
import { state } from './state.js';

export const OFFSET_CYCLE = [0, -10, 10, -20, 20];

/* ---------- El desplazamiento de los rótulos, sin pisar al vecino ----------
   El desplazamiento vertical (`_offY`) existe para que no se apilen los
   rótulos de las piezas de una misma fila. Pero desplaza el **cuerpo**, y el
   reparto del traductor no lo conoce: deja dos piezas con el sitio justo y
   este desplazamiento mete una dentro de la otra. Medido en `phaseMeter`
   (V8.14): cuatro solapes, y los cuatro desaparecían con `_offY = 0`.

   Ahora se prueba el ciclo en orden —primero el que le toca por turno, para
   no perder la separación de rótulos— y se toma el primero que deja el
   cuerpo fuera de los demás. Lo que aún se pise se queda en 0, que es la
   posición que el reparto ya aprobó: ahí no se pisa nada.

   La caja es la del **cuerpo que se dibuja**, no la de `componentBBoxes`:
   aquélla es la caja de holgura de los cables y en el interruptor mide un
   tercio del cuerpo, así que decidir con ella dejaba pasar justo los casos
   que había que evitar. Las medidas salen de `cajaDibujada`, la misma tabla
   que usa el montaje; aquí sólo se pone el centro entre las patas. */
function cajaDibujadaDe(c, offY) {
  const caja = cajaDibujada(c.type, P);
  if (!caja) return null;                       /* se dibuja por su huella */
  const hs = Object.keys(c.pins || {}).map(k => c.pins[k]).filter(Boolean);
  if (hs.length < 2) return null;
  const xs = hs.map(h => X(h.x)), ys = hs.map(h => Y(h.y));
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const my = (Math.min(...ys) + Math.max(...ys)) / 2 + offY;
  const vertical = c.orientation === 'vertical-to-rail';
  const w = vertical ? caja.h : caja.w;
  const h = vertical ? caja.w : caja.h;
  return { x1: mx - w / 2, x2: mx + w / 2, y1: my - h / 2, y2: my + h / 2 };
}

export function assignOffsets(placements) {
  placements.forEach(pl => { pl._offY = 0; });
  const cajas = new Map();
  placements.forEach(pl => {
    const c = cajaDibujadaDe(pl, 0);
    if (c) cajas.set(pl.ref, c);
  });
  const puestas = [];
  const pisa = (c, o) => c.x1 < o.x2 && c.x2 > o.x1 && c.y1 < o.y2 && c.y2 > o.y1;
  const seen = {};
  placements.forEach(pl => {
    if (isSourceType(pl.type) || isExternalType(pl.type)) { pl._offY = 0; return; }
    if (TRANS_TYPES.indexOf(pl.type) >= 0) { pl._offY = 0; return; }
    if (pl.orientation === 'vertical-to-rail') { pl._offY = 0; return; }
    let key;
    if (['resistor', 'potentiometer', 'capacitor', 'capacitor_el', 'inductor', 'fuse', 'thermistor', 'photodiode', 'ldr', 'motor', 'buzzer'].indexOf(pl.type) >= 0) key = 'row:' + pl.row;
    else if (pl.type === 'pushbutton' || DIP_TYPES.indexOf(pl.type) >= 0) key = 'trench:' + pl._minCol;
    else if (pl.type === 'led' || pl.type === 'diode' || pl.type === 'zener') key = 'col:' + pl.col;
    else key = 'misc';
    const n = seen[key] || 0;
    seen[key] = n + 1;
    const base = cajas.get(pl.ref);
    if (!base) { pl._offY = 0; return; }        /* sin cuerpo que mover */
    let elegido = 0;
    for (let k = 0; k < OFFSET_CYCLE.length; k++) {
      const off = OFFSET_CYCLE[(n + k) % OFFSET_CYCLE.length];
      const caja = { x1: base.x1, x2: base.x2, y1: base.y1 + off, y2: base.y2 + off };
      if (!puestas.some(o => pisa(caja, o))) { elegido = off; break; }
    }
    pl._offY = elegido;
    puestas.push({ x1: base.x1, x2: base.x2, y1: base.y1 + elegido, y2: base.y2 + elegido });
  });
  /* Lo que aún se pise, a su sitio. A cero no se pisa nada, así que el que
     cede es el que se había movido; se repite porque devolver una pieza a
     cero puede dejarla debajo de otra que también se movió. Termina: cada
     vuelta deja una pieza menos desplazada, y con todas a cero no hay
     solapes (es lo que el reparto aprobó). */
  for (let vuelta = 0; vuelta < 8; vuelta++) {
    let cambios = false;
    placements.forEach(a => {
      if (!a._offY) return;
      const ca = cajas.get(a.ref); if (!ca) return;
      const cajaA = { x1: ca.x1, x2: ca.x2, y1: ca.y1 + a._offY, y2: ca.y2 + a._offY };
      const choca = placements.some(b => {
        if (b === a) return false;
        const cb = cajas.get(b.ref); if (!cb) return false;
        const off = b._offY || 0;
        return pisa(cajaA, { x1: cb.x1, x2: cb.x2, y1: cb.y1 + off, y2: cb.y2 + off });
      });
      if (choca) { a._offY = 0; cambios = true; }
    });
    if (!cambios) break;
  }
}

export function segClear(x1, y1, x2, y2) {
  const loX = Math.min(x1, x2), hiX = Math.max(x1, x2);
  const loY = Math.min(y1, y2), hiY = Math.max(y1, y2);
  for (const b of state.leadBoxes) {
    if (hiX >= b.x1 && loX <= b.x2 && hiY >= b.y1 && loY <= b.y2) return false;
  }
  return true;
}

export function polyPath(pts) {
  return `<path class="pin-lead" d="${pts.map((p, i) => (i ? 'L' : 'M') + p.x + ',' + p.y).join(' ')}"/>`;
}

export function polyClear(pts) {
  for (let i = 1; i < pts.length; i++) if (!segClear(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y)) return false;
  return true;
}

export function bentPin(x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const r = Math.min(7, Math.abs(dy) / 2, Math.abs(dx) / 2);
  const dirY = dy > 0 ? 1 : -1;
  const dirX = dx > 0 ? 1 : -1;
  const elbowY = y2 - r * dirY;
  const elbowX = x1 + r * dirX;
  const curved = `<path class="pin-lead" d="M${x1},${y1} L${x1},${elbowY} Q${x1},${y2} ${elbowX},${y2} L${x2},${y2}"/>`;

  if (state.leadBoxes.length) {
    /* 1) forma curva original, si no choca con otros componentes */
    const approx = [{ x: x1, y: y1 }, { x: x1, y: elbowY }, { x: elbowX, y: y2 }, { x: x2, y: y2 }];
    if (polyClear(approx)) return curved;

    /* 2) candidatos en L y en Z esquivando cajas */
    const cands = [];
    if (Math.abs(dy) > 1.5 && Math.abs(dx) > 1.5) {
      cands.push([{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }]);
      cands.push([{ x: x1, y: y1 }, { x: x1, y: y2 }, { x: x2, y: y2 }]);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      cands.push([{ x: x1, y: y1 }, { x: x1, y: my }, { x: x2, y: my }, { x: x2, y: y2 }]);
      cands.push([{ x: x1, y: y1 }, { x: mx, y: y1 }, { x: mx, y: y2 }, { x: x2, y: y2 }]);
    } else if (Math.abs(dy) >= Math.abs(dx)) {
      const mid = (y1 + y2) / 2;
      for (const off of [10, -10, 20, -20]) {
        cands.push([
          { x: x1, y: y1 }, { x: x1 + off, y: y1 }, { x: x1 + off, y: mid },
          { x: x2 + off, y: mid }, { x: x2 + off, y: y2 }, { x: x2, y: y2 }
        ]);
      }
    } else {
      const mid = (x1 + x2) / 2;
      for (const off of [10, -10, 20, -20]) {
        cands.push([
          { x: x1, y: y1 }, { x: x1, y: y1 + off }, { x: mid, y: y1 + off },
          { x: mid, y: y2 + off }, { x: x2, y: y2 + off }, { x: x2, y: y2 }
        ]);
      }
    }
    for (const pts of cands) if (polyClear(pts)) return polyPath(pts);
  }
  return curved;
}

export function componentBBoxes(placements) {
  const boxes = [];
  placements.forEach(c => {
    if (isSourceType(c.type) || isExternalType(c.type)) return;
    const push = box => { box.ref = c.ref; boxes.push(box); };
    const offY = c._offY || 0;
    const pKeys = Object.keys(c.pins);
    const pinHoles = pKeys.map(k => c.pins[k]).filter(Boolean);
    if (pinHoles.length < 2) return;
    if (c.type === 'resistor' || c.type === 'potentiometer') {
      const xs = pinHoles.map(h => X(h.x));
      const ys = pinHoles.map(h => Y(h.y));
      const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const my = (Math.min(...ys) + Math.max(...ys)) / 2;
      /* La caja es la del cuerpo que se dibuja, no una copia aparte: si el
         dibujo crece y esto no, los cables pasan por dentro de la pieza. */
      const caja = cajaDibujada(c.type, P);
      const vertical = c.orientation === 'vertical-to-rail';
      const bodyW = caja ? (vertical ? caja.h : caja.w) : 20;
      const bodyH = caja ? (vertical ? caja.w : caja.h) : 11;
      const cy = my + offY;
      push({ x1: mx - bodyW / 2 - 2, x2: mx + bodyW / 2 + 2, y1: cy - bodyH / 2 - 2, y2: cy + bodyH / 2 + 2 });
    } else if (c.type === 'switch') {
      const xs = pinHoles.map(h => X(h.x));
      const ys = pinHoles.map(h => Y(h.y));
      const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const my = (Math.min(...ys) + Math.max(...ys)) / 2 + offY;
      push({ x1: mx - 14, x2: mx + 14, y1: my - 10, y2: my + 10 });
    } else if (['capacitor', 'capacitor_el', 'inductor', 'fuse', 'thermistor', 'photodiode', 'ldr', 'buzzer', 'motor'].indexOf(c.type) >= 0) {
      const xs = pinHoles.map(h => X(h.x));
      const ys = pinHoles.map(h => Y(h.y));
      const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const my = (Math.min(...ys) + Math.max(...ys)) / 2;
      const cy = my + offY;
      const caja = cajaDibujada(c.type, P);
      const sizes = { capacitor_el: [20, 16], inductor: [28, 13], buzzer: [22, 22], motor: [36, 20] };
      const s = caja ? [caja.w, caja.h] : (sizes[c.type] || [26, 13]);
      push({ x1: mx - s[0] / 2 - 2, x2: mx + s[0] / 2 + 2, y1: cy - s[1] / 2 - 2, y2: cy + s[1] / 2 + 2 });
    } else if (c.type === 'led') {
      const x1 = X(pinHoles[0].x), y1 = Y(pinHoles[0].y);
      const x2 = X(pinHoles[1].x), y2 = Y(pinHoles[1].y);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const cy = my + offY;
      const r = cajaDibujada('led', P).w / 2;
      push({ x1: mx - r - 2, x2: mx + r + 2, y1: cy - r - 2, y2: cy + r + 2 });
    } else if (c.type === 'diode' || c.type === 'zener') {
      const hA = c.pins['A'] || pinHoles[0], hK = c.pins['K'] || pinHoles[1];
      const xA = X(hA.x), yA = Y(hA.y);
      const xK = X(hK.x), yK = Y(hK.y);
      const isVertical = Math.abs(yK - yA) > Math.abs(xK - xA);
      const isARail = !!hA.rail, isKRail = !!hK.rail;
      const isKDown = yK > yA;

      if (isVertical) {
        const bodyW = 16, bodyH = 30;
        const bodyCX = (xA + xK) / 2;
        const MIN_LEAD = 1.5 * P;
        const GAP = 6;
        let bodyCY;
        const spanY = Math.abs(yK - yA);
        if (spanY > 2.5 * P) {
          if (isARail && !isKRail) {
            const desired = isKDown ? yK - bodyH/2 - GAP : yK + bodyH/2 + GAP;
            bodyCY = isKDown
              ? Math.max(desired, yA + MIN_LEAD + bodyH/2)
              : Math.min(desired, yA - MIN_LEAD - bodyH/2);
          } else if (isKRail && !isARail) {
            const desired = isKDown ? yA - bodyH/2 - GAP : yA + bodyH/2 + GAP;
            bodyCY = isKDown
              ? Math.min(desired, yK - MIN_LEAD - bodyH/2)
              : Math.max(desired, yK + MIN_LEAD + bodyH/2);
          } else {
            bodyCY = (yA + yK) / 2 + offY;
          }
        } else {
          bodyCY = (yA + yK) / 2 + offY;
        }
        push({ x1: bodyCX - bodyW / 2 - 2, x2: bodyCX + bodyW / 2 + 2, y1: bodyCY - bodyH / 2 - 2, y2: bodyCY + bodyH / 2 + 2 });
      } else {
        const bodyW = 30, bodyH = 16;
        const bodyCX = (xA + xK) / 2;
        const bodyCY = (yA + yK) / 2 + offY;
        push({ x1: bodyCX - bodyW / 2 - 2, x2: bodyCX + bodyW / 2 + 2, y1: bodyCY - bodyH / 2 - 2, y2: bodyCY + bodyH / 2 + 2 });
      }
    } else if (c.type === 'pushbutton') {
      const hByPin = {};
      pKeys.forEach(k => { hByPin[k] = c.pins[k]; });
      const h1a = hByPin['1a'], h1b = hByPin['1b'], h2a = hByPin['2a'], h2b = hByPin['2b'];
      if (!h1a || !h1b || !h2a || !h2b) return;
      const xs = [h1a, h1b, h2a, h2b].map(h => X(h.x));
      const ys = [h1a, h1b, h2a, h2b].map(h => Y(h.y));
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2 + offY;
      const bodyW = (Math.max(...xs) - Math.min(...xs)) / 2 - 2;
      const bodyH = (Math.max(...ys) - Math.min(...ys)) / 2 - 2;
      push({ x1: cx - bodyW - 2, x2: cx + bodyW + 2, y1: cy - bodyH - 2, y2: cy + bodyH + 2 });
    } else if (TRANS_TYPES.indexOf(c.type) >= 0) {
      const tHoles = Object.values(c.pins).filter(h => h && h.row);
      if (tHoles.length < 3) return;
      const xs = tHoles.map(h => X(h.x));
      const pinRow = tHoles[0].row;
      const pinY = Y(tHoles[0].y);
      const isBottomHalf = ROWS_BOTTOM_HALF.indexOf(pinRow) >= 0;
      const dir = isBottomHalf ? 1 : -1;
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const bodyW = Math.max(Math.abs(maxX - minX) + 16, 50);
      const isTO220 = c.package === 'TO-220';
      const bodyH = isTO220 ? 32 : 22;
      const tabH = isTO220 ? 12 : 0;
      const gap = 8;
      const near = dir === -1 ? pinY - gap : pinY + gap;
      const far = dir === -1 ? near - bodyH - tabH : near + bodyH + tabH;
      push({
        x1: (minX + maxX) / 2 - bodyW / 2 - 2,
        x2: (minX + maxX) / 2 + bodyW / 2 + 2,
        y1: Math.min(near, far) - 2,
        y2: Math.max(near, far) + 2
      });
    } else if (DIP_TYPES.indexOf(c.type) >= 0) {
      const xs = pinHoles.map(h => X(h.x));
      const ys = pinHoles.map(h => Y(h.y));
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      const bodyW = Math.max((maxX - minX) - 4, 14);
      const bodyH = Math.max((maxY - minY) - 4, 10);
      push({ x1: cx - bodyW / 2 - 2, x2: cx + bodyW / 2 + 2, y1: cy - bodyH / 2 - 2, y2: cy + bodyH / 2 + 2 });
    }
  });
  return boxes;
}

export function segmentCrossesH(x1, x2, y, boxes) {
  const lo = Math.min(x1, x2), hi = Math.max(x1, x2);
  for (const b of boxes) if (y >= b.y1 && y <= b.y2 && hi >= b.x1 && lo <= b.x2) return true;
  return false;
}

export function segmentCrossesV(x, y1, y2, boxes) {
  const lo = Math.min(y1, y2), hi = Math.max(y1, y2);
  for (const b of boxes) if (x >= b.x1 && x <= b.x2 && hi >= b.y1 && lo <= b.y2) return true;
  return false;
}

export function jumperGeometry(j) {
  const ha = j.a.hole, hb = j.b.hole;
  if (!ha || !hb) return null;
  const x1 = X(ha.x), y1 = Y(ha.y), x2 = X(hb.x), y2 = Y(hb.y);
  const dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1);
  return { x1, y1, x2, y2, dx, dy, vertical: dy > dx * 1.4 && dy > P };
}

export function pickDirection(y1, y2) {
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  const topLimit = Y(-1.5);
  const botLimit = Y(state.board.layout.height + 0.5);
  const distUp = minY - topLimit;
  const distDown = botLimit - maxY;
  if (state.jumperDir === 'up')   return distUp   > 20 ? 'up'   : 'down';
  if (state.jumperDir === 'down') return distDown > 20 ? 'down' : 'up';
  return distDown < distUp ? 'down' : 'up';
}

export function pickSide(x1, x2, boardWidthPx) {
  const mx = (x1 + x2) / 2;
  return (boardWidthPx - mx) > mx ? 1 : -1;
}

export function jumperLaneBox(kind, coord, span, margin) {
  if (kind === 'h') {
    return { x1: Math.min(span[0], span[1]), x2: Math.max(span[0], span[1]), y1: coord - margin, y2: coord + margin };
  }
  return { x1: coord - margin, x2: coord + margin, y1: Math.min(span[0], span[1]), y2: Math.max(span[0], span[1]) };
}

export function assignJumpRouting(geoms, componentBoxes, baseOffset, laneGap) {
  const result = new Map();
  const placedLanes = [];
  const boardWidthPx = X(state.board.cols + 1);

  geoms.forEach((g, i) => {
    if (!g) return;
    if (g.vertical) {
      const mx = (g.x1 + g.x2) / 2;
      const side = pickSide(g.x1, g.x2, boardWidthPx);
      const y1 = Math.min(g.y1, g.y2), y2 = Math.max(g.y1, g.y2);

      // Corredor vertical (entre columnas) más cercano a mx en la dirección `side`.
      // Los corredores viven en X(k + 0.5); las columnas en X(k).
      const baseCol = (mx - state.OX) / P;
      const baseColIsCorridor = Number.isInteger(baseCol - 0.5);
      let corridorCol = side > 0
        ? (baseColIsCorridor ? baseCol + 1 : Math.floor(baseCol) + 0.5)
        : (baseColIsCorridor ? baseCol - 1 : Math.ceil(baseCol) - 0.5);

      let vertexX = X(corridorCol);
      let guard = 0;
      while (guard < 100) {
        if (!segmentCrossesV(vertexX, y1, y2, componentBoxes) &&
            !segmentCrossesV(vertexX, y1, y2, placedLanes)) break;
        corridorCol += side;                  // siguiente corredor (nunca sobre huecos)
        vertexX = X(corridorCol);
        guard++;
      }
      result.set(i, { kind: 'v', side, xRoute: vertexX });
      placedLanes.push(jumperLaneBox('v', vertexX, [y1, y2], WIRE_CLEARANCE));
    } else {
      const dir = pickDirection(g.y1, g.y2);
      const x1 = Math.min(g.x1, g.x2), x2 = Math.max(g.x1, g.x2);
      const loY = Math.min(g.y1, g.y2), hiY = Math.max(g.y1, g.y2);
      let offset = baseOffset, guard = 0;
      while (guard < 100) {
        const y = dir === 'up' ? loY - offset : hiY + offset;
        if (!segmentCrossesH(x1, x2, y, componentBoxes) && !segmentCrossesH(x1, x2, y, placedLanes)) break;
        offset += laneGap; guard++;
      }
      result.set(i, { kind: 'h', dir, offset });
      placedLanes.push(jumperLaneBox('h', dir === 'up' ? loY - offset : hiY + offset, [x1, x2], WIRE_CLEARANCE));
    }
  });
  return result;
}
