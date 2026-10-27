import { LEFT_SPACE } from './config.js';

// Mutable state shared by this page. Constants and DOM references are imported separately.
export const state = {
  OX: LEFT_SPACE,
  OY: 0,
  cols: 63,
  layoutRows: 1,
  layoutCols: 1,
  modules: [{ gc: 0, gr: 0 }],
  rails: true,
  balanceDensity: 0.1,
  /* «Más fácil»: el traductor prueba varias formas de montar y se queda
     con la de menos cables (`translateCircuit(…, { easiest })`). */
  easiest: true,
  /* «Fijar»: con esto encendido el montaje no se recalcula. */
  locked: false,
  jumperDir: 'auto',
  panMode: false,
  zoomMode: false,
  zoomDrag: null,
  board: null,
  holeEls: new Map(),
  barEl: null,
  lit: [],
  hoverHole: null,
  pinnedHole: null,
  selectedJumper: null,
  selectedSource: null,
  selectedComp: null,
  batDragJustEnded: false,
  lastTranslation: null,
  lastColors: null,
  lastVisibleTranslation: null,
  guideStep: null,
  guideSteps: [],
  /* «Sólo conexiones» (plan 08 · C-08): oculta la placa y dibuja cada
     red como una estrella de un color con sus patas. */
  netView: false,
  noticeDismissed: false,
  lastNoticeSourceCount: 0,
  emptyNoticeDismissed: false,
  zoomLevel: 1,
  batteryPositions: {},
  leadBoxes: [],
  panOffset: { x: 0, y: 0 },
  panDrag: null,
  batDrag: null
};
