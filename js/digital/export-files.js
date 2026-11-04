/* ============================================================
   Electrónica digital · exportar
   ------------------------------------------------------------
   Lo que es de Digitales y no de los cuatro entornos: la tabla de verdad
   como CSV y el PDF de una vista. El dibujo —SVG autónomo, PNG, descarga—
   se mudó a `js/export/svg.js` (F1.17) para que los otros tres entornos lo
   usen sin copiarlo; aquí se reexporta para que nada de lo que ya lo
   llamaba cambie.
   ============================================================ */

/* `downloadBlob` se IMPORTA además de reexportarse: `exportPdfFile` lo llama
   dentro de este módulo, y un `export { x } from` no crea un nombre local.
   Sin esta línea, «Imprimir» y el PDF de una vista morían con
   «downloadBlob is not defined» —lo cazó `t-menu-all`, no una suite—. */
import { rasterize, downloadBlob } from '../export/svg.js';
import { componerPagina } from '../export/pagina.js';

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
  /* La hoja la compone el módulo común (`js/export/pagina.js`): antes vivía
     aquí dentro y sólo servía para una página con un dibujo. El resultado es
     el mismo; lo que cambia es que ahora los cuatro entornos pueden usarla. */
  const page = componerPagina({
    imagen: art, w, h,
    titulo: opts.title, subtitulo: opts.subtitle,
    pie: 'breadwire · electrónica digital'
  });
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
