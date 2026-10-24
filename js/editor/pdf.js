/* ============================================================
   PDF mínimo, sin dependencias
   ------------------------------------------------------------
   El proyecto no usa empaquetador ni librerías externas, así que el
   PDF se arma a mano. Cada página es una imagen JPEG a página
   completa: el navegador ya nos da el JPEG comprimido
   (`canvas.toDataURL('image/jpeg')`), que en PDF se incrusta con el
   filtro `DCTDecode` — el único que no obliga a recomprimir nada.

   Aquí solo se envuelve esa imagen en la estructura PDF: catálogo,
   árbol de páginas, objeto de imagen, flujo de contenido, tabla
   `xref` y tráiler.

   Se escribe como bytes (`Uint8Array`), no como texto: las imágenes
   son binarias y, si se tratasen como cadenas, los desplazamientos
   de la tabla `xref` dejarían de cuadrar y ningún lector abriría el
   archivo.
   ============================================================ */

/* A4 en puntos PostScript (1 pt = 1/72 de pulgada). */
export const A4_W = 595.28;
export const A4_H = 841.89;

/* Número sin ceros de relleno, que es como lo espera el PDF. */
function num(n) { return String(Math.round(n * 100) / 100); }

/* El canvas entrega el JPEG como data URL base64; aquí se pasa a
   bytes crudos, que es lo que va dentro del flujo de la imagen. */
export function jpegBytesFromCanvas(canvas, quality = 0.92) {
  const url = canvas.toDataURL('image/jpeg', quality);
  const b64 = url.slice(url.indexOf(',') + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/* ------------------------------------------------------------
   buildPdf(paginas)
   ------------------------------------------------------------
   `paginas` es una lista de `{ canvas, width, height }`, donde
   `width`/`height` son el tamaño de ESA página en puntos. El orden de
   la lista es el orden del PDF. Se admiten tamaños distintos por
   página porque el esquema pide vertical y la protoboard, que es una
   tira muy ancha, se lee mucho mejor en horizontal.

   También se acepta un canvas suelto: en ese caso se usa A4 vertical.
   ------------------------------------------------------------ */
export function buildPdf(paginas, opts = {}) {
  const quality = opts.quality == null ? 0.92 : opts.quality;

  const pages = paginas.map(p => {
    if (p && p.canvas) return { canvas: p.canvas, w: p.width || A4_W, h: p.height || A4_H };
    return { canvas: p, w: opts.width || A4_W, h: opts.height || A4_H };
  });

  const enc = new TextEncoder();
  const chunks = [];
  let length = 0;

  /* Todo pasa por aquí: así se sabe en qué byte empieza cada objeto,
     que es justo lo que necesita la tabla xref. */
  const push = part => {
    const bytes = typeof part === 'string' ? enc.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };

  /* Comentario binario: marca el archivo como binario para las
     herramientas que inspeccionan los primeros bytes. */
  push('%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n');

  const n = pages.length;
  const totalObjs = 2 + n * 3; /* catálogo + páginas + (página, imagen, contenido) × n */
  const offsets = new Array(totalObjs + 1).fill(0);

  /* 1) Catálogo. */
  offsets[1] = length;
  push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  /* 2) Árbol de páginas. */
  const kids = [];
  for (let i = 0; i < n; i++) kids.push((3 + i * 3) + ' 0 R');
  offsets[2] = length;
  push('2 0 obj\n<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>\nendobj\n');

  /* 3) Cada página con su imagen y su flujo de contenido. */
  for (let i = 0; i < n; i++) {
    const pageId = 3 + i * 3;
    const imgId = pageId + 1;
    const contentId = pageId + 2;
    const bytes = jpegBytesFromCanvas(pages[i].canvas, quality);
    const pw = pages[i].w, ph = pages[i].h;

    offsets[pageId] = length;
    push(pageId + ' 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(pw) + ' ' + num(ph) + ']'
      + ' /Resources << /XObject << /Im0 ' + imgId + ' 0 R >> >>'
      + ' /Contents ' + contentId + ' 0 R >>\nendobj\n');

    offsets[imgId] = length;
    push(imgId + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + pages[i].canvas.width
      + ' /Height ' + pages[i].canvas.height
      + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + bytes.length + ' >>\nstream\n');
    push(bytes);
    push('\nendstream\nendobj\n');

    /* El contenido escala la imagen (1 unidad de imagen = 1 pt) hasta
       cubrir la página entera. */
    const content = 'q ' + num(pw) + ' 0 0 ' + num(ph) + ' 0 0 cm /Im0 Do Q';
    offsets[contentId] = length;
    push(contentId + ' 0 obj\n<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream\nendobj\n');
  }

  /* 4) Tabla xref. Cada entrada ocupa exactamente 20 bytes. */
  const xrefOffset = length;
  const count = totalObjs + 1;
  let xref = 'xref\n0 ' + count + '\n0000000000 65535 f \n';
  for (let id = 1; id <= totalObjs; id++) {
    xref += String(offsets[id]).padStart(10, '0') + ' 00000 n \n';
  }
  push(xref);

  /* 5) Tráiler. */
  push('trailer\n<< /Size ' + count + ' /Root 1 0 R >>\nstartxref\n' + xrefOffset + '\n%%EOF\n');

  return new Blob(chunks, { type: 'application/pdf' });
}
