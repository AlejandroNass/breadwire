/* La apariencia de un subcircuito: el dibujo con el que se representa una
   hoja cuando se coloca como pieza.

   En Logisim esto se hace con las herramientas de dibujo: la hoja, vista
   como pieza, es un rectángulo con sus patas y encima se puede pintar lo
   que se quiera (un símbolo de sumador, una Σ, el contorno de un
   contador). Aquí el dibujo se escribe —una línea por trazo— y se ve en
   el acto en el panel y en el plano. Es la misma idea que los términos
   del PLA o los vectores de prueba, que también se escriben: un editor
   de ratón para cuatro trazos cuesta más de lo que aporta, y así la
   apariencia viaja con el subcircuito como texto, sin sorpresas.

   Las coordenadas son de un cuadro de 100 × 60 (x a la derecha, y hacia
   abajo) y se escalan al tamaño real de la pieza conservando la
   proporción, para que el mismo dibujo valga para una hoja de dos patas
   y para una de veinte.

   Trazos:
     rect x y ancho alto
     circle cx cy radio
     line x1 y1 x2 y2
     poly x1 y1 x2 y2 x3 y3 …
     text x y el texto que sea

   Las líneas que empiezan por `#` son comentarios. */

export const ART_W = 100;
export const ART_H = 60;

const NUM = /^-?\d+(?:\.\d+)?$/;

/* Lee el texto y devuelve los trazos. No lanza: devuelve `error` con la
   línea que no entiende, que es lo que el panel enseña debajo. */
export function parseArt(text) {
  const shapes = [];
  let error = null;
  const lines = String(text == null ? '' : text).split(/\r?\n/);

  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const parts = line.split(/\s+/);
    const kind = parts[0].toLowerCase();
    const nums = [];
    let k = 1;
    while (k < parts.length && NUM.test(parts[k])) { nums.push(Number(parts[k])); k++; }
    const rest = parts.slice(k).join(' ');

    const need = n => {
      if (nums.length < n) throw new Error('faltan números');
    };

    try {
      if (kind === 'rect') {
        need(4);
        shapes.push({ k: 'rect', x: nums[0], y: nums[1], w: nums[2], h: nums[3] });
      } else if (kind === 'circle') {
        need(3);
        shapes.push({ k: 'circle', cx: nums[0], cy: nums[1], r: nums[2] });
      } else if (kind === 'line') {
        need(4);
        shapes.push({ k: 'line', x1: nums[0], y1: nums[1], x2: nums[2], y2: nums[3] });
      } else if (kind === 'poly') {
        if (nums.length < 4 || nums.length % 2) throw new Error('hacen falta pares de coordenadas');
        const pts = [];
        for (let j = 0; j < nums.length; j += 2) pts.push([nums[j], nums[j + 1]]);
        shapes.push({ k: 'poly', pts });
      } else if (kind === 'text') {
        need(2);
        if (!rest) throw new Error('falta el texto');
        shapes.push({ k: 'text', x: nums[0], y: nums[1], text: rest });
      } else {
        throw new Error('no sé qué es «' + parts[0] + '»');
      }
    } catch (e) {
      if (!error) error = 'línea ' + (i + 1) + ': ' + e.message;
    }
  });

  return { shapes, error };
}

/* Escala del cuadro de 100 × 60 a la caja real, sin deformar. */
export function artFit(box) { return fit(box); }

function fit(box) {
  const s = Math.min(box.w / ART_W, box.h / ART_H);
  return {
    s,
    dx: box.x + (box.w - ART_W * s) / 2,
    dy: box.y + (box.h - ART_H * s) / 2
  };
}

