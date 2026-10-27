'use strict';

/* Iconos de la PWA (plan 06 · N-15), sin dependencias.
   Un PNG se escribe a mano: firma, IHDR, IDAT (zlib) e IEND. El dibujo
   es una placa oscura con pistas cian y agujeros, que es lo que hace
   breadwire; no se usa texto para que se lea a 48 px. */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'icons');

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function canvas(size) {
  const px = Buffer.alloc(size * size * 4);
  const set = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    if (a >= 255) { px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255; return; }
    const t = a / 255;
    px[i] = Math.round(px[i] * (1 - t) + r * t);
    px[i + 1] = Math.round(px[i + 1] * (1 - t) + g * t);
    px[i + 2] = Math.round(px[i + 2] * (1 - t) + b * t);
    px[i + 3] = Math.max(px[i + 3], a);
  };
  const round = (x, y, w, h, r, c) => {
    for (let yy = Math.floor(y); yy < y + h; yy++) {
      for (let xx = Math.floor(x); xx < x + w; xx++) {
        const dx = Math.max(x + r - xx, 0, xx - (x + w - r));
        const dy = Math.max(y + r - yy, 0, yy - (y + h - r));
        if (dx * dx + dy * dy <= r * r) set(xx, yy, ...c);
      }
    }
  };
  const disc = (cx, cy, rad, c) => {
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++) {
      for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
        const dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy <= rad * rad) set(x, y, ...c);
      }
    }
  };
  return { px, set, round, disc };
}

function draw(size) {
  const c = canvas(size);
  const u = size / 512;
  /* Fondo redondeado, casi negro cálido. */
  c.round(0, 0, size, size, 96 * u, [20, 17, 15, 255]);
  /* Placa. */
  c.round(62 * u, 62 * u, 388 * u, 388 * u, 40 * u, [45, 34, 26, 255]);
  /* Pistas cian: una vertical y dos horizontales, con sus codos. */
  const cyan = [0, 224, 255, 255];
  const trace = (x, y, w, h) => c.round(x * u, y * u, w * u, h * u, 5 * u, cyan);
  trace(150, 104, 10, 300);
  trace(150, 104, 214, 10);
  trace(354, 104, 10, 140);
  trace(150, 236, 214, 10);
  trace(260, 236, 10, 168);
  /* Agujeros de la protoboard. */
  const hole = [12, 10, 9, 255];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 8; col++) {
      c.disc((110 + col * 42) * u, (330 + row * 24) * u, 5 * u, hole);
    }
  }
  /* Un LED encendido en el cruce. */
  c.disc(354 * u, 236 * u, 16 * u, [255, 92, 76, 255]);
  c.disc(354 * u, 236 * u, 8 * u, [255, 226, 200, 255]);
  return c.px;
}

fs.mkdirSync(OUT, { recursive: true });
for (const size of [192, 512]) {
  const file = path.join(OUT, `icon-${size}.png`);
  fs.writeFileSync(file, png(size, size, draw(size)));
  console.log('escrito', path.relative(ROOT, file));
}
