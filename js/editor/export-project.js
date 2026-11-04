/* ============================================================
   Exportar el proyecto: JSON y/o PDF
   ------------------------------------------------------------
   «Exportar esquema» abre primero una pregunta —¿el proyecto, el PDF
   o los dos?— y después entrega lo elegido en la carpeta que el
   usuario escoja.

     1. `.json`  → vuelve a entrar por «Importar esquema» y restaura
        TODO: el esquema, los cables y la configuración de la
        protoboard (tamaño, módulos, densidad y rieles). Es el mismo
        formato de siempre con dos campos nuevos (`board` y `view`), así
        que los archivos viejos se siguen abriendo igual.

     2. `.pdf`   → tres bloques:
          · el esquema INSTITUCIONAL, en blanco y negro y dibujado
            normal (fondo blanco, líneas negras), que es lo que se
            imprime o se entrega;
          · el montaje en la protoboard (vista 2D), con las fuentes;
          · la lista de componentes AGRUPADA: «10 × Resistencia 1 kΩ»
            con sus referencias, no una fila por componente.
        Abajo, en todas las hojas, va la marca de agua con el logotipo
        y el nombre de la aplicación.

   VISTA GENERAL. Cada vista va COMPLETA en una sola hoja: el circuito
   entero y la protoboard entera, de un vistazo, sin repartirlos en
   trozos. Se mide la caja real del dibujo, se elige la orientación de
   papel (vertical u horizontal) que lo deja más grande y se escala
   justo para que ocupe el cuerpo de la hoja sin que se quede nada
   fuera. Es lo que se imprime y lo que se archiva: una hoja por vista.

   SIN BLOQUEOS. Generar el PDF abre la vista 2D en un iframe y
   rasteriza las hojas: son un par de segundos de trabajo real. Para
   que eso no parezca un cuelgue, (a) el cartel de progreso se pinta
   ANTES de empezar y se actualiza entre fases, (b) cada fase cede el
   hilo con `yieldFrame()` para que el navegador repinte, (c) no se
   puede lanzar dos exportaciones a la vez y (d) el selector de carpetas
   se abre con el clic todavía «caliente», DESPUÉS de generar y solo si
   se ha pedido guardar en el disco.
   ============================================================ */

import { showToast } from './actions.js';
import { toWokwi } from '../design/wokwi.js';
import { renderBoardPreview } from './board-preview.js';
import { DEFS, TRANS_TYPES } from './components.js';
import { svg } from './dom.js';
import { buildNetlist } from './netlist.js';
import { csvTabla } from '../export/tabla-traductor.js';
import { nombres } from '../export/hoja.js';
import { svgToPngBlob, serializeSvg } from '../export/svg.js';
import { A4_H, A4_W, buildPdf } from './pdf.js';
import { save, serializeSchematic } from './persistence.js';
import { canvasMarkup } from './rendering.js';
import { state } from './state.js';
import { contentBox, loadSvgImage, svgToCanvas } from './svg-image.js';
import { t } from '../i18n.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/* ---------- Página: A4 a 200 ppp ---------- */
const DPI = 200;
const MM = DPI / 25.4;              /* píxeles de lienzo por milímetro */
const MARGIN = Math.round(14 * MM);
const FOOTER_H = Math.round(27 * MM);
const HEADER_BOTTOM = MARGIN + Math.round(28 * MM);
const BODY_TOP = HEADER_BOTTOM + Math.round(6 * MM);
const CARD_PAD = Math.round(5 * MM);
const CAPTION_H = Math.round(9 * MM);

const SANS = '"Familjen Grotesk","Segoe UI",system-ui,sans-serif';
const MONO = '"JetBrains Mono","DM Mono",ui-monospace,Consolas,monospace';

const INK = '#14110f';
const INK_DIM = '#6b625a';
const LINE = '#d8d2c8';
const CARD = '#ffffff';

/* ============================================================
   Utilidades de dibujo
   ============================================================ */

function cssVar(name, fallback) {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  } catch (_) { return fallback; }
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fitInside(iw, ih, bw, bh) {
  const s = Math.min(bw / iw, bh / ih);
  return { w: iw * s, h: ih * s };
}

/* Luminancia de un color #rrggbb (0 = negro, 1 = blanco). */
function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

/* El acento del tema, aclarado si hace falta, para que se lea sobre la
   banda oscura de la marca de agua: los temas claros usan acentos
   oscuros (azul marino, verde…) que ahí desaparecían. */
function accentOnDark(accent) {
  const L = luminance(accent);
  if (L == null || L >= 0.35) return accent;
  const n = parseInt(/^#?([0-9a-f]{6})$/i.exec(accent.trim())[1], 16);
  const mix = c => Math.round(c + (255 - c) * 0.6);
  return '#' + [mix((n >> 16) & 255), mix((n >> 8) & 255), mix(n & 255)]
    .map(v => v.toString(16).padStart(2, '0')).join('');
}

/* ------------------------------------------------------------
   yieldFrame()
   ------------------------------------------------------------
   Cede el hilo al navegador para que el cartel de progreso se repinte
   entre fase y fase.

   NO se puede esperar solo a `requestAnimationFrame`: el navegador deja
   de pedir cuadros cuando la pestaña no está pintando —minimizada, en
   segundo plano o tapada por un diálogo nativo como el selector de
   carpetas—. Ahí rAF no vuelve NUNCA y la exportación se quedaba
   colgada para siempre en «Preparando el esquema…». Por eso se compite
   contra un temporizador, que sí sigue corriendo.
   ------------------------------------------------------------ */
function yieldFrame() {
  return new Promise(resolve => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    try { requestAnimationFrame(() => setTimeout(finish, 0)); } catch (_) { finish(); }
    setTimeout(finish, 200);
  });
}

/* Medidas de la hoja en píxeles de lienzo. */
function pageMetrics(landscape) {
  const wPt = landscape ? A4_H : A4_W;
  const hPt = landscape ? A4_W : A4_H;
  const w = Math.round(wPt / 72 * DPI);
  const h = Math.round(hPt / 72 * DPI);
  const bodyBottom = h - FOOTER_H - Math.round(6 * MM);
  return {
    wPt, hPt, w, h, bodyBottom,
    availW: (w - MARGIN * 2) - CARD_PAD * 2,
    availH: (bodyBottom - BODY_TOP) - CARD_PAD * 2 - CAPTION_H
  };
}

