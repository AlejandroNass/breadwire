import { MAX_MODULES, makeBoard, modulesRect, normalizeModules } from './board.js';
import { initBoardSizeMenu } from './board-size.js';
import { showToast } from './interaction.js';
import { getStoredNetlist } from './persistence.js';
import { build } from './rendering.js';
import { initModulePicker } from './module-picker.js';
import { state } from './state.js';
import { isLocked, writeLocked } from '../lock.js';
import { initDropdown } from '../dropdown.js';

export const clampCols = v => Math.max(5, Math.min(150, Math.round(+v) || 63));

/* Instancia del selector visual de módulos (cuadrícula estilo MS Word).
   Se crea en initConfiguration(); hasta entonces vale null y todas las
   llamadas a picker.sync() se saltan. */
let picker = null;

/* Instancia del selector de tamaño (Mini / Mediana / Estándar / Grande /
   Personalizada). Igual: null hasta initConfiguration(). */
let sizePicker = null;

/* Los dos menús de la barra se repintan siempre juntos: los dos leen del
   mismo estado, así que uno nunca puede quedar desincronizado. */
function syncPickers() {
  if (picker) picker.sync();
  if (sizePicker) sizePicker.sync();
}

/* El menú de tamaño vivo de la página. Lo usan los tests para hablar con
   el menú de verdad en vez de montar un segundo ejemplar sobre el mismo
   marcado (que duplicaría los listeners y contaría doble cada clic). */
export function getSizePicker() { return sizePicker; }

function clearSelections() {
  state.selectedJumper = null;
  state.selectedSource = null;
  state.selectedComp = null;
}

function syncModules() {
  state.modules = modulesRect(state.layoutRows, state.layoutCols);
}

export function saveBoardConfig() {
  try {
    localStorage.setItem('wireboard.boardConfig.v1', JSON.stringify({
      cols: state.cols, rails: state.rails,
      balanceDensity: state.balanceDensity, densityV: 10,
      easiest: state.easiest,
      layoutRows: state.layoutRows, layoutCols: state.layoutCols
    }));
  } catch (_) {}
}

/* Fija el número de columnas (los puntos por placa) y reconstruye. Es el
   ÚNICO punto por el que cambia el tamaño del tablero: los presets y el
   campo del submenú «Personalizada» pasan todos por aquí. El ruteo, el
   netlist y el montaje no cambian, solo reciben una placa más larga o
   más corta. */
export function setBoardSize(v) {
  const cols = clampCols(v);
  if (cols === state.cols) { syncPickers(); return; }
  state.cols = cols;
  clearSelections();
  build();
  saveBoardConfig();
  syncPickers();
}

/* Fija el número de protoboards a rows × cols. Es el ÚNICO punto por el
   que cambia la rejilla de placas: el resto de la lógica (ruteo, netlist,
   montaje) sigue intacta, solo recibe más o menos bandas. Antes lo hacían
   los botones + Arriba / + Derecha / − Quitar. */
export function setModules(rows, cols) {
  const R = Math.max(1, Math.min(MAX_MODULES, Math.round(+rows) || 1));
  const C = Math.max(1, Math.min(MAX_MODULES, Math.round(+cols) || 1));
  if (R === state.layoutRows && C === state.layoutCols) return;
  state.layoutRows = R;
  state.layoutCols = C;
  syncModules();
  clearSelections();
  build();
  saveBoardConfig();
  syncPickers();
}

/* La densidad cambió de valor de serie con el traductor v10: el mando
   arranca en el 10 % (el montaje compacto) en vez del 60 %. Medido, el
   60 % no era «compacto» —daba 21 columnas donde el 10 % da 7—, así que
   una configuración guardada con el significado viejo (sin `densityV`) y
   en 60 % o menos se lleva al 10 %: quien no había movido el mando sigue
   viendo el montaje apretado de siempre, y quien lo había subido por
   encima del 60 % lo conserva. */
export function migrateDensity(o) {
  const v = o.balanceDensity;
  if (o.densityV === 10) return v;
  return v <= 0.6 ? 0.1 : v;
}

export function loadBoardConfig() {
  try {
    const o = JSON.parse(localStorage.getItem('wireboard.boardConfig.v1') || 'null');
    if (!o || typeof o !== 'object') return;
    if (typeof o.cols === 'number') state.cols = clampCols(o.cols);
    if (typeof o.rails === 'boolean') state.rails = o.rails;
    if (typeof o.balanceDensity === 'number') state.balanceDensity = migrateDensity(o);
    if (typeof o.easiest === 'boolean') state.easiest = o.easiest;
    if (typeof o.layoutRows === 'number' || typeof o.layoutCols === 'number') {
      state.layoutRows = Math.max(1, Math.min(MAX_MODULES, Math.round(+o.layoutRows) || 1));
      state.layoutCols = Math.max(1, Math.min(MAX_MODULES, Math.round(+o.layoutCols) || 1));
      syncModules();
    } else if (Array.isArray(o.modules)) {
      /* Compatibilidad con configuraciones viejas guardadas como lista. */
      const mods = normalizeModules(o.modules);
      state.layoutRows = Math.max(...mods.map(m => m.gr)) + 1;
      state.layoutCols = Math.max(...mods.map(m => m.gc)) + 1;
      syncModules();
    }
    document.getElementById('rails').checked = state.rails;
    document.getElementById('balance').value = Math.round(state.balanceDensity * 100);
    document.getElementById('balanceVal').textContent = document.getElementById('balance').value + '%';
    const $easy = document.getElementById('easiest');
    if ($easy) $easy.checked = state.easiest;
    syncPickers();
  } catch (_) {}
}

