import { dropdownPart, initDropdown } from '../dropdown.js';

/* ============================================================
   Selector del tamaño de protoboard (Mini / Mediana / Estándar /
   Grande / Personalizada)
   ------------------------------------------------------------
   El tamaño de una protoboard se expresa con UNA sola cifra: el
   número de columnas (`cols`), la misma cifra que antes escribía la
   barra. Así que este menú no introduce ninguna medida nueva: solo
   pone nombre a cuatro medidas reales y deja que la quinta se escriba
   a mano.

   · Mini        17 columnas  → 170 puntos (2 × 17 × 5)
   · Mediana     30 columnas  → 400 puntos (30 filas 1–30, letras a–j)
   · Estándar    63 columnas  → 830 puntos (la placa de siempre)
   · Grande     126 columnas  → 1660+ puntos (dos placas de 830 unidas)

   Igual que el selector de módulos, este módulo decide SOLO cuánto
   mide el tablero. No toca el ruteo, el netlist ni la construcción del
   circuito: cada vista sigue llamando a su único setter de columnas
   (`setBoardSize()` en 2D, `applyCols3d()` en 3D) con el número que
   devuelve `onSelect`.

   El menú tiene DOS páginas dentro del mismo desplegable:

   · la lista de medidas, y
   · la página «Personalizada», que se despliega al pulsarla y trae el
     campo de columnas con sus botones − / + y una vuelta atrás.

   Así «Personalizada» se configura sin salir del menú, y este menú es
   ya el ÚNICO sitio donde se elige el tamaño: la barra no lleva campo
   «Cols» ni botones − / +. La cifra viva se publica en `data-cols` de
   la raíz del menú, para quien necesite leerla sin un campo de texto.

   El armazón de apertura/cierre es el compartido (js/dropdown.js), el
   mismo que usan el menú Archivo y el selector de módulos.
   ============================================================ */

export const BOARD_PRESETS = [
  {
    id: 'mini', label: 'Mini', pts: '170 pts', cols: 17,
    note: 'Proyectos micro y chips aislados'
  },
  {
    id: 'medium', label: 'Mediana', pts: '400 pts', cols: 30,
    note: '30 filas (1–30) y letras a–j'
  },
  {
    id: 'standard', label: 'Estándar', pts: '830 pts', cols: 63,
    note: 'La placa de siempre, 63 columnas'
  },
  {
    id: 'large', label: 'Grande', pts: '1660+ pts', cols: 126,
    note: 'Dos placas de 830 unidas'
  }
];

export const CUSTOM_ID = 'custom';

export function presetById(id) {
  return BOARD_PRESETS.find(p => p.id === id) || null;
}

/* Devuelve el id del preset que mide exactamente `cols`, o CUSTOM_ID
   cuando la medida la escribió el usuario a mano. */
export function presetForCols(cols) {
  const n = Math.round(+cols);
  if (!isFinite(n)) return CUSTOM_ID;
  const hit = BOARD_PRESETS.find(p => p.cols === n);
  return hit ? hit.id : CUSTOM_ID;
}

export const MIN_CUSTOM_COLS = 5;
export const MAX_CUSTOM_COLS = 150;