/* Crea la página: el canvas (en píxeles) y su tamaño en puntos. */
function makePage(landscape) {
  const m = pageMetrics(landscape);
  const canvas = document.createElement('canvas');
  canvas.width = m.w;
  canvas.height = m.h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, ctx, w: m.w, h: m.h, wPt: m.wPt, hPt: m.hPt, m };
}

/* ---------- Logotipo (se carga una sola vez) ---------- */
let logoPromise = null;
function logoImage() {
  if (!logoPromise) logoPromise = loadSvgImage('breadwire-logo.svg').catch(() => null);
  return logoPromise;
}

/* ---------- Cabecera de página ---------- */
function drawHeader(page, title, subtitle) {
  const { ctx } = page;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '700 ' + Math.round(11 * MM / 3) + 'px ' + SANS;
  ctx.fillText(title, MARGIN, MARGIN + Math.round(9 * MM));

  if (subtitle) {
    ctx.fillStyle = INK_DIM;
    ctx.font = '400 ' + Math.round(11 * MM / 5.4) + 'px ' + SANS;
    ctx.fillText(subtitle, MARGIN, MARGIN + Math.round(14.5 * MM));
  }

  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN, HEADER_BOTTOM);
  ctx.lineTo(page.w - MARGIN, HEADER_BOTTOM);
  ctx.stroke();

  ctx.strokeStyle = cssVar('--accent', '#00e0ff');
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(MARGIN, HEADER_BOTTOM);
  ctx.lineTo(MARGIN + Math.round(38 * MM), HEADER_BOTTOM);
  ctx.stroke();
}

/* ---------- Marca de agua inferior: logotipo + nombre ---------- */
async function drawWatermark(page, pageNo, pageTotal) {
  const { ctx } = page;
  const bandY = page.h - FOOTER_H;
  const accent = accentOnDark(cssVar('--accent', '#00e0ff'));

  /* Banda oscura, como el lienzo de la aplicación: así el logotipo
     —pensado para fondo oscuro— se ve tal cual. */
  ctx.fillStyle = '#0c0a09';
  ctx.fillRect(0, bandY, page.w, FOOTER_H);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, bandY + 2.5);
  ctx.lineTo(page.w, bandY + 2.5);
  ctx.stroke();

  const logo = await logoImage();
  const logoH = Math.round(FOOTER_H * 0.52);
  let textX = MARGIN;
  if (logo) {
    const logoW = logoH * (logo.width / logo.height || 1);
    ctx.drawImage(logo, MARGIN, bandY + (FOOTER_H - logoH) / 2, logoW, logoH);
    textX = MARGIN + logoW + Math.round(6 * MM);
  }

  const midY = bandY + FOOTER_H / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 ' + Math.round(FOOTER_H * 0.42) + 'px ' + SANS;
  ctx.fillText('breadwire', textX, midY - Math.round(FOOTER_H * 0.09));

  ctx.fillStyle = accent;
  ctx.font = '500 ' + Math.round(FOOTER_H * 0.16) + 'px ' + MONO;
  ctx.fillText(t('Esquema + montaje en protoboard'), textX + 2, midY + Math.round(FOOTER_H * 0.24));

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8b8078';
  ctx.font = '500 ' + Math.round(FOOTER_H * 0.16) + 'px ' + MONO;
  ctx.fillText(pageNo + ' / ' + pageTotal, page.w - MARGIN, midY);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/* ============================================================
   Datos del proyecto
   ============================================================ */

/* Configuración de la protoboard guardada por la vista 2D. Viaja en el
   JSON para que al importar vuelva tal cual estaba. */
export function readBoardConfig() {
  try {
    const raw = localStorage.getItem('wireboard.boardConfig.v1');
    if (!raw) return null;
    const o = JSON.parse(raw);
    return o && typeof o === 'object' ? o : null;
  } catch (_) { return null; }
}

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const o = JSON.parse(raw);
    return o && typeof o === 'object' ? o : null;
  } catch (_) { return null; }
}

/* Posiciones de las fuentes externas (arrastradas a mano en el montaje
   2D y en la escena 3D). Son un ajuste de vista, pero forman parte de
   «cómo quedó el ejemplo», así que viajan con el proyecto. */
export function readViewState() {
  const battery = readJson('wireboard.batteryPositions.v1');
  const scene = readJson('wireboard.sourcePositions.v1');
  if (!battery && !scene) return null;
  return { battery, scene };
}

/* El archivo que se puede volver a importar. Los campos `comps`,
   `wires` y `uid` siguen en la raíz (compatibilidad con el importador
   y con los archivos ya exportados); `board`, `netlist` y `view` son
   nuevos. */
export function projectData() {
  const base = serializeSchematic();
  return {
    format: 'wireboard-project',
    version: 2,
    app: 'breadwire',
    exportedAt: new Date().toISOString(),
    comps: base.comps,
    wires: base.wires,
    uid: base.uid,
    board: readBoardConfig(),
    netlist: buildNetlist(),
    view: readViewState()
  };
}

/* Orden natural de referencias: R2 antes que R10. */
function refOrder(ref) {
  const m = /^([A-Za-z]+)(\d+)$/.exec(String(ref || ''));
  return m ? m[1] + String(m[2]).padStart(6, '0') : String(ref || '');
}

/* Detalle legible de un componente: valor de la resistencia, color del
   LED, configuración del transistor. Es lo que hace que dos
   resistencias de 1 kΩ se agrupen entre sí y no con las de 10 kΩ. */