export const $bal = document.getElementById('balance');

export const $balVal = document.getElementById('balanceVal');

/* ============================================================
   Auto-ajuste del tablero
   ------------------------------------------------------------
   El único modo de que «falte un cable» es que el circuito no quepa:
   los componentes que no entran no se colocan y sus cables
   desaparecen. Cuando el circuito cambia (o al abrir la página) se
   busca el menor tamaño donde quepan TODOS y se aplica, avisando.
   No se ejecuta con el circuito fijado, ni cuando el usuario elige
   un tamaño a mano: ahí manda su elección y el aviso de la barra
   explica por qué falta algo.
   ============================================================ */
const FIT_LADDER = [17, 30, 40, 50, 63, 80, 100, 126, 150];

export function autoFitBoard() {
  if (state.locked) return false;
  const netlist = getStoredNetlist();
  const total = (netlist.components || []).length;
  if (!total) return false;
  const fits = cols => {
    const board = makeBoard({ cols, rails: state.rails, modules: state.modules });
    const r = translateCircuit(netlist, board, { balanceDensity: state.balanceDensity, optimize: false, geometric: false });
    return r.placements.length >= total;
  };
  if (fits(state.cols)) return false;
  for (const cols of FIT_LADDER) {
    if (cols <= state.cols) continue;
    if (fits(cols)) {
      setBoardSize(cols);
      showToast(`Tablero ampliado a ${cols} columnas para que quepa todo el circuito`);
      return true;
    }
  }
  return false;
}

/* «Fijar»: con el circuito fijado se desactivan los controles que
   cambian el montaje (tamaño, módulos, densidad y rieles). Los de
   dibujo (Cables) y la guía siguen disponibles porque no lo alteran. */
function syncLockUI() {
  const locked = state.locked;
  ['sizeBtn'].forEach(id => { const el = document.getElementById(id); if (el) el.disabled = locked; });
  ['balance', 'rails'].forEach(id => { const el = document.getElementById(id); if (el) el.disabled = locked; });
  ['sizePick'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.toggle('locked', locked); });
  if (document.body && document.body.classList) document.body.classList.toggle('locked', locked);
  const b = document.getElementById('btnLockBoard');
  if (b) {
    b.classList.toggle('on', locked);
    b.setAttribute('aria-pressed', locked ? 'true' : 'false');
    b.title = locked
      ? 'Circuito fijado: pulsa para poder cambiar el montaje otra vez (L)'
      : 'Fijar el circuito: bloquea el esquema y el montaje hasta volver a pulsarlo (L)';
    const t = b.querySelector ? b.querySelector('.lock-txt') : null;
    if (t) t.textContent = locked ? 'Fijado' : 'Fijar';
  }
}

export function setBoardLocked(v, announce) {
  state.locked = !!v;
  writeLocked(state.locked);
  syncLockUI();
  if (announce) showToast(state.locked
    ? 'Circuito fijado: el montaje queda bloqueado'
    : 'Circuito desfijado: puedes volver a cambiar el tablero', false);
}

export function toggleBoardLock() { setBoardLocked(!state.locked, true); }

export function initConfiguration() {
  document.getElementById('rails').addEventListener('change', e => { state.rails = e.target.checked; clearSelections(); build(); saveBoardConfig(); });

  /* El número de placas vive **dentro** del panel «Placa», en línea: en la
     barra eran nueve botones más y no cabían (plan 09 · IF-04). */
  picker = initModulePicker({
    grid: document.querySelector('#sizePick [data-mod-grid]'),
    valEl: document.querySelector('#sizePick [data-mod-val]'),
    getSize: () => ({ rows: state.layoutRows, cols: state.layoutCols }),
    onSelect: (rows, cols) => setModules(rows, cols)
  });

  /* «Personalizada» despliega su propia página dentro del menú (el
     campo de columnas vive ahí), así que aquí solo hay que aplicar lo
     que devuelva. */
  sizePicker = initBoardSizeMenu({
    sel: '#sizePick',
    getCols: () => state.cols,
    onSelect: cols => setBoardSize(cols)
  });

  /* «Editar»: el desplegable donde viven recolocar y fijar desde IF-04.
     El armazón es el compartido; sin esto el botón no abre nada. */
  initDropdown({ sel: '#editPick' });

  $bal.addEventListener('input', () => {
    state.balanceDensity = $bal.value / 100;
    $balVal.textContent = $bal.value + '%';
  });
  $bal.addEventListener('change', () => {
    state.balanceDensity = $bal.value / 100;
    $balVal.textContent = $bal.value + '%';
    clearSelections();
    /* `async`: soltar el mando costaba 2,8 s de página congelada (y 22 s
       con «Más fácil»). Se le pide al Worker y se repinta al llegar. */
    build({ async: true });
    saveBoardConfig();
  });

  const $easy = document.getElementById('easiest');
  if ($easy) $easy.addEventListener('change', () => {
    state.easiest = $easy.checked;
    clearSelections();
    build({ async: true });
    saveBoardConfig();
  });

  window.addEventListener('storage', e => {
    if (e.key === 'wireboard.netlist.v1' || e.key === 'wireboard.v1') { clearSelections(); if (!autoFitBoard()) build(); }
    else if (e.key === 'wireboard.boardConfig.v1') { loadBoardConfig(); clearSelections(); build(); }
    else if (e.key === 'wireboard.locked.v1') { state.locked = isLocked(); syncLockUI(); }
  });

  state.locked = isLocked();
  syncLockUI();
  const btnLock = document.getElementById('btnLockBoard');
  if (btnLock) btnLock.addEventListener('click', toggleBoardLock);

  syncPickers();
}
