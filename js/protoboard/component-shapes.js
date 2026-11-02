import { cuerpoPieza } from '../parts/packages.js';
import { P } from './config.js';

/* El cuerpo de la resistencia, con la caja que le toca por ficha.
   `caja` viene en unidades de dibujo (`cuerpoPieza('resistor', P)`); si no
   llega se pide aquí, para que una llamada suelta —las pruebas la hacen—
   no dibuje una resistencia de un tamaño que no es el suyo. */
export function resistorBodySVG(cx, cy, horizontal, bandSpec, caja) {
  const cajaPieza = caja || cuerpoPieza('resistor', P);
  const len = cajaPieza.w, thick = cajaPieza.h;
  const r = thick / 2;
  /* Las bandas, en proporción al cuerpo: en una resistencia de verdad van
     agrupadas en un extremo y la de tolerancia, separada, en el otro. Con
     las posiciones escritas a mano para 30 unidades, en cuanto el cuerpo
     creció se quedaban amontonadas a la izquierda. */
  const banda = len * 0.075;
  const enLargo = [0.15, 0.28, 0.41, 0.82].map(f => len * f);
  let s = '';
  const RB = window.WIREBOARD_RES || null;
  /* Colores por defecto (resistencia sin bandas definidas) */
  let colors = ['#c0392b', '#c0392b', '#6b3a1a', '#d4a017'];
  if (RB && bandSpec) {
    const hex = k => { const c = RB.colorOf(k); return c ? c.hex : null; };
    colors = [
      hex(bandSpec.d1),
      hex(bandSpec.d2),
      hex(bandSpec.mult),
      bandSpec.tol === 'sin' ? null : hex(bandSpec.tol)
    ];
  }
  if (horizontal) {
    const x1 = cx - len / 2, y1 = cy - thick / 2;
    s += `<rect class="res-body" x="${x1}" y="${y1}" width="${len}" height="${thick}" rx="${r}"/>`;
    colors.forEach((col, i) => {
      if (!col) return;
      s += `<rect x="${x1 + enLargo[i] - banda / 2}" y="${y1 + 0.5}" width="${banda}" height="${thick - 1}" fill="${col}"/>`;
    });
    s += `<rect x="${x1 + r}" y="${y1 + 1.5}" width="${len - thick}" height="1.6" fill="rgba(255,255,255,.4)" rx="0.8"/>`;
  } else {
    const x1 = cx - thick / 2, y1 = cy - len / 2;
    s += `<rect class="res-body" x="${x1}" y="${y1}" width="${thick}" height="${len}" rx="${r}"/>`;
    colors.forEach((col, i) => {
      if (!col) return;
      s += `<rect x="${x1 + 0.5}" y="${y1 + enLargo[i] - banda / 2}" width="${thick - 1}" height="${banda}" fill="${col}"/>`;
    });
    s += `<rect x="${x1 + 1.5}" y="${y1 + r}" width="1.6" height="${len - thick}" fill="rgba(255,255,255,.4)" rx="0.8"/>`;
  }
  return s;
}

export function transistorBodySVG(c) {
  const pkg = c.package || 'TO-92';
  const dir = c._bodyDir;
  const cx = c._bodyCX;
  const pinY = c._pinY;
  const gap = 8;
  /* El alto sale de la ficha (`c._bodyH`), no de un número escrito aquí:
     TO-92 mide 4,2 mm y TO-220 4,5, y el dibujo los ponía a 22 y 32
     unidades —2,15 y 3,12 mm— sin compararlos con nada. */
  const bodyH = c._bodyH || (pkg === 'TO-220' ? 32 : 22);

  let s = '';
  if (pkg === 'TO-220') {
    const bodyW = c._bodyW;
    const bodyTop = dir === -1 ? pinY - gap - bodyH : pinY + gap;
    const bodyBot = bodyTop + bodyH;
    const tabH = bodyH * 0.45, tabW = bodyW * 0.42;
    const tabTop = dir === -1 ? bodyTop - tabH : bodyBot;
    const tabBot = tabTop + tabH;
    c._bodyTop = bodyTop; c._bodyBot = bodyBot;

    s += `<rect class="to220-tab" x="${cx - tabW / 2}" y="${tabTop}" width="${tabW}" height="${tabH}" rx="2"/>`;
    s += `<circle class="to220-hole" cx="${cx}" cy="${(tabTop + tabBot) / 2}" r="3.2"/>`;
    s += `<rect class="to220-body" x="${cx - bodyW / 2}" y="${bodyTop}" width="${bodyW}" height="${bodyH}" rx="3"/>`;
    s += `<path class="to220-bevel" d="M${cx - bodyW / 2 + 4},${bodyTop} L${cx - bodyW / 2},${bodyTop + 4} L${cx - bodyW / 2},${bodyTop} Z"/>`;
    s += `<rect class="to220-shine" x="${cx - bodyW / 2 + 4}" y="${bodyTop + 5}" width="1.8" height="${bodyH - 10}" rx="0.9"/>`;
    s += `<text class="to220-ref" x="${cx}" y="${bodyTop + bodyH / 2 + 3}" text-anchor="middle">${c.ref}</text>`;
  } else {
    const bodyW = c._bodyW;
    const bodyTop = dir === -1 ? pinY - gap - bodyH : pinY + gap;
    const bodyBot = bodyTop + bodyH;
    c._bodyTop = bodyTop; c._bodyBot = bodyBot;

    s += `<rect class="to92-body" x="${cx - bodyW / 2}" y="${bodyTop}" width="${bodyW}" height="${bodyH}" rx="6"/>`;
    s += `<path class="to92-shine" d="M${cx - bodyW / 2 + 4},${bodyTop + 4} L${cx + bodyW / 2 - 4},${bodyTop + 4}"/>`;
    const label = c.subtype || 'NPN';
    s += `<text class="to92-label" x="${cx}" y="${bodyTop + bodyH / 2 + 3}" text-anchor="middle">${label}</text>`;
    const refY = dir === -1 ? c._bodyTop - 3 : c._bodyBot + 9;
    s += `<text class="to92-ref" x="${cx}" y="${refY}" text-anchor="middle">${c.ref}</text>`;
  }
  return s;
}
