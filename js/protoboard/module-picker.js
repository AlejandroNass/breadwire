import { MAX_MODULES } from './board.js';
import { dropdownPart, initDropdown } from '../dropdown.js';

/* ============================================================
   Selector del tamaño de la matriz de protoboards (estilo MS Word)
   ------------------------------------------------------------
   Cuadrícula MAX_MODULES × MAX_MODULES (3 × 3) que se abre en un
   menú desplegable. El ORIGEN es la casilla INFERIOR IZQUIERDA:
   1 × 1 es esa casilla y la selección crece hacia la derecha
   (columnas) y hacia arriba (filas), que es justo como se apilan las
   placas en las dos vistas (la fila 0 de la malla es la de abajo).

   Este módulo decide SOLO cuántas placas hay (filas × columnas). No
   toca la colocación, el ruteo ni la construcción del circuito: cada
   vista sigue llamando a su propio `setModules()` /
   `recomputeBoardPlacements()` con el par que devuelve `onSelect`.
   Lo único que cambia es cómo se elige ese par.

   El armazón de apertura/cierre es el compartido (js/dropdown.js),
   el mismo que usa el menú Archivo del esquema.
   ============================================================ */

function stepIndex(v) {
  const n = Math.round(+v);
  return Math.max(0, Math.min(MAX_MODULES - 1, isFinite(n) ? n : 0));
}

/* Fila visual 0 = la de ARRIBA, así que las filas se cuentan al revés:
   la casilla inferior izquierda (visualRow 2, visualCol 0) es 1 × 1. */
export function cellSize(visualRow, visualCol) {
  return {
    rows: MAX_MODULES - stepIndex(visualRow),
    cols: stepIndex(visualCol) + 1
  };
}

/* ¿Entra la casilla (visualRow, visualCol) en una selección de rows × cols? */
export function cellInRect(visualRow, visualCol, rows, cols) {
  const s = cellSize(visualRow, visualCol);
  return s.rows <= rows && s.cols <= cols;
}

/* "2 × 3" = 2 de ancho (columnas) × 3 de alto (filas), como Word. */
export function sizeLabel(rows, cols) { return cols + ' × ' + rows; }

/* Dos formas de montarlo (plan 09 · IF-04):
     · `{ sel }`  — con su propio desplegable, como estaba;
     · `{ grid }` — **en línea**, dentro del panel de otra cosa. Es lo que
       usa la barra de la protoboard desde que el tamaño, el número de
       placas y los rieles viven juntos en un solo «Placa»: nueve botones
       sueltos en la barra no caben, y dentro del panel se eligen mejor. */
export function initModulePicker(opts) {
  const o = opts || {};
  const sel = o.sel;
  const cells = [];
  const enLinea = !!o.grid;
  const dd = enLinea ? { open() {}, close() {}, btn: null } : initDropdown({ sel, onOpen: () => sync() });
  if (!dd) return null;
  const grid = enLinea ? o.grid : dropdownPart(sel, '[data-mod-grid]');
  if (!grid) return null;
  const valEl = enLinea ? (o.valEl || null) : dropdownPart(sel, '[data-dd-val]');
  const labEl = enLinea ? (o.labEl || null) : dropdownPart(sel, '[data-dd-head-val]');

  for (let vr = 0; vr < MAX_MODULES; vr++) {
    for (let vc = 0; vc < MAX_MODULES; vc++) {
      const b = document.createElement('button');
      const s = cellSize(vr, vc);
      b.type = 'button';
      b.className = 'modcell';
      b.dataset.vr = String(vr);
      b.dataset.vc = String(vc);
      b.title = sizeLabel(s.rows, s.cols);
      b.setAttribute('role', 'menuitemradio');
      b.setAttribute('aria-label', sizeLabel(s.rows, s.cols) + ' protoboards');
      grid.appendChild(b);
      cells.push(b);
    }
  }

  function committed() {
    const raw = (typeof o.getSize === 'function' && o.getSize()) || null;
    return {
      rows: Math.max(1, Math.min(MAX_MODULES, Math.round(+(raw && raw.rows)) || 1)),
      cols: Math.max(1, Math.min(MAX_MODULES, Math.round(+(raw && raw.cols)) || 1))
    };
  }

  /* Estado confirmado + previsualización en vivo mientras se pasa el ratón.
     El «marcado» (`aria-checked`) es **una sola** casilla: la esquina de la
     matriz confirmada, que es justo la que se pulsa para pedir ese tamaño.
     La previsualización del ratón no lo mueve: si lo moviera, un lector de
     pantalla anunciaría nueve opciones marcadas a la vez. */
  function paint(rows, cols, live) {
    const com = committed();
    cells.forEach(c => {
      const vr = +c.dataset.vr, vc = +c.dataset.vc;
      const inLive = cellInRect(vr, vc, rows, cols);
      c.classList.toggle('on', cellInRect(vr, vc, com.rows, com.cols));
      c.classList.toggle('live', !!live && inLive);
      c.setAttribute('aria-checked', String(vr === com.rows - 1 && vc === com.cols - 1));
    });
    const txt = sizeLabel(rows, cols);
    if (labEl) labEl.textContent = txt;
    if (valEl) valEl.textContent = live ? txt : sizeLabel(com.rows, com.cols);
  }

  function sync() { const c = committed(); paint(c.rows, c.cols, false); }

  function cellOf(e) {
    const t = e && e.target;
    if (!t || typeof t.closest !== 'function') return null;
    const c = t.closest('.modcell');
    return (c && c.dataset && c.dataset.vr !== undefined) ? c : null;
  }
  const sizeOf = c => cellSize(+c.dataset.vr, +c.dataset.vc);
  const preview = e => {
    const c = cellOf(e);
    if (!c) return;
    const s = sizeOf(c);
    paint(s.rows, s.cols, true);
  };

  grid.addEventListener('mouseover', preview);
  grid.addEventListener('focusin', preview);
  grid.addEventListener('mouseleave', sync);
  grid.addEventListener('focusout', sync);
  grid.addEventListener('click', e => {
    const c = cellOf(e);
    if (!c) return;
    const s = sizeOf(c);
    if (typeof o.onSelect === 'function') o.onSelect(s.rows, s.cols);
    sync();
    if (!enLinea) {
      dd.close();
      if (dd.btn && typeof dd.btn.focus === 'function') dd.btn.focus();
    }
  });

  return { sync, open: dd.open, close: dd.close, cells };
}
