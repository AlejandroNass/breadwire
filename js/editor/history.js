/* ============================================================
   Deshacer / Rehacer (los botones «como los de Word»)
   ------------------------------------------------------------
   Todos los cambios del esquema terminan en `commit()` (colocar,
   mover, rotar, borrar, dibujar un cable, cargar un ejemplo, importar
   o cambiar las bandas de una resistencia). `commit()` llama aquí a
   `record()`, que guarda una foto del estado ANTERIOR: así la pila de
   deshacer siempre contiene el «antes» de cada paso y deshacer es
   simplemente volver a poner la foto de arriba.

   Solo se apilan cambios reales: si la foto nueva es idéntica a la
   última, no se añade nada. Terminar un cable vacío, mover un
   componente y devolverlo a su sitio o pulsar «Limpiar todo» con el
   lienzo ya vacío no ensucian el historial (y no obligan a pulsar
   Deshacer dos veces para ver algo).

   Este módulo no toca la interfaz ni el almacenamiento: solo la
   fotografía y las pilas. `actions.js` es quien refresca la vista,
   guarda y actualiza los botones.
   ============================================================ */
import { state } from './state.js';

/* Tope de pasos recordados. Con un esquema grande (el medidor de
   desfase ronda los 27 componentes y 50 cables) cada foto ocupa unos
   pocos kB, así que 120 pasos son unas cuantas decenas de kB en
   memoria: suficiente para trabajar cómodo sin crecer sin límite. */
const MAX = 120;

const undoStack = [];
const redoStack = [];
let baseline = null;

export function snapshot() {
  return JSON.stringify({ comps: state.comps, wires: state.wires, uid: state.uid });
}

/* Arranca el historial con el esquema que acaba de cargarse. Sin esto,
   el primer cambio no tendría «antes» al que volver. */
export function initHistory() {
  undoStack.length = 0;
  redoStack.length = 0;
  baseline = snapshot();
}

/* Devuelve true si el cambio entró en el historial. */
export function record() {
  const now = snapshot();
  if (baseline === null) { baseline = now; return false; }
  if (now === baseline) return false;
  undoStack.push(baseline);
  if (undoStack.length > MAX) undoStack.shift();
  redoStack.length = 0; // un cambio nuevo invalida lo que había para rehacer
  baseline = now;
  return true;
}

export function canUndo() { return undoStack.length > 0; }
export function canRedo() { return redoStack.length > 0; }

export function historyDepth() { return { undo: undoStack.length, redo: redoStack.length }; }

/* Pone una foto en el estado. La selección, el cable a medias y los
   arrastres se sueltan: los identificadores de la foto anterior pueden
   ya no existir. */
function apply(json) {
  const s = JSON.parse(json);
  state.comps = Array.isArray(s.comps) ? s.comps : [];
  state.wires = Array.isArray(s.wires) ? s.wires : [];
  state.uid = s.uid || 0;
  state.sel = null;
  state.draft = null;
  state.drag = null;
  state.marquee = null;
  state.hoverNet = null;
  if (state.multiSel) state.multiSel.clear();
}

export function undoState() {
  if (!undoStack.length) return false;
  redoStack.push(baseline);
  baseline = undoStack.pop();
  apply(baseline);
  return true;
}

export function redoState() {
  if (!redoStack.length) return false;
  undoStack.push(baseline);
  baseline = redoStack.pop();
  apply(baseline);
  return true;
}
