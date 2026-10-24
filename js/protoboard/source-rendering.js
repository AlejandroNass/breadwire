import { isSourceType } from './config.js';
import { X, Y } from './geometry.js';
import { state } from './state.js';

export function drawBatteryAt(bat, side, posAlong, idx, total, otherAxisCenter, colors, opts) {
  if (isSourceType(bat.type) && bat.type !== 'battery') {
    return drawPowerSupply(bat, side, posAlong, idx, total, otherAxisCenter, colors, opts);
  }
  opts = opts || {};
  const hPos = bat.pins['+'], hNeg = bat.pins['-'];
  if (!hPos && !hNeg) return '';

  const BW = 48, BH = 62;
  const CAP_T = 7;
  const TERM_R = 6;
  const TERM_OFF = 13;

  let bx, by;
  if (opts.freeX !== undefined && opts.freeY !== undefined) {
    bx = opts.freeX; by = opts.freeY;
  } else {
    const baseSpacing = (side === 'left' || side === 'right') ? 92 : 104;
    const offset = total > 1 ? (idx - (total - 1) / 2) * baseSpacing : 0;
    if (side === 'left' || side === 'right') { bx = posAlong; by = otherAxisCenter + offset; }
    else { bx = otherAxisCenter + offset; by = posAlong; }
  }

  let capX, capY, capW, capH;
  let tPosX, tPosY, tNegX, tNegY;
  let dirX = 0, dirY = 0;
  if (side === 'left') {
    capX = bx + BW / 2 - CAP_T; capY = by - BH / 2;
    capW = CAP_T; capH = BH;
    tPosX = bx + BW / 2 - CAP_T / 2; tPosY = by - TERM_OFF;
    tNegX = bx + BW / 2 - CAP_T / 2; tNegY = by + TERM_OFF;
    dirX = 1; dirY = 0;
  } else if (side === 'right') {
    capX = bx - BW / 2; capY = by - BH / 2;
    capW = CAP_T; capH = BH;
    tPosX = bx - BW / 2 + CAP_T / 2; tPosY = by - TERM_OFF;
    tNegX = bx - BW / 2 + CAP_T / 2; tNegY = by + TERM_OFF;
    dirX = -1; dirY = 0;
  } else if (side === 'top') {
    capX = bx - BW / 2; capY = by + BH / 2 - CAP_T;
    capW = BW; capH = CAP_T;
    tPosX = bx - TERM_OFF; tPosY = by + BH / 2 - CAP_T / 2;
    tNegX = bx + TERM_OFF; tNegY = by + BH / 2 - CAP_T / 2;
    dirX = 0; dirY = 1;
  } else {
    capX = bx - BW / 2; capY = by - BH / 2;
    capW = BW; capH = CAP_T;
    tPosX = bx - TERM_OFF; tPosY = by - BH / 2 + CAP_T / 2;
    tNegX = bx + TERM_OFF; tNegY = by - BH / 2 + CAP_T / 2;
    dirX = 0; dirY = -1;
  }

  const isDragging = (state.batDrag && state.batDrag.ref === bat.ref) ? ' dragging' : '';
  let s = `<g data-battery="${bat.ref}" data-comp="${bat.ref}" class="battery-group${isDragging}">`;

  const drawLead = (fromX, fromY, targetHole, defaultColor) => {
    if (!targetHole) return '';
    const col = colors[targetHole.net] || defaultColor;
    const tx = X(targetHole.x), ty = Y(targetHole.y);
    const dist = Math.hypot(tx - fromX, ty - fromY);
    const bulge = Math.max(40, dist * 0.45);
    return `<path class="wire-lead" style="stroke:${col}" d="M${fromX},${fromY} C${fromX + dirX * bulge},${fromY + dirY * bulge} ${tx - dirX * bulge},${ty - dirY * bulge} ${tx},${ty}"/>` +
           `<circle class="jumper-dot" cx="${tx}" cy="${ty}" r="4.2" fill="${col}"/>`;
  };
  s += drawLead(tPosX, tPosY, hPos, '#d94040');
  s += drawLead(tNegX, tNegY, hNeg, '#2a2a2a');

  s += `<rect class="bat-body" x="${bx - BW / 2}" y="${by - BH / 2}" width="${BW}" height="${BH}" rx="4"/>`;
  s += `<rect x="${bx - BW / 2 + 3}" y="${by - BH / 2 + 2.5}" width="${BW - 6}" height="1.6" rx="0.8" fill="rgba(255,255,255,.14)"/>`;
  s += `<rect class="bat-cap" x="${capX}" y="${capY}" width="${capW}" height="${capH}" rx="1.5"/>`;
  if (side === 'left' || side === 'right') {
    s += `<rect x="${capX + 1}" y="${capY + 3}" width="1.4" height="${capH - 6}" rx="0.7" fill="rgba(255,255,255,.55)"/>`;
  } else {
    s += `<rect x="${capX + 3}" y="${capY + 1}" width="${capW - 6}" height="1.4" rx="0.7" fill="rgba(255,255,255,.55)"/>`;
  }

  if (side === 'left' || side === 'right') {
    s += `<text class="bat-lbl-9v" x="${bx}" y="${by + 1}" text-anchor="middle" transform="rotate(-90 ${bx} ${by})">9V</text>`;
    s += `<text class="bat-lbl-ref" x="${bx}" y="${by + BH / 2 - 5}" text-anchor="middle">${bat.ref}</text>`;
  } else {
    s += `<text class="bat-lbl-9v" x="${bx}" y="${by + 5}" text-anchor="middle">9V</text>`;
    s += `<text class="bat-lbl-ref" x="${bx}" y="${by + BH / 2 - 5}" text-anchor="middle">${bat.ref}</text>`;
  }

  s += `<circle class="bat-term-pos" cx="${tPosX}" cy="${tPosY}" r="${TERM_R}"/>`;
  s += `<circle class="bat-term-inner-pos" cx="${tPosX}" cy="${tPosY}" r="${TERM_R - 3}"/>`;
  s += `<circle class="bat-term-neg" cx="${tNegX}" cy="${tNegY}" r="${TERM_R}"/>`;
  s += `<circle class="bat-term-inner-neg" cx="${tNegX}" cy="${tNegY}" r="${TERM_R - 3}"/>`;

  const signOffX = (side === 'left') ? -(TERM_R + 8) : (side === 'right') ? (TERM_R + 8) : 0;
  const signOffY = (side === 'top') ? -(TERM_R + 8) : (side === 'bottom') ? (TERM_R + 8) : 0;
  s += `<text class="bat-term-sign" x="${tPosX + signOffX}" y="${tPosY + signOffY + 3}" text-anchor="middle" fill="#ff8a8a">+</text>`;
  s += `<text class="bat-term-sign" x="${tNegX + signOffX}" y="${tNegY + signOffY + 3}" text-anchor="middle" fill="#9aa5b4">−</text>`;

  s += `</g>`;
  return s;
}

