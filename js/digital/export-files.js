/* ============================================================
   Electrónica digital · exportar
   ------------------------------------------------------------
   Un trabajo no se entrega en JSON: se entrega en una imagen del
   esquemático, una imagen del montaje y la tabla de verdad en una hoja
   de cálculo. Eso es lo que hay aquí.

   El SVG se lleva sus estilos DENTRO. Un `<svg>` copiado tal cual
   pierde el CSS de la página y sale en negro sobre blanco (o invisible,
   que es peor); por eso se recogen las reglas de las hojas propias y los
   valores ya resueltos de las variables de tema, y se meten en un
   `<style>` dentro del propio dibujo. Así el archivo se ve igual abierto
   en el navegador, en Inkscape o pegado en un informe.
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

/* Traza del osciloscopio como CSV: una fila por muestra y una columna por
   canal. Es lo que se pega en una hoja de cálculo para mirar los flancos
   con calma, en vez de adivinarlos en una ventana de 56 px.
   `series` es el array de canales (cada uno, su lista de 0/1). */
export function scopeCsv(series, channels = 1) {
  const cols = Math.max(1, channels);
  const rows = Math.max(0, ...(series || []).map(s => (Array.isArray(s) ? s.length : 0)));
  const head = ['muestra'];
  for (let c = 0; c < cols; c++) head.push('ch' + (c + 1));
  const lines = [head.join(';')];
  for (let i = 0; i < rows; i++) {
    const fila = [String(i + 1)];
    for (let c = 0; c < cols; c++) {
      const v = Array.isArray(series[c]) ? series[c][i] : undefined;
      fila.push(v === undefined || v === null ? '' : String(v));
    }
    lines.push(fila.join(';'));
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

/* SVG como archivo. */
export function exportSvgFile(svg, filename) {
  const { text } = serializeSvg(svg);
  downloadText(text, filename, 'image/svg+xml;charset=utf-8');
}

/* PNG rasterizando el SVG. `scale` a 2 da una imagen que se puede
   imprimir sin que las letras de las patas se deshagan. */
async function rasterize(svg, scale) {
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

export async function exportPngFile(svg, filename, scale = 2) {
  const { canvas } = await rasterize(svg, scale);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('el navegador no pudo crear el PNG');
  downloadBlob(blob, filename);
}

/* ============================================================
   PDF de una vista, con el generador de PDF del traductor
   ------------------------------------------------------------
   `js/editor/pdf.js` ya arma un PDF sin dependencias incrustando cada
   página como JPEG. Aquí se reutiliza tal cual: se compone una hoja A4
   (título, dibujo y pie) y se le pasa.

   El dibujo se dibuja en un lienzo aparte y se escala «contain»: cabe
   entero sin deformarse, que es lo que se espera de un plano impreso.
   ============================================================ */
export async function exportPdfFile(svg, filename, opts = {}) {
  const { buildPdf, A4_W, A4_H } = await import('../editor/pdf.js');
  const { canvas: art, w, h } = await rasterize(svg, 2);

  const W = 1240;
  const H = Math.round(W * A4_H / A4_W);
  const page = document.createElement('canvas');
  page.width = W;
  page.height = H;
  const ctx = page.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const M = 64;
  const title = opts.title || 'breadwire';
  const subtitle = opts.subtitle || '';

  ctx.fillStyle = '#1d1a17';
  ctx.font = '600 28px "Familjen Grotesk", system-ui, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(title, M, M + 26);

  if (subtitle) {
    ctx.fillStyle = '#6b645c';
    ctx.font = '400 15px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(subtitle, M, M + 54);
  }

  ctx.strokeStyle = '#e2dcd4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(M, M + 74);
  ctx.lineTo(W - M, M + 74);
  ctx.stroke();

  /* Zona del dibujo: lo que queda entre la raya y el pie. */
  const top = M + 104;
  const bottom = H - 108;
  const aw = W - M * 2;
  const ah = bottom - top;
  const k = Math.min(aw / Math.max(1, w), ah / Math.max(1, h));
  const dw = w * k;
  const dh = h * k;
  ctx.drawImage(art, M + (aw - dw) / 2, top + (ah - dh) / 2, dw, dh);

  ctx.fillStyle = '#8a837a';
  ctx.font = '400 13px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('breadwire · electrónica digital', M, H - 54);
  ctx.textAlign = 'right';
  ctx.fillText(new Date().toLocaleDateString(), W - M, H - 54);
  ctx.textAlign = 'left';

  const blob = buildPdf([{ canvas: page, width: A4_W, height: A4_H }], { quality: 0.92 });
  downloadBlob(blob, filename);
}

/* Tabla de verdad en CSV, con `;` y BOM: es lo que abre bien un Excel
   en español sin pelearse con las comas decimales. */
export function tableCsv({ vars, outs, cells, impl }) {
  const head = [...vars, ...outs, 'm'];
  const lines = [head.join(';')];
  cells.forEach((row, i) => {
    const bits = [];
    for (let k = 0; k < vars.length; k++) bits.push((i >> (vars.length - 1 - k)) & 1);
    const vals = row.map(v => (v === 'x' ? 'X' : String(v)));
    lines.push([...bits, ...vals, String(i)].join(';'));
  });
  if (impl) lines.push('', `# implementación;${impl}`);
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
