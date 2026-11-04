/* ============================================================
   El dibujo que se entrega · común a los cuatro entornos (F1.17 · D-19)
   ------------------------------------------------------------
   Un trabajo no se entrega en JSON: se entrega en una imagen. Esto es lo
   que convierte un `<svg>` de la página en un archivo que se abre igual en
   el navegador, en Inkscape o pegado en un informe, y en un PNG que se
   puede imprimir.

   El SVG se lleva sus estilos DENTRO. Un `<svg>` copiado tal cual pierde
   el CSS de la página y sale en negro sobre blanco (o invisible, que es
   peor); por eso se recogen las reglas de las hojas propias y los valores
   ya resueltos de las variables de tema, y se meten en un `<style>` dentro
   del propio dibujo.

   Vivía dentro de `js/digital/export-files.js` y se sacó aquí el 3 nov:
   los cuatro entornos exportan un esquema y no hay razón para que tres de
   ellos lo copien. `export-files.js` sigue exportando estas funciones, así
   que nada de lo que ya las usaba cambia.
   ============================================================ */

const XMLNS = 'http://www.w3.org/2000/svg';

/* Reglas de las hojas del propio sitio. Las de fuera (Google Fonts) no
   se pueden leer —el navegador las protege— y tampoco hacen falta: el
   dibujo usa la tipografía de respaldo. */
function siteCss() {
  let out = '';
  for (const sheet of Array.from(document.styleSheets)) {
    let rules = null;
    try { rules = sheet.cssRules; } catch (_) { rules = null; }
    if (!rules) continue;
    for (const r of Array.from(rules)) {
      /* Las tipografías de fuera no viajan: dentro del archivo no hay
         red, y una @font-face rota sólo mete ruido. */
      if (r.type === CSSRule.FONT_FACE_RULE) continue;
      out += r.cssText + '\n';
    }
  }
  return out;
}

/* Variables de tema ya resueltas (`--accent`, `--bg`…). Sin ellas, un
   `var(--accent)` dentro del archivo no vale nada. */
function themeVars() {
  const cs = getComputedStyle(document.documentElement);
  let out = '';
  for (let i = 0; i < cs.length; i++) {
    const name = cs[i];
    if (!name.startsWith('--')) continue;
    const v = cs.getPropertyValue(name).trim();
    if (v) out += `${name}:${v};`;
  }
  return out ? `:root{${out}}` : '';
}

/* Ancho y alto reales del dibujo: manda el viewBox, que es lo que las
   dos vistas mantienen al día. */
function sizeOf(svg) {
  const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) return { x: vb[0], y: vb[1], w: vb[2], h: vb[3] };
  const r = svg.getBoundingClientRect();
  return { x: 0, y: 0, w: Math.max(1, Math.round(r.width)), h: Math.max(1, Math.round(r.height)) };
}

/* El SVG convertido en texto autónomo. */
export function serializeSvg(svg, { background = '#ffffff' } = {}) {
  const { x, y, w, h } = sizeOf(svg);
  const clone = svg.cloneNode(true);
  clone.setAttribute('xmlns', XMLNS);
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  clone.setAttribute('width', String(Math.round(w)));
  clone.setAttribute('height', String(Math.round(h)));
  if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
  /* El dibujo de la placa no tiene fondo propio: se le pone uno, o el
     PNG sale con transparencia y no se lee al imprimirlo. */
  const style = document.createElementNS(XMLNS, 'style');
  style.textContent = `${themeVars()}\n${siteCss()}\nsvg{color:#2a2622;font-family:'JetBrains Mono',ui-monospace,monospace}`;
  clone.insertBefore(style, clone.firstChild);
  if (background) {
    const rect = document.createElementNS(XMLNS, 'rect');
    rect.setAttribute('x', String(x));
    rect.setAttribute('y', String(y));
    rect.setAttribute('width', String(w));
    rect.setAttribute('height', String(h));
    rect.setAttribute('fill', background);
    clone.insertBefore(rect, style.nextSibling);
  }
  return { text: '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone), w, h };
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadText(text, filename, mime = 'text/plain;charset=utf-8') {
  downloadBlob(new Blob([text], { type: mime }), filename);
}

/* SVG como archivo. */
export function exportSvgFile(svg, filename) {
  const { text } = serializeSvg(svg);
  downloadText(text, filename, 'image/svg+xml;charset=utf-8');
}

/* PNG rasterizando el SVG. `scale` a 2 da una imagen que se puede
   imprimir sin que las letras de las patas se deshagan. */
export async function rasterize(svg, scale) {
  const { text, w, h } = serializeSvg(svg);
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
  const img = new Image();
  img.decoding = 'sync';
  await new Promise((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('no se pudo dibujar el SVG'));
    img.src = url;
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, w, h };
}

/* El PNG como Blob, sin descargarlo: lo necesita quien junta varios archivos
   (la hoja de tres páginas) y no quiere disparar una descarga por cada uno.
   `exportPngFile` es este mismo paso más la descarga. */
export async function svgToPngBlob(svg, scale = 2) {
  const { canvas } = await rasterize(svg, scale);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('el navegador no pudo crear el PNG');
  return blob;
}

export async function exportPngFile(svg, filename, scale = 2) {
  downloadBlob(await svgToPngBlob(svg, scale), filename);
}
