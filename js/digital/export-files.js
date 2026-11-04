/* ============================================================
   Electrónica digital · exportar
   ------------------------------------------------------------
   Lo que es de Digitales y no de los cuatro entornos: la tabla de verdad
   como CSV y el PDF de una vista. El dibujo —SVG autónomo, PNG, descarga—
   se mudó a `js/export/svg.js` (F1.17) para que los otros tres entornos lo
   usen sin copiarlo; aquí se reexporta para que nada de lo que ya lo
   llamaba cambie.
   ============================================================ */

import { rasterize } from '../export/svg.js';

export {
  serializeSvg, downloadBlob, downloadText, exportSvgFile, exportPngFile
} from '../export/svg.js';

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