function detailOf(c) {
  const RES = window.WIREBOARD_RES;
  const LED = window.WIREBOARD_LED_COLORS;
  if (c.type === 'resistor' && c.bands && RES) {
    const ohms = RES.valueOf(c.bands);
    if (ohms == null) return '';
    const pct = RES.tolerancePct ? RES.tolerancePct(c.bands) : null;
    return RES.format(ohms) + (pct != null ? ' ±' + pct + '%' : '');
  }
  if (c.type === 'led' && c.color && LED) {
    const col = LED.colorOf(c.color);
    return col ? t(col.name) : '';
  }
  if (TRANS_TYPES.indexOf(c.type) >= 0) {
    return [c.subtype, c.package, (c.pinout || []).join('-')].filter(Boolean).join(' · ');
  }
  return '';
}

/* ------------------------------------------------------------
   componentGroups()
   ------------------------------------------------------------
   La lista de componentes AGRUPADA, que es como se lee una lista de
   materiales: «10 × Resistencia 1 kΩ — R1…R10». Antes salía una fila
   por componente y en un circuito grande eso son decenas de líneas
   iguales.

   Se agrupa por tipo + detalle: dos resistencias de 1 kΩ caen juntas,
   pero una de 1 kΩ y otra de 10 kΩ no, porque no son intercambiables.
   ------------------------------------------------------------ */
export function componentGroups() {
  const map = new Map();
  for (const c of state.comps) {
    const def = DEFS[c.type] || {};
    const name = t(def.name || c.type);
    const detail = detailOf(c);
    const key = c.type + '|' + detail;
    let g = map.get(key);
    if (!g) { g = { type: c.type, name, detail, qty: 0, refs: [] }; map.set(key, g); }
    g.qty++;
    if (c.ref) g.refs.push(c.ref);
  }

  const groups = Array.from(map.values());
  groups.forEach(g => g.refs.sort((a, b) => refOrder(a) < refOrder(b) ? -1 : refOrder(a) > refOrder(b) ? 1 : 0));
  groups.sort((a, b) => {
    const ra = a.refs[0] || '', rb = b.refs[0] || '';
    if (ra && rb) {
      const ka = refOrder(ra), kb = refOrder(rb);
      if (ka !== kb) return ka < kb ? -1 : 1;
    }
    if (a.name !== b.name) return a.name < b.name ? -1 : 1;
    return a.detail < b.detail ? -1 : a.detail > b.detail ? 1 : 0;
  });
  return groups;
}

function stampName(d) {
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
}

/* ============================================================
   Una hoja por vista (vista general)
   ------------------------------------------------------------
   El PDF enseña cada vista COMPLETA en una sola hoja: el circuito
   entero y la protoboard entera, sin trocearlos. Se mide la caja real
   del dibujo y se elige la orientación de papel que lo deja más
   grande, de modo que la hoja se aproveche al máximo y no se quede
   nada del circuito fuera de la foto.
   ============================================================ */

/* Escala (píxeles de lienzo por unidad del dibujo) a la que la caja
   entra en el cuerpo de una hoja. */
function fitScale(box, m) {
  return Math.min(m.availW / box.width, m.availH / box.height);
}

/* ¿Sale más grande en vertical o en horizontal? Se calculan las dos y
   se queda la que permite escalar más: así un circuito apaisado usa la
   hoja de lado en vez de dejar dos franjas blancas enormes. */
function orientationFor(box) {
  return fitScale(box, pageMetrics(true)) > fitScale(box, pageMetrics(false));
}

function boxStr(box) {
  return box.x + ' ' + box.y + ' ' + box.width + ' ' + box.height;
}

/* ============================================================
   Composición de las páginas
   ============================================================ */

/* Página de una vista ya rasterizada: tarjeta blanca que se ciñe al
   dibujo —nada de una caja enorme con un dibujo pequeño dentro— y pie
   de foto debajo. */
function composeViewPage({ landscape, title, subtitle, canvas, caption }) {
  const page = makePage(landscape);
  const { ctx } = page;
  drawHeader(page, title, subtitle);

  const availW = page.m.availW;
  const availH = page.m.availH;
  const fit = fitInside(canvas.width, canvas.height, availW, availH);

  /* La tarjeta se ciñe al dibujo por los cuatro lados: una caja de
     página completa con el dibujo pequeño dentro era justo lo que
     sobraba. Cuando el dibujo ocupa todo el ancho, la tarjeta vuelve a
     ser de página completa. */
  const cardW = Math.min(page.w - MARGIN * 2, fit.w + CARD_PAD * 2);
  const cardH = Math.min(page.m.bodyBottom - BODY_TOP, fit.h + CARD_PAD * 2);
  const cardX = (page.w - cardW) / 2;
  const cardY = BODY_TOP + Math.max(0, ((page.m.bodyBottom - BODY_TOP) - cardH - (caption ? CAPTION_H : 0)) / 2);

  ctx.fillStyle = CARD;
  roundRect(ctx, cardX, cardY, cardW, cardH, Math.round(3 * MM));
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.stroke();

  const dx = cardX + (cardW - fit.w) / 2;
  const dy = cardY + (cardH - fit.h) / 2;
  ctx.drawImage(canvas, dx, dy, fit.w, fit.h);

  if (caption) {
    ctx.fillStyle = INK_DIM;
    ctx.font = '400 ' + Math.round(9 * MM / 4.4) + 'px ' + SANS;
    ctx.textAlign = 'center';
    ctx.fillText(caption, page.w / 2, cardY + cardH + Math.round(5.5 * MM));
    ctx.textAlign = 'left';
  }
  return { canvas: page.canvas, width: page.wPt, height: page.hPt };
}

/* Compone la hoja única de una vista: el dibujo completo, escalado al
   máximo que quepa, sin recortarlo ni repartirlo. */
async function renderViewPage(opts) {
  const landscape = orientationFor(opts.box);
  const m = pageMetrics(landscape);
  const scale = fitScale(opts.box, m);

  /* Se rasteriza por encima de la escala de colocación (hasta el doble,
     con un tope de 4000 px por lado) y `composeViewPage` lo vuelve a
     encajar: las líneas salen limpias a 200 ppp en vez de dentadas, y
     el archivo no se dispara. */
  const long = Math.max(opts.box.width, opts.box.height) * scale;
  const sup = Math.min(2, Math.max(1, 4000 / long));

  const canvas = await opts.draw(opts.box, scale * sup);
  return composeViewPage({
    landscape,
    title: opts.title,
    subtitle: opts.subtitle,
    canvas,
    caption: opts.caption || ''
  });
}

