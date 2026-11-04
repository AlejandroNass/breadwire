/* ============================================================
   Una hoja A4 con título, dibujo o texto, y pie (F1.17 · D-19)
   ------------------------------------------------------------
   Los cuatro entornos entregan una hoja con la misma cara: el título arriba,
   una raya, el contenido y el pie con la marca y la fecha. Eso vivía dentro
   de `exportPdfFile` (digitales) y sólo servía para una página con un dibujo.
   Aquí se saca para que cualquiera componga las suyas —y para que el
   Simulador, que no tenía PDF, no tenga que inventarse otra.

   Dos clases de hoja, que es lo que hay:
     · `componerPagina`      → una imagen escalada «contain», sin deformarla;
     · `componerPaginaTexto` → líneas de texto, que es la tabla.

   Depende del DOM (`document.createElement('canvas')`) y nada más: el PDF lo
   arma `js/editor/pdf.js`, que ya sabe.
   ============================================================ */

/* Las mismas medidas que usa el PDF de la casa: A4 a 1240 px de ancho, que a
   150 ppp da una hoja que se lee impresa. */
export const HOJA_W = 1240;
export const HOJA_H = Math.round(1240 * 841.89 / 595.28);

const M = 64;                 /* margen */
const TINTA = '#1d1a17';
const GRIS = '#6b645c';
const RAYA = '#e2dcd4';
const PIE = '#8a837a';

function lienzo() {
  const c = document.createElement('canvas');
  c.width = HOJA_W;
  c.height = HOJA_H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, HOJA_W, HOJA_H);
  return { c, ctx };
}

/* Cabecera y pie: lo que comparten las dos clases de hoja. */
function adorno(ctx, { titulo = 'breadwire', subtitulo = '', pie = '' } = {}) {
  ctx.fillStyle = TINTA;
  ctx.font = '600 28px "Familjen Grotesk", system-ui, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(titulo, M, M + 26);

  if (subtitulo) {
    ctx.fillStyle = GRIS;
    ctx.font = '400 15px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(subtitulo, M, M + 54);
  }

  ctx.strokeStyle = RAYA;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(M, M + 74);
  ctx.lineTo(HOJA_W - M, M + 74);
  ctx.stroke();

  ctx.fillStyle = PIE;
  ctx.font = '400 13px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(pie || 'breadwire', M, HOJA_H - 54);
  ctx.textAlign = 'right';
  ctx.fillText(new Date().toLocaleDateString(), HOJA_W - M, HOJA_H - 54);
  ctx.textAlign = 'left';
}

/* Una hoja con un dibujo. `imagen` es un canvas o una imagen ya cargada, con
   su ancho y alto: se escala lo justo para caber sin deformarse, y se centra
   en el hueco. */
export function componerPagina({ imagen, w = 0, h = 0, titulo, subtitulo, pie } = {}) {
  const { c, ctx } = lienzo();
  adorno(ctx, { titulo, subtitulo, pie });
  if (imagen && w > 0 && h > 0) {
    const top = M + 104;
    const bottom = HOJA_H - 108;
    const aw = HOJA_W - M * 2;
    const ah = bottom - top;
    const k = Math.min(aw / w, ah / h);
    const dw = w * k;
    const dh = h * k;
    ctx.drawImage(imagen, M + (aw - dw) / 2, top + (ah - dh) / 2, dw, dh);
  }
  return c;
}

/* Una hoja de texto: la tabla. Se corta sola en varias hojas si no cabe, y
   devuelve un array —una hoja por cada tanda de líneas—, porque una tabla
   recortada es peor que una tabla en dos hojas. */
export function componerPaginaTexto({ lineas = [], titulo, subtitulo, pie } = {}) {
  const salida = [];
  const top = M + 104;
  const bottom = HOJA_H - 108;
  const alto = 18;                        /* interlineado */
  const porHoja = Math.max(1, Math.floor((bottom - top) / alto));
  const lista = lineas.length ? lineas : [''];

  for (let i = 0; i < lista.length; i += porHoja) {
    const { c, ctx } = lienzo();
    adorno(ctx, { titulo, subtitulo, pie });
    ctx.fillStyle = TINTA;
    ctx.font = '400 13px "JetBrains Mono", ui-monospace, monospace';
    const tanda = lista.slice(i, i + porHoja);
    tanda.forEach((linea, k) => {
      ctx.fillText(String(linea == null ? '' : linea), M, top + 14 + k * alto);
    });
    salida.push(c);
  }
  return salida;
}
