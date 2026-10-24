export function resistorBodySVG(cx, cy, horizontal, bandSpec) {
  const len = 30, thick = 11;
  const r = thick / 2;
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
    const bandXs = [x1 + 7, x1 + 12, x1 + 17, x1 + 24];
    colors.forEach((col, i) => {
      if (!col) return;
      s += `<rect x="${bandXs[i] - 1.25}" y="${y1 + 0.5}" width="2.5" height="${thick - 1}" fill="${col}"/>`;
    });
    s += `<rect x="${x1 + r}" y="${y1 + 1.5}" width="${len - thick}" height="1.6" fill="rgba(255,255,255,.4)" rx="0.8"/>`;
  } else {
    const x1 = cx - thick / 2, y1 = cy - len / 2;
    s += `<rect class="res-body" x="${x1}" y="${y1}" width="${thick}" height="${len}" rx="${r}"/>`;
    const bandYs = [y1 + 7, y1 + 12, y1 + 17, y1 + 24];
    colors.forEach((col, i) => {
      if (!col) return;
      s += `<rect x="${x1 + 0.5}" y="${bandYs[i] - 1.25}" width="${thick - 1}" height="2.5" fill="${col}"/>`;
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

  let s = '';
  if (pkg === 'TO-220') {
    const bodyW = c._bodyW, bodyH = 32;
    const bodyTop = dir === -1 ? pinY - gap - bodyH : pinY + gap;
    const bodyBot = bodyTop + bodyH;
    const tabH = 12, tabW = bodyW * 0.42;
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
    const bodyW = c._bodyW, bodyH = 22;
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