export function drawPowerSupply(ps, side, posAlong, idx, total, otherAxisCenter, colors, opts) {
  opts = opts || {};
  const hPos = ps.pins['+'], hNeg = ps.pins['-'];
  if (!hPos && !hNeg) return '';

  const BW = 86, BH = 66;
  const isV = ps.type === 'vsource' || ps.type === 'vsource_ac';
  const isAC = ps.type === 'vsource_ac' || ps.type === 'isource_ac';
  const label = isV ? (isAC ? 'V~' : 'V') : (isAC ? 'A~' : 'A');

  let bx, by;
  if (opts.freeX !== undefined && opts.freeY !== undefined) {
    bx = opts.freeX; by = opts.freeY;
  } else {
    const baseSpacing = (side === 'left' || side === 'right') ? 118 : 130;
    const offset = total > 1 ? (idx - (total - 1) / 2) * baseSpacing : 0;
    if (side === 'left' || side === 'right') { bx = posAlong; by = otherAxisCenter + offset; }
    else { bx = otherAxisCenter + offset; by = posAlong; }
  }

  let tPosX, tPosY, tNegX, tNegY, dirX = 0, dirY = 0;
  if (side === 'left') {
    tPosX = bx + BW/2; tPosY = by - 16;
    tNegX = bx + BW/2; tNegY = by + 16;
    dirX = 1;
  } else if (side === 'right') {
    tPosX = bx - BW/2; tPosY = by - 16;
    tNegX = bx - BW/2; tNegY = by + 16;
    dirX = -1;
  } else if (side === 'top') {
    tPosX = bx - 18; tPosY = by + BH/2;
    tNegX = bx + 18; tNegY = by + BH/2;
    dirY = 1;
  } else {
    tPosX = bx - 18; tPosY = by - BH/2;
    tNegX = bx + 18; tNegY = by - BH/2;
    dirY = -1;
  }

  const isDragging = (state.batDrag && state.batDrag.ref === ps.ref) ? ' dragging' : '';
  let s = `<g data-battery="${ps.ref}" data-comp="${ps.ref}" class="battery-group${isDragging}">`;

  const drawLead = (fromX, fromY, targetHole, defaultColor) => {
    if (!targetHole) return '';
    const col = colors[targetHole.net] || defaultColor;
    const tx = X(targetHole.x), ty = Y(targetHole.y);
    const dist = Math.hypot(tx - fromX, ty - fromY);
    const bulge = Math.max(40, dist * 0.45);
    return `<path class="wire-lead" style="stroke:${col}" d="M${fromX},${fromY} C${fromX + dirX * bulge},${fromY + dirY * bulge} ${tx - dirX * bulge},${ty - dirY * bulge} ${tx},${ty}"/>` +
           `<circle class="jumper-dot" cx="${tx}" cy="${ty}" r="4.2" fill="${col}"/>`;
  };
  s += drawLead(tPosX, tPosY, hPos, '#d94040');
  s += drawLead(tNegX, tNegY, hNeg, '#2a2a2a');

  s += `<rect class="psu-body" x="${bx - BW/2}" y="${by - BH/2}" width="${BW}" height="${BH}" rx="6"/>`;
  s += `<rect x="${bx - BW/2 + 4}" y="${by - BH/2 + 3}" width="${BW - 8}" height="2" rx="1" fill="rgba(255,255,255,.5)"/>`;

  const scrW = 60, scrH = 30;
  const scrX = bx - scrW/2, scrY = by - BH/2 + 10;
  s += `<rect class="psu-screen" x="${scrX}" y="${scrY}" width="${scrW}" height="${scrH}" rx="2"/>`;
  s += `<rect x="${scrX + 3}" y="${scrY + 3}" width="${scrW - 6}" height="${scrH - 6}" rx="1" fill="none" stroke="rgba(0,224,255,.18)" stroke-width=".5"/>`;
  s += `<text class="psu-label" x="${bx}" y="${scrY + scrH - 7}" text-anchor="middle">${label}</text>`;
  s += `<text class="psu-ref" x="${bx}" y="${by + BH/2 - 5}" text-anchor="middle">${ps.ref}</text>`;

  s += `<circle class="bat-term-pos" cx="${tPosX}" cy="${tPosY}" r="5"/>`;
  s += `<circle class="bat-term-inner-pos" cx="${tPosX}" cy="${tPosY}" r="2.5"/>`;
  s += `<circle class="bat-term-neg" cx="${tNegX}" cy="${tNegY}" r="5"/>`;
  s += `<circle class="bat-term-inner-neg" cx="${tNegX}" cy="${tNegY}" r="2.5"/>`;

  const signOffX = (side === 'left') ? -(7) : (side === 'right') ? (7) : 0;
  const signOffY = (side === 'top') ? -(7) : (side === 'bottom') ? (7) : 0;
  s += `<text class="bat-term-sign" x="${tPosX + signOffX}" y="${tPosY + signOffY + 3}" text-anchor="middle" fill="#ff8a8a">+</text>`;
  s += `<text class="bat-term-sign" x="${tNegX + signOffX}" y="${tNegY + signOffY + 3}" text-anchor="middle" fill="#9aa5b4">−</text>`;

  s += `</g>`;
  return s;
}
