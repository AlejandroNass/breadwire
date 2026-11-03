import { resistorBodySVG, transistorBodySVG } from './component-shapes.js';
import { cajaDibujada } from '../parts/packages.js';
import { DIP_TYPES, IC_NAMES, P, ROWS_BOTTOM_HALF, TRANS_TYPES, isExternalType, isSourceType } from './config.js';
import { X, Y } from './geometry.js';
import { bentPin } from './routing.js';
import { state } from './state.js';

/* Borde del cuerpo por el que entra una pata: el que le queda más cerca.
   Dibujar siempre «pata 1 al borde izquierdo, pata 2 al derecho» cruza las
   dos patas por dentro de la carcasa en cuanto el componente queda girado.
   Normalmente el cruce queda tapado por el propio cuerpo, pero en cuanto
   una pata tiene que esquivar algo el camino alternativo sale a la luz y la
   pata aparece saliendo de lado por la fila de agujeros (SW_L del medidor
   de desfase con la densidad al 95 %). Cuando el componente no está girado
   la pata 1 ya es la de la izquierda, así que esto no cambia nada. */
function leadEdge(pinA, pinB, lo, hi) { return pinA <= pinB ? lo : hi; }

/* Color del cuerpo del LED. Lo lleva el propio componente (`c.color`), como
   la resistencia lleva sus bandas, y lo usan las tres vistas: el color es la
   codificación visual del LED (en el medidor de desfase, el rango). */
function ledBodyStyle(key) {
  const api = (typeof window !== 'undefined' && window.WIREBOARD_LED_COLORS) || null;
  const c = api && api.colorOf ? api.colorOf(key) : null;
  return c ? ` style="fill:${c.hex};fill-opacity:.85;stroke:${c.rim}"` : '';
}

/* Agujeros de las patas libres de un DIP (offset y NC de un op-amp): se
   colocan a partir de las conectadas y del orden de patas del datasheet. */
function dipIdleHoles(pl) {
  const names = (typeof window !== 'undefined' && window.WIREBOARD_DIP_PINS || {})[pl.type];
  const used = names ? names.map((n, k) => ({ k, h: pl.pins[n] })).filter(e => e.h && e.h.row) : [];
  if (!used.length) return [];
  const half = names.length / 2;
  const off = k => k < half ? k : names.length - 1 - k;
  const a = used[0];
  const b = used.find(e => off(e.k) !== off(a.k));
  const dir = b ? Math.sign((b.h.col - a.h.col) / (off(b.k) - off(a.k))) || 1 : 1;
  const other = a.h.row === 'e' ? 'f' : 'e';
  const rowOf = k => (k < half) === (a.k < half) ? a.h.row : other;
  const out = [];
  names.forEach((n, k) => {
    if (pl.pins[n] && pl.pins[n].row) return;
    const row = rowOf(k);
    const sample = used.find(e => e.h.row === row);
    if (!sample) return;
    const col = a.h.col + dir * (off(k) - off(a.k));
    out.push(Object.assign({}, sample.h, { id: col + row, x: sample.h.x + (col - sample.h.col), col, net: null, pinName: n }));
  });
  return out;
}

/* Agujero de la pata 1 de un DIP con orden de patas conocido. */
function dipPin1(pl, idle) {
  const names = (typeof window !== 'undefined' && window.WIREBOARD_DIP_PINS || {})[pl.type];
  if (!names) return null;
  const h = pl.pins[names[0]];
  return h && h.row ? h : idle.find(e => e.pinName === names[0]) || null;
}