export function artBox(shapes) {
  if (!shapes || !shapes.length) return { x: 0, y: 0, w: ART_W, h: ART_H };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  };
  for (const s of shapes) {
    if (s.k === 'rect') { add(s.x, s.y); add(s.x + s.w, s.y + s.h); }
    else if (s.k === 'circle') { add(s.cx - s.r, s.cy - s.r); add(s.cx + s.r, s.cy + s.r); }
    else if (s.k === 'line') { add(s.x1, s.y1); add(s.x2, s.y2); }
    else if (s.k === 'poly') for (const p of s.pts) add(p[0], p[1]);
    else if (s.k === 'text') add(s.x, s.y);
  }
  if (!Number.isFinite(x0)) return { x: 0, y: 0, w: ART_W, h: ART_H };
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

/* Los trazos como SVG dentro de una caja. `cls` es la clase del grupo,
   para que el CSS decida el color (y el tema oscuro no se pelee). */
export function artToSvg(shapes, box, cls = 'dg-art') {
  if (!shapes || !shapes.length) return '';
  const f = fit(box);
  const px = v => (f.dx + v * f.s).toFixed(1);
  const py = v => (f.dy + v * f.s).toFixed(1);
  const out = [];
  for (const s of shapes) {
    if (s.k === 'rect') {
      out.push(`<rect x="${px(s.x)}" y="${py(s.y)}" width="${(s.w * f.s).toFixed(1)}" height="${(s.h * f.s).toFixed(1)}" rx="${(2 * f.s).toFixed(1)}"/>`);
    } else if (s.k === 'circle') {
      out.push(`<circle cx="${px(s.cx)}" cy="${py(s.cy)}" r="${(s.r * f.s).toFixed(1)}"/>`);
    } else if (s.k === 'line') {
      out.push(`<line x1="${px(s.x1)}" y1="${py(s.y1)}" x2="${px(s.x2)}" y2="${py(s.y2)}"/>`);
    } else if (s.k === 'poly') {
      out.push(`<polyline points="${s.pts.map(p => px(p[0]) + ',' + py(p[1])).join(' ')}"/>`);
    } else if (s.k === 'text') {
      /* El tamaño se ata a la escala para que un rótulo grande en el
         cuadro no se coma la pieza al encogerse. */
      const size = Math.max(6, Math.min(18, 9 * f.s));
      out.push(`<text x="${px(s.x)}" y="${py(s.y)}" text-anchor="middle" font-size="${size.toFixed(1)}">${escapeText(s.text)}</text>`);
    }
  }
  return `<g class="${cls}">${out.join('')}</g>`;
}

function escapeText(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* ---------- puntos de control ----------
   En Logisim, «Añadir punto de control» mete un vértice en el trazo que
   se está dibujando y «Quitar punto de control» lo borra: son los
   tiradores que se arrastran para que una línea recta se doble.

   Aquí el trazo es texto, así que el punto de control es un vértice de
   un `poly` (o de una `line`, que al añadirle uno pasa a `poly`). Todo
   se hace sobre el texto y devuelve texto: el editor no guarda un
   segundo modelo del dibujo que se pueda separar del que se escribe.

   Las tres funciones son puras y no lanzan: devuelven `{ text, error }`
   y, cuando sale bien, también el trazo y el vértice que quedan
   seleccionados, para que el panel sepa qué enseñar. */

const fmtNum = n => {
  const v = Math.round(Number(n) * 100) / 100;
  return String(v);
};

const polyLine = (pts, indent) => indent + 'poly ' + pts.map(p => fmtNum(p[0]) + ' ' + fmtNum(p[1])).join(' ');

/* Los trazos que admiten puntos de control, con el número de línea del
   texto en el que están. */
export function artControlShapes(text) {
  const out = [];
  const lines = String(text == null ? '' : text).split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const parsed = parseArt(line);
    if (parsed.error || !parsed.shapes.length) return;
    const s = parsed.shapes[0];
    if (s.k === 'poly') out.push({ line: i, kind: 'poly', pts: s.pts });
    else if (s.k === 'line') out.push({ line: i, kind: 'line', pts: [[s.x1, s.y1], [s.x2, s.y2]] });
  });
  return out;
}

