import { syncLedPanel, syncResPanel, syncTransPanel } from './component-settings.js';
import { DEFS } from './components.js';
import { canRedo, canUndo, record, redoState, undoState } from './history.js';
import { isLocked, writeLocked } from '../lock.js';
import { analyze } from './netlist.js';
import { renderPanel } from './panel.js';
import { save } from './persistence.js';
import { renderCanvas } from './rendering.js';
import { state } from './state.js';
import { setPanMode, setZoomMode } from './viewport.js';
import { t as tr } from '../i18n.js';
import { clampC } from './wiring.js';

export const HINTS = {
  select: 'Arrastra componentes o cables. Un cable con sus dos extremos sobre pines se estira; sin anclas se mueve entero. Arrastra en vacío para seleccionar en bloque (los cables también) y Supr para borrar.',
  wire0: 'Haz clic en un pin (o en cualquier punto) para empezar un cable.',
  wire1: 'Clic para fijar una esquina. Clic en un pin o en el mismo punto para terminar. Espacio cambia la esquina, Retroceso deshace, Esc cancela.',
  place: 'Clic para colocar. Sigue haciendo clic para colocar más. R rota. Esc termina.',
  idle: 'Ninguna herramienta activa: el lienzo no responde a los clics. Pulsa V (o el botón Seleccionar) para volver a mover y seleccionar.',
  locked: 'Circuito fijado: el esquema y el montaje están bloqueados. Pulsa «Fijado» en la barra para poder editarlo otra vez.'
};

/* Lo que se lee en la barra de estado: una frase corta (plan 09 · IF-05).
   La explicación entera de `HINTS` sigue ahí, en el `title` de la barra:
   sale al pasar el ratón por encima. */
export const HINTS_SHORT = {
  select: 'Arrastra para mover · Supr borra',
  wire0: 'Pulsa una pata para empezar el cable',
  wire1: 'Clic fija una esquina · Esc cancela',
  place: 'Clic para colocar · R gira · Esc termina',
  idle: 'Pulsa V para volver a seleccionar',
  locked: 'Circuito fijado: pulsa «Fijado» para editar'
};

export function updateHint() {
  const t = state.tool;
  const key = state.locked ? 'locked'
    : t === 'select' ? 'select'
      : t === 'wire' ? (state.draft ? 'wire1' : 'wire0')
        : (t && t in DEFS) ? 'place'
          : 'idle';
  const el = document.getElementById('hint');
  el.textContent = HINTS_SHORT[key];
  el.title = tr(HINTS[key]);
  document.getElementById('coords').textContent = state.cur.in ? `columna ${state.cur.x}, fila ${state.cur.y}` : '';
}

/* ============================================================
   «Fijar»: bloquea el esquema (y con él el montaje, que depende de
   él). El interruptor vive en js/lock.js para que las tres vistas lo
   compartan. Aquí solo se refleja en la interfaz del editor.
   ============================================================ */
export function syncLockUI() {
  const b = document.getElementById('btnLock');
  if (b) {
    b.classList.toggle('on', state.locked);
    b.setAttribute('aria-pressed', state.locked ? 'true' : 'false');
    b.title = state.locked
      ? 'Circuito fijado: pulsa para poder editarlo otra vez'
      : 'Fijar el circuito: bloquea el esquema y el montaje 2D y 3D hasta volver a pulsarlo';
    const txt = b.querySelector ? b.querySelector('.lock-txt') : null;
    if (txt) txt.textContent = state.locked ? 'Fijado' : 'Fijar';
  }
  if (document.body && document.body.classList) document.body.classList.toggle('locked', state.locked);
  syncHistoryUI();
}

export function setLocked(v, announce) {
  state.locked = !!v;
  writeLocked(state.locked);
  if (state.locked) { state.sel = null; state.draft = null; if (state.multiSel) state.multiSel.clear(); }
  syncLockUI();
  refresh();
  if (announce) showToast(state.locked
    ? 'Circuito fijado: el esquema y el montaje quedan bloqueados'
    : 'Circuito desfijado: puedes volver a editar', false);
}

export function toggleLock() { setLocked(!state.locked, true); }

export function loadLocked() { state.locked = isLocked(); syncLockUI(); syncHistoryUI(); }

/* Devuelve true (y avisa) si el circuito está fijado, para que las
   acciones que modifican el esquema no lo toquen. */
export function guardLocked() {
  if (!state.locked) return false;
  showToast('El circuito está fijado. Pulsa «Fijado» para desbloquearlo.', true);
  return true;
}

export function refresh() { state.A = analyze(); renderCanvas(); renderPanel(); updateHint(); syncTransPanel(); syncResPanel(); syncLedPanel(); }

/* Todo cambio del esquema acaba aquí: se apunta en el historial, se
   redibuja, se guarda y se refresca el estado de los botones Deshacer
   y Rehacer. Que el apunte sea lo primero no importa: `record()` guarda
   la foto ANTERIOR, no la que acaba de quedar. */