export function initBoardSizeMenu(opts) {
  const o = opts || {};
  const sel = o.sel;
  const dd = initDropdown({ sel, onOpen: () => { showList(); sync(); } });
  if (!dd) return null;
  const list = dropdownPart(sel, '[data-size-list]');
  if (!list) return null;
  const valEl = dropdownPart(sel, '[data-dd-val]');
  const labEl = dropdownPart(sel, '[data-dd-head-val]');
  const unitEl = dropdownPart(sel, '[data-dd-head-unit]');

  /* Segunda página: el campo de columnas. Todo opcional — si una página
     no trae el marcado, el menú sigue funcionando como lista simple. */
  const customPage = dropdownPart(sel, '[data-size-custom]');
  const backBtn = dropdownPart(sel, '[data-size-back]');
  const minusBtn = dropdownPart(sel, '[data-size-minus]');
  const plusBtn = dropdownPart(sel, '[data-size-plus]');
  const colsInput = dropdownPart(sel, '[data-size-cols]');
  const hintEl = dropdownPart(sel, '[data-size-hint]');

  const items = [];
  function addItem(id, name, pts, note) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dd-item sizeitem';
    b.dataset.size = id;
    b.setAttribute('role', 'menuitemradio');
    b.title = note;
    b.innerHTML = `<span class="sz-name">${name}</span>`
      + `<span class="sz-pts">${pts}</span>`
      + `<span class="sz-check" aria-hidden="true">✓</span>`
      + `<span class="sz-note">${note}</span>`;
    list.appendChild(b);
    items.push(b);
    return b;
  }

  BOARD_PRESETS.forEach(p => addItem(p.id, p.label, p.pts, p.note));
  const sep = document.createElement('div');
  sep.className = 'dd-sep';
  list.appendChild(sep);
  const customItem = addItem(CUSTOM_ID, 'Personalizada', '…', 'Abre el submenú para escribir las columnas');

  function paintCustomItem(cols) {
    if (!customItem) return;
    const pts = presetForCols(cols) === CUSTOM_ID ? `${cols} col.` : '…';
    customItem.innerHTML = '<span class="sz-name">Personalizada</span>'
      + `<span class="sz-pts">${pts}</span>`
      + '<span class="sz-check" aria-hidden="true">✓</span>'
      + '<span class="sz-note">Abre el submenú para escribir las columnas</span>';
  }

  function currentCols() {
    const v = (typeof o.getCols === 'function') ? o.getCols() : null;
    const n = Math.round(+v);
    return isFinite(n) ? n : 0;
  }

  /* La cifra que hay AHORA en el campo, recortada al rango permitido. */
  function typedCols() {
    const raw = colsInput ? Math.round(+colsInput.value) : NaN;
    if (!isFinite(raw)) return currentCols();
    return Math.max(MIN_CUSTOM_COLS, Math.min(MAX_CUSTOM_COLS, raw));
  }

  function syncCustom() {
    const cols = currentCols();
    if (colsInput && String(colsInput.value) !== String(cols)) colsInput.value = cols;
    if (hintEl) hintEl.textContent = `${cols} columnas · entre ${MIN_CUSTOM_COLS} y ${MAX_CUSTOM_COLS}`;
  }

  /* Marca el preset activo (o «Personalizada») según las columnas
     actuales. Se llama al abrir, al cambiar de página y cada vez que
     cambian las columnas. */
  function sync() {
    const cols = currentCols();
    const id = presetForCols(cols);
    const p = presetById(id);
    items.forEach(b => {
      const on = b.dataset.size === id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });
    if (customItem) paintCustomItem(cols);
    /* La cifra viva, publicada en la raíz del menú: es la única lectura
       del tamaño que queda en el marcado, ahora que la barra no tiene
       campo «Cols». */
    if (dd.root && typeof dd.root.setAttribute === 'function') {
      dd.root.setAttribute('data-cols', String(cols));
    }
    const label = p ? p.label : 'Personalizada';
    if (valEl) valEl.textContent = label;
    if (labEl) labEl.textContent = label;
    if (unitEl) unitEl.textContent = p ? p.pts : `${cols} columnas`;
    syncCustom();
  }

  function isCustomVisible() {
    return !!(customPage && !customPage.hidden);
  }

  /* Vuelve a la lista de medidas. */
  function showList() {
    if (list) list.hidden = false;
    if (customPage) customPage.hidden = true;
  }

  /* Despliega la página de columnas SIN cerrar el menú: es la segunda
     página del mismo desplegable, no otro menú. */
  function showCustom() {
    if (list) list.hidden = true;
    if (customPage) customPage.hidden = false;
    syncCustom();
    if (colsInput) {
      if (typeof colsInput.focus === 'function') colsInput.focus();
      if (typeof colsInput.select === 'function') colsInput.select();
    }
  }

  /* Aplica lo escrito. El recorte real lo hace el setter de la vista
     (`setBoardSize` / `applyCols3d`), que ya lo limita a 5–150. */
  function applyCustom() {
    if (!colsInput) return;
    const v = typedCols();
    if (typeof o.onSelect === 'function') o.onSelect(v);
    sync();
  }

  /* Cierra el menú y devuelve el foco al botón ANTES de aplicar nada.
     «Personalizada» no cierra: se lleva a la segunda página. */
  function select(id) {
    if (id === CUSTOM_ID) { showCustom(); return; }
    const p = presetById(id);
    dd.close();
    if (dd.btn && typeof dd.btn.focus === 'function') dd.btn.focus();
    if (p && typeof o.onSelect === 'function') o.onSelect(p.cols);
    sync();
  }

  function itemOf(e) {
    const t = e && e.target;
    if (!t || typeof t.closest !== 'function') return null;
    const b = t.closest('.sizeitem');
    return (b && b.dataset && b.dataset.size !== undefined) ? b : null;
  }

  list.addEventListener('click', e => {
    const b = itemOf(e);
    if (!b) return;
    select(b.dataset.size);
  });

  if (backBtn) backBtn.addEventListener('click', () => { showList(); sync(); });
  if (minusBtn) minusBtn.addEventListener('click', () => { if (colsInput) colsInput.value = typedCols() - 1; applyCustom(); });
  if (plusBtn) plusBtn.addEventListener('click', () => { if (colsInput) colsInput.value = typedCols() + 1; applyCustom(); });
  if (colsInput) {
    /* Mientras se escribe solo se refresca la pista; el tablero se
       reconstruye al confirmar (Enter, salir del campo o las flechas),
       igual que hace el campo «Cols» de la barra. */
    colsInput.addEventListener('input', () => {
      if (!hintEl) return;
      const raw = Math.round(+colsInput.value);
      hintEl.textContent = isFinite(raw)
        ? `${Math.max(MIN_CUSTOM_COLS, Math.min(MAX_CUSTOM_COLS, raw))} columnas · entre ${MIN_CUSTOM_COLS} y ${MAX_CUSTOM_COLS}`
        : `Escribe un número entre ${MIN_CUSTOM_COLS} y ${MAX_CUSTOM_COLS}`;
    });
    colsInput.addEventListener('change', applyCustom);
  }

  showList();
  sync();
  return { sync, select, items, open: dd.open, close: dd.close, showList, showCustom, isCustomVisible };
}
