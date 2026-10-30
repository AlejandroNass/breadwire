import { commit, disarm, guardLocked, redo, showToast, undo } from './actions.js';
import { askConfirm } from '../ask.js';
import { t } from '../i18n.js';
import { DEFS } from './components.js';
import { COLS, LS, LS_NET, ROWS } from './config.js';
import { buildNetlist } from './netlist.js';
import { state } from './state.js';
import { ZOOM_PCT_STEP, resetView, zoomByPercent } from './viewport.js';
import { clamp } from './wiring.js';
import { announceChange } from '../project-events.js';

/* Preferencia de interfaz: la ayuda de la barra de estado se puede
   quitar con su × y se recuerda entre recargas. */
export const LS_STATUS_HIDDEN = 'wireboard.editorStatusbarHidden.v1';

/* Configuración de la protoboard (tamaño, módulos, densidad y rieles).
   La escribe la vista 2D; aquí solo se lee y se restaura al importar un
   proyecto para que el montaje vuelva como estaba. */
export const LS_BOARD = 'wireboard.boardConfig.v1';

/* Devuelve `true` si el objeto traía una configuración de protoboard
   reconocible y se ha guardado. */
function restoreBoardConfig(board) {
  if (!board || typeof board !== 'object') return false;
  const out = {};
  if (typeof board.cols === 'number') out.cols = board.cols;
  if (typeof board.rails === 'boolean') out.rails = board.rails;
  if (typeof board.balanceDensity === 'number') out.balanceDensity = board.balanceDensity;
  if (typeof board.layoutRows === 'number') out.layoutRows = board.layoutRows;
  if (typeof board.layoutCols === 'number') out.layoutCols = board.layoutCols;
  if (!Object.keys(out).length) return false;
  try { localStorage.setItem(LS_BOARD, JSON.stringify(out)); return true; } catch (_) { return false; }
}

/* Posiciones de las fuentes externas que el proyecto pudo guardar
   (arrastradas a mano en el montaje 2D y en la escena 3D). */
const LS_BATTERY_POS = 'wireboard.batteryPositions.v1';
const LS_SOURCE_POS = 'wireboard.sourcePositions.v1';

function restoreViewState(view) {
  if (!view || typeof view !== 'object') return false;
  let restored = false;
  try {
    if (view.battery && typeof view.battery === 'object') {
      localStorage.setItem(LS_BATTERY_POS, JSON.stringify(view.battery));
      restored = true;
    }
    if (view.scene && typeof view.scene === 'object') {
      localStorage.setItem(LS_SOURCE_POS, JSON.stringify(view.scene));
      restored = true;
    }
  } catch (_) { /* nada que restaurar */ }
  return restored;
}

export function loadStatusbarHidden() {
  try { return localStorage.getItem(LS_STATUS_HIDDEN) === '1'; } catch (_) { return false; }
}

export function saveStatusbarHidden(hidden) {
  try { localStorage.setItem(LS_STATUS_HIDDEN, hidden ? '1' : '0'); } catch (_) {}
}

/* ------------------------------------------------------------
   Copia serializable del esquema
   ------------------------------------------------------------
   Es la parte que comparten los dos archivos que se pueden guardar: el
   proyecto completo (JSON + PDF, en js/editor/export-project.js) y
   cualquier exportación futura. Los campos opcionales solo viajan si el
   componente los lleva, para que el archivo no engorde con `null`.
   ------------------------------------------------------------ */
export function serializeSchematic() {
  return {
    comps: state.comps.map(c => {
      const o = { id: c.id, type: c.type, ref: c.ref, x: c.x, y: c.y, rot: c.rot };
      if (c.pinout) o.pinout = [...c.pinout];
      if (c.subtype) o.subtype = c.subtype;
      if (c.package) o.package = c.package;
      if (c.bands) o.bands = { d1: c.bands.d1, d2: c.bands.d2, mult: c.bands.mult, tol: c.bands.tol };
      if (c.color) o.color = c.color;
      return o;
    }),
    wires: state.wires.map(w => ({ id: w.id, pts: w.pts.map(p => ({ x: p.x, y: p.y })) })),
    uid: state.uid
  };
}

export function computeMaxUid(listComps, listWires) {
  let maxId = 0;
  listComps.forEach(c => {
    const m = /^c(\d+)$/.exec(String(c.id || ''));
    if (m) maxId = Math.max(maxId, parseInt(m[1], 10));
  });
  listWires.forEach(w => {
    const m = /^w(\d+)$/.exec(String(w.id || ''));
    if (m) maxId = Math.max(maxId, parseInt(m[1], 10));
  });
  return maxId;
}

