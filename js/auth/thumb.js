/* ============================================================
   La miniatura de un proyecto
   ============================================================
   No es una captura de pantalla: es un dibujo del propio proyecto
   (placas, integrados, cables) hecho sobre un `canvas`. Tres motivos:

   1. Una captura del SVG del montaje saldría sin estilos: el SVG se
      pinta con clases de CSS, y al rasterizarlo suelto se pierde todo.
   2. La miniatura se puede hacer **en cualquier página**, incluso en
      «Mis proyectos», donde no hay montaje dibujado.
   3. Sale igual en los ocho temas, así que la rejilla no parpadea.

   `thumbShapes()` es la parte pura (se prueba en node); `renderThumb()`
   solo pinta esas formas.
   ============================================================ */

export const THUMB_W = 480;
export const THUMB_H = 300;

function clampNum(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/* Un punto sirve si está y sus dos coordenadas son números de verdad.
   `Infinity` y `NaN` se cuelan en proyectos importados de cualquier
   sitio; dibujarlos sacaría el resto del lienzo fuera. */
function okPt(p) {
  return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
}

/* Saca los cables y las piezas de un proyecto, sea analógico o digital,
   en coordenadas del proyecto. */
function partsOf(project) {
  const kind = project && project.kind;
  const wires = [];
  const boxes = [];
  if (kind === 'digital') {
    const d = project.digital || {};
    const lab = d.lab || {};
    const cir = d.circuit || {};
    for (const w of lab.wires || []) if (w && okPt(w.a) && okPt(w.b)) wires.push([w.a, w.b]);
    for (const w of cir.wires || []) if (w && okPt(w.a) && okPt(w.b)) wires.push([w.a, w.b]);
    /* En el laboratorio la pieza se coloca por columna y banda. Se
       dibujan TODAS (los LED y los interruptores también): una miniatura
       con solo los integrados no se parece al montaje. */
    for (const c of lab.comps || []) {
      if (!c || !Number.isFinite(c.col) || !Number.isFinite(c.band)) continue;
      const chip = c.kind === 'chip';
      boxes.push({ x: c.col, y: c.band, w: chip ? 6 : 2, h: chip ? 3 : 2, chip });
    }
    for (const c of cir.comps || []) {
      if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.y)) continue;
      boxes.push({ x: c.x, y: c.y, w: 3, h: 2, chip: false });
    }
  } else {
    const a = project && project.analog ? project.analog : {};
    const ed = a.editor || {};
    for (const w of ed.wires || []) {
      /* Se saltan los puntos rotos y se sigue con el resto: un tramo
         menos es mejor que un dibujo que se sale de la tarjeta. */
      const pts = ((w && w.pts) || []).filter(okPt);
      for (let i = 1; i < pts.length; i++) wires.push([pts[i - 1], pts[i]]);
    }
    for (const c of ed.comps || []) {
      if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.y)) continue;
      boxes.push({ x: c.x, y: c.y, w: 2, h: 2, chip: c.type === 'dip' || c.type === 'ic' });
    }
  }
  return { wires, boxes };
}

/* Formas normalizadas al lienzo: `rect`, `line` y `dot`, con colores por
   papel (no por tema) para que la miniatura se vea igual en todas. */
export function thumbShapes(project, w = THUMB_W, h = THUMB_H) {
  const shapes = [];
  const { wires, boxes } = partsOf(project || {});
  const pad = 14;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const take = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  };
  for (const [a, b] of wires) { take(a.x, a.y); take(b.x, b.y); }
  for (const bx of boxes) { take(bx.x, bx.y); take(bx.x + bx.w, bx.y + bx.h); }

  if (!Number.isFinite(minX)) {
    /* Proyecto vacío: una placa en el centro, que se lee mejor que un
       lienzo en blanco. */
    shapes.push({ t: 'rect', x: w * 0.14, y: h * 0.3, w: w * 0.72, h: h * 0.4, r: 10, fill: 'board' });
    shapes.push({ t: 'rect', x: w * 0.42, y: h * 0.42, w: w * 0.16, h: h * 0.16, r: 4, fill: 'chip' });
    return shapes;
  }

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY);
  const offX = (w - spanX * scale) / 2 - minX * scale;
  const offY = (h - spanY * scale) / 2 - minY * scale;
  const X = x => offX + x * scale;
  const Y = y => offY + y * scale;

  for (const bx of boxes) {
    const x = X(bx.x), y = Y(bx.y);
    const bw = Math.max(6, bx.w * scale), bh = Math.max(6, bx.h * scale);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(bw) || !Number.isFinite(bh)) continue;
    shapes.push({ t: 'rect', x, y, w: bw, h: bh, r: 3, fill: bx.chip ? 'chip' : 'part' });
  }
  for (const [a, b] of wires) {
    const x1 = X(a.x), y1 = Y(a.y), x2 = X(b.x), y2 = Y(b.y);
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) continue;
    shapes.push({ t: 'line', x1, y1, x2, y2 });
  }
  return shapes;
}

const COLORS = {
  bg: '#15171a',
  board: '#2b2f36',
  chip: '#5d6775',
  part: '#8a939f',
  wire: '#39c0d4'
};

export function drawThumb(canvas, shapes, w = THUMB_W, h = THUMB_H) {
  if (!canvas || !canvas.getContext) return false;
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) return false;
  g.fillStyle = COLORS.bg;
  g.fillRect(0, 0, w, h);
  /* Rejilla suave: da la sensación de protoboard sin dibujarla entera. */
  g.strokeStyle = 'rgba(255,255,255,.045)';
  g.lineWidth = 1;
  for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, h); g.stroke(); }
  for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(w, y + .5); g.stroke(); }

  g.lineCap = 'round';
  for (const s of shapes) {
    if (s.t === 'line') {
      g.strokeStyle = COLORS.wire;
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); g.stroke();
    }
  }
  for (const s of shapes) {
    if (s.t !== 'rect') continue;
    g.fillStyle = COLORS[s.fill] || COLORS.part;
    const r = clampNum(s.r || 0, 0, Math.min(s.w, s.h) / 2);
    g.beginPath();
    if (typeof g.roundRect === 'function') g.roundRect(s.x, s.y, s.w, s.h, r);
    else g.rect(s.x, s.y, s.w, s.h);
    g.fill();
  }
  return true;
}

/* Devuelve un `Blob` WebP (o PNG si el navegador no sabe WebP). Si no
   hay `document`, devuelve `null` y quien llame sigue sin miniatura. */
export function renderThumb(project, opts = {}) {
  const w = opts.w || THUMB_W;
  const h = opts.h || THUMB_H;
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return Promise.resolve(null);
  }
  const canvas = document.createElement('canvas');
  drawThumb(canvas, thumbShapes(project, w, h), w, h);
  return new Promise(resolve => {
    if (typeof canvas.toBlob !== 'function') { resolve(null); return; }
    canvas.toBlob(blob => {
      if (blob) { resolve(blob); return; }
      /* Safari viejo: sin WebP, PNG. */
      canvas.toBlob(b => resolve(b), 'image/png');
    }, 'image/webp', 0.8);
  });
}
