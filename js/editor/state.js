// Mutable state shared by this page. Constants and DOM references are imported separately.
export const state = {
  comps: [],
  wires: [],
  uid: 0,
  sel: null,
  tool: 'select',
  ghostRot: 0,
  draft: null,
  cur: { x: 0, y: 0, in: false },
  drag: null,
  hoverNet: null,
  A: null,
  tab: 'nets',
  marquee: null,
  zoomMode: false,
  zoomDrag: null,
  multiSel: new Set(),
  clearArmed: null,
  toastTimer: null,
  sZoom: 1,
  vx: 0,
  vy: 0,
  sPanMode: false,
  sPanDrag: null,
  /* «Fijar»: con esto encendido el esquema no se puede editar. */
  locked: false,
  transDefaults: { subtype: 'NPN', package: 'TO-92', pinout: ['E', 'B', 'C'] },
  resDefaults: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' },
  /* Color con el que se colocan los LED nuevos. El LED lo lleva en el
     propio componente, como la resistencia lleva sus bandas. */
  ledDefaults: { color: 'rojo' }
};
