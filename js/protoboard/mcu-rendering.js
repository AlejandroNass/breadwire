import { X, Y } from './geometry.js';
import { state } from './state.js';
/* Los pines del Arduino, en un solo sitio: los mismos que usa el editor
   del simulador analógico. Antes estaban escritos dos veces. */
import {
  MCU_DIGITAL, MCU_POWER, MCU_ANALOG, MCU_ICSP, MCU_ICSP_L, MCU_ICSP_R,
  MCU_PIN_LABEL, mcuPinLabel
} from '../mcu-pins.js';

export {
  MCU_DIGITAL, MCU_POWER, MCU_ANALOG, MCU_ICSP, MCU_ICSP_L, MCU_ICSP_R,
  MCU_PIN_LABEL, mcuPinLabel
};

/* Arduino externo: placa estilo UNO R3 con TODOS sus terminales
   (digital arriba, power + analog abajo, ICSP 2×3 arriba a la derecha)
   y cables desde los terminales usados hasta sus huecos en la protoboard. */
export function drawMCUAt(mcu, side, posAlong, idx, total, otherAxisCenter, colors, opts) {
  opts = opts || {};
  const pins = mcu.pins || {};
    // undefined → todas las patas conectadas se dibujan.
  // Set → solo se dibuja la pata incluida en el set (modo guía).
  const revealedPins = opts.revealedPins;
  const isRevealed = pn => !revealedPins || revealedPins.has(pn);
  const names = Object.keys(pins);

  const digital = [], power = [], analog = [], icsp = [], other = [];
  names.forEach(n => {
    if (MCU_DIGITAL.indexOf(n) >= 0) digital.push(n);
    else if (MCU_POWER.indexOf(n) >= 0) power.push(n);
    else if (MCU_ANALOG.indexOf(n) >= 0) analog.push(n);
    else if (MCU_ICSP.indexOf(n) >= 0) icsp.push(n);
    else other.push(n);
  });

  const BW = 210, BH = 140;
  let bx, by;
  if (opts.freeX !== undefined && opts.freeY !== undefined) {
    bx = opts.freeX; by = opts.freeY;
  } else {
    const baseSpacing = 190;
    const offset = total > 1 ? (idx - (total - 1) / 2) * baseSpacing : 0;
    if (side === 'left' || side === 'right') { bx = posAlong; by = otherAxisCenter + offset; }
    else { bx = otherAxisCenter + offset; by = posAlong; }
  }

  const isDragging = (state.batDrag && state.batDrag.ref === mcu.ref) ? ' dragging' : '';
  let s = `<g data-battery="${mcu.ref}" data-comp="${mcu.ref}" class="battery-group${isDragging}">`;

  /* Cuerpo de la placa + puerto USB + jack de alimentación + textos */
  s += `<rect class="mcu-board" x="${bx - BW / 2}" y="${by - BH / 2}" width="${BW}" height="${BH}" rx="7"/>`;
  s += `<rect class="mcu-usb" x="${bx - BW / 2 - 4}" y="${by - 16}" width="13" height="28" rx="3"/>`;
  s += `<circle class="mcu-usb" cx="${bx - BW / 2 + 18}" cy="${by + BH / 2 - 18}" r="8"/>`;
  s += `<text class="mcu-lbl" x="${bx}" y="${by + 5}" text-anchor="middle" style="font-size:15px">UNO</text>`;
  s += `<text class="mcu-lbl" x="${bx}" y="${by + 16}" text-anchor="middle" style="font-size:7px">ARDUINO</text>`;
  s += `<text class="mcu-ref" x="${bx + BW / 2 - 10}" y="${by + BH / 2 - 7}" text-anchor="end">${mcu.ref}</text>`;

  /* Header DIGITAL (borde superior): separación uniforme */
  const topY = by - BH / 2;
  const topTermY = topY + 9;
  const topStripX1 = bx - BW / 2 + 6, topStripX2 = bx + BW / 2 - 6;
  s += `<rect class="mcu-header" x="${topStripX1}" y="${topY + 4}" width="${topStripX2 - topStripX1}" height="10" rx="2"/>`;
  const dSpan = (topStripX2 - topStripX1) - 18;
  digital.forEach((name, i) => {
    const tx = digital.length > 1
      ? topStripX1 + 9 + (dSpan * i) / (digital.length - 1)
      : bx;
    const ty = topTermY;
    const hole = pins[name];
    s += `<rect class="mcu-pin" x="${tx - 3.5}" y="${ty - 3.5}" width="7" height="7" rx="1.5"/>`;
    s += `<text class="mcu-pin-lbl" x="${tx}" y="${topY - 4 - (i % 2) * 8}" text-anchor="middle">${mcuPinLabel(name)}</text>`;
    if (hole && isRevealed(name)) {
      s += `<g data-mcu-pin="${name}">${mcuLead(tx, ty, X(hole.x), Y(hole.y), side, colors[hole.net] || '#8899aa', 'up')}</g>`;}
  });

  /* Header POWER + ANALOG IN (borde inferior): una sola fila con
     separación uniforme entre TODOS los terminales */
  const botY = by + BH / 2;
  const botTermY = botY - 9;
  const botStripX1 = bx - BW / 2 + 6, botStripX2 = bx + BW / 2 - 6;
  s += `<rect class="mcu-header" x="${botStripX1}" y="${botY - 14}" width="${botStripX2 - botStripX1}" height="10" rx="2"/>`;
  const bottomPins = power.concat(analog);
  const bSpan = (botStripX2 - botStripX1) - 18;
  bottomPins.forEach((name, i) => {
    const tx = bottomPins.length > 1
      ? botStripX1 + 9 + (bSpan * i) / (bottomPins.length - 1)
      : bx;
    const ty = botTermY;
    const hole = pins[name];
    s += `<rect class="mcu-pin" x="${tx - 3.5}" y="${ty - 3.5}" width="7" height="7" rx="1.5"/>`;
    s += `<text class="mcu-pin-lbl" x="${tx}" y="${botY + 12 + (i % 2) * 8}" text-anchor="middle">${mcuPinLabel(name)}</text>`;
    if (hole && isRevealed(name)) {
      s += `<g data-mcu-pin="${name}">${mcuLead(tx, ty, X(hole.x), Y(hole.y), side, colors[hole.net] || '#8899aa', 'down')}</g>`;}
  });

  /* ICSP 2×3 (arriba a la derecha, separado de la fila DIGITAL).
     Cada columna tiene su etiqueta a su lado: MISO/SCK/RST a la
     izquierda y VCC/MOSI/GND a la derecha. */
  if (icsp.length) {
    const icx1 = bx + BW / 2 - 62, icx2 = bx + BW / 2 - 42;
    const icy0 = topY + 34;
    const icRowGap = 12;
    s += `<rect class="mcu-header" x="${icx1 - 8}" y="${icy0 - 8}" width="${icx2 - icx1 + 16}" height="${icRowGap * 2 + 16}" rx="2"/>`;
    const icspOrder = ['ICSP-MISO', 'ICSP-VCC', 'ICSP-SCK', 'ICSP-MOSI', 'ICSP-RESET', 'ICSP-GND'];
    icspOrder.forEach((name, i) => {
      if (pins[name] === undefined) return;
      const col = i % 2, row = Math.floor(i / 2);
      const tx = col === 0 ? icx1 : icx2;
      const ty = icy0 + row * icRowGap;
      const hole = pins[name];
      s += `<rect class="mcu-pin" x="${tx - 3}" y="${ty - 3}" width="6" height="6" rx="1"/>`;
      s += `<text class="mcu-pin-lbl" x="${col === 0 ? icx1 - 7 : icx2 + 7}" y="${ty + 3}" text-anchor="${col === 0 ? 'end' : 'start'}" style="font-size:5.5px">${mcuPinLabel(name)}</text>`;
      if (hole && isRevealed(name)) {
        s += `<g data-mcu-pin="${name}">${mcuLead(tx, ty, X(hole.x), Y(hole.y), side, colors[hole.net] || '#8899aa', col === 0 ? 'left' : 'right')}</g>`;}
    });
  }

  /* Terminales no estándar (netlists viejos): columna hacia la protoboard */
  const dirX = side === 'right' ? -1 : 1;
  other.forEach((name, i) => {
    const tx = bx + dirX * (BW / 2 + 10);
    const ty = by + (i - (other.length - 1) / 2) * 14;
    const hole = pins[name];
    s += `<rect class="mcu-pin" x="${tx - 3}" y="${ty - 3}" width="6" height="6" rx="1"/>`;
    s += `<text class="mcu-pin-lbl" x="${dirX > 0 ? tx - 6 : tx + 6}" y="${ty + 3}" text-anchor="${dirX > 0 ? 'end' : 'start'}">${mcuPinLabel(name)}</text>`;
    if (hole && isRevealed(name)) {
      s += `<g data-mcu-pin="${name}">${mcuLead(tx, ty, X(hole.x), Y(hole.y), side, colors[hole.net] || '#8899aa')}</g>`;}
  });

  s += `</g>`;
  return s;
}