export function commit() { record(); refresh(); save(); syncHistoryUI(); }

/* ------------------------------------------------------------
   Deshacer / Rehacer
   ------------------------------------------------------------
   Con el circuito fijado no se toca nada (ni siquiera volver atrás),
   para que «Fijar» congele de verdad la estructura. */
export function syncHistoryUI() {
  const u = document.getElementById('btnUndo');
  const r = document.getElementById('btnRedo');
  if (u) u.disabled = state.locked || !canUndo();
  if (r) r.disabled = state.locked || !canRedo();
}

export function undo() {
  if (guardLocked()) return;
  if (!undoState()) { showToast('No hay nada que deshacer.'); return; }
  refresh(); save(); syncHistoryUI();
}

export function redo() {
  if (guardLocked()) return;
  if (!redoState()) { showToast('No hay nada que rehacer.'); return; }
  refresh(); save(); syncHistoryUI();
}

/* `t` es el id de herramienta, o `null` para dejar el lienzo sin
   herramienta activa (los clics no colocan ni seleccionan nada). */
export function setTool(t) {
  if (state.sPanMode) setPanMode(false); // al elegir herramienta, salimos del modo mover
  if (state.zoomMode) setZoomMode(false); // y del modo «zoom a una zona»
  state.tool = t; if (t !== 'wire') state.draft = null; if (t !== 'select') { state.sel = null; state.multiSel.clear(); }
  state.marquee = null;
  document.querySelectorAll('.tool[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  document.querySelectorAll('.pitem[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  refresh();
}

/* Enciende y apaga una herramienta. «Seleccionar» SIEMPRE se enciende: su
   botón y la tecla V seleccionan, nunca dejan el lienzo sin herramienta
   (ese estado `null` era la causa de «ahora no se selecciona nada»).
   Cable y los componentes se apagan al repetirlos y vuelven a Seleccionar,
   que es el estado de reposo del lienzo. */
export function toggleTool(t) {
  if (t === 'select') { setTool('select'); return; }
  setTool(state.tool === t ? 'select' : t);
}

export function nextRef(type) {
  const p = DEFS[type].prefix, used = new Set(state.comps.map(c => c.ref)); let i = 1;
  while (used.has(p + i)) i++; return p + i;
}

export function place(p) {
  if (guardLocked()) return;
  const q = clampC(p.x, p.y);
  const def = DEFS[state.tool];
  const c = { id: 'c' + (++state.uid), type: state.tool, ref: nextRef(state.tool), x: q.x, y: q.y, rot: state.ghostRot };
  if (def.pinout) c.pinout = [...def.pinout];
  if (def.subtype) c.subtype = def.subtype;
  if (def.package) c.package = def.package;
  if (state.tool === 'transistor') {
    c.subtype = state.transDefaults.subtype;
    c.package = state.transDefaults.package;
    c.pinout = [...state.transDefaults.pinout];
  }
  if (state.tool === 'resistor') c.bands = { ...state.resDefaults };
  if (state.tool === 'led') c.color = state.ledDefaults.color;
  state.comps.push(c);
  state.sel = null; // seguimos en modo colocación para poder poner más
  commit();
}

export function rotateSel() {
  if (guardLocked()) return;
  if (state.tool in DEFS) { state.ghostRot = (state.ghostRot + 1) % 4; renderCanvas(); return; }
  if (state.sel && state.sel.type === 'comp') {
    const c = state.comps.find(x => x.id === state.sel.id); c.rot = (c.rot + 1) % 4; commit();
  } else if (state.multiSel.size) {
    state.comps.forEach(c => { if (state.multiSel.has(c.id)) c.rot = (c.rot + 1) % 4; });
    commit();
  }
}

export function deleteSel() {
  if (guardLocked()) return;
  if (state.multiSel.size) {
    state.comps = state.comps.filter(c => !state.multiSel.has(c.id));
    state.wires = state.wires.filter(w => !state.multiSel.has(w.id));
    state.multiSel.clear(); state.sel = null; commit(); return;
  }
  if (!state.sel) return;
  if (state.sel.type === 'comp') state.comps = state.comps.filter(c => c.id !== state.sel.id);
  else state.wires = state.wires.filter(w => w.id !== state.sel.id);
  state.sel = null; commit();
}

export function clearAll() {
  if (guardLocked()) return;
  const b = document.getElementById('btnClear');
  if (!state.clearArmed) {
    b.textContent = '¿Seguro? Clic otra vez'; b.classList.add('warn-armed');
    state.clearArmed = setTimeout(disarm, 2500); return;
  }
  disarm(); state.comps = []; state.wires = []; state.uid = 0; state.sel = null; state.draft = null; commit();
}

export function disarm() {
  clearTimeout(state.clearArmed); state.clearArmed = null;
  const b = document.getElementById('btnClear'); b.textContent = 'Limpiar todo'; b.classList.remove('warn-armed');
}

export function showToast(msg, isErr) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.toggle('err', !!isErr);
  t.classList.add('show');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