/* ------------------------------------------------------------
   Lista de componentes agrupada
   ------------------------------------------------------------ */
function wrapByComma(ctx, text, maxW) {
  const parts = String(text).split(', ');
  const lines = [];
  let cur = '';
  for (const p of parts) {
    const cand = cur ? cur + ', ' + p : p;
    if (cur && ctx.measureText(cand).width > maxW) { lines.push(cur + ','); cur = p; }
    else cur = cand;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

function composeListPages(groups, meta, opts = {}) {
  /* El título se puede cambiar: la misma composición sirve para la lista de
     componentes y para la de conexiones, que tiene la misma forma (un nombre,
     una cuenta y sus referencias). */
  const titulo = opts.titulo || t('Lista de componentes');
  const continuacion = opts.continuacion || t('Lista de componentes (continúa)');
  const pages = [];
  const rowH = Math.round(8.2 * MM);
  const lineH = Math.round(4.4 * MM);
  const headH = Math.round(9 * MM);
  const totalComps = groups.reduce((n, g) => n + g.qty, 0);

  let i = 0;
  let first = true;
  while (i < groups.length || first) {
    const page = makePage(false);
    const { ctx } = page;
    const cardW = page.w - MARGIN * 2;
    /* Se descuenta la línea de resumen de abajo: antes caía sobre la
       banda de la marca de agua y se leía a medias. */
    const metaH = Math.round(11 * MM);
    const cardH = page.m.bodyBottom - BODY_TOP - metaH;

    /* Columnas en milímetros desde el borde de la tarjeta. */
    const colQty = MARGIN + CARD_PAD;
    const colName = MARGIN + Math.round(20 * MM);
    const colDetail = MARGIN + Math.round(76 * MM);
    const colRefs = MARGIN + Math.round(124 * MM);
    const right = page.w - MARGIN - CARD_PAD;
    const wName = colDetail - colName - Math.round(3 * MM);
    const wDetail = colRefs - colDetail - Math.round(3 * MM);
    const wRefs = right - colRefs;

    drawHeader(page, first ? t('Lista de componentes') : t('Lista de componentes (continúa)'),
      first ? meta : t('{n} componentes en total', { n: totalComps }));

    ctx.fillStyle = CARD;
    roundRect(ctx, MARGIN, BODY_TOP, cardW, cardH, Math.round(3 * MM));
    ctx.fill();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.stroke();

    let y = BODY_TOP + CARD_PAD;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = INK_DIM;
    ctx.font = '600 ' + Math.round(7.4 * MM / 3.4) + 'px ' + SANS;
    ctx.fillText(t('Cant.').toUpperCase(), colQty, y + headH / 2);
    ctx.fillText(t('Componente').toUpperCase(), colName, y + headH / 2);
    ctx.fillText(t('Detalle').toUpperCase(), colDetail, y + headH / 2);
    ctx.fillText(t('Referencias').toUpperCase(), colRefs, y + headH / 2);
    y += headH;
    ctx.strokeStyle = LINE;
    ctx.beginPath();
    ctx.moveTo(colQty, y);
    ctx.lineTo(right, y);
    ctx.stroke();

    const limit = BODY_TOP + cardH - CARD_PAD;
    let stripe = 0;
    while (i < groups.length) {
      const g = groups[i];
      ctx.font = '500 ' + Math.round(7.4 * MM / 3.8) + 'px ' + MONO;
      const detailLines = g.detail ? wrapByComma(ctx, g.detail, wDetail) : [''];
      ctx.font = '500 ' + Math.round(7.4 * MM / 3.9) + 'px ' + MONO;
      const refLines = g.refs.length ? wrapByComma(ctx, g.refs.join(', '), wRefs) : [''];
      const lines = Math.max(1, detailLines.length, refLines.length);
      const h = Math.max(rowH, lines * lineH + Math.round(2.4 * MM));

      /* Si no cabe, se pasa a la hoja siguiente; pero si es la primera
         fila de la hoja se pinta igual, para no quedarse en un bucle de
         hojas vacías. */
      if (y + h > limit && stripe > 0) break;

      if (stripe % 2 === 0) {
        ctx.fillStyle = '#faf8f5';
        ctx.fillRect(colQty - Math.round(1.5 * MM), y, cardW - CARD_PAD * 2 + Math.round(3 * MM), h);
      }
      stripe++;

      /* La cantidad, en mono y en negrita: es la cifra que se busca. */
      ctx.fillStyle = INK;
      ctx.font = '700 ' + Math.round(7.4 * MM / 3.5) + 'px ' + MONO;
      ctx.fillText(g.qty + ' ×', colQty, y + h / 2);

      ctx.font = '500 ' + Math.round(7.4 * MM / 3.7) + 'px ' + SANS;
      ctx.fillText(g.name, colName, y + h / 2);

      ctx.fillStyle = INK_DIM;
      ctx.font = '500 ' + Math.round(7.4 * MM / 3.8) + 'px ' + MONO;
      detailLines.forEach((ln, k) => {
        ctx.fillText(ln, colDetail, y + lineH * (k + 0.5) + (h - lineH * detailLines.length) / 2);
      });

      ctx.fillStyle = INK_DIM;
      ctx.font = '500 ' + Math.round(7.4 * MM / 3.9) + 'px ' + MONO;
      refLines.forEach((ln, k) => {
        ctx.fillText(ln, colRefs, y + lineH * (k + 0.5) + (h - lineH * refLines.length) / 2);
      });

      y += h;
      i++;
    }

    ctx.textBaseline = 'alphabetic';
    if (first) {
      ctx.fillStyle = INK_DIM;
      ctx.font = '400 ' + Math.round(9 * MM / 4.6) + 'px ' + SANS;
      ctx.fillText(t('{n} componentes · {k} tipos', { n: totalComps, k: groups.length }),
        MARGIN, BODY_TOP + cardH + Math.round(5.5 * MM));
    }
    pages.push({ canvas: page.canvas, width: page.wPt, height: page.hPt });
    first = false;
    if (i >= groups.length) break;
  }
  return pages;
}

/* ============================================================
   Esquema institucional en blanco y negro
   ------------------------------------------------------------
   El mismo dibujo del editor —lo genera `canvasMarkup({plain:true})`,
   así que la geometría no puede desviarse— pero vestido con una hoja
   propia: papel blanco, líneas negras del mismo grosor, cuerpos huecos
   y triángulos/puntos rellenos de negro. Nada de colores de red ni de
   cuadrícula: es el dibujo que se imprime.

   Se aplica con `!important` porque los símbolos traen sus rellenos
   escritos en línea (el cuerpo verde del Arduino, los triángulos del
   diodo, los textos claros), y sin `!important` el estilo en línea
   ganaría.
   ============================================================ */
const BW_CSS = [
  '.bw{background:#fff}',
  '.bw .gridrect,.bw .hit,.bw .empty{display:none!important}',
  '.bw text{fill:#000!important;stroke:none!important}',
  '.bw .comp rect,.bw .comp circle,.bw .comp ellipse,.bw .comp path{fill:#fff!important;stroke:#000!important;stroke-width:1.7!important}',
  '.bw .comp polygon{fill:#000!important;stroke:#000!important;stroke-width:1.2!important}',
  '.bw .comp .body{fill:none!important;stroke:#000!important;stroke-width:2.1!important;stroke-linecap:round;stroke-linejoin:round}',
  '.bw .comp .body.thick{stroke-width:3.8!important}',
  '.bw .ref{fill:#000!important;stroke:none!important;font:500 13px ' + MONO + '}',
  '.bw .ref.mid{text-anchor:middle}',
  '.bw .ref.pinout{font-size:10.5px}',
  '.bw .pl{fill:#000!important;stroke:none!important;font:500 11px ' + MONO + '}',
  '.bw .wire .ink{fill:none!important;stroke:#000!important;stroke-width:2.4!important;stroke-linecap:round;stroke-linejoin:round}',
  '.bw .wire.floating .ink{stroke-dasharray:7 5!important}',
  '.bw .pin{fill:#fff!important;stroke:#000!important;stroke-width:1.5!important}',
  '.bw .junc{fill:#000!important;stroke:#000!important;stroke-width:1!important}',
  '.bw .dang{fill:#000!important;stroke:#000!important}'
].join('\n');

function bwSvgElement(box) {
  const el = document.createElementNS(SVG_NS, 'svg');
  el.setAttribute('xmlns', SVG_NS);
  /* La clase `bw` es la raíz de todos los selectores de BW_CSS. */
  el.setAttribute('class', 'bw');
  el.setAttribute('viewBox', boxStr(box));
  el.innerHTML = canvasMarkup({ plain: true });
  return el;
}

/* ============================================================
   Rasterizado de las vistas
   ============================================================ */

/* Caja real del esquema (para que el PDF no enseñe el vacío que lo
   rodea y para saber cuántas hojas hacen falta). */
function schematicBox() {
  return contentBox(svg, ['.comp', '.wire', '.pin', '.pl', '.junc', '.dang'], 40);
}

/* ============================================================
   API
   ============================================================ */

/* Las páginas del PDF, en orden. Se expone aparte para poder
   comprobarlas sin abrir ningún diálogo de guardado. */
export async function renderExportPages(say) {
  const sayPhase = (text, frac) => { if (say) say(text, frac); };

  /* El netlist tiene que estar guardado ANTES de abrir la vista 2D:
     esa página lo lee de localStorage. */
  save();

  const d = new Date();
  const comps = state.comps.length;
  const wires = state.wires.length;
  const nets = Object.keys(buildNetlist().nets || {}).length;
  const subtitle = t('{comps} componentes · {wires} cables · {nets} redes · {date}', {
    comps, wires, nets, date: d.toLocaleDateString()
  });

  const box = schematicBox();
  if (!box) throw new Error('no hay nada dibujado');

  const bg = cssVar('--canvas-bg', '#0a0807');
  const pages = [];

  /* 1) Esquema institucional, blanco y negro. Es la hoja que se imprime
     y la que se entrega: el circuito COMPLETO, de un vistazo. */
  sayPhase(t('Dibujando el esquema institucional…'));
  await yieldFrame();
  const bwEl = bwSvgElement(box);
  pages.push(await renderViewPage({
    title: t('Esquema institucional (blanco y negro)'),
    subtitle,
    caption: t('Dibujo normalizado del circuito, sin colores.'),
    box,
    draw: (tile, scale) => svgToCanvas(bwEl, {
      scale,
      viewBox: boxStr(tile),
      background: '#ffffff',
      css: { rules: BW_CSS, vars: '' }
    })
  }));
  await yieldFrame();

  /* 2) El montaje en la protoboard, también entero. */
  sayPhase(t('Montando la protoboard…'));
  await yieldFrame();
  const preview = await renderBoardPreview();
  if (preview && preview.box) {
    pages.push(await renderViewPage({
      title: t('Montaje en protoboard (vista 2D)'),
      subtitle: t('Traducción automática del esquema a la protoboard.'),
      caption: t('Colocación de los componentes y puentes generados automáticamente.'),
      box: preview.box,
      draw: (tile, scale) => svgToCanvas(preview.svg, {
        scale, viewBox: boxStr(tile), background: bg, css: preview.css
      })
    }));
  }

  /* 3) La lista de componentes, agrupada. */
  sayPhase(t('Componiendo la lista de componentes…'));
  await yieldFrame();
  pages.push(...composeListPages(componentGroups(), subtitle));

  /* F1.17 · la tabla de conexiones, que era lo que faltaba del PDF (D-19).
     Una red es un grupo con la misma forma que un componente: su nombre, sus
     patas y cuántas son. Se reutiliza la composición en vez de escribir otra
     paginación. */
  const redes = (buildNetlist().nets) || {};
  const gruposRed = Object.keys(redes).sort().map(id => ({
    name: id, detail: '', qty: (redes[id] || []).length, refs: (redes[id] || []).slice()
  }));
  if (gruposRed.length) {
    pages.push(...composeListPages(gruposRed, subtitle, {
      titulo: t('Conexiones'),
      continuacion: t('Conexiones (continúa)'),
      resumen: n => t('{n} patas conectadas', { n })
    }));
  }

  /* La marca de agua, al final, cuando ya se sabe cuántas hojas hay. */
  sayPhase(t('Componiendo el PDF…'));
  await yieldFrame();
  for (let i = 0; i < pages.length; i++) {
    const c = pages[i].canvas;
    await drawWatermark({ ctx: c.getContext('2d'), w: c.width, h: c.height }, i + 1, pages.length);
  }
  return pages;
}

/* Los archivos pedidos, ya construidos (sin guardar nada).
   `kind`: 'json' | 'pdf' | 'both' | 'wokwi'. */
export async function buildExportArtifacts(kind, say) {
  const base = 'breadwire-' + stampName(new Date());
  const out = {
    base, jsonName: base + '.json', pdfName: base + '.pdf',
    wokwiName: base + '-wokwi.json',
    json: null, pdf: null, pages: null, wokwi: null, skipped: []
  };

  if (kind === 'pdf' || kind === 'both') {
    out.pages = await renderExportPages(say);
    out.pdf = buildPdf(out.pages, { quality: 0.9 });
  }
  /* El JSON se lee DESPUÉS de montar la vista 2D: si el montaje tuvo que
     ampliar el tablero, el archivo guarda el tamaño con el que se hizo
     el PDF y no el anterior. */
  if (kind === 'json' || kind === 'both') {
    out.json = new Blob([JSON.stringify(projectData(), null, 2)], { type: 'application/json' });
  }
  /* Wokwi (plan 06 · N-18): el netlist del esquema convertido a su
     `diagram.json`. Lo que Wokwi no tiene se cuenta en `skipped`, que la
     pantalla de progreso enseña antes de descargar. */
  /* F1.17 · la tabla: una fila por pata con su red y los materiales por tipo.
     El nombre es el estable de D-19, no el fechado de los otros archivos: la
     tabla se imprime y se lleva al taller, y dos copias del mismo trabajo no
     pueden llamarse distinto. */
  /* F1.17 · el montaje en 2D como imagen. Es lo que se pega en el cuaderno o
     se manda al profesor: la placa tal como está, sin tener que abrir la
     página. Se rasteriza con el módulo común y se entrega como un archivo
     más, no con una descarga suelta, para que la ventana de entrega valga
     igual que para los demás. */
  /* F1.17 · el esquema en SVG. Ojo con el id: `#svg` es el lienzo del
     esquema en `index.html` y la PLACA en `protoboard.html`, así que no vale
     buscarlo a secas. Se distingue por su `aria-label`, que ya está escrito en
     el marcado y no se inventa aquí. */
  if (kind === 'esquema') {
    const lienzo = typeof document !== 'undefined'
      ? document.querySelector('#svg[aria-label="Lienzo del esquema"]')
      : null;
    if (!lienzo) throw new Error('aquí no hay esquema que exportar');
    out.svgName = nombres('traductor').esquema;
    out.svg = new Blob([serializeSvg(lienzo).text], { type: 'image/svg+xml;charset=utf-8' });
  }
  if (kind === 'montaje') {
    const tablero = typeof document !== 'undefined' ? document.getElementById('svg') : null;
    if (!tablero) throw new Error('no hay placa que exportar');
    out.pngName = nombres('traductor').montaje;
    out.png = await svgToPngBlob(tablero, 2);
  }
  if (kind === 'tabla') {
    out.csvName = nombres('traductor').tabla;
    out.csv = new Blob([csvTabla(projectData().netlist)], { type: 'text/csv;charset=utf-8' });
  }
  if (kind === 'wokwi') {
    const w = toWokwi(projectData().netlist);
    out.skipped = w.skipped || [];
    out.wokwi = new Blob([JSON.stringify(w.diagram, null, 2)], { type: 'application/json' });
  }
  return out;
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 8000);
}

/* ============================================================
   Interfaz: elección de archivos y cartel de progreso
   ------------------------------------------------------------
   Los estilos se inyectan desde aquí (y no en css/editor.css) porque
   son de esta función y de nadie más; así el módulo se puede quitar
   sin dejar CSS huérfano.
   ============================================================ */
const STYLE_ID = 'bwExportStyle';

const EXPORT_CSS = `
.bwdlg-back{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;
  background:rgba(4,3,2,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
  font-family:var(--sans);animation:bwFade .16s ease}
@keyframes bwFade{from{opacity:0}to{opacity:1}}
.bwdlg{width:min(430px,calc(100vw - 32px));background:var(--glass-1);border:1px solid var(--glass-border);
  border-radius:16px;box-shadow:var(--shadow);padding:20px;color:var(--text)}
.bwdlg h3{margin:0 0 5px;font-size:16px;font-weight:600;letter-spacing:0;text-transform:none;color:var(--text)}
.bwdlg p{margin:0 0 14px;font-size:13px;line-height:1.5;color:var(--text-dim)}
.bwdlg-opts{display:flex;flex-direction:column;gap:8px}
.bwdlg-opts button{display:flex;flex-direction:column;gap:2px;align-items:flex-start;text-align:left;
  padding:11px 13px;border-radius:11px;border:1px solid var(--glass-border);background:var(--glass-2);
  color:var(--text);cursor:pointer;font-family:inherit;transition:border-color .15s,background .15s,transform .1s}
.bwdlg-opts button:hover{border-color:var(--accent);background:var(--glass-3)}
.bwdlg-opts button:active{transform:scale(.995)}
.bwdlg-opts button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.bwdlg-opts b{font-size:13.5px;font-weight:600}
.bwdlg-opts span{font-size:12px;color:var(--text-dim)}
.bwdlg-opts button:disabled{opacity:.45;cursor:default;transform:none}
.bwdlg-opts button:disabled:hover{border-color:var(--glass-border);background:var(--glass-2)}
.bwdlg-files{display:flex;flex-direction:column;gap:4px;margin:0 0 13px;padding:10px 12px;
  border-radius:10px;border:1px solid var(--glass-border);background:var(--glass-2);
  font-family:var(--mono);font-size:11.5px;color:var(--text-dim)}
.bwdlg-files span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bwdlg-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
.bwdlg-foot button[hidden]{display:none}
.bwdlg-foot button{padding:8px 14px;border-radius:9px;border:1px solid var(--glass-border);
  background:transparent;color:var(--text-dim);cursor:pointer;font-family:inherit;font-size:13px}
.bwdlg-foot button:hover{color:var(--text);border-color:var(--border-hi)}
.bwbusy{position:fixed;inset:0;z-index:81;display:flex;align-items:center;justify-content:center;
  background:rgba(4,3,2,.5);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);font-family:var(--sans)}
.bwbusy-card{display:flex;align-items:center;gap:14px;padding:16px 20px;border-radius:14px;
  background:var(--glass-solid);border:1px solid var(--glass-border);box-shadow:var(--shadow);color:var(--text)}
.bwbusy-card .spin{width:24px;height:24px;flex:none;border-radius:50%;
  border:3px solid rgba(var(--accent-rgb),.3);border-top-color:var(--accent);animation:bwSpin .8s linear infinite}
@keyframes bwSpin{to{transform:rotate(360deg)}}
.bwbusy-card .msg{font-size:13.5px;line-height:1.35}
.bwbusy-card .sub{font-size:11.5px;color:var(--text-mute);font-family:var(--mono);margin-top:2px}
`;

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = EXPORT_CSS;
  document.head.appendChild(s);
}