export function mcuLead(tx, ty, hx, hy, side, col, leave) {
  const dist = Math.hypot(hx - tx, hy - ty);
  const b = Math.max(30, dist * 0.45);
  let vx, vy;
  if (leave === 'up' || leave === 'down') {
    /* Sale perpendicular al header (arriba/abajo) y se curva hacia la
       protoboard sin pasar por encima del terminal vecino. */
    const perp = leave === 'up' ? -0.6 : 0.6;
    if (side === 'right') { vx = -1; vy = perp; }
    else if (side === 'top') { vx = 0; vy = 1; }
    else if (side === 'bottom') { vx = 0; vy = -1; }
    else { vx = 1; vy = perp; }
  } else if (leave === 'left' || leave === 'right') {
    vx = leave === 'left' ? -1 : 1;
    vy = 0;
  } else {
    if (side === 'right') { vx = -1; vy = 0; }
    else if (side === 'top') { vx = 0; vy = 1; }
    else if (side === 'bottom') { vx = 0; vy = -1; }
    else { vx = 1; vy = 0; }
  }
  const len = Math.hypot(vx, vy);
  vx /= len; vy /= len;
  const c1x = tx + vx * b, c1y = ty + vy * b;
  return `<path class="wire-lead" style="stroke:${col}" d="M${tx},${ty} C${c1x},${c1y} ${hx},${hy} ${hx},${hy}"/><circle class="jumper-dot" cx="${hx}" cy="${hy}" r="4.2" fill="${col}"/>`;
}

export function sideFromPosition(x, y, boardLeft, boardRight, boardTop, boardBottom) {
  const dl = x - boardLeft;
  const dr = boardRight - x;
  const dt = y - boardTop;
  const db = boardBottom - y;
  const min = Math.min(dl, dr, dt, db);
  if (min === dl) return 'left';
  if (min === dr) return 'right';
  if (min === dt) return 'top';
  return 'bottom';
}
