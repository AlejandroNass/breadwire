'use strict';

/* Comparar capturas sin dependencias (plan 05 · U-07).
   Playwright devuelve PNG; aquí se descomprime con zlib y se comparan los
   píxeles. No se usa pixelmatch/pngjs a propósito: el proyecto no tiene
   `node_modules` y una sonda visual no puede depender de que alguien los
   instale. Cubre lo que produce Chrome: 8 bits, RGB/RGBA, sin entrelazar. */

const zlib = require('zlib');

const SIGN = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

function decodePng(buf) {
  if (!buf || buf.length < 8 || !buf.subarray(0, 8).equals(SIGN)) throw new Error('no es un PNG');
  let p = 8;
  let w = 0, h = 0, depth = 0, color = 0, interlace = 0;
  const idat = [];
  while (p + 8 <= buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      depth = data[8];
      color = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (depth !== 8 || interlace !== 0) throw new Error('PNG no soportado (depth ' + depth + ', interlace ' + interlace + ')');
  const bpp = color === 6 ? 4 : color === 2 ? 3 : color === 0 ? 1 : 0;
  if (!bpp) throw new Error('color type no soportado: ' + color);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(w * h * 4);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = Buffer.alloc(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (ft === 1) v += a;
      else if (ft === 2) v += b;
      else if (ft === 3) v += (a + b) >> 1;
      else if (ft === 4) {
        const pp = a + b - c;
        const pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[x] = v & 0xff;
    }
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (bpp === 4) {
        out[i] = cur[x * 4]; out[i + 1] = cur[x * 4 + 1];
        out[i + 2] = cur[x * 4 + 2]; out[i + 3] = cur[x * 4 + 3];
      } else if (bpp === 3) {
        out[i] = cur[x * 3]; out[i + 1] = cur[x * 3 + 1];
        out[i + 2] = cur[x * 3 + 2]; out[i + 3] = 255;
      } else {
        out[i] = out[i + 1] = out[i + 2] = cur[x]; out[i + 3] = 255;
      }
    }
    prev = cur;
  }
  return { w, h, data: out };
}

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

function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([SIGN, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/* `channel` es la diferencia máxima por canal que se perdona (ruido de
   antialiasing). `tolerance` es la fracción de píxeles distintos. */
function comparePng(aBuf, bBuf, opts = {}) {
  const tolerance = opts.tolerance == null ? 0.005 : opts.tolerance;
  const channel = opts.channel == null ? 12 : opts.channel;
  const a = decodePng(aBuf);
  const b = decodePng(bBuf);
  if (a.w !== b.w || a.h !== b.h) {
    return { ok: false, ratio: 1, diff: a.w * a.h, total: a.w * a.h, width: a.w, height: a.h, png: null, reason: 'tamaño distinto' };
  }
  const total = a.w * a.h;
  let diff = 0;
  const out = Buffer.alloc(total * 4);
  for (let i = 0; i < total; i++) {
    const k = i * 4;
    const d = Math.max(
      Math.abs(a.data[k] - b.data[k]),
      Math.abs(a.data[k + 1] - b.data[k + 1]),
      Math.abs(a.data[k + 2] - b.data[k + 2]),
      Math.abs(a.data[k + 3] - b.data[k + 3])
    );
    if (d > channel) {
      diff++;
      out[k] = 255; out[k + 1] = 40; out[k + 2] = 60; out[k + 3] = 255;
    } else {
      const g = (a.data[k] + a.data[k + 1] + a.data[k + 2]) / 3 | 0;
      out[k] = out[k + 1] = out[k + 2] = g; out[k + 3] = 255;
    }
  }
  const ratio = total ? diff / total : 0;
  return {
    ok: ratio <= tolerance, ratio, diff, total, width: a.w, height: a.h,
    png: encodePng(a.w, a.h, out), reason: ratio > tolerance ? 'píxeles distintos' : ''
  };
}

module.exports = { decodePng, encodePng, comparePng };