/* ------------------------------------------------------------
   La opción que hay debajo del clic
   ------------------------------------------------------------
   Las opciones de los dos diálogos son `<button><b>título</b><span>pista
   </span></button>` y el `click` se escucha en la capa de fondo, que es
   UNA para todos: `e.target` es el `<b>` o el `<span>` que el usuario
   pulsó, no el botón. Preguntando sólo por `e.target.closest('button')`
   media opción no hacía nada —pulsar la pista no elegía nada y el diálogo
   se quedaba abierto como si no hubiera oído—.

   Y subir por el árbol sin freno tiene su propio peligro: si el nombre de
   un archivo coincidiera con un selector, se llegaría a la capa. Por eso
   el recorrido se corta siempre antes de `back`. */
function botonHasta(nodo, raiz, sel) {
  let el = nodo;
  while (el && el !== raiz) {
    if (typeof el.closest === 'function') {
      const hit = el.closest(sel);
      if (hit && hit !== raiz) return hit;
    }
    el = el.parentNode;
  }
  return null;
}

/* ------------------------------------------------------------
   chooseFormat()
   ------------------------------------------------------------
   Devuelve 'json' | 'pdf' | 'both', o null si se cancela.

   Aquí NO se pide ninguna carpeta: primero se genera todo y solo
   después se pregunta dónde guardarlo (ver `chooseTarget`). Pedir la
   carpeta antes dejaba la aplicación esperando a un diálogo nativo
   sin ningún avance a la vista —y si esa ventana abría detrás del
   navegador, la exportación parecía colgada para siempre—.
   ------------------------------------------------------------ */