/* Todos los vértices de todos los trazos, en coordenadas del cuadro
   100 × 60. Es lo que el panel dibuja como tiradores. */
export function artControlPoints(text) {
  const out = [];
  for (const s of artControlShapes(text)) {
    s.pts.forEach((p, i) => out.push({ line: s.line, i, x: p[0], y: p[1], kind: s.kind }));
  }
  return out;
}

/* Añade un vértice en medio del segmento `seg` (0 = del primer punto al
   segundo) del trazo que está en la línea `line`. Sin `line`, se toma el
   último trazo del dibujo, que es lo que hace el menú cuando no hay nada
   seleccionado: se ve lo que se acaba de escribir. */
export function artAddControl(text, line, seg) {
  const src = String(text == null ? '' : text);
  const shapes = artControlShapes(src);
  if (!shapes.length) return { text: src, error: 'no hay ningún trazo «line» o «poly» al que añadirle un punto' };
  const shape = line == null ? shapes[shapes.length - 1] : shapes.find(s => s.line === line);
  if (!shape) return { text: src, error: 'esa línea no es un trazo «line» o «poly»' };

  const maxSeg = shape.pts.length - 2;
  /* Sin segmento dicho, el más largo: es el que se quiere doblar. Elegir
     «el último» sería arbitrario, y elegir «el primero» también. */
  let at = seg;
  if (at == null) {
    let best = -1;
    for (let i = 0; i <= maxSeg; i++) {
      const d = Math.hypot(shape.pts[i + 1][0] - shape.pts[i][0], shape.pts[i + 1][1] - shape.pts[i][1]);
      if (d > best) { best = d; at = i; }
    }
  }
  at = Math.max(0, Math.min(maxSeg, at));
  const a = shape.pts[at];
  const b = shape.pts[at + 1];
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const pts = shape.pts.slice(0, at + 1).concat([mid], shape.pts.slice(at + 1));

  const lines = src.split(/\r?\n/);
  const indent = (lines[shape.line].match(/^\s*/) || [''])[0];
  lines[shape.line] = polyLine(pts, indent);
  return { text: lines.join('\n'), line: shape.line, i: at + 1, error: null };
}

/* Quita el vértice `i` del trazo de la línea `line`. Una `line` tiene dos
   puntos fijos y no se le puede quitar ninguno: se dice, no se convierte
   en otra cosa a escondidas. */
export function artRemoveControl(text, line, i) {
  const src = String(text == null ? '' : text);
  const shapes = artControlShapes(src);
  if (!shapes.length) return { text: src, error: 'no hay ningún trazo «line» o «poly» al que quitarle un punto' };
  const shape = line == null ? shapes[shapes.length - 1] : shapes.find(s => s.line === line);
  if (!shape) return { text: src, error: 'esa línea no es un trazo «line» o «poly»' };
  if (shape.kind === 'line') return { text: src, error: 'una línea tiene dos puntos fijos: conviértela en «poly» para poder quitarlos' };
  if (shape.pts.length <= 2) return { text: src, error: 'el trazo ya tiene dos puntos, los mínimos' };

  const at = i == null ? shape.pts.length - 1 : Math.max(0, Math.min(shape.pts.length - 1, i));
  const pts = shape.pts.slice(0, at).concat(shape.pts.slice(at + 1));

  const lines = src.split(/\r?\n/);
  const indent = (lines[shape.line].match(/^\s*/) || [''])[0];
  lines[shape.line] = polyLine(pts, indent);
  const next = Math.min(at, pts.length - 1);
  return { text: lines.join('\n'), line: shape.line, i: next, error: null };
}

/* El dibujo de ejemplo que se ofrece al empezar: un rectángulo con una
   raya dentro, para que se vea que ahí se puede dibujar algo. */
export const ART_EJEMPLO = [
  '# Un trazo por línea. Cuadro de 100 × 60.',
  'rect 8 8 84 44',
  'text 50 38 Σ'
].join('\n');