export function importSchematic(file) {
  if (guardLocked()) return;
  const reader = new FileReader();
  reader.onload = async evt => {
    let data;
    try { data = JSON.parse(evt.target.result); }
    catch (err) { showToast('El archivo no es JSON válido.', true); return; }
    if (!data || !Array.isArray(data.comps) || !Array.isArray(data.wires)) {
      showToast('El archivo no parece un esquema de breadwire.', true); return;
    }
    const cleanComps = data.comps.filter(c =>
      c && typeof c === 'object' &&
      typeof c.id === 'string' &&
      typeof c.type === 'string' && DEFS[c.type] &&
      typeof c.ref === 'string' &&
      typeof c.x === 'number' && typeof c.y === 'number' &&
      typeof c.rot === 'number' && c.rot >= 0 && c.rot <= 3
    ).map(c => {
      const o = {
        id: c.id, type: c.type, ref: c.ref,
        x: clamp(c.x, 1, COLS - 1),
        y: clamp(c.y, 1, ROWS - 1),
        rot: ((c.rot % 4) + 4) % 4
      };
      if (Array.isArray(c.pinout) && c.pinout.length === 3 && c.pinout.every(p => 'BCE'.indexOf(p) >= 0)) {
        o.pinout = [...c.pinout];
        o.pinoutCustomized = true;
      } else if (DEFS[c.type].pinout) {
        o.pinout = [...DEFS[c.type].pinout];
      }
      if (c.subtype === 'NPN' || c.subtype === 'PNP') o.subtype = c.subtype;
      else if (DEFS[c.type].subtype) o.subtype = DEFS[c.type].subtype;
      if (c.package === 'TO-92' || c.package === 'TO-220') o.package = c.package;
      else if (DEFS[c.type].package) o.package = DEFS[c.type].package;
      if (c.type === 'resistor' && c.bands && typeof c.bands === 'object') {
        const b = c.bands;
        const RES = window.WIREBOARD_RES || { colorOf: () => null, tolerances: [] };
        const ok = RES.colorOf(b.d1) && RES.colorOf(b.d2) && RES.colorOf(b.mult);
        const tolOk = RES.tolerances.some(t => t.key === b.tol);
        if (ok) o.bands = {
          d1: b.d1, d2: b.d2, mult: b.mult,
          tol: tolOk ? b.tol : 'oro'
        };
      }
      /* El color del LED solo se acepta si está en la paleta. */
      if (c.type === 'led' && typeof c.color === 'string') {
        const LED = window.WIREBOARD_LED_COLORS;
        if (LED && LED.list.some(x => x.key === c.color)) o.color = c.color;
      }
      return o;
    });
    const cleanWires = data.wires.filter(w =>
      w && typeof w === 'object' &&
      typeof w.id === 'string' &&
      Array.isArray(w.pts) && w.pts.length >= 2 &&
      w.pts.every(p => p && typeof p.x === 'number' && typeof p.y === 'number')
    ).map(w => ({
      id: w.id,
      pts: w.pts.map(p => ({ x: clamp(p.x, 1, COLS - 1), y: clamp(p.y, 1, ROWS - 1) }))
    }));

    if (cleanComps.length === 0 && cleanWires.length === 0) {
      showToast('El archivo no contiene componentes válidos.', true); return;
    }
    if ((state.comps.length > 0 || state.wires.length > 0)) {
      if (!(await askConfirm(t('Se reemplazará el esquema actual ({comp} componentes, {cables} cables) por el importado ({ncomp} componentes, {ncables} cables). ¿Continuar?',
        { comp: state.comps.length, cables: state.wires.length, ncomp: cleanComps.length, ncables: cleanWires.length })))) return;
    }
    state.comps = cleanComps;
    state.wires = cleanWires;
    state.uid = Math.max(computeMaxUid(cleanComps, cleanWires), Number(data.uid) || 0);
    state.sel = null; state.draft = null; disarm();
    /* Un proyecto exportado trae además la configuración de la
       protoboard: se restaura para que el montaje 2D y 3D vuelvan
       igual que estaban. Los archivos antiguos no la traen y no pasa
       nada. */
    const hadBoard = restoreBoardConfig(data.board);
    restoreViewState(data.view);
    commit();
    showToast(`Esquema importado (${state.comps.length} comp · ${state.wires.length} cables)`
      + (hadBoard ? ' · protoboard restaurada' : ''));
  };
  reader.onerror = () => showToast('No se pudo leer el archivo.', true);
  reader.readAsText(file);
}

export function save() {
  try {
    localStorage.setItem(LS, JSON.stringify({ comps: state.comps, wires: state.wires, uid: state.uid }));
    localStorage.setItem(LS_NET, JSON.stringify(buildNetlist()));
  } catch (_) {}
  /* Avisa a la capa de cuenta de que hay algo nuevo que subir (si hay
     sesión; si no, no hay nadie escuchando). */
  announceChange('analog');
}

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(LS) || 'null');
    if (s && Array.isArray(s.comps) && Array.isArray(s.wires)) { state.comps = s.comps; state.wires = s.wires; state.uid = s.uid || 0; }
  } catch (_) {}
}

export function initPersistence() {
  /* Exportar e importar se disparan desde el menú Archivo
     (js/editor/file-menu.js); aquí solo queda el input de fichero y
     los atajos de teclado. */
  document.getElementById('fileInput').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (f) importSchematic(f);
    e.target.value = '';
  });

  window.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    const tag = e.target && e.target.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA';
    /* Deshacer / Rehacer, como en Word: Ctrl+Z y Ctrl+Y, y también
       Ctrl+Mayús+Z, que es a lo que recurre media oficina. Dentro de un
       campo de texto se deja el deshacer nativo del navegador. */
    if (!typing && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (!typing && k === 'y' && !e.shiftKey) { e.preventDefault(); redo(); return; }
    if (e.shiftKey) return;
    /* Ctrl+S exporta el proyecto (JSON + PDF). Se dispara el elemento del
       menú Archivo en vez de llamar a la función: así el clic lo trata el
       navegador como gesto del usuario y puede abrir el selector de
       carpeta, y este módulo no necesita importar el exportador (que a su
       vez importa este archivo). */
    if (k === 's') {
      e.preventDefault();
      const item = document.getElementById('miExport');
      if (item) item.click();
      return;
    }
    if (k === 'o') { e.preventDefault(); document.getElementById('fileInput').click(); return; }
    if (k === '0') { e.preventDefault(); resetView(); return; }
    if (k === '=' || k === '+') { e.preventDefault(); zoomByPercent(ZOOM_PCT_STEP); return; }
    if (k === '-' || k === '_') { e.preventDefault(); zoomByPercent(-ZOOM_PCT_STEP); return; }
  }, true);
}