function chooseFormat() {
  return new Promise(resolve => {
    ensureStyles();

    const back = document.createElement('div');
    back.className = 'bwdlg-back';
    back.innerHTML = `
      <div class="bwdlg" role="dialog" aria-modal="true" aria-labelledby="bwdlgTitle">
        <h3 id="bwdlgTitle"></h3>
        <p></p>
        <div class="bwdlg-opts"></div>
        <div class="bwdlg-foot"><button type="button" data-kind="cancel"></button></div>
      </div>`;
    back.querySelector('h3').textContent = t('¿Qué quieres exportar?');
    back.querySelector('p').textContent = t('Se genera primero y después eliges la carpeta.');

    const opts = [
      ['json', t('Proyecto (.json)'), t('Esquema + protoboard, para volver a abrirlo aquí.')],
      ['pdf', t('PDF (.pdf)'), t('Esquema en blanco y negro, montaje y lista de componentes.')],
      ['both', t('Los dos'), t('El proyecto y el PDF, en la misma carpeta.')],
      ['wokwi', t('Wokwi (diagram.json)'), t('Para abrirlo en wokwi.com y seguir simulando allí.')],
      ['tabla', t('Tabla (.csv)'), t('Conexiones y lista de materiales, para llevarlas al taller.')],
      ['montaje', t('Montaje (.png)'), t('La placa en 2D, en imagen, para pegarla en el cuaderno.')],
      ['esquema', t('Esquema (.svg)'), t('El circuito dibujado, con sus estilos dentro.')]
    ];
    const box = back.querySelector('.bwdlg-opts');
    opts.forEach(([kind, label, hint]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.kind = kind;
      const strong = document.createElement('b');
      strong.textContent = label;
      const span = document.createElement('span');
      span.textContent = hint;
      b.append(strong, span);
      box.appendChild(b);
    });
    const cancel = back.querySelector('[data-kind="cancel"]');
    cancel.textContent = t('Cancelar');

    let done = false;
    const close = value => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey, true);
      back.remove();
      resolve(value);
    };
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(null); }
      /* El editor escucha Supr, Ctrl+Z, etc. en el documento: mientras
         el diálogo está abierto no deben llegarle. */
      e.stopPropagation();
    };

    back.addEventListener('click', e => {
      const b = botonHasta(e.target, back, 'button[data-kind]');
      if (!b) { if (e.target === back) close(null); return; }
      const kind = b.dataset.kind;
      close(kind === 'cancel' ? null : kind);
    });

    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(back);
    const first = box.querySelector('button');
    if (first) first.focus();
  });
}