export function renderPlacements(placements, colors, boxes) {
  let s = '';
  placements.forEach(c => {
    if (isSourceType(c.type) || isExternalType(c.type)) return;
    const pKeys = Object.keys(c.pins);
    if (pKeys.length < 2) return;
    const pinHoles = pKeys.map(k => c.pins[k]);
    if (pinHoles.some(h => !h)) return;
    const offY = c._offY || 0;

    /* Alambres: esquivar los cuerpos de los OTROS componentes */
    state.leadBoxes = boxes ? boxes.filter(b => b.ref !== c.ref) : [];

    s += `<g data-comp="${c.ref}">`;

    if (c.type === 'resistor') {
      const h1 = pinHoles[0], h2 = pinHoles[1];
      const x1 = X(h1.x), y1 = Y(h1.y);
      const x2 = X(h2.x), y2 = Y(h2.y);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const bodyCY = my + offY;
      const colA = colors[h1.net] || '#8fa3b8';
      const colB = colors[h2.net] || '#8fa3b8';
      /* La caja, de la ficha: 6,30 × 2,30 mm (axial ¼ W). Antes eran 30 y 11
         unidades escritas a mano, que en esta vista son 2,93 × 1,07 mm. */
      const caja = cajaDibujada('resistor', P);
      let resLabel = c.ref;
      if (window.WIREBOARD_RES && c.bands) {
        const ohms = window.WIREBOARD_RES.valueOf(c.bands);
        const pct = window.WIREBOARD_RES.tolerancePct(c.bands);
        if (ohms != null) resLabel = `${c.ref} · ${window.WIREBOARD_RES.format(ohms)}${pct != null ? ' ±' + pct + '%' : ''}`;
      }

      if (c.orientation === 'vertical-to-rail') {
        const bodyW = caja.h, bodyH = caja.w;
        const by1 = bodyCY - bodyH / 2, by2 = bodyCY + bodyH / 2;
        s += bentPin(x1, y1, mx, leadEdge(y1, y2, by1, by2));
        s += bentPin(x2, y2, mx, leadEdge(y2, y1, by1, by2));
        s += resistorBodySVG(mx, bodyCY, false, c.bands, caja);
        s += `<text class="comp-lbl" x="${mx + bodyW / 2 + 6}" y="${my + 3}">${resLabel}</text>`;
      } else {
        const bodyW = caja.w, bodyH = caja.h;
        const bx1 = mx - bodyW / 2, bx2 = mx + bodyW / 2;
        s += bentPin(x1, y1, leadEdge(x1, x2, bx1, bx2), bodyCY);
        s += bentPin(x2, y2, leadEdge(x2, x1, bx1, bx2), bodyCY);
        s += resistorBodySVG(mx, bodyCY, true, c.bands, caja);
        s += `<text class="comp-lbl" x="${mx}" y="${bodyCY - bodyH / 2 - 3}" text-anchor="middle">${resLabel}</text>`;
      }
      s += `<circle class="jumper-dot" cx="${x1}" cy="${y1}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${x2}" cy="${y2}" r="4" fill="${colB}"/>`;

    } else if (c.type === 'diode' || c.type === 'zener') {
      const isZener = c.type === 'zener';
      const bodyCls = isZener ? 'zener-body' : 'diode-body';
      const bandCls = isZener ? 'zener-band' : 'diode-band';
      const hA = c.pins['A'] || pinHoles[0], hK = c.pins['K'] || pinHoles[1];
      const xA = X(hA.x), yA = Y(hA.y);
      const xK = X(hK.x), yK = Y(hK.y);
      const colA = colors[hA.net] || '#8fa3b8';
      const colK = colors[hK.net] || '#8fa3b8';

      const isVertical = Math.abs(yK - yA) > Math.abs(xK - xA);
      const isARail = !!hA.rail;
      const isKRail = !!hK.rail;
      const isKDown  = yK > yA;
      const isKRight = xK > xA;
      /* DO-35: 3,80 × 1,85 mm. */
      const caja = cajaDibujada(isZener ? 'zener' : 'diode', P);

      if (isVertical) {
        const bodyW = caja.h, bodyH = caja.w;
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

        const by1 = bodyCY - bodyH / 2;
        const by2 = bodyCY + bodyH / 2;

        s += `<line class="diode-lead" x1="${bodyCX}" y1="${by1}" x2="${bodyCX}" y2="${by1 - 5}"/>`;
        s += `<line class="diode-lead" x1="${bodyCX}" y1="${by2}" x2="${bodyCX}" y2="${by2 + 5}"/>`;

        s += bentPin(xA, yA, bodyCX, isKDown ? by1 : by2);
        s += bentPin(xK, yK, bodyCX, isKDown ? by2 : by1);

        s += `<rect class="${bodyCls}" x="${bodyCX - bodyW/2}" y="${by1}" width="${bodyW}" height="${bodyH}" rx="4"/>`;
        s += `<rect x="${bodyCX - bodyW/2 + 2.5}" y="${by1 + 4}" width="2" height="${bodyH - 8}" rx="1" fill="rgba(255,255,255,.22)"/>`;
        const bandY = isKDown ? by2 - 9 : by1 + 4;
        s += `<rect class="${bandCls}" x="${bodyCX - bodyW/2}" y="${bandY}" width="${bodyW}" height="3"/>`;
        s += `<text class="comp-lbl" x="${bodyCX + bodyW/2 + 5}" y="${bodyCY + 3}">${c.ref}</text>`;

      } else {
        const bodyW = caja.w, bodyH = caja.h;
        const bodyCX = (xA + xK) / 2;
        const bodyCY = (yA + yK) / 2 + offY;
        const bx1 = bodyCX - bodyW/2;
        const bx2 = bodyCX + bodyW/2;

        s += `<line class="diode-lead" x1="${bx1 - 5}" y1="${bodyCY}" x2="${bx1}" y2="${bodyCY}"/>`;
        s += `<line class="diode-lead" x1="${bx2}" y1="${bodyCY}" x2="${bx2 + 5}" y2="${bodyCY}"/>`;

        s += bentPin(xA, yA, isKRight ? bx1 : bx2, bodyCY);
        s += bentPin(xK, yK, isKRight ? bx2 : bx1, bodyCY);

        s += `<rect class="${bodyCls}" x="${bx1}" y="${bodyCY - bodyH/2}" width="${bodyW}" height="${bodyH}" rx="4"/>`;
        s += `<rect x="${bx1 + 4}" y="${bodyCY - bodyH/2 + 2.5}" width="${bodyW - 8}" height="2" rx="1" fill="rgba(255,255,255,.22)"/>`;
        const bandX = isKRight ? bx2 - 9 : bx1 + 4;
        s += `<rect class="${bandCls}" x="${bandX}" y="${bodyCY - bodyH/2}" width="3" height="${bodyH}"/>`;
        s += `<text class="comp-lbl" x="${bodyCX}" y="${bodyCY - bodyH/2 - 4}" text-anchor="middle">${c.ref}</text>`;
      }

      s += `<circle class="jumper-dot" cx="${xA}" cy="${yA}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${xK}" cy="${yK}" r="4" fill="${colK}"/>`;

    } else if (c.type === 'led') {
      const h1 = pinHoles[0], h2 = pinHoles[1];
      const x1 = X(h1.x), y1 = Y(h1.y);
      const x2 = X(h2.x), y2 = Y(h2.y);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const bodyCY = my + offY;
      const colA = colors[h1.net] || '#8fa3b8';
      const colB = colors[h2.net] || '#8fa3b8';
      /* T-1¾ de 5 mm: el ala mide 5,8 y es lo que se ve desde arriba. Antes
         eran 8 unidades de radio (1,56 mm), un LED de juguete. */
      const r = cajaDibujada('led', P).w / 2;
      const ledStyle = ledBodyStyle(c.color);

      if (c.orientation === 'vertical-to-rail') {
        s += bentPin(x1, y1, mx, bodyCY);
        s += bentPin(x2, y2, mx, bodyCY);
        s += `<circle class="led-body" cx="${mx}" cy="${bodyCY}" r="${r}"${ledStyle}/>`;
        s += `<text class="comp-lbl" x="${mx + r + 4}" y="${bodyCY + 3}">${c.ref}</text>`;
      } else {
        s += bentPin(x1, y1, mx, bodyCY);
        s += bentPin(x2, y2, mx, bodyCY);
        s += `<circle class="led-body" cx="${mx}" cy="${bodyCY}" r="${r}"${ledStyle}/>`;
        s += `<text class="comp-lbl" x="${mx}" y="${bodyCY - r - 2}" text-anchor="middle">${c.ref}</text>`;
      }
      s += `<circle class="jumper-dot" cx="${x1}" cy="${y1}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${x2}" cy="${y2}" r="4" fill="${colB}"/>`;

    } else if (c.type === 'potentiometer') {
      const hA = c.pins['A'] || pinHoles[0], hW = c.pins['W'] || pinHoles[1], hB = c.pins['B'] || pinHoles[2];
      const xA = X(hA.x), yA = Y(hA.y);
      const xW = X(hW.x), yW = Y(hW.y);
      const xB = X(hB.x), yB = Y(hB.y);
      const cy = (yA + yB) / 2 + offY;
      const cx = (xA + xB) / 2;
      /* Trimmer 3296W: 9,5 × 9,5 mm. */
      const caja = cajaDibujada('potentiometer', P);
      const bodyW = caja.w, bodyH = caja.h;
      const bx1 = cx - bodyW / 2, bx2 = cx + bodyW / 2;
      const colA = colors[hA.net] || '#8fa3b8';
      const colW = colors[hW.net] || '#8fa3b8';
      const colB = colors[hB.net] || '#8fa3b8';
      s += bentPin(xA, yA, leadEdge(xA, xB, bx1, bx2), cy);
      s += bentPin(xB, yB, leadEdge(xB, xA, bx1, bx2), cy);
      s += bentPin(xW, yW, cx, cy);
      s += `<rect class="pot-body" x="${bx1}" y="${cy - bodyH / 2}" width="${bodyW}" height="${bodyH}" rx="3"/>`;
      s += `<line class="pin-lead" x1="${cx}" y1="${cy - bodyH / 2 - 11}" x2="${cx}" y2="${cy - bodyH / 2 - 2}"/>`;
      s += `<polygon points="${cx - 4},${cy - bodyH / 2 - 7} ${cx + 4},${cy - bodyH / 2 - 7} ${cx},${cy - bodyH / 2 - 1}" fill="#4b6078"/>`;
      s += `<text class="comp-lbl" x="${cx}" y="${cy - bodyH / 2 - 15}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${xA}" cy="${yA}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${xW}" cy="${yW}" r="4" fill="${colW}"/>`;
      s += `<circle class="jumper-dot" cx="${xB}" cy="${yB}" r="4" fill="${colB}"/>`;

    } else if (c.type === 'pushbutton') {
      const hByPin = {};
      pKeys.forEach(k => { hByPin[k] = c.pins[k]; });
      const h1a = hByPin['1a'], h1b = hByPin['1b'];
      const h2a = hByPin['2a'], h2b = hByPin['2b'];
      if (!h1a || !h1b || !h2a || !h2b) { s += `</g>`; return; }
      const x1a = X(h1a.x), y1a = Y(h1a.y);
      const x1b = X(h1b.x), y1b = Y(h1b.y);
      const x2a = X(h2a.x), y2a = Y(h2a.y);
      const x2b = X(h2b.x), y2b = Y(h2b.y);
      const cx = (x1a + x2a + x1b + x2b) / 4;
      const cy = (y1a + y1b + y2a + y2b) / 4 + offY;
      /* Táctil de 6 × 6 mm. */
      const cajaPB = cajaDibujada('pushbutton', P);
      const bodyW = cajaPB.w;
      const bodyH = cajaPB.h;
      const bx1 = cx - bodyW / 2, bx2 = cx + bodyW / 2;
      const by1 = cy - bodyH / 2, by2 = cy + bodyH / 2;
      const col1a = colors[h1a.net] || '#8fa3b8';
      const col1b = colors[h1b.net] || '#8fa3b8';
      const col2a = colors[h2a.net] || '#8fa3b8';
      const col2b = colors[h2b.net] || '#8fa3b8';
      s += bentPin(x1a, y1a, bx1, by1);
      s += bentPin(x1b, y1b, bx1, by2);
      s += bentPin(x2a, y2a, bx2, by1);
      s += bentPin(x2b, y2b, bx2, by2);
      s += `<rect class="sw-body" x="${bx1}" y="${by1}" width="${bodyW}" height="${bodyH}" rx="3"/>`;
      s += `<circle class="sw-dome" cx="${cx}" cy="${cy}" r="5"/>`;
      s += `<text class="comp-lbl" x="${cx}" y="${by1 - 3}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${x1a}" cy="${y1a}" r="4" fill="${col1a}"/>`;
      s += `<circle class="jumper-dot" cx="${x1b}" cy="${y1b}" r="4" fill="${col1b}"/>`;
      s += `<circle class="jumper-dot" cx="${x2a}" cy="${y2a}" r="4" fill="${col2a}"/>`;
      s += `<circle class="jumper-dot" cx="${x2b}" cy="${y2b}" r="4" fill="${col2b}"/>`;

    } else if (c.type === 'switch') {
      const h1 = pinHoles[0], h2 = pinHoles[1];
      const x1 = X(h1.x), y1 = Y(h1.y);
      const x2 = X(h2.x), y2 = Y(h2.y);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + offY;
      const colA = colors[h1.net] || '#8fa3b8';
      const colB = colors[h2.net] || '#8fa3b8';

      /* Deslizante de dos terminales: 8,7 × 3,5 mm. */
      const cajaSW = cajaDibujada('switch', P);
      const BW = cajaSW.w, BH = cajaSW.h;
      s += bentPin(x1, y1, leadEdge(x1, x2, mx - BW/2, mx + BW/2), my);
      s += bentPin(x2, y2, leadEdge(x2, x1, mx - BW/2, mx + BW/2), my);
      s += `<rect class="sw-base2" x="${mx - BW/2}" y="${my - BH/2}" width="${BW}" height="${BH}" rx="3"/>`;
      const rw = BW * 0.62, rh = BH * 0.56;
      s += `<rect class="sw-rocker" x="${mx - rw/2}" y="${my - rh/2}" width="${rw}" height="${rh}" rx="1.5"/>`;
      s += `<text class="sw-mark" x="${mx - rw * 0.22}" y="${my + 2}" text-anchor="middle">I</text>`;
      s += `<text class="sw-mark" x="${mx + rw * 0.22}" y="${my + 2}" text-anchor="middle">O</text>`;
      s += `<text class="comp-lbl" x="${mx}" y="${my - BH/2 - 3}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${x1}" cy="${y1}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${x2}" cy="${y2}" r="4" fill="${colB}"/>`;

    } else if (c.type === 'fuse') {
      const h1 = c.pins['1'] || pinHoles[0], h2 = c.pins['2'] || pinHoles[1];
      const x1 = X(h1.x), y1 = Y(h1.y), x2 = X(h2.x), y2 = Y(h2.y);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const bodyCY = my + offY;
      const colA = colors[h1.net] || '#8fa3b8';
      const colB = colors[h2.net] || '#8fa3b8';
      /* Fusible axial, misma cápsula que la resistencia: 6,3 × 2,5 mm. */
      const cajaF = cajaDibujada('fuse', P);
      const hw = cajaF.w / 2, hh = cajaF.h / 2;
      s += bentPin(x1, y1, leadEdge(x1, x2, mx - hw, mx + hw), bodyCY);
      s += bentPin(x2, y2, leadEdge(x2, x1, mx - hw, mx + hw), bodyCY);
      s += `<rect class="cap-el-body" x="${mx - hw}" y="${bodyCY - hh}" width="${cajaF.w}" height="${cajaF.h}" rx="${hh}"/>`;
      s += `<rect x="${mx - hw}" y="${bodyCY - hh}" width="${cajaF.w * 0.2}" height="${cajaF.h}" fill="#c8ccd4"/>`;
      s += `<rect x="${mx + hw - cajaF.w * 0.2}" y="${bodyCY - hh}" width="${cajaF.w * 0.2}" height="${cajaF.h}" fill="#c8ccd4"/>`;
      s += `<line x1="${mx - hw * 0.6}" y1="${bodyCY}" x2="${mx + hw * 0.6}" y2="${bodyCY}" stroke="#8a9099" stroke-width="1"/>`;
      s += `<text class="comp-lbl" x="${mx}" y="${bodyCY - hh - 3}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${x1}" cy="${y1}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${x2}" cy="${y2}" r="4" fill="${colB}"/>`;

    } else if (c.type === 'thermistor') {
      const h1 = c.pins['1'] || pinHoles[0], h2 = c.pins['2'] || pinHoles[1];
      const x1 = X(h1.x), y1 = Y(h1.y), x2 = X(h2.x), y2 = Y(h2.y);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const bodyCY = my + offY;
      const colA = colors[h1.net] || '#8fa3b8';
      const colB = colors[h2.net] || '#8fa3b8';
      /* Disco NTC de 5 mm. */
      const rT = cajaDibujada('thermistor', P).w / 2;
      s += bentPin(x1, y1, leadEdge(x1, x2, mx - rT, mx + rT), bodyCY);
      s += bentPin(x2, y2, leadEdge(x2, x1, mx - rT, mx + rT), bodyCY);
      s += `<circle class="ldr-body" cx="${mx}" cy="${bodyCY}" r="${rT}"/>`;
      s += `<path d="M${mx - rT} ${bodyCY - rT}L${mx + rT} ${bodyCY + rT}" stroke="#c0392b" stroke-width="2" stroke-linecap="round"/>`;
      s += `<text class="comp-lbl" x="${mx}" y="${bodyCY - rT - 3}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${x1}" cy="${y1}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${x2}" cy="${y2}" r="4" fill="${colB}"/>`;

    } else if (c.type === 'photodiode') {
      const hA = c.pins['A'] || pinHoles[0], hK = c.pins['K'] || pinHoles[1];
      const xA = X(hA.x), yA = Y(hA.y), xK = X(hK.x), yK = Y(hK.y);
      const mx = (xA + xK) / 2, my = (yA + yK) / 2;
      const bodyCY = my + offY;
      const colA = colors[hA.net] || '#8fa3b8';
      const colK = colors[hK.net] || '#8fa3b8';
      /* Fotodiodo en cápsula T-1¾: 5,8 mm. */
      const rF = cajaDibujada('photodiode', P).w / 2;
      s += bentPin(xA, yA, leadEdge(xA, xK, mx - rF, mx + rF), bodyCY);
      s += bentPin(xK, yK, leadEdge(xK, xA, mx - rF, mx + rF), bodyCY);
      s += `<circle class="diode-body" cx="${mx}" cy="${bodyCY}" r="${rF}"/>`;
      s += `<rect x="${mx}" y="${bodyCY - rF * 0.72}" width="${rF * 0.14}" height="${rF * 1.44}" fill="#e8e8e8"/>`;
      s += `<line x1="${mx - rF * 1.7}" y1="${bodyCY - rF * 1.45}" x2="${mx - rF * 0.57}" y2="${bodyCY - rF * 0.43}" stroke="#ffd000" stroke-width="1.5"/>`;
      s += `<line x1="${mx - rF * 1.7}" y1="${bodyCY + rF * 1.45}" x2="${mx - rF * 0.57}" y2="${bodyCY + rF * 0.43}" stroke="#ffd000" stroke-width="1.5"/>`;
      s += `<text class="comp-lbl" x="${mx}" y="${bodyCY - rF - 4}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${xA}" cy="${yA}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${xK}" cy="${yK}" r="4" fill="${colK}"/>`;

    } else if (c.type === 'capacitor') {
      const h1 = c.pins['1'] || pinHoles[0], h2 = c.pins['2'] || pinHoles[1];
      const x1 = X(h1.x), y1 = Y(h1.y), x2 = X(h2.x), y2 = Y(h2.y);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const bodyCY = my + offY;
      const colA = colors[h1.net] || '#8fa3b8';
      const colB = colors[h2.net] || '#8fa3b8';
      /* Disco cerámico de 5 mm de diámetro (la ficha da 5 × 5 × 3). */
      const r = cajaDibujada('capacitor', P).w / 2;
      s += bentPin(x1, y1, leadEdge(x1, x2, mx - r, mx + r), bodyCY);
      s += bentPin(x2, y2, leadEdge(x2, x1, mx - r, mx + r), bodyCY);
      s += `<circle class="cap-body" cx="${mx}" cy="${bodyCY}" r="${r}"/>`;
      s += `<circle cx="${mx}" cy="${bodyCY}" r="${r * 0.44}" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="1"/>`;
      s += `<text class="comp-lbl" x="${mx}" y="${bodyCY - r - 3}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${x1}" cy="${y1}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${x2}" cy="${y2}" r="4" fill="${colB}"/>`;

    } else if (c.type === 'capacitor_el') {
      const hP = c.pins['+'] || pinHoles[0], hN = c.pins['-'] || pinHoles[1];
      const xP = X(hP.x), yP = Y(hP.y), xN = X(hN.x), yN = Y(hN.y);
      const mx = (xP + xN) / 2, my = (yP + yN) / 2;
      const bodyCY = my + offY;
      const colP = colors[hP.net] || '#8fa3b8';
      const colN = colors[hN.net] || '#8fa3b8';
      /* Radial de 5 mm: de frente es un disco, así que se dibuja redondo y
         con su banda de polaridad, no como una caja. */
      const rE = cajaDibujada('capacitor_el', P).w / 2;
      const stripeX = xN >= xP ? mx + rE - rE * 0.3 : mx - rE;
      const signX = xP <= xN ? mx - rE + rE * 0.18 : mx + rE * 0.3;
      s += bentPin(xP, yP, leadEdge(xP, xN, mx - rE, mx + rE), bodyCY);
      s += bentPin(xN, yN, leadEdge(xN, xP, mx - rE, mx + rE), bodyCY);
      s += `<circle class="cap-el-body" cx="${mx}" cy="${bodyCY}" r="${rE}"/>`;
      s += `<rect class="cap-el-stripe" x="${stripeX}" y="${bodyCY - rE * 0.72}" width="${rE * 0.3}" height="${rE * 1.44}"/>`;
      s += `<text class="cap-el-sign" x="${signX}" y="${bodyCY + rE * 0.3}">+</text>`;
      s += `<text class="comp-lbl" x="${mx}" y="${bodyCY - rE - 4}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${xP}" cy="${yP}" r="4" fill="${colP}"/>`;
      s += `<circle class="jumper-dot" cx="${xN}" cy="${yN}" r="4" fill="${colN}"/>`;

    } else if (c.type === 'inductor') {
      const h1 = c.pins['1'] || pinHoles[0], h2 = c.pins['2'] || pinHoles[1];
      const x1 = X(h1.x), y1 = Y(h1.y), x2 = X(h2.x), y2 = Y(h2.y);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const bodyCY = my + offY;
      const colA = colors[h1.net] || '#8fa3b8';
      const colB = colors[h2.net] || '#8fa3b8';
      /* Axial ¼ W: 6,3 × 2,5 mm. */
      const cajaL = cajaDibujada('inductor', P);
      const bodyW = cajaL.w, bodyH = cajaL.h;
      const bx1 = mx - bodyW / 2, bx2 = mx + bodyW / 2;
      s += bentPin(x1, y1, leadEdge(x1, x2, bx1, bx2), bodyCY);
      s += bentPin(x2, y2, leadEdge(x2, x1, bx1, bx2), bodyCY);
      s += `<rect class="ind-body" x="${bx1}" y="${bodyCY - bodyH / 2}" width="${bodyW}" height="${bodyH}" rx="${bodyH / 2}"/>`;
      [0.22, 0.4, 0.58].forEach(f => {
        const bx = bx1 + bodyW * f;
        s += `<rect x="${bx - 1}" y="${bodyCY - bodyH / 2 + 0.5}" width="2" height="${bodyH - 1}" fill="#3a5a2e"/>`;
      });
      s += `<rect x="${bx1 + 2}" y="${bodyCY - bodyH / 2 + 1.5}" width="1.4" height="${bodyH - 3}" fill="rgba(255,255,255,.35)" rx="0.7"/>`;
      s += `<text class="comp-lbl" x="${mx}" y="${bodyCY - bodyH / 2 - 4}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${x1}" cy="${y1}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${x2}" cy="${y2}" r="4" fill="${colB}"/>`;

    } else if (c.type === 'ldr') {
      const h1 = c.pins['1'] || pinHoles[0], h2 = c.pins['2'] || pinHoles[1];
      const x1 = X(h1.x), y1 = Y(h1.y), x2 = X(h2.x), y2 = Y(h2.y);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const bodyCY = my + offY;
      const colA = colors[h1.net] || '#8fa3b8';
      const colB = colors[h2.net] || '#8fa3b8';
      /* LDR de 5 mm. */
      const rL = cajaDibujada('ldr', P).w / 2;
      s += bentPin(x1, y1, leadEdge(x1, x2, mx - rL, mx + rL), bodyCY);
      s += bentPin(x2, y2, leadEdge(x2, x1, mx - rL, mx + rL), bodyCY);
      s += `<circle class="ldr-body" cx="${mx}" cy="${bodyCY}" r="${rL}"/>`;
      s += `<path class="ldr-zig" d="M${mx - rL * 0.6},${bodyCY} L${mx - rL * 0.3},${bodyCY - rL * 0.4} L${mx},${bodyCY + rL * 0.4} L${mx + rL * 0.3},${bodyCY - rL * 0.4} L${mx + rL * 0.6},${bodyCY}"/>`;
      s += `<text class="comp-lbl" x="${mx}" y="${bodyCY - rL - 4}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${x1}" cy="${y1}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${x2}" cy="${y2}" r="4" fill="${colB}"/>`;

    } else if (c.type === 'buzzer') {
      const h1 = c.pins['1'] || pinHoles[0], h2 = c.pins['2'] || pinHoles[1];
      const x1 = X(h1.x), y1 = Y(h1.y), x2 = X(h2.x), y2 = Y(h2.y);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const bodyCY = my + offY;
      const colA = colors[h1.net] || '#8fa3b8';
      const colB = colors[h2.net] || '#8fa3b8';
      /* Zumbador piezo de 12 mm de diámetro. */
      const rB = cajaDibujada('buzzer', P).w / 2;
      s += bentPin(x1, y1, leadEdge(x1, x2, mx - rB, mx + rB), bodyCY);
      s += bentPin(x2, y2, leadEdge(x2, x1, mx - rB, mx + rB), bodyCY);
      s += `<circle class="buzzer-body" cx="${mx}" cy="${bodyCY}" r="${rB}"/>`;
      s += `<circle class="buzzer-hole" cx="${mx}" cy="${bodyCY}" r="${rB * 0.36}"/>`;
      s += `<circle cx="${mx}" cy="${bodyCY}" r="1.5" fill="#000"/>`;
      s += `<text class="comp-lbl" x="${mx}" y="${bodyCY - rB - 4}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${x1}" cy="${y1}" r="4" fill="${colA}"/>`;
      s += `<circle class="jumper-dot" cx="${x2}" cy="${y2}" r="4" fill="${colB}"/>`;

    } else if (c.type === 'motor') {
      const hP = c.pins['+'] || pinHoles[0], hN = c.pins['-'] || pinHoles[1];
      const xP = X(hP.x), yP = Y(hP.y), xN = X(hN.x), yN = Y(hN.y);
      const mx = (xP + xN) / 2, my = (yP + yN) / 2;
      const bodyCY = my + offY;
      const colP = colors[hP.net] || '#8fa3b8';
      const colN = colors[hN.net] || '#8fa3b8';
      /* Motor 130: 15,4 × 15,4 mm de frente. */
      const cajaM = cajaDibujada('motor', P);
      const bodyW = cajaM.w, bodyH = cajaM.h;
      const bx1 = mx - bodyW / 2, bx2 = mx + bodyW / 2;
      s += bentPin(xP, yP, leadEdge(xP, xN, bx1, bx2), bodyCY);
      s += bentPin(xN, yN, leadEdge(xN, xP, bx1, bx2), bodyCY);
      s += `<rect class="motor-body" x="${bx1}" y="${bodyCY - bodyH / 2}" width="${bodyW}" height="${bodyH}" rx="4"/>`;
      s += `<rect class="motor-cap" x="${mx - bodyW * 0.06}" y="${bodyCY - bodyH / 2 - bodyH * 0.1}" width="${bodyW * 0.12}" height="${bodyH * 0.1}" rx="1"/>`;
      s += `<line class="motor-shaft" x1="${bx2}" y1="${bodyCY}" x2="${bx2 + bodyW * 0.16}" y2="${bodyCY}"/>`;
      s += `<circle cx="${bx1 + bodyW * 0.06}" cy="${bodyCY - bodyH / 2}" r="1.6" fill="#3a3f47"/>`;
      s += `<circle cx="${bx1 + bodyW * 0.06}" cy="${bodyCY + bodyH / 2}" r="1.6" fill="#3a3f47"/>`;
      s += `<text class="motor-lbl" x="${mx}" y="${bodyCY + 3}" text-anchor="middle">M</text>`;
      s += `<text class="comp-lbl" x="${mx}" y="${bodyCY - bodyH / 2 - 8}" text-anchor="middle">${c.ref}</text>`;
      s += `<circle class="jumper-dot" cx="${xP}" cy="${yP}" r="4" fill="${colP}"/>`;
      s += `<circle class="jumper-dot" cx="${xN}" cy="${yN}" r="4" fill="${colN}"/>`;

    } else if (TRANS_TYPES.indexOf(c.type) >= 0) {
      const entries = Object.entries(c.pins).filter(([n, h]) => h && h.x !== undefined);
      if (entries.length < 3) { s += `</g>`; return; }
      entries.sort((a, b) => a[1].x - b[1].x);

      const pinCols = entries.map(([n, h]) => X(h.x));
      const pinRow  = entries[0][1].row;
      const pinY    = Y(entries[0][1].y);
      const isBottomHalf = ROWS_BOTTOM_HALF.indexOf(pinRow) >= 0;
      const dir = isBottomHalf ? 1 : -1;
      const cx = (pinCols[0] + pinCols[2]) / 2;

      const pkg = c.package || 'TO-92';
      /* TO-92 (5,2 × 4,2) o TO-220 (10 × 4,5), de la ficha. */
      const cajaT = cajaDibujada(c.type, P);
      const bodyW = cajaT.w;

      c._bodyDir = dir;
      c._bodyCX = cx;
      c._pinY = pinY;
      c._bodyW = bodyW;
      c._bodyH = cajaT.h;

      const bodyY = dir === -1 ? pinY - 8 : pinY + 8;
      const attachXs = [cx - 9, cx, cx + 9];

      entries.forEach(([name, h], i) => {
        s += bentPin(X(h.x), Y(h.y), attachXs[i], bodyY);
      });

      s += transistorBodySVG(c);

      entries.forEach(([name, h]) => {
        s += `<circle class="jumper-dot" cx="${X(h.x)}" cy="${Y(h.y)}" r="4" fill="${colors[h.net] || '#8fa3b8'}"/>`;
      });

      const labelY = dir === -1 ? pinY + 15 : pinY - 6;
      entries.forEach(([name, h]) => {
        s += `<text class="pin-lbl" x="${X(h.x)}" y="${labelY}" text-anchor="middle">${name}</text>`;
      });
    } else if (DIP_TYPES.indexOf(c.type) >= 0) {
      const entries = Object.entries(c.pins).filter(([n, h]) => h && h.x !== undefined);
      if (entries.length < 2) { s += `</g>`; return; }
      const idle = (c.type === 'lm311' || c.type === 'lm358' || c.type === 'opamp') ? dipIdleHoles(c) : [];
      const xs = entries.map(([n, h]) => X(h.x)).concat(idle.map(h => X(h.x)));
      const ys = entries.map(([n, h]) => Y(h.y)).concat(idle.map(h => Y(h.y)));
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      /* Los tres DIP-8 de verdad miden lo que dice su ficha (9,27 × 6,35) y
         se dibujan centrados en su rectángulo de patas, que es como está un
         DIP en la placa. Los módulos enchufados van donde dice su anclaje:
         el LCD tiene sus patas en un borde y su cuerpo cae **entero** a un
         lado de ellas (`dy`), el Arduino y el ACS712, entre dos hilera; el
         transformador sigue con la huella de sus patas porque su ficha no
         dice dónde caen (es lo único que queda declarado, V8.13). */
      const cajaD = cajaDibujada(c.type, P);
      const bodyW = cajaD ? cajaD.w : Math.max(maxX - minX - 4, 14);
      const bodyH = cajaD ? cajaD.h : Math.max(maxY - minY - 4, 10);
      const bx1 = cx - bodyW / 2, bx2 = cx + bodyW / 2;
      const bodyCY = cy + (cajaD && cajaD.dy ? cajaD.dy : 0);
      const by1 = bodyCY - bodyH / 2, by2 = bodyCY + bodyH / 2;
      const topPins = entries.filter(([n, h]) => Y(h.y) < cy);
      const botPins = entries.filter(([n, h]) => Y(h.y) >= cy);

      if (c.type === 'display') {
        /* LCD 16×2: placa verde con su ventana y dos filas de caracteres, las
           16 patas por el borde de arriba. El cuerpo va **desplazado** de su
           hilera de patas —`cajaDibujada` trae su `dy`—, no centrado: es la
           diferencia entre una pantalla montada y una caja que la imita. */
        const ventana = { x: bx1 + bodyW * 0.06, y: by1 + bodyH * 0.08,
                          w: bodyW * 0.62, h: bodyH * 0.55 };
        s += `<rect class="lcd-body" x="${bx1}" y="${by1}" width="${bodyW}" height="${bodyH}" rx="2"/>`;
        s += `<rect class="lcd-window" x="${ventana.x}" y="${ventana.y}" width="${ventana.w}" height="${ventana.h}" rx="1.5"/>`;
        const filaH = ventana.h * 0.28;
        const filaY = [ventana.y + ventana.h * 0.22, ventana.y + ventana.h * 0.62];
        filaY.forEach(y => {
          s += `<rect class="lcd-text" x="${ventana.x + ventana.w * 0.06}" y="${y}" `
            + `width="${ventana.w * 0.88}" height="${filaH}" rx="1"/>`;
        });
        /* Los cuatro agujeros de montaje van en el borde del cuerpo que no
           lleva patas, que es donde los tiene la pieza. */
        const agH = Math.min(bodyH * 0.1, bodyW * 0.05);
        [[bx1 + bodyW * 0.1, by2 - agH * 1.6], [bx2 - bodyW * 0.1, by2 - agH * 1.6]].forEach(([x, y]) => {
          s += `<circle class="lcd-hole" cx="${x}" cy="${y}" r="${agH / 2}"/>`;
        });
        s += `<text class="lcd-ref" x="${bx2 - 4}" y="${by1 + bodyH * 0.2}" text-anchor="end">${c.ref}</text>`;
      } else if (c.type === 'acs712') {
        /* Módulo ACS712: PCB azul con borneras de tornillo (IP) y header (VCC/GND/OUT) */
        s += `<rect class="pcb-body" x="${bx1}" y="${by1}" width="${bodyW}" height="${bodyH}" rx="4"/>`;
        topPins.forEach(([n, h]) => {
          const x = X(h.x);
          s += `<rect class="term-block" x="${x - 8}" y="${by1 - 3}" width="16" height="12" rx="2"/>`;
          s += `<circle class="term-screw" cx="${x}" cy="${by1 + 3}" r="2.6"/>`;
        });
        if (botPins.length) {
          const hx = botPins.map(([n, h]) => X(h.x));
          const hx1 = Math.min(...hx) - 6, hx2 = Math.max(...hx) + 6;
          s += `<rect class="pcb-header" x="${hx1}" y="${by2 - 6}" width="${hx2 - hx1}" height="8" rx="1.5"/>`;
        }
        s += `<text class="pcb-ref" x="${cx}" y="${cy - 6}" text-anchor="middle">${c.ref}</text>`;
        s += `<text class="pcb-lbl" x="${cx}" y="${cy + 4}" text-anchor="middle">ACS712</text>`;
      } else if (c.type === 'mcu') {
        /* Placa estilo Arduino: PCB teal con dos filas de headers hembra */
        s += `<rect class="mcu-board" x="${bx1}" y="${by1}" width="${bodyW}" height="${bodyH}" rx="4"/>`;
        s += `<rect class="mcu-header" x="${bx1 + 3}" y="${by1 + 2}" width="${bodyW - 6}" height="6" rx="1.5"/>`;
        s += `<rect class="mcu-header" x="${bx1 + 3}" y="${by2 - 8}" width="${bodyW - 6}" height="6" rx="1.5"/>`;
        s += `<text class="pcb-ref" x="${cx}" y="${cy - 7}" text-anchor="middle">${c.ref}</text>`;
        s += `<text class="mcu-lbl" x="${cx}" y="${cy + 4}" text-anchor="middle">ARDUINO</text>`;
      } else {
        /* DIP real: cuerpo negro, muesca semicircular y punto de pin 1 */
        s += `<rect class="ic-body" x="${bx1}" y="${by1}" width="${bodyW}" height="${bodyH}" rx="3"/>`;
        /* Muesca en el lado corto de la pata 1 y punto junto a ella, como en
           el integrado de verdad; si el traductor lo gira, giran con él. */
        const p1 = dipPin1(c, idle);
        if (p1) {
          const left = X(p1.x) < cx, top = Y(p1.y) < cy;
          s += `<circle class="ic-notch" cx="${left ? bx1 : bx2}" cy="${cy}" r="5"/>`;
          s += `<circle class="ic-dot" cx="${left ? bx1 + 7 : bx2 - 7}" cy="${top ? by1 + 7 : by2 - 7}" r="1.5"/>`;
        } else {
          s += `<circle class="ic-notch" cx="${cx}" cy="${by1}" r="5"/>`;
          s += `<circle class="ic-dot" cx="${bx1 + 7}" cy="${by1 + 7}" r="1.5"/>`;
        }
        s += `<text class="ic-label" x="${cx}" y="${cy - 1}" text-anchor="middle">${c.ref}</text>`;
        s += `<text class="ic-type" x="${cx}" y="${cy + 8}" text-anchor="middle">${IC_NAMES[c.type] || c.type.toUpperCase()}</text>`;
      }

      /* Las patas libres de un DIP (offset y NC de un op-amp) también se
         pintan, sin punto de red: el encapsulado tiene todas sus patas. */
      idle.forEach(h => {
        const x = X(h.x), y = Y(h.y);
        s += bentPin(x, y, x, y < cy ? by1 : by2);
      });
      entries.forEach(([name, h]) => {
        const x = X(h.x), y = Y(h.y);
        const top = y < cy;
        const edgeY = top ? by1 : by2;
        s += bentPin(x, y, x, edgeY);
        s += `<circle class="jumper-dot" cx="${x}" cy="${y}" r="4" fill="${colors[h.net] || '#8fa3b8'}"/>`;
        s += `<text class="pin-lbl" x="${x}" y="${top ? y - 5 : y + 10}" text-anchor="middle">${name}</text>`;
      });
    }

    s += `</g>`;
  });

  return s;
}