/* ------------------------------------------------------------
   chooseTarget(files)
   ------------------------------------------------------------
   Se llama cuando los archivos YA están construidos en memoria.
   Devuelve `{ mode: 'download' }` o `null`.

   NO se pide carpeta: el selector nativo del sistema (`showDirectoryPicker`)
   depende de permisos del navegador que, si el usuario los denegó alguna vez,
   se rechazan para siempre y sin aviso claro —el botón «Elegir carpeta»
   parecía muerto y no escribía nada—. Ahora los archivos se DESCARGAN, que
   funciona igual en todos los navegadores: van a la carpeta de descargas (y
   Chrome puede preguntar dónde guardarlos si está configurado así).
   ------------------------------------------------------------ */
function chooseTarget(files) {
  return new Promise(resolve => {
    ensureStyles();

    const back = document.createElement('div');
    back.className = 'bwdlg-back';
    back.innerHTML = `
      <div class="bwdlg" role="dialog" aria-modal="true" aria-labelledby="bwTargetTitle">
        <h3 id="bwTargetTitle"></h3>
        <p></p>
        <div class="bwdlg-files"></div>
        <div class="bwdlg-opts"></div>
        <div class="bwdlg-foot"><button type="button" data-mode="cancel"></button></div>
      </div>`;
    const title = back.querySelector('h3');
    const text = back.querySelector('p');
    const list = back.querySelector('.bwdlg-files');
    const box = back.querySelector('.bwdlg-opts');
    const cancel = back.querySelector('[data-mode="cancel"]');

    title.textContent = t('Descargar los archivos');
    text.textContent = t('Van a la carpeta de descargas del navegador.');
    for (const [name] of files) {
      const s = document.createElement('span');
      s.textContent = name;
      list.appendChild(s);
    }

    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.mode = 'download';
    const strong = document.createElement('b');
    strong.textContent = files.length > 1 ? t('Descargar los dos') : t('Descargar');
    const span = document.createElement('span');
    span.textContent = t('Se guardan tal cual, sin abrir más ventanas.');
    b.append(strong, span);
    box.appendChild(b);
    cancel.textContent = t('Cancelar');

    let done = false;
    const close = value => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey, true);
      back.remove();
      resolve(value);
    };
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(null); }
      e.stopPropagation();
    };

    back.addEventListener('click', e => {
      const hit = botonHasta(e.target, back, 'button[data-mode]');
      if (!hit) { if (e.target === back) close(null); return; }
      if (hit.dataset.mode === 'cancel') { close(null); return; }
      close({ mode: 'download' });
    });

    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(back);
    b.focus();
  });
}

/* Cartel de progreso. Se pinta y se deja repintar ANTES de empezar el
   trabajo pesado: es lo que evita la sensación de cuelgue. */
function openBusy(text) {
  const back = document.createElement('div');
  back.className = 'bwbusy';
  back.setAttribute('role', 'status');
  back.setAttribute('aria-live', 'polite');
  back.innerHTML = '<div class="bwbusy-card"><div class="spin"></div><div><div class="msg"></div><div class="sub"></div></div></div>';
  const msg = back.querySelector('.msg');
  const sub = back.querySelector('.sub');
  msg.textContent = text;
  document.body.appendChild(back);

  return {
    set(next, frac) {
      if (next) msg.textContent = next;
      sub.textContent = frac == null ? '' : Math.round(frac * 100) + ' %';
    },
    close() { back.remove(); }
  };
}

/* ------------------------------------------------------------
   exportProject()
   ------------------------------------------------------------
   Punto de entrada del menú Archivo (y de Ctrl+S).

   Orden: elegir qué → generar (con el avance a la vista) → elegir
   carpeta → escribir. La carpeta se pide al final a propósito.
   ------------------------------------------------------------ */
let exporting = false;

export async function exportProject() {
  if (exporting) return;
  if (!state.comps.length && !state.wires.length) {
    showToast(t('No hay nada que exportar: el esquema está vacío.'), true);
    return;
  }

  /* El cerrojo se toma ANTES de abrir el diálogo: dos clics seguidos no
     pueden dejar dos diálogos (ni dos exportaciones) abiertos. */
  exporting = true;
  let ui = null;
  try {
    const kind = await chooseFormat();
    if (!kind) return;

    /* 1) Generar primero. El cartel de progreso se pinta y se deja
       repintar antes de empezar: es lo que evita la sensación de
       cuelgue mientras el hilo está ocupado. */
    ui = openBusy(t('Preparando el esquema…'));
    await yieldFrame();

    const art = await buildExportArtifacts(kind, (msg, frac) => ui.set(msg, frac));

    /* El cartel se retira antes de preguntar: el diálogo de guardado
       vive por debajo de él (z-index) y quedaría tapado. */
    ui.close();
    ui = null;

    const files = [];
    if (art.json) files.push([art.jsonName, art.json]);
    if (art.pdf) files.push([art.pdfName, art.pdf]);
    if (art.wokwi) files.push([art.wokwiName, art.wokwi]);
    if (art.csv) files.push([art.csvName, art.csv]);
    if (art.png) files.push([art.pngName, art.png]);
    if (art.svg) files.push([art.svgName, art.svg]);
    if (!files.length) throw new Error('nada que guardar');

    /* Lo que Wokwi no sabe dibujar no se inventa: se dice cuántas piezas
       se han quedado fuera, en vez de dar un archivo incompleto a medias. */
    if (art.wokwi && art.skipped.length) {
      showToast(t('{n} piezas no existen en Wokwi y se han dejado fuera del archivo.', { n: art.skipped.length }));
    }

    /* 2) Ya está todo en memoria: se descarga. Una descarga por archivo,
       con un respiro entre las dos para que el navegador no bloquee la
       segunda. */
    const target = await chooseTarget(files);
    if (!target) return;

    for (let i = 0; i < files.length; i++) {
      if (i) await new Promise(r => setTimeout(r, 450));
      download(files[i][1], files[i][0]);
    }
    showToast(files.length > 1
      ? t('Descargados {a} y {b}', { a: files[0][0], b: files[1][0] })
      : t('Descargado {a}', { a: files[0][0] }));
  } catch (err) {
    /* Qué se rompió, en la consola: el aviso de la pantalla es igual para
       todos los fallos, y sin esta línea un diálogo que no encuentra su
       botón y un `buildPdf` caído se leían exactamente igual. */
    console.error('exportProject:', err);
    showToast(t('No se pudo generar la exportación.'), true);
  } finally {
    exporting = false;
    if (ui) ui.close();
  }
}
