/* ============================================================
   Entorno de Electrónica digital · arranque
   ------------------------------------------------------------
   Cuatro espacios, un solo circuito:

     TABLA        la tabla de verdad (o la ecuación) manda;
     ESQUEMÁTICO  se dibuja el circuito con compuertas;
     2D           el circuito se monta en la protoboard y se simula;
     3D           el mismo montaje en tres dimensiones.

   La regla que se respeta en todo el archivo: **lo que se dibuja es
   lo que devuelve el simulador**. Los valores de los cables y de los
   LED salen de resolver el montaje, nunca de un estado «de adorno».

   El 2D y el 3D no son dibujos: son el LABORATORIO (`lab/engine.js`),
   un constructor como el del 097. Sobre la placa se pueden poner
   integrados y piezas (interruptor, pulsador, reloj, LED, VCC, GND),
   tender cables pata a pata y ver el resultado al instante. La misma
   pieza que se toca en el 2D se ve en el 3D.

   La tabla y el circuito están enlazados en los dos sentidos:

     tabla  →  «Generar circuito»  →  esquemático  →  montaje
     circuito  →  la tabla se comprueba fila por fila

   Y el montaje también se comprueba: si se ha tocado a mano, se vuelve
   a resolver para cada fila de la tabla y se avisa de las que fallan.

   Mientras el circuito no se toque a mano, editar la tabla lo
   reconstruye solo. En cuanto el usuario mueve una pieza, el circuito
   pasa a ser suyo (`custom`) y la tabla ya no lo pisa: sólo avisa de
   las diferencias. Con el montaje pasa lo mismo (`labCustom`).
   ============================================================ */

import { t } from '../i18n.js';
import {
  makeCells, rowBits, expressionOf, summaryOf, fillFromExpression,
  VAR_NAMES, OUT_NAMES, MAX_VARS, MAX_OUTS
} from './table.js';
import {
  newCircuit, fromTable, toNetlist, evaluate, compareWithTable, analyze, tableFromCircuit,
  gateCount, countByType, circuitBounds, addLib, addInput, addOutput,
  advance, pulseClock, resetStates, pinCount, pinKind, pinWidth,
  buildNets, netAt, netNameForOut, outIndexOfPin, compById as circuitCompById,
  addChipComp, compSequential, chipState, setGateInputs, circuitDepth,
  compBox as circuitCompBox, pinPoint as circuitPinPoint,
  removeComp as removeCircuitComp, removeWire as removeCircuitWire,
  libPinSlots
} from './circuit.js';
import {
  LIB_DEFS, LIB_GROUPS, libPins, libInputs, libOutputs, libState, valueLabel, isSequential,
  libGlyph, scopeSeries, scopePath, SCOPE_COLORS, SCOPE_SAMPLES,
  splitterGroups
} from './lib.js';
import { chipMeta, chipOutPins } from './chip-symbols.js';
import {
  vectorComps, vectorWidths, vectorsFromTable, tableFromVectors,
  parseVectors, formatVectors, runVectors
} from './vectors.js';
import { createEditor } from './schematic-editor.js';
import { importCirc } from './logisim-import.js';
import { parseArt, artToSvg, ART_EJEMPLO, ART_W, ART_H, artFit, artControlShapes, artAddControl, artRemoveControl } from './appearance.js';
import { createView2d } from './view2d.js';
/* El osciloscopio de señales digitales: la ventana flotante del
   `ScopeBox` de CRUMB, en 1 y 0. */
import { createScope, csvOf as scopeCsvOf } from './scope.js';
import { buildGuide, stepCounter } from './guide.js';
import { createHistory } from './history.js';
/* Los menús de Logisim: la tabla (`logisim-menu.js`) y la barra que la
   pinta (`menubar.js`). La tabla es la que se coteja con el Java del
   descompilado en `tests/logisim-menus.test.js`. */
import { createMenuBar } from './menubar.js';
import { menuStats, searchActions, allItems as allMenuItems } from './logisim-menu.js';
import { exportSvgFile, exportPngFile, exportPdfFile, tableCsv, scopeCsv, downloadText, downloadBlob } from './export-files.js';
import { toVhdl, vhdlFileName } from './vhdl.js';
import { buildBoard, BOARD, MAX_BANDS, holeXY, railXY } from './board.js';
import { GATES, CHIPS, gateLabel } from './gates.js';
import { CHIP_GROUPS, LAB_CHIPS, blankPla, plaTable, PIN_MIGRATION } from './lab/catalog.js';
/* Los montajes guardados antes del patillaje del datasheet se pasan a él
   al abrirlos (ver `lab/pinmap.js`). */
import { PINMAP_VERSION, migrateLabData, migrateCircuitData } from './lab/pinmap.js';
import { announceChange, registerProjectSnapshot } from '../project-events.js';
/* La fórmula del ancho de pulso del 74123 vive con el modelo: aquí sólo se
   enseña. Dos copias de la misma cuenta acabarían diciendo cosas distintas. */
import { widthTicks } from './lab/catalog-logisim2.js';
/* La guía de uso del panel de la tuerca es la misma para toda la casa,
   pero los pasos cambian según la vista. Hay que decírselo ANTES de que
   `shell.js` monte la tuerca: el grupo nace con los pasos que toquen. */
import { initHelp } from '../help.js';

initHelp('digital');
import {
  createLab, addChip, addSwitch, addButton, addLed, addClock, addVcc, addGnd,
  addDisplay, addModule, syncModules, syncChips, moduleDef, boardPins,
  removeComp, removeWire, addWire, settle, tick, tickClocks, labFromBoard, labToBoard,
  compById, compByName, chipDef, chipFits, chipWidth, netState,
  busRun, addBus, busOfWire, ungroupBus, removeBus, addMcu
} from './lab/engine.js';
/* El Arduino: la pestaña del IDE (editor, consola, monitor serie) y el
   bucle que hace correr los micros. Vive en su carpeta para no engordar
   este archivo, que ya es el más grande del proyecto. */
import { createIde, DEFAULT_SKETCH } from './arduino/ide.js';
/* El camino de vuelta: de la placa al esquemático. */
import { linkLabToCircuit as linkLab, wireToCircuit, wireFromCircuit } from './lab/links.js';
/* Carga estimada de cada red (modo «Corriente» del 3D). Vive aparte para
   poder probarla sin navegador. */
import { netLoad, maxLoad } from './lab/analysis.js';
import { labToCircuit } from './lab/tocircuit.js';
/* La voz del zumbador: `AudioContext`, una nota por pieza. */
import { initAudio, updateBuzzers, updateBuzzersLab, soundEnabled, toggleSound } from './audio.js';

/* ---------- ejemplos ---------- */
function cellsFrom(minterms, nVars, nOuts = 1) {
  const cells = makeCells(nVars, nOuts);
  for (const [out, list] of Object.entries(minterms)) {
    for (const m of list) if (cells[m]) cells[m][Number(out)] = 1;
  }
  return cells;
}

const EXAMPLES = [
  { id: 'mayoria', name: 'Mayoría de 3', nVars: 3, nOuts: 1, cells: cellsFrom({ 0: [3, 5, 6, 7] }, 3) },
  { id: 'paridad', name: 'Paridad impar de 3', nVars: 3, nOuts: 1, cells: cellsFrom({ 0: [1, 2, 4, 7] }, 3) },
  { id: 'sumador', name: 'Medio sumador (S y Cout)', nVars: 2, nOuts: 2, cells: cellsFrom({ 0: [1, 2], 1: [3] }, 2, 2) },
  { id: 'primo', name: 'Número primo de 4 bits', nVars: 4, nOuts: 1, cells: cellsFrom({ 0: [2, 3, 5, 7, 11, 13] }, 4) },
  { id: 'segA', name: '7 segmentos · segmento a', nVars: 4, nOuts: 1, cells: cellsFrom({ 0: [0, 2, 3, 5, 6, 7, 8, 9] }, 4) },
  { id: 'vacio', name: 'Empezar en blanco', nVars: 3, nOuts: 1, cells: makeCells(3, 1) }
];

/* ---------- estado ---------- */
/* Las cuatro formas de implementar la misma tabla. La primera decide
   también cómo se escribe la función en el panel: en «producto de
   sumas» la ecuación se muestra con maxterms, no con minterms. */
const IMPLS = ['sop', 'pos', 'nand', 'two'];
const exprFormat = () => (S.impl === 'pos' ? 'pos' : 'sop');

/* Una clave por variable, todas a 0. Se construye desde `VAR_NAMES`
   —y no a mano— porque la tabla ya llega a nueve variables: un objeto
   escrito a mano se quedaba corto en G, H e I y esas entradas nacían
   «al aire» sin que nadie supiera por qué. */
const blankInputs = () => Object.fromEntries(VAR_NAMES.map(v => [v, 0]));

const S = {
  nVars: 3,
  nOuts: 1,
  mode: 'table',          /* 'table' | 'expr' */
  cells: makeCells(3, 1),
  exprs: [''],
  impl: 'sop',            /* 'sop' | 'pos' | 'nand' | 'two' */
  circuit: newCircuit(),
  subs: {},               /* subcircuitos guardados, reutilizables */
  /* Borrador del dibujo del símbolo: lo que hay escrito en el panel
     todavía sin aplicar. Sin esto, pulsar un tirador de la vista previa
     repintaría el panel y se llevaría por delante el texto a medias. */
  artDraft: null,
  artSel: null,           /* { line, i }: el punto de control elegido */
  artTab: 'art',          /* 'art' (apariencia) | 'lay' (disposición) */
  /* Hojas del proyecto, como en Logisim: cada una es un circuito y una
     de ellas es la principal. La hoja ABIERTA no está en `sheets`: su
     circuito es `S.circuit`. Así sólo hay un sitio donde vive lo que se
     está editando, que es lo que evita que se pierda un cambio. */
  sheets: {},
  sheetName: 'main',
  mainSheet: 'main',
  /* Orden manual de las hojas. Vacío = el de siempre (la principal
     primero y luego por nombre); en cuanto se sube o baja una hoja
     («Proyecto → Subir/Bajar la hoja»), manda esta lista. */
  sheetOrder: [],
  view: 'table',
  inputs: blankInputs(),
  chipCols: {},           /* columnas fijadas a mano, para no perderlas al traducir */
  lab: createLab(),       /* el montaje: integrados, piezas y cables */
  labCustom: false,       /* ¿lo ha tocado el usuario? */
  labDrives: false,       /* ¿la placa manda? (cablear en el 2D rehace plano y tabla) */
  labErrors: [],
  board: null,            /* el laboratorio con la forma que comen las vistas */
  values: new Map(),
  pinValues: new Map(),
  gateIns: 2,
  selComp: null,          /* pieza seleccionada en el esquemático */
  selCount: 0,            /* cuántas hay marcadas (selección múltiple) */
  selChip: null,
  selWire: null,
  selBus: null,           /* bus de la placa elegido (ocho cables en uno) */
  drag: null,             /* pieza de la paleta que se está arrastrando */
  pendingPin: null,       /* primer extremo del cable que se está tendiendo */
  /* Puntos de paso del cable que se tiende, en coordenadas de placa: los
     `wirePoints` del `WiringTool` de CRUMB. El cable se dobla donde se
     pulsa un agujero y sigue hasta que se cierra en una pata. */
  wireVia: [],
  /* Guía de montaje: la lista de pasos, por dónde va y la red que
     enciende el paso actual en las dos vistas de la placa. */
  guide: null,            /* { steps: [], i: 0 } */
  guideOpen: false,
  guideNet: null,
  /* Modo de análisis del 3D («Normal / Voltaje / Corriente») y
     proyección («persp / ortho»). Viven aquí y no en la vista porque el
     panel los ofrece y hay que poder leerlos sin preguntar al lienzo. */
  viewMode3d: 'std',
  proj3d: 'persp',
  grid3d: true,
  running: false,
  runTimer: null,
  /* Frecuencia del reloj de simulación («Simular → Frecuencia del
     reloj») y si el reloj está habilitado («Reloj activo»). Con el
     reloj apagado se propaga, pero los relojes no conmutan. */
  tickHz: 1,
  tickOff: false,
  /* Pila de estados de la simulación, como la de Logisim: cada paso
     guarda una foto y se puede subir y bajar por ella. */
  simStack: [],
  simPos: -1,
  custom: false,
  /* El candado del traductor: con el circuito fijado no se dibuja ni se
     edita nada, sólo se simula. Sirve para enseñar un montaje sin que se
     desmonte de un clic. */
  locked: false,
  error: null,
  check: null,
  labCheck: null,
  /* Filtro de la paleta y registro de lo que ha pasado: los dos son del
     panel, pero viven aquí para que no se pierdan al redibujar. */
  palFilter: '',
  /* Biblioteca elegida en «Proyecto → Cargar biblioteca»: filtra la
     paleta por familia sin escribir nada en el buscador. */
  palGroup: '',
  log: [],
  /* Vectores de prueba: el texto que escribe el usuario y el último
     resultado de ejecutarlos. Viven en el estado para que el panel no
     los pierda al redibujarse. */
  vectors: { text: '', result: null },
  /* Salidas cuya minimización no pudo ser exacta al generar el circuito
     (siete variables o más). Vacío en el caso normal. */
  approx: []
};

/* ---------- nodos ---------- */
const $ = id => document.getElementById(id);
const el = {
  body: $('digBody'),
  tabs: [$('tabTable'), $('tabSch'), $('tab2d'), $('tab3d'), $('tabIde')].filter(Boolean),
  views: { table: $('view-table'), sch: $('view-sch'), '2d': $('view-2d'), '3d': $('view-3d'), ide: $('view-ide') },
  ctx: { table: $('ctxTable'), sch: $('ctxSch'), '2d': $('ctx2d'), '3d': $('ctx3d'), ide: $('ctxIde') },
  varSel: $('varSel'), outSel: $('outSel'), exSel: $('exSel'),
  modeTable: $('modeTable'), modeExpr: $('modeExpr'),
  btnAll0: $('btnAll0'), btnAll1: $('btnAll1'), btnInvert: $('btnInvert'), btnGen: $('btnGen'),
  dtHead: $('dtHead'), dtBody: $('dtBody'), dtFoot: $('dtFoot'),
  dtExprs: $('dtExprs'), dtInfo: $('dtInfo'), dtCheck: $('dtCheck'),
  palette: $('palette'), side: $('side'),
  svgSch: $('svgSch'), svg2d: $('svgBoard2d'), canvas3d: $('threeD'),
  chipSel: $('chipSel'), chipSel3: $('chipSel3'), chipSelSch: $('chipSelSch'),
  btnSaveFile: $('btnSaveFile'), btnOpenFile: $('btnOpenFile'), fileOpen: $('fileOpen'),
  status: $('status')
};

let editor = null;
let view2d = null;
let view3d = null;
let ide = null;
/* Espejos de sólo lectura del esquemático: uno en 2D y otro en 3D. Se
   alimentan del MISMO circuito y de los MISMOS valores que el editor. */
let mirror2d = null;
let mirror3d = null;

/* ============================================================
   1 · Cálculo
   ============================================================ */

/* Reconstruye el circuito desde la tabla. */
function regenerate(silent) {
  if (lockedOut()) return;
  /* `notes` recoge lo que hay que contar del circuito recién hecho: con
     siete variables o más la minimización puede no ser exacta, y quien
     acaba de pedir «genera el circuito» tiene que saber que lo que ve es
     válido pero quizá no el más pequeño. */
  const notes = [];
  S.circuit = fromTable(S.cells, S.nVars, S.nOuts, S.impl, notes);
  S.approx = notes;
  S.custom = false;
  S.labCustom = false;
  S.chipCols = {};
  S.selComp = null;
  S.selChip = null;
  S.selWire = null;
  S.selBus = null;
  S.pendingPin = null;
  stopRun();
  recalc();
  if (!silent) {
    setStatus(notes.length
      ? t('Circuito generado desde la tabla, pero con {n} salidas sin minimización exacta: la forma cubre la tabla y puede no ser mínima.', { n: notes.length })
      : t('Circuito generado desde la tabla.'));
  }
}

/* Quita los cables que apuntan a patas que ya no existen después de
   cambiar el ancho o el número de entradas de una pieza. */
function pruneWires(c) {
  c.wires = c.wires.filter(w => {
    const a = circuitCompById(c, w.a.comp);
    const b = circuitCompById(c, w.b.comp);
    if (!a || !b || w.a.pin >= pinCount(a) || w.b.pin >= pinCount(b)) return false;
    /* Si un parámetro cambia el sentido de una pata (un túnel de entrada
       que pasa a salida), el cable que la unía deja de tener sentido. */
    return pinKind(a, w.a.pin) !== pinKind(b, w.b.pin);
  });
}

/* Aplica un parámetro del panel a una pieza de biblioteca. */
function applyLibParam(comp, key, raw) {
  if (lockedOut()) return;
  const def = LIB_DEFS[comp.lib];
  const p = def && (def.params || []).find(x => x.key === key);
  if (!p) return;
  let v = raw;
  if (p.type === 'int') {
    v = Math.round(Number(raw));
    if (!Number.isFinite(v)) v = p.def;
    v = Math.max(p.min, Math.min(p.max, v));
  } else if (p.type === 'bool') {
    v = raw === true || raw === 'true' || raw === 'on';
  }
  comp[key] = v;
  afterLibChange('param');
}

/* Todo lo que hay que hacer después de tocar un parámetro de una pieza:
   podar los cables que apuntaban a patas que ya no existen, recalcular,
   repintar y apuntarlo. Estaba copiado en tres sitios. */
function afterLibChange(label = 'param') {
  pruneWires(S.circuit);
  S.custom = true;
  recalc();
  renderAll();
  if (editor) editor.render();
  commit(label);
}

/* Cambiar el valor de una entrada o accionar un botón desde la vista. */
function activateComp(comp) {
  if (!comp) return;
  if (comp.kind === 'in') {
    S.inputs[comp.name] = S.inputs[comp.name] ? 0 : ((2 ** (comp.bits || 1)) - 1);
  } else if (comp.kind === 'lib' && comp.lib === 'button') {
    const st = libState(comp);
    st.v = st.v ? 0 : ((2 ** (comp.bits || 1)) - 1);
  } else if (comp.kind === 'lib' && comp.lib === 'dipswitch') {
    const st = libState(comp);
    st.v = ((st.v || 0) + 1) % (2 ** (comp.bits || 1));
  } else {
    return;
  }
  renderAll();
}

/* Tabla → circuito, si el usuario no ha dibujado nada a mano. */
function tableChanged() {
  if (lockedOut()) return;
  if (!S.custom) {
    const notes = [];
    S.circuit = fromTable(S.cells, S.nVars, S.nOuts, S.impl, notes);
    S.approx = notes;
    S.chipCols = {};
  }
  recalc();
}

/* Circuito → tabla, solo.
   Se llama cuando el esquemático cambia de lógica, y sólo si el circuito
   está entero: así la tabla no se llena de valores inventados a medio
   dibujar. Los arrastres no cuentan (no cambian la lógica) y las
   secuenciales tampoco: una tabla de verdad no describe un biestable.
   Devuelve `true` si la tabla cambió de verdad. */
function syncTableFromCircuit() {
  const c = S.circuit;
  if (!c) return false;
  const ins = c.comps.filter(x => x.kind === 'in')
    .sort((a, b) => VAR_NAMES.indexOf(a.name) - VAR_NAMES.indexOf(b.name));
  const outs = c.comps.filter(x => x.kind === 'out');
  if (!ins.length || !outs.length) return false;
  if (ins.length > MAX_VARS || outs.length > MAX_OUTS) return false;
  /* Las entradas tienen que ser A, B, C… en orden: la tabla no sabe
     llamarse de otra forma. */
  if (ins.some((x, i) => x.name !== VAR_NAMES[i])) return false;
  if (c.comps.some(x => compSequential(x))) return false;
  if (!analyze(c).ok) return false;

  const nVars = ins.length;
  const nOuts = outs.length;
  const names = outs.map(o => o.name);
  const cells = tableFromCircuit(c, nVars, nOuts, names, ins.map(o => o.name));

  const antes = JSON.stringify([S.nVars, S.nOuts, S.cells]);
  S.nVars = nVars;
  S.nOuts = nOuts;
  S.cells = cells;
  S.exprs = new Array(nOuts).fill('');
  for (let o = 0; o < nOuts; o++) S.exprs[o] = expressionOf(S.cells, o, nVars, exprFormat()).expression;
  if (el.varSel) el.varSel.value = String(nVars);
  if (el.outSel) el.outSel.value = String(nOuts);
  return antes !== JSON.stringify([S.nVars, S.nOuts, S.cells]);
}

/* Cada pata del montaje apunta a la pata del circuito que la alimenta o
   que lee de ella. Es lo que hace que un cable tendido en el 2D o en el
   3D pueda aparecer en el esquemático: sin este enlace, la placa sería
   un dibujo aparte. La cuenta vive en `lab/links.js`. */
function linkLabToCircuit() {
  linkLab(S.circuit, S.lab);
}

/* Un cable tendido en la placa vuelve al esquemático si las dos puntas
   son patas del circuito. Si una punta es de un integrado añadido a
   mano —o cae en una red que la placa partió en dos— no hay nada que
   dibujar en el plano: esa pieza sólo existe sobre la placa. */
function pushWireToCircuit(a, b) {
  if (!wireToCircuit(S.circuit, S.lab, a, b)) return false;
  S.custom = true;
  pruneWires(S.circuit);
  /* El cable lo ha puesto el usuario en la placa: la placa no se queda
     atrás respecto al esquemático, al revés. */
  S.labSig = logicSig(S.circuit);
  return true;
}

/* Y al revés: quitar de la placa un cable que estaba en el esquemático
   lo quita también del plano. */
function pullWireFromCircuit(a, b) {
  const ok = wireFromCircuit(S.circuit, S.lab, a, b);
  if (ok) S.labSig = logicSig(S.circuit);
  return ok;
}

/* Firma de la lógica de un circuito: qué piezas hay y qué une cada cable,
   sin mirar dónde están dibujadas. Sirve para saber si el esquemático ha
   cambiado desde que se montó la placa a mano. */
function logicSig(c) {
  if (!c) return '';
  const piezas = c.comps.map(x => x.kind + ':' + (x.chip || x.type || x.lib || '') + ':' + (x.nIns || 0)).sort().join(',');
  const cables = c.wires.map(w => [w.a.comp + ':' + w.a.pin, w.b.comp + ':' + w.b.pin].sort().join('-')).sort().join(',');
  return piezas + '|' + cables;
}

/* Circuito → montaje → valores.
   El montaje es el laboratorio: la traducción a integrados sólo se usa
   para SEMBRARLO mientras el usuario no lo haya tocado. A partir de ahí
   manda lo que hay sobre la placa, que es lo que se ve y lo que se
   simula. */
function recalc() {
  /* Si el laboratorio se cambió por otro (deshacer, abrir), los Arduino
     que estaban corriendo se vuelven a colgar de sus piezas antes de
     resolver: son ellos los que mandan sobre sus patas de salida. */
  if (ide) ide.relink();
  if (!S.labCustom) {
    const board = buildBoard(toNetlist(S.circuit), { chipCols: S.chipCols });
    S.lab = labFromBoard(board);
    S.labSig = logicSig(S.circuit);
    syncSwitches();
  }

  /* Si el montaje es de mano y el esquemático ha cambiado por su cuenta,
     la placa se queda como estaba —es trabajo del usuario— pero hay que
     decirlo: el montaje ya no es el de este circuito. */
  S.labStale = !!S.labCustom && S.labSig !== logicSig(S.circuit);

  /* El puente: cada pieza de biblioteca del esquemático (RAM, contador,
     registro, 74LS…) baja a la placa como un módulo con sus patas. Se
     hace ANTES de resolver para que cuente en la misma simulación. */
  syncModules(S.lab, S.circuit);
  /* Y los integrados dibujados en el plano se montan como integrados de
     verdad, no como módulos: el mismo 74LS00, con sus patas. */
  syncChips(S.lab, S.circuit);

  const res = settle(S.lab);
  /* El zumbador de la placa suena con el motor del laboratorio; el del
     plano, con el del circuito (más abajo). */
  updateBuzzersLab(S.lab);
  S.values = res.values;
  S.pinValues = res.pinValues;
  S.labErrors = res.errors;
  S.board = labToBoard(S.lab, S.values);
  /* Antes de comprobar nada: qué pata de la placa es qué pata del
     circuito. Es lo que permite devolver un cable del 2D al plano. */
  linkLabToCircuit();

  /* Si el montaje se ha tocado a mano, se comprueba contra la tabla
     resolviéndolo fila por fila: es la única prueba de que lo que hay
     sobre la placa sigue haciendo lo que dice la tabla. */
  S.labCheck = S.labCustom ? checkLab() : null;

  const diag = analyze(S.circuit);
  S.error = diag.ok ? null : diag.problems[0];
  /* Las salidas pueden llamarse Y0, Y3… según lo que haya dibujado el
     usuario. La comprobación tiene que mirar ESAS salidas, no los
     nombres por defecto de la tabla. */
  const outNames = S.circuit.comps.filter(x => x.kind === 'out').map(x => x.name);
  S.check = compareWithTable(S.circuit, S.cells, S.nVars, S.nOuts, outNames);
  saveLab();
  saveCircuit();
  saveTable();
  if (ide) ide.sync();
}

/* Repintado ligero para el Arduino: el micro ya ha resuelto el circuito
   (`settle`) en cada escritura, así que no hace falta el `recalc()`
   entero —que rehace el esquemático y la comprobación contra la tabla—;
   basta con recoger los valores y pintar la vista que se está mirando. */
function refreshFromMcu() {
  if (!S.lab || !S.lab.values) return;
  S.values = S.lab.values;
  S.pinValues = S.lab.lastPins;
  S.labErrors = S.lab.errors;
  S.board = labToBoard(S.lab, S.values);
  updateBuzzersLab(S.lab);
  if (S.view === '2d' || S.view === '3d') renderViews();
}

/* ---------- el montaje sobrevive a la recarga ---------- */
/* Se guarda el laboratorio tal cual (integrados, piezas, cables, posiciones
   y estado de los flip-flops). Mientras el montaje sea la traducción
   automática no hay nada que guardar y la clave se borra. */
const LAB_KEY = 'wireboard.digital.lab.v1';
const CIRCUIT_KEY = 'wireboard.digital.circuit.v1';
const TABLE_KEY = 'wireboard.digital.table.v1';

/* ---------- la tabla de verdad sobrevive a la recarga ----------
   Hasta ahora NO lo hacía: al abrir la página se montaba siempre el
   ejemplo «mayoria» (2 entradas, 1 salida) y lo único que se recuperaba
   era el circuito dibujado a mano y el montaje tocado a mano. Quien
   cambiaba la tabla y recargaba —o abría el proyecto en otro equipo—
   perdía la tabla, que es justo lo que define el circuito. Se guarda
   entera (tamaño, implementación, celdas y expresiones) porque es
   pequeña y es la fuente de la que sale todo lo demás. */
function saveTable() {
  try {
    localStorage.setItem(TABLE_KEY, JSON.stringify({
      v: 1,
      nVars: S.nVars,
      nOuts: S.nOuts,
      impl: S.impl,
      cells: S.cells.map(r => r.slice()),
      exprs: S.exprs.slice()
    }));
  } catch (_) { /* sin espacio o sin localStorage: se sigue sin guardar */ }
}

function readSavedTable() {
  try {
    const d = JSON.parse(localStorage.getItem(TABLE_KEY) || 'null');
    if (!d || d.v !== 1) return null;
    const nVars = Number(d.nVars);
    const nOuts = Number(d.nOuts);
    if (!(nVars >= 2 && nVars <= MAX_VARS) || !(nOuts >= 1 && nOuts <= MAX_OUTS)) return null;
    return d;
  } catch (_) { return null; }
}

/* Mete la tabla guardada en el estado. Se llama al arrancar, después de
   montar el ejemplo y ANTES de aplicar un circuito dibujado a mano: si
   el circuito es del usuario, su tabla manda (`syncTableFromCircuit`). */
function applySavedTable(d) {
  if (!d) return false;
  const nVars = Number(d.nVars);
  const nOuts = Number(d.nOuts);
  S.nVars = nVars;
  S.nOuts = nOuts;
  S.cells = makeCells(nVars, nOuts);
  if (Array.isArray(d.cells)) {
    const rows = Math.min(S.cells.length, d.cells.length);
    for (let i = 0; i < rows; i++) {
      for (let o = 0; o < nOuts; o++) S.cells[i][o] = d.cells[i] && d.cells[i][o] ? 1 : 0;
    }
  }
  S.exprs = new Array(nOuts).fill('');
  if (Array.isArray(d.exprs)) {
    for (let o = 0; o < nOuts && o < d.exprs.length; o++) S.exprs[o] = String(d.exprs[o] || '');
  }
  S.impl = IMPLS.includes(d.impl) ? d.impl : 'sop';
  return true;
}

/* El esquemático dibujado a mano (con piezas de biblioteca, memorias y
   biestables) también sobrevive a la recarga. Mientras sea la
   traducción automática de la tabla no hay nada que guardar. */
function saveCircuit() {
  try {
    if (!S.custom || !S.circuit) { localStorage.removeItem(CIRCUIT_KEY); return; }
    const data = {
      v: 1,
      pinmap: PINMAP_VERSION,
      seq: S.circuit.seq || 0,
      comps: S.circuit.comps.map(c => JSON.parse(JSON.stringify(c))),
      wires: S.circuit.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b } }))
    };
    localStorage.setItem(CIRCUIT_KEY, JSON.stringify(data));
  } catch (_) { /* sin espacio o sin localStorage: se sigue sin guardar */ }
  /* Avisa a la capa de cuenta: si hay sesión y el proyecto está
     vinculado, esto se sube solo dentro de un par de segundos. */
  announceChange('digital');
}

function readSavedCircuit() {
  try {
    const data = JSON.parse(localStorage.getItem(CIRCUIT_KEY) || 'null');
    if (!data || data.v !== 1 || !Array.isArray(data.comps) || !data.comps.length) return null;
    if (data.pinmap !== PINMAP_VERSION) noteMigration(migrateCircuitData(data, PIN_MIGRATION));
    return data;
  } catch (_) { return null; }
}

function applyCircuitData(data) {
  if (!data || !Array.isArray(data.comps) || !data.comps.length) return false;
  S.circuit = {
    comps: data.comps.map(c => ({ ...c, state: c.state ? JSON.parse(JSON.stringify(c.state)) : null })),
    wires: (data.wires || []).filter(w => w && w.a && w.b).map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b } })),
    seq: Number(data.seq) || 0
  };
  pruneWires(S.circuit);
  S.custom = true;
  return true;
}

function saveLab() {
  try {
    if (!S.labCustom || !S.lab) { localStorage.removeItem(LAB_KEY); return; }
    const data = {
      v: 1,
      pinmap: PINMAP_VERSION,
      /* Los módulos guardan cachés de dibujo (`_def`, `_pins`): se
         recalculan al cargar y no tienen por qué viajar al disco. */
      comps: S.lab.comps.map(c => {
        const o = {};
        for (const k of Object.keys(c)) if (k.charAt(0) !== '_') o[k] = c[k];
        return o;
      }),
      wires: S.lab.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b }, via: (w.via || []).map(p => ({ x: p.x, y: p.y })) })),
      /* Los buses no son cables: viajan aparte y con sus ids, que son los
         que los vuelven a unir al cargar. */
      buses: (S.lab.buses || []).map(b => ({ id: b.id, wires: [...b.wires] })),
      counters: { ...S.lab.counters },
      seq: S.lab.seq
    };
    localStorage.setItem(LAB_KEY, JSON.stringify(data));
  } catch (_) { /* sin espacio o sin localStorage: se sigue sin guardar */ }
  announceChange('digital');
}

function readSavedLab() {
  try {
    const data = JSON.parse(localStorage.getItem(LAB_KEY) || 'null');
    if (!data || data.v !== 1 || !Array.isArray(data.comps) || !data.comps.length) return null;
    if (data.pinmap !== PINMAP_VERSION) noteMigration(migrateLabData(data, PIN_MIGRATION));
    return data;
  } catch (_) { return null; }
}

/* Una pieza sin sus campos privados (los que empiezan por `_`: cachés de
   dibujo y el micro de un Arduino). Es lo que se guarda y lo que se carga. */
/* Recuento de lo que se ha migrado, para decirlo una vez en la barra de
   estado: un circuito que cambia de patas sin avisar sería peor que no
   migrarlo. */
const MIGRATED = { moved: 0, dropped: 0 };
function noteMigration(r) {
  if (!r) return;
  MIGRATED.moved += r.moved;
  MIGRATED.dropped += r.dropped;
}
function announceMigration() {
  if (!MIGRATED.moved && !MIGRATED.dropped) return;
  setStatus(MIGRATED.dropped
    ? t('Montaje pasado al patillaje del datasheet: {m} cables movidos a su pata real y {d} quitados (su pata no existe en el chip real).', { m: MIGRATED.moved, d: MIGRATED.dropped })
    : t('Montaje pasado al patillaje del datasheet: {m} cables movidos a su pata real.', { m: MIGRATED.moved }));
  MIGRATED.moved = 0;
  MIGRATED.dropped = 0;
}

function plainComp(c) {
  const o = {};
  for (const k of Object.keys(c)) if (k.charAt(0) !== '_') o[k] = c[k];
  return o;
}

function applySavedLab(data) {
  const lab = createLab();
  lab.comps = data.comps.map(c => {
    const def = chipDef(c.type);
    return { ...plainComp(c), state: c.state || (def && def.init ? def.init() : null) };
  });
  lab.wires = (data.wires || []).filter(w => w && w.a && w.b);
  /* Un bus guardado cuyos cables ya no estén no debe resucitar: se queda
     sólo con los ids que existen de verdad. */
  const wireIds = new Set(lab.wires.map(w => w.id));
  lab.buses = (data.buses || [])
    .map(b => ({ id: b.id, wires: (b.wires || []).filter(id => wireIds.has(id)) }))
    .filter(b => b.wires.length >= 2);
  lab.counters = data.counters || {};
  lab.seq = data.seq || 0;
  /* Los contadores tienen que ir por delante de los ids que ya hay, o el
     siguiente integrado saldría como U1 otra vez y chocaría. */
  for (const c of lab.comps) {
    const m = /^([A-Za-z]+)(\d+)$/.exec(String(c.id || ''));
    if (m) lab.counters[m[1]] = Math.max(lab.counters[m[1]] || 0, Number(m[2]));
  }
  S.lab = lab;
  S.labCustom = true;
  for (const c of lab.comps) {
    if (c.kind === 'switch' && c.name) S.inputs[c.name] = c.closed ? 1 : 0;
  }
  return true;
}


/* Los interruptores de las variables heredan el estado de `S.inputs`:
   así tocar la tabla o el panel no borra lo que el usuario puso. */
function syncSwitches() {
  for (const c of S.lab.comps) {
    if (c.kind === 'switch' && c.name && S.inputs[c.name] !== undefined) {
      c.closed = !!S.inputs[c.name];
    }
  }
}

/* Montaje a mano contra la tabla: se resuelve una copia del laboratorio
   para cada fila y se leen los LED de salida. Se trabaja sobre una copia
   para no perturbar el estado de los flip-flops que el usuario haya
   puesto. La copia se hace pieza a pieza porque el laboratorio lleva
   `netOf` (una función) y `structuredClone` no lo acepta. */
function checkLab() {
  const outs = OUT_NAMES.slice(0, S.nOuts).filter(o => compByName(S.lab, o));
  if (!outs.length) return null;
  if (!VAR_NAMES.slice(0, S.nVars).some(v => compByName(S.lab, v))) return null;

  const copy = {
    comps: S.lab.comps.map(c => ({
      ...c,
      state: c.state ? structuredClone(c.state) : null
    })),
    wires: S.lab.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b }, via: (w.via || []).map(p => ({ x: p.x, y: p.y })) })),
    seq: S.lab.seq,
    tick: 0,
    lastPins: new Map(),
    errors: []
  };

  /* De dónde se lee cada salida de la tabla: de un LED con su nombre o,
     si no hay LEDs, de las patas a…g del display —que es lo que hace que
     un montaje con 7447 y display también se pueda comprobar contra su
     tabla—. */
  const probes = [];
  for (let o = 0; o < S.nOuts; o++) {
    const name = OUT_NAMES[o];
    const led = compByName(copy, name);
    if (led) { probes.push({ o, comp: led, pin: 1 }); continue; }
    const d = copy.comps.filter(c => c.kind === 'display')[0];
    if (d && o < 7) probes.push({ o, comp: d, pin: o + 1 });
  }
  if (!probes.length) return null;

  const bad = new Set();
  for (let r = 0; r < S.cells.length; r++) {
    for (let i = 0; i < S.nVars; i++) {
      const sw = compByName(copy, VAR_NAMES[i]);
      if (sw) sw.closed = !!((r >> (S.nVars - 1 - i)) & 1);
    }
    settle(copy);
    for (const p of probes) {
      const want = S.cells[r][p.o];
      const got = copy.values.get(copy.netOf(p.comp.id, p.pin)) ? 1 : 0;
      if (want !== 'x' && got !== want) bad.add(r);
    }
  }
  return { ok: bad.size === 0, bad: [...bad].sort((a, b) => a - b) };
}

/* ============================================================
   La placa como fuente: montar en el 2D/3D y ver el plano y la tabla
   ------------------------------------------------------------
   Con «La placa manda» encendido, cada cambio eléctrico del montaje
   (cable tendido, integrado puesto o quitado) reconstruye el esquemático
   desde la placa —con sus integrados, sus interruptores y sus cables— y
   de ahí sale la tabla de verdad. Es el camino del 097: se construye
   sobre la placa y el programa te enseña la lógica que has montado.
   ============================================================ */
function applyLabToCircuit(silent) {
  if (!S.lab) return null;
  const res = labToCircuit(S.lab, { varNames: VAR_NAMES, outNames: OUT_NAMES });
  S.circuit = res.circuit;
  S.custom = true;
  S.selComp = null;
  S.selCount = 0;
  S.selChip = null;
  S.selWire = null;
  S.pendingPin = null;
  recalc();
  const cambioTabla = syncTableFromCircuit();
  if (cambioTabla) recalc();
  renderAll();
  if (editor) { editor.render(); editor.fit(); }
  if (!silent) {
    const avisos = res.notes.length;
    setStatus(avisos
      ? t('Plano y tabla rehechos desde la placa. {n} avisos: revisa las redes marcadas.', { n: avisos })
      : t('Plano y tabla rehechos desde la placa: {c} integrados.', { c: res.chips }));
  }
  return res;
}

/* Después de tocar el montaje: si la placa manda, se redibuja el plano. */
function afterBoardEdit() {
  if (!S.labDrives) return;
  applyLabToCircuit(true);
}

/* ============================================================
   2 · Tabla de verdad
   ============================================================ */
function renderTable() {
  const vs = VAR_NAMES.slice(0, S.nVars);

  el.dtHead.innerHTML =
    vs.map(v => `<th>${v}</th>`).join('') +
    OUT_NAMES.slice(0, S.nOuts).map(o => `<th class="out">${o}</th>`).join('') +
    '<th class="dt-mh">m</th>';

  let rows = '';
  for (let r = 0; r < S.cells.length; r++) {
    const bits = rowBits(r, S.nVars);
    rows += `<tr data-row="${r}">` +
      bits.map(b => `<td class="dt-bit${b ? ' one' : ''}">${b}</td>`).join('');

    for (let o = 0; o < S.nOuts; o++) {
      const v = S.cells[r][o];
      const cls = v === 1 ? ' v1' : v === 'x' ? ' vx' : '';
      const txt = v === 'x' ? 'X' : String(v);
      rows += `<td><button class="dt-y${cls}" type="button" data-row="${r}" data-out="${o}"` +
        ` aria-label="${t('Salida de la fila {n}', { n: r })}">${txt}</button></td>`;
    }
    rows += `<td class="dt-m">m${r}</td></tr>`;
  }
  el.dtBody.innerHTML = rows;

  /* Pie: la función de cada salida, ya minimizada. */
  let foot = '';
  for (let o = 0; o < S.nOuts; o++) {
    const res = expressionOf(S.cells, o, S.nVars, exprFormat());
    /* Con siete variables o más, una función densa no se puede minimizar
       de forma exacta sin congelar la pestaña: el motor devuelve una
       cobertura válida y lo dice. Sin este aviso, la expresión tendría
       el mismo aspecto que una mínima y no lo sería. */
    const approx = res.exact === false
      ? `<span class="dt-fn-approx" title="${escapeAttr(t('Con {n} variables la minimización exacta tarda demasiado: esta forma cubre la función, pero puede no ser mínima.', { n: S.nVars }))}">${t('Forma aproximada')}</span>`
      : '';
    foot += `<div class="dt-fn"><span class="dt-fn-name">${OUT_NAMES[o]} =</span>` +
      `<code class="dt-fn-expr">${res.expression}</code>${approx}` +
      `<span class="dt-fn-sum">${summaryOf(S.cells, o, S.nVars, exprFormat())}</span></div>`;
  }
  el.dtFoot.innerHTML = foot;

  el.dtInfo.textContent = `${S.nVars} ${t('variables')} · ${S.nOuts} ${S.nOuts === 1 ? t('salida') : t('salidas')} · ${S.cells.length} ${t('filas')}`;

  const ok = S.check && S.check.ok && !S.error;
  el.dtCheck.className = 'dt-badge ' + (ok ? 'ok' : 'bad');
  el.dtCheck.textContent = ok
    ? t('El circuito coincide con la tabla')
    : S.error
      ? errorText(S.error)
      : (S.check && S.check.bad.length)
        ? t('{n} filas no coinciden', { n: S.check.bad.length })
        : t('Sin circuito');
}

/* Los diagnósticos del circuito llegan en español; aquí se traducen
   cuando la interfaz está en otro idioma. */
function errorText(err) {
  if (!err) return '';
  if (err.code === 'outOpen') return t('La salida {name} no está conectada.', { name: err.name || '' });
  return t(err.message);
}

/* Entradas de ecuación (modo «Ecuación»). */
function renderExprs() {
  el.dtExprs.hidden = S.mode !== 'expr';
  if (S.mode !== 'expr') return;

  let html = '';
  for (let o = 0; o < S.nOuts; o++) {
    const res = expressionOf(S.cells, o, S.nVars, exprFormat());
    /* La pista de la derecha es la forma minimizada. Con siete variables
       o más puede no serlo, y una pista que parece mínima sin serlo
       engaña: se marca igual que en el pie de la tabla. */
    const marca = res.exact === false
      ? `<span class="dt-fn-approx" title="${escapeAttr(t('Con {n} variables la minimización exacta tarda demasiado: esta forma cubre la función, pero puede no ser mínima.', { n: S.nVars }))}">${t('Forma aproximada')}</span>`
      : '';
    html += `<label class="dt-exprrow">` +
      `<span class="dt-exprname">${OUT_NAMES[o]} =</span>` +
      `<input class="dt-exprinput" data-out="${o}" type="text" spellcheck="false" autocomplete="off"` +
      ` placeholder="A·B + ~C" value="${escapeAttr(S.exprs[o] || '')}"` +
      ` aria-label="${t('Ecuación de {name}', { name: OUT_NAMES[o] })}">` +
      `<span class="dt-exprhint">${res.expression}</span>${marca}` +
      `</label>`;
  }
  el.dtExprs.innerHTML = html;

  el.dtExprs.querySelectorAll('.dt-exprinput').forEach(inp => {
    const apply = () => applyExpr(Number(inp.getAttribute('data-out')), inp.value);
    inp.addEventListener('change', apply);
    inp.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') { ev.preventDefault(); apply(); }
    });
  });
}

/* Repintar el panel de ecuaciones mientras se está escribiendo en él
   dispara un `change` en el campo que se acaba de destruir, y ese
   `change` vuelve a entrar aquí. El pestillo corta la reentrada: sin él,
   la segunda pasada revienta al reemplazar el DOM y el error se lee como
   si la ecuación estuviera mal. */
let applyingExpr = false;

function applyExpr(out, src) {
  if (lockedOut()) return;
  if (applyingExpr) return;

  /* 1) Leer la ecuación: si falla, es un error de verdad. */
  try {
    fillFromExpression(S.cells, out, S.nVars, src);
  } catch (e) {
    S.error = { message: e.message };
    setStatus(t('No se pudo leer la ecuación: {msg}', { msg: e.message }), true);
    return;
  }

  /* 2) Aplicarla y repintar: aquí ya no se habla de errores de lectura. */
  applyingExpr = true;
  try {
    S.exprs[out] = src;
    S.error = null;
    tableChanged();
    renderAll();
    setStatus(t('La ecuación se convirtió en tabla y se minimizó.'));
  } finally {
    applyingExpr = false;
  }
}

/* ============================================================
   3 · Paleta
   ============================================================ */
const PAL_ICONS = {
  not: '<path d="M5 4.5 17 12 5 19.5z"/><circle cx="19" cy="12" r="1.8"/>',
  and: '<path d="M5 4.5h6a7.5 7.5 0 0 1 0 15H5z"/>',
  or: '<path d="M5 4.5c5 0 7 3.4 7 7.5s-2 7.5-7 7.5c3.4-4.4 3.4-10.6 0-15z"/><path d="M12 4.5c3 2 4.5 4.4 4.5 7.5s-1.5 5.5-4.5 7.5"/>',
  nand: '<path d="M5 4.5h6a7.5 7.5 0 0 1 0 15H5z"/><circle cx="20.5" cy="12" r="1.8"/>',
  nor: '<path d="M5 4.5c5 0 7 3.4 7 7.5s-2 7.5-7 7.5c3.4-4.4 3.4-10.6 0-15z"/><path d="M12 4.5c3 2 4.5 4.4 4.5 7.5s-1.5 5.5-4.5 7.5"/><circle cx="19.5" cy="12" r="1.8"/>',
  xor: '<path d="M4 4.5c5 0 7 3.4 7 7.5s-2 7.5-7 7.5c3.4-4.4 3.4-10.6 0-15z"/><path d="M11 4.5c3 2 4.5 4.4 4.5 7.5s-1.5 5.5-4.5 7.5"/><path d="M2.5 4.5c3.4 4.4 3.4 10.6 0 15"/>',
  xnor: '<path d="M4 4.5c5 0 7 3.4 7 7.5s-2 7.5-7 7.5c3.4-4.4 3.4-10.6 0-15z"/><path d="M11 4.5c3 2 4.5 4.4 4.5 7.5s-1.5 5.5-4.5 7.5"/><path d="M2.5 4.5c3.4 4.4 3.4 10.6 0 15"/><circle cx="19.5" cy="12" r="1.8"/>'
};

/* Un botón de la biblioteca en la paleta. Si la pieza tiene símbolo
   propio —las trece de cableado, que en Logisim viven en el menú
   Wiring— se dibuja el símbolo; si no, la etiqueta de tres letras. */
function libPalItem(key) {
  const def = LIB_DEFS[key];
  if (!def) return '';
  const glyph = libGlyph(key);
  /* La etiqueta corta sale del nombre YA traducido: en inglés, «CON» de
     «Coma flotante» no dice nada. */
  const label = t(def.label);
  const ico = glyph
    ? `<svg class="pal-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
      `stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${glyph}</svg>`
    : `<span class="pal-tag">${label.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ]/g, '').slice(0, 3).toUpperCase()}</span>`;
  /* `data-search` lleva el nombre traducido, el español y la clave: con
     89 piezas, buscar «divisor» o «splitter» tiene que encontrar lo
     mismo aunque el idioma esté en inglés. */
  const search = (label + ' ' + def.label + ' ' + key).toLowerCase();
  return `<button class="pal-item pal-lib" type="button" data-lib="${key}" ` +
    `draggable="true" data-drag-kind="lib" data-drag-id="${key}" ` +
    `data-search="${escapeAttr(search)}" title="${escapeAttr(label)}">${ico}` +
    `<span class="pal-name">${label}</span></button>`;
}

/* Filtra la paleta por lo que se escriba en el buscador y por la
   biblioteca elegida en el menú. Se oculta la pieza y, si un grupo se
   queda sin ninguna, el grupo entero: con 89 piezas y 7 grupos, dejar
   títulos vacíos es más ruido que ayuda. */
function applyPalFilter() {
  if (!el.palette) return;
  const q = String(S.palFilter || '').trim().toLowerCase();
  const grupo = String(S.palGroup || '');
  for (const item of el.palette.querySelectorAll('[data-search]')) {
    item.hidden = !!q && !item.getAttribute('data-search').includes(q);
  }
  for (const group of el.palette.querySelectorAll('.pal-group')) {
    const items = [...group.querySelectorAll('[data-search]')];
    const fueraDeBiblioteca = !!grupo && group.getAttribute('data-group') !== grupo;
    group.hidden = fueraDeBiblioteca || (!!q && items.length > 0 && items.every(x => x.hidden));
  }
}

function renderPalette() {
  const view = S.view;
  el.palette.hidden = view === 'table' || view === 'ide';
  if (view === 'table' || view === 'ide') return;

  if (view === 'sch') {
    let gates = '';
    for (const type of ['not', 'and', 'or', 'nand', 'nor', 'xor', 'xnor']) {
      gates += `<button class="pal-item pal-gate" type="button" data-add="gate" data-type="${type}" ` +
        `data-search="${escapeAttr((GATES[type].label + ' ' + type).toLowerCase())}">` +
        `<svg class="pal-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">${PAL_ICONS[type]}</svg>` +
        `<span class="pal-name">${GATES[type].label}</span></button>`;
    }

    /* La biblioteca completa, agrupada como en Logisim. Las compuertas
       básicas ya están arriba con su símbolo; en su grupo sólo se suman
       las piezas que no tienen símbolo propio. Las de cableado llevan el
       dibujo de Logisim (resistencia, transistor, tierra…), que es el
       mismo que se pinta en el lienzo. */
    let libs = '';
    for (const group of LIB_GROUPS) {
      const items = group.keys.map(libPalItem).join('');
      libs += `<div class="pal-group" data-group="${escapeAttr(group.name)}"><div class="pal-head">${t(group.name)}</div>` +
        `<div class="pal-grid">${items}</div></div>`;
    }

    let ins = '';
    for (const v of ['A', 'B', 'C', 'D', 'E', 'F']) {
      ins += `<button class="pal-item pal-mini" type="button" data-add="in" data-name="${v}">${v}</button>`;
    }

    let outs = '';
    for (const o of OUT_NAMES) {
      outs += `<button class="pal-item pal-mini" type="button" data-add="out" data-name="${o}">${o}</button>`;
    }

    /* Subcircuitos guardados: se comportan como una pieza más. */
    let subs = '';
    const subNames = Object.keys(S.subs || {});
    if (subNames.length) {
      subs = `<div class="pal-group"><div class="pal-head">${t('Subcircuitos')}</div><div class="pal-col">` +
        subNames.map(name => `<button class="pal-item pal-lib" type="button" data-sub="${escapeAttr(name)}" title="${escapeAttr(t('Colocar una instancia de {name}', { name }))}">` +
          `<span class="pal-tag">SUB</span><span class="pal-name">${escapeHtml(name)}</span></button>`).join('') +
        `</div></div>`;
    }

    el.palette.innerHTML =
      `<div class="pal-search-wrap"><input class="pal-search" id="palSearch" type="search" ` +
      `placeholder="${escapeAttr(t('Buscar pieza…'))}" aria-label="${escapeAttr(t('Buscar pieza en la paleta'))}" ` +
      `value="${escapeAttr(S.palFilter || '')}"></div>` +
      `<div class="pal-group"><div class="pal-head">${t('Compuertas básicas')}` +
      `<span class="pal-ins" role="group" aria-label="${t('Entradas de la compuerta')}">` +
      [2, 3, 4].map(n => `<button class="pal-n${n === S.gateIns ? ' on' : ''}" type="button" data-ins="${n}">${n}</button>`).join('') +
      `</span></div><div class="pal-grid">${gates}</div></div>` +
      `<div class="pal-group"><div class="pal-head">${t('Entradas')}</div><div class="pal-row">${ins}</div></div>` +
      `<div class="pal-group"><div class="pal-head">${t('Salidas')}</div><div class="pal-row">${outs}</div></div>` +
      libs + subs +
      `<p class="pal-help">${t('Haz clic en una pieza y luego en el lienzo. Arrastra desde un pin para cablear. Doble clic en una entrada la cambia de 0 a 1. Arrastra en vacío para marcar varias piezas y en la bolita de un cable para quebrarlo. Con Espacio (o el botón central) se desplaza la vista.')}</p>`;
    applyPalFilter();
    return;
  }

  /* 2D y 3D: las piezas y los integrados del laboratorio, agrupados
     como en el menú del 097 (puertas, combinacionales, secuenciales). */
  let groups = '';
  for (const group of CHIP_GROUPS) {
    const items = group.chips.filter(id => chipDef(id)).map(id => {
      const def = chipDef(id);
      /* `draggable` + `data-drag-*`: la pieza se puede arrastrar de la
         paleta a la placa y caer donde se suelta, como en CRUMB. El clic
         sigue funcionando y la deja en el primer hueco libre. */
      return `<button class="pal-item pal-chip" type="button" data-chip="${id}" ` +
        `draggable="true" data-drag-kind="chip" data-drag-id="${id}" ` +
        `title="${escapeAttr(t(def.title))}">` +
        `<span class="pal-chipname">${def.name}</span>` +
        `<span class="pal-chiptitle">${t(def.title)}</span></button>`;
    }).join('');
    if (items) {
      groups += `<div class="pal-group" data-group="${escapeAttr(group.name)}"><div class="pal-head">${t(group.name)}</div>` +
        `<div class="pal-col">${items}</div></div>`;
    }
  }

  const part = (kind, label) => `<button class="pal-item" type="button" data-add="${kind}" ` +
    `draggable="true" data-drag-kind="part" data-drag-id="${kind}">${label}</button>`;
  const parts =
    part('sw', t('Interruptor')) +
    part('btn', t('Pulsador')) +
    part('clk', t('Reloj')) +
    part('led', t('LED')) +
    part('display', t('7 segmentos')) +
    part('uno', 'Arduino Uno') +
    part('vcc', 'VCC') +
    part('gnd', 'GND');

  /* La biblioteca del esquemático, también desde la placa. Al pulsar
     una pieza se añade al plano y baja montada aquí: es el mismo
     circuito visto dos veces, no dos circuitos parecidos. */
  let libGroups = '';
  for (const group of LIB_GROUPS) {
    const items = group.keys.filter(k => LIB_DEFS[k]).map(libPalItem).join('');
    if (items) {
      libGroups += `<div class="pal-group" data-group="${escapeAttr(group.name)}"><div class="pal-head">${t(group.name)}</div>` +
        `<div class="pal-col">${items}</div></div>`;
    }
  }

  el.palette.innerHTML =
    `<div class="pal-group"><div class="pal-head">${t('Piezas')}</div>` +
    `<div class="pal-col">${parts}</div></div>` +
    groups + libGroups +
    `<p class="pal-help">${t('Pulsa una pata y luego otra para tender un cable. Pulsa un interruptor para cambiarlo.')}</p>`;
}

/* ============================================================
   4 · Panel lateral
   ============================================================ */
/* Frecuencias que ofrece el temporizador de cada reloj. */
const CLOCK_HZ = [0.5, 1, 2, 5, 10];

function clockHz(compId) {
  const c = compById(S.lab, compId);
  return c && Number(c.hz) > 0 ? Number(c.hz) : 1;
}

/* Formulario de parámetros de la pieza seleccionada. Los cambios de
   ancho o de número de entradas rehacen las patas, así que después hay
   que podar los cables que apuntaban a patas que ya no existen. */
/* ---------- el divisor de bus, con cajas en vez de texto ----------
   El reparto se podía escribir a mano («0;1;2-3») y funcionaba, pero era
   lo único que había que explicar en la documentación en vez de en la
   pantalla. Aquí va lo mismo con una fila por rama: de qué bit entra y
   cuántos bits lleva. Escribe SIEMPRE las dos formas del modelo (`bits`,
   que manda, y `fan`, que es el reparto en orden), para que la pieza
   siga funcionando si alguien lee la otra. */
function splitterEditor(comp) {
  const groups = splitterGroups(comp);
  let filas = '';
  groups.forEach((g, i) => {
    filas += `<div class="sd-split-row">
      <label><span>${t('Bit')}</span>
        <input type="number" min="0" max="15" value="${g.lo}" data-split="lo" data-split-i="${i}"></label>
      <label><span>${t('Ancho')}</span>
        <input type="number" min="1" max="8" value="${g.w}" data-split="w" data-split-i="${i}"></label>
      <button class="sd-split-del" type="button" data-split-del="${i}"
        title="${t('Quitar esta rama')}" aria-label="${t('Quitar esta rama')}">×</button>
    </div>`;
  });
  return `<div class="sd-field sd-field-col"><span>${t('Reparto del bus')}</span>
    <div class="sd-split">${filas}</div>
    <button class="sd-split-add" type="button" data-split-add="1">${t('Añadir rama')}</button>
    <div class="sd-hint">${t('Cada rama dice de qué bit del bus entra y cuántos bits lleva.')}</div>
  </div>`;
}

/* Reconstruye el reparto a partir de la rejilla y lo guarda en la pieza. */
function writeSplitter(comp, groups) {
  const clean = groups
    .map(g => ({ lo: Math.max(0, Math.min(15, Math.round(Number(g.lo) || 0))),
                 w: Math.max(1, Math.min(8, Math.round(Number(g.w) || 1))) }))
    .slice(0, 16);
  if (!clean.length) clean.push({ lo: 0, w: 1 });
  comp.bits = clean.map(g => (g.w === 1 ? String(g.lo) : `${g.lo}-${g.lo + g.w - 1}`)).join(';');
  comp.fan = clean.map(g => g.w).join(',');
}

function renderLibParams(comp) {
  const def = LIB_DEFS[comp.lib];
  if (!def || !def.params || !def.params.length) return '';

  const esDivisor = comp.lib === 'splitter';
  let rows = '';
  for (const p of def.params) {
    /* El reparto tiene su propia rejilla, y la rejilla escribe LAS DOS
       formas del modelo (`bits` y `fan`). Enseñar además los dos campos
       de texto era decir lo mismo tres veces y dejar la pieza en un
       estado que no se sabe cuál manda. */
    if (esDivisor && (p.key === 'bits' || p.key === 'fan')) {
      if (p.key === 'bits') rows += splitterEditor(comp);
      continue;
    }
    const v = comp[p.key];
    const id = `lp-${comp.id}-${p.key}`;
    let field = '';
    if (p.type === 'bool') {
      field = `<label class="sd-field sd-check-field"><input type="checkbox" id="${id}" data-lib-param="${p.key}"${v ? ' checked' : ''}><span>${t(p.label)}</span></label>`;
    } else if (p.type === 'select') {
      field = `<label class="sd-field"><span>${t(p.label)}</span><select id="${id}" data-lib-param="${p.key}">` +
        p.options.map(o => `<option value="${escapeAttr(o)}"${String(v) === String(o) ? ' selected' : ''}>${t(o)}</option>`).join('') +
        `</select></label>`;
    } else if (p.type === 'rom') {
      field = `<label class="sd-field sd-field-col"><span>${t(p.label)}</span>` +
        `<textarea id="${id}" rows="5" spellcheck="false" data-lib-param="${p.key}">${escapeHtml(comp[p.key] || '')}</textarea></label>`;
    } else {
      const type = p.type === 'int' ? 'number' : 'text';
      const min = p.type === 'int' ? ` min="${p.min}" max="${p.max}"` : '';
      field = `<label class="sd-field"><span>${t(p.label)}</span>` +
        `<input type="${type}" id="${id}" value="${escapeAttr(v == null ? '' : v)}"${min} data-lib-param="${p.key}"></label>`;
    }
    rows += field;
    /* Un parámetro cuyo significado no cabe en el nombre lo explica
       debajo, en vez de dejarlo a que lo adivine quien lo usa. */
    if (p.hint) rows += `<div class="sd-hint">${t(p.hint)}</div>`;
  }

  return `<section class="sd-sec"><div class="sd-h">${t('Parámetros')}</div>${rows}</section>`;
}

/* ---------- vectores de prueba, en el panel ----------
   La tabla dice qué debe hacer el circuito; los vectores son esa misma
   promesa escrita como casos sueltos, que es lo que se entrega en un
   ejercicio. Se cargan de la tabla con un botón y se ejecutan contra el
   dibujo: si algo no cuadra, se dice la fila, lo esperado y lo que sale. */
function vectorsPanel() {
  const { ins, outs } = vectorComps(S.circuit);
  if (!ins.length && !outs.length) return '';
  const res = S.vectors.result;

  let verdict = '';
  if (res) {
    verdict = `<div class="sd-check ${res.ok ? 'ok' : 'bad'}">` +
      (res.ok
        ? t('Los {n} vectores pasan.', { n: res.total })
        : t('{f} de {n} vectores fallan.', { f: res.failed, n: res.total })) +
      `</div>`;
  }

  let bad = '';
  if (res && res.failed) {
    const rows = res.results.map((r, i) => ({ r, i })).filter(x => !x.r.ok).slice(0, 8);
    bad = `<ul class="sd-list sd-vectors-bad">` + rows.map(({ r, i }) =>
      `<li><span>${t('Fila {n}', { n: i + 1 })}</span><b>${r.expect.map((e, j) =>
        `${e == null ? 'x' : e}→${r.got[j]}`).join(' ')}</b></li>`).join('') + `</ul>`;
  }

  return `<section class="sd-sec"><div class="sd-h">${t('Vectores de prueba')}</div>` +
    `<p class="sd-note">${t('Una fila por caso: primero las entradas y después las salidas esperadas. Una x deja esa salida sin mirar.')}</p>` +
    `<textarea class="sd-vectors" id="vecText" rows="6" spellcheck="false" aria-label="${escapeAttr(t('Vectores de prueba'))}">${escapeHtml(S.vectors.text || '')}</textarea>` +
    `<div class="sd-row">` +
    `<button class="sd-btn" type="button" data-vec="fromTable">${t('Cargar de la tabla')}</button>` +
    `<button class="sd-btn accent" type="button" data-vec="run">${t('Ejecutar')}</button>` +
    `</div>${verdict}${bad}</section>`;
}

/* Carga los vectores desde la tabla de verdad: es el camino natural,
   porque la tabla ya dice lo que debe hacer el circuito. */
function loadVectorsFromTable() {
  const rows = vectorsFromTable(S.cells, S.nVars, S.nOuts);
  S.vectors.text = formatVectors(rows, vectorWidths(S.circuit));
  S.vectors.result = null;
  renderSide();
  setStatus(t('{n} vectores cargados desde la tabla.', { n: rows.length }));
}

/* Ejecuta los vectores contra el esquemático y deja el veredicto en el
   panel. No toca el circuito: sólo lo lee, así que se puede probar con
   el candado puesto. */
function runTestVectors() {
  const { ins, outs } = vectorComps(S.circuit);
  const box = $('vecText');
  if (box) S.vectors.text = box.value;
  const parsed = parseVectors(S.vectors.text, ins.length, outs.length);
  if (!parsed.rows.length) {
    S.vectors.result = null;
    setStatus(parsed.errors.length
      ? t('Hay {n} filas de vectores que no se entienden.', { n: parsed.errors.length })
      : t('No hay vectores que ejecutar.'), true);
    renderSide();
    return;
  }
  const res = runVectors(S.circuit, parsed.rows);
  S.vectors.result = res;
  setStatus(res.ok
    ? t('Los {n} vectores pasan.', { n: res.total })
    : t('{f} de {n} vectores fallan.', { f: res.failed, n: res.total }), !res.ok);
  renderSide();
}

/* ---------- el registro, en el panel ---------- */
function logPanel() {
  const rows = S.log.slice(-12).reverse().map(e =>
    `<li class="${e.err ? 'err' : ''}"><span>${new Date(e.t).toLocaleTimeString()}</span>` +
    `<b>${escapeHtml(e.msg)}${e.n > 1 ? ' ×' + e.n : ''}</b></li>`).join('');
  return `<section class="sd-sec"><div class="sd-h">${t('Registro de actividad')}</div>` +
    `<ul class="sd-list sd-log" id="sdLog">${rows}</ul>` +
    (rows ? '' : `<p class="sd-note">${t('Aquí se apunta lo que va pasando: comprobaciones, avisos y errores.')}</p>`) +
    `</section>`;
}

/* ---------- el osciloscopio, en el panel ----------
   La ventana del panel y la del plano dibujan con el MISMO `scopePath`,
   así que no pueden discrepar: si el panel enseñara una onda más
   gorda o desplazada, sería otra pieza. El ancho es fijo (268 px) y
   `preserveAspectRatio="none"` deja que la ventana se estire sin que
   las mesetas dejen de ser horizontales. */
/* ---------- apariencia del subcircuito ---------- */
/* El dibujo con el que una hoja se representa cuando se coloca como
   pieza. Se escribe —un trazo por línea— y se ve en el acto: el mismo
   texto sirve para el panel y para el plano, así que no hay dos
   versiones del símbolo que se puedan separar.

   Lo que se guarda es de la HOJA, no de la instancia: si el símbolo
   cambiara en una sola instancia, la misma hoja se vería de dos maneras
   distintas en el mismo plano, que es justo lo que la apariencia viene a
   evitar. */
function subArtText(comp) {
  if (S.artDraft && comp && S.artDraft.id === comp.id) return S.artDraft.text;
  const def = comp && comp.subName ? S.subs[comp.subName] : null;
  if (def && def.art != null) return String(def.art);
  return String((comp && comp.art) || '');
}

/* El dibujo y sus tiradores, en el mismo SVG. Los tiradores son los
   puntos de control de Logisim: un círculo en cada vértice del trazo
   elegido y una cruz tenue en el medio de cada segmento, que es donde
   «Añadir punto de control» mete el vértice nuevo. */
function artPreviewMarkup(text, sel) {
  const parsed = parseArt(text);
  const shapes = parsed.shapes.length
    ? artToSvg(parsed.shapes, { x: 2, y: 2, w: ART_W - 4, h: ART_H - 4 }, 'sd-art')
    : '';
  return shapes + artHandlesMarkup(text, sel);
}

function artHandlesMarkup(text, sel) {
  const cps = artControlShapes(text);
  if (!cps.length) return '';
  const f = artFit({ x: 2, y: 2, w: ART_W - 4, h: ART_H - 4 });
  const px = v => (f.dx + v * f.s).toFixed(1);
  const py = v => (f.dy + v * f.s).toFixed(1);
  /* El trazo elegido; si no hay ninguno, el último, que es el que se
     acaba de escribir. */
  const shape = cps.find(s => sel && s.line === sel.line) || cps[cps.length - 1];
  let out = '';
  for (let i = 0; i < shape.pts.length - 1; i++) {
    const mx = (shape.pts[i][0] + shape.pts[i + 1][0]) / 2;
    const my = (shape.pts[i][1] + shape.pts[i + 1][1]) / 2;
    out += `<circle class="sd-cpadd" data-cp-add="${shape.line}:${i}" cx="${px(mx)}" cy="${py(my)}" r="2.4"><title>${escapeAttr(t('Añadir punto de control'))}</title></circle>`;
  }
  shape.pts.forEach((p, i) => {
    const on = sel && sel.line === shape.line && sel.i === i ? ' sel' : '';
    out += `<circle class="sd-cp${on}" data-cp="${shape.line}:${i}" cx="${px(p[0])}" cy="${py(p[1])}" r="3.1"/>`;
  });
  return out;
}

function subArtPanel(comp) {
  const text = subArtText(comp);
  const parsed = parseArt(text);
  const preview = parsed.shapes.length || artControlShapes(text).length
    ? artPreviewMarkup(text, S.artSel)
    : `<text class="sd-artempty" x="${ART_W / 2}" y="${ART_H / 2}" text-anchor="middle">${escapeHtml(t('Sin dibujo: se ve la caja con sus patas.'))}</text>`;

  return `<section class="sd-sec"><div class="sd-h">${t('Apariencia')}</div>` +
    `<p class="sd-note">${escapeHtml(t('Un trazo por línea: rect x y ancho alto · circle cx cy r · line x1 y1 x2 y2 · poly x1 y1 x2 y2 … · text x y texto. Cuadro de 100 × 60.'))}</p>` +
    `<svg class="sd-artpreview" viewBox="0 0 ${ART_W} ${ART_H}" role="img" aria-label="${escapeAttr(t('Vista previa del símbolo'))}">${preview}</svg>` +
    `<label class="sd-field sd-field-col"><span>${t('Dibujo del símbolo')}</span>` +
    `<textarea id="artText" spellcheck="false" rows="5">${escapeHtml(text)}</textarea></label>` +
    (parsed.error ? `<div class="sd-check bad">${escapeHtml(parsed.error)}</div>` : '') +
    `<div class="sd-row">` +
    `<button class="sd-btn" type="button" data-art-apply="${escapeAttr(comp.id)}">${t('Aplicar a la hoja')}</button>` +
    `<button class="sd-btn" type="button" data-art-sample="${escapeAttr(comp.id)}">${t('Ejemplo')}</button>` +
    `<button class="sd-btn" type="button" data-art-clear="${escapeAttr(comp.id)}">${t('Quitar')}</button>` +
    `</div>` +
    `<div class="sd-row">` +
    `<button class="sd-btn" type="button" data-art-cp="add">${t('Añadir punto de control')}</button>` +
    `<button class="sd-btn" type="button" data-art-cp="remove">${t('Quitar punto de control')}</button>` +
    `</div>` +
    `<p class="sd-note">${escapeHtml(t('Los puntos de control son los vértices del trazo: pincha uno para elegirlo y la cruz del medio de un segmento para añadirlo ahí.'))}</p>` +
    `</section>`;
}

/* Escribe la apariencia en la hoja y en todas sus instancias: la misma
   hoja no puede verse de dos maneras en el mismo plano. */
function setSubArt(name, text) {
  if (!name) return;
  const limpio = String(text == null ? '' : text);
  if (S.subs[name]) S.subs[name].art = limpio;
  const poner = c => {
    let n = 0;
    for (const x of c.comps) {
      if (x.kind === 'lib' && x.lib === 'sub' && x.subName === name) { x.art = limpio; n++; }
    }
    return n;
  };
  poner(S.circuit);
  for (const s of Object.values(S.sheets || {})) if (s && s.circuit) poner(s.circuit);
  saveSubs();
  commit('art');
  recalc();
  renderAll();
  if (editor) editor.render();
}

/* ---------- la disposición del símbolo ----------
   En Logisim, la «disposición» (layout) y la «apariencia» son las dos
   caras del símbolo de una hoja: la disposición dice dónde cae cada pata
   y la apariencia cómo se dibuja. Aquí son dos pestañas del mismo panel, y
   «Alternar disposición y apariencia» salta de una a otra.

   La disposición se guarda en la HOJA (`S.subs[n].pinLayout`), no en la
   instancia: la misma hoja no puede tener las patas en dos sitios
   distintos del mismo plano. Mover una pata NO cambia el circuito: los
   cables guardan el índice de la pata, así que la siguen. */
function subLayoutPanel(comp) {
  const slots = libPinSlots(comp);
  const pins = libPins(comp);
  let rows = '';
  pins.forEach((p, i) => {
    const s = slots.slot[i] || { side: 'L', row: 0 };
    rows += `<li><span>${escapeHtml(p.name)} <em>${p.dir === 'out' ? t('salida') : t('entrada')}</em></span>` +
      `<b>${s.side === 'L' ? t('izquierda') : t('derecha')}</b>` +
      `<button class="sd-mini" type="button" data-lay="side" data-lay-i="${i}" title="${escapeAttr(t('Cambiar de lado'))}">⇄</button>` +
      `<button class="sd-mini" type="button" data-lay="up" data-lay-i="${i}" title="${escapeAttr(t('Subir'))}">↑</button>` +
      `<button class="sd-mini" type="button" data-lay="down" data-lay-i="${i}" title="${escapeAttr(t('Bajar'))}">↓</button></li>`;
  });
  return `<section class="sd-sec"><div class="sd-h">${t('Disposición')}</div>` +
    `<p class="sd-note">${escapeHtml(t('Qué lado del símbolo ocupa cada pata y en qué orden. Mover una pata no cambia el circuito: los cables la siguen.'))}</p>` +
    `<ul class="sd-list sd-pins sd-lay">${rows}</ul></section>`;
}

/* Las dos caras del símbolo, con su pestaña. */
function subSymbolPanel(comp) {
  const tab = S.artTab === 'lay' ? 'lay' : 'art';
  return `<div class="sd-tabs">` +
    `<button class="sd-tab${tab === 'lay' ? ' on' : ''}" type="button" data-art-tab="lay">${t('Disposición')}</button>` +
    `<button class="sd-tab${tab === 'art' ? ' on' : ''}" type="button" data-art-tab="art">${t('Apariencia')}</button>` +
    `</div>` + (tab === 'lay' ? subLayoutPanel(comp) : subArtPanel(comp));
}

/* Escribe la disposición en la hoja y en todas sus instancias. */
function setSubLayout(name, layout) {
  if (!name) return;
  const left = (layout && Array.isArray(layout.left)) ? layout.left.map(String) : [];
  const right = (layout && Array.isArray(layout.right)) ? layout.right.map(String) : [];
  const clean = (left.length || right.length) ? { left, right } : null;
  if (S.subs[name]) S.subs[name].pinLayout = clean;
  const poner = c => {
    for (const x of c.comps) {
      if (x.kind === 'lib' && x.lib === 'sub' && x.subName === name) {
        x.pinLayout = clean ? JSON.parse(JSON.stringify(clean)) : null;
      }
    }
  };
  poner(S.circuit);
  for (const s of Object.values(S.sheets || {})) if (s && s.circuit) poner(s.circuit);
  saveSubs();
  commit('layout');
  recalc();
  renderAll();
  if (editor) editor.render();
  renderSide();
}

/* Mueve una pata: al otro lado, o una fila arriba o abajo dentro del
   suyo. Se recalcula el reparto entero y se guarda, en vez de tocar el
   array a mano: así no quedan huecos ni dos patas en la misma fila. */
function moveSubPin(i, what) {
  if (lockedOut()) return;
  const comp = selectedSub();
  if (!comp) { setStatus(t('Elige una instancia de subcircuito para ordenar sus patas.'), true); return; }
  const slots = libPinSlots(comp);
  const p = libPins(comp)[i];
  if (!p) return;
  const left = slots.left.slice();
  const right = slots.right.slice();
  const from = slots.slot[i] && slots.slot[i].side === 'R' ? right : left;
  const at = from.indexOf(p.name);
  if (at < 0) return;
  if (what === 'side') {
    from.splice(at, 1);
    (from === left ? right : left).push(p.name);
  } else {
    const to = what === 'up' ? at - 1 : at + 1;
    if (to < 0 || to >= from.length) return;
    from.splice(at, 1);
    from.splice(to, 0, p.name);
  }
  setSubLayout(comp.subName, { left, right });
}

/* «Editar la disposición» y «Alternar disposición y apariencia». */
function openLayoutEditor() {
  const comp = selectedSub();
  if (!comp) { setStatus(t('Para editar la disposición, selecciona una instancia de subcircuito en el plano.'), true); return; }
  S.artTab = 'lay';
  if (S.view !== 'sch') setView('sch');
  renderSide();
  setStatus(t('Disposición de «{name}»: elige el lado y el orden de cada pata.', { name: comp.subName }));
}

function toggleAppearanceTab() {
  const comp = selectedSub();
  if (!comp) { setStatus(t('Elige una instancia de subcircuito para ver su disposición o su apariencia.'), true); return; }
  S.artTab = S.artTab === 'lay' ? 'art' : 'lay';
  if (S.view !== 'sch') setView('sch');
  renderSide();
  setStatus(S.artTab === 'lay'
    ? t('Se muestra la disposición de «{name}».', { name: comp.subName })
    : t('Se muestra la apariencia de «{name}».', { name: comp.subName }));
}

function scopePanel(comp) {
  const n = Math.max(1, Math.min(8, comp.nIns || 4));
  const tr = scopeSeries(comp);
  const samples = tr.reduce((m, s) => Math.max(m, (s || []).length), 0);

  const W = 268, H = 96;
  const rowH = H / n;
  let art = '';
  let list = '';
  for (let c = 0; c < n; c++) {
    const col = SCOPE_COLORS[c % SCOPE_COLORS.length];
    const ser = tr[c] || [];
    const now = ser.length ? (ser[ser.length - 1] ? 1 : 0) : 0;
    const y = c * rowH;
    const h = rowH - 4;
    const d = scopePath(ser, 0, y, W, h, SCOPE_SAMPLES);
    art += `<line class="dg-scopebase" x1="0" y1="${(y + h).toFixed(1)}" x2="${W}" y2="${(y + h).toFixed(1)}"/>`;
    if (d) art += `<path class="dg-trace" d="${d}" stroke="${col}"/>`;
    list += `<li class="${now ? 'on' : ''}"><i class="sd-swatch" style="background:${col}"></i>` +
      `<span>${t('Canal {n}', { n: c + 1 })}</span><b>${now}</b></li>`;
  }

  return `<section class="sd-sec"><div class="sd-h">${t('Traza')}</div>` +
    `<div class="sd-scope"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">` +
    `${art}</svg></div>` +
    `<ul class="sd-list sd-pins">${list}</ul>` +
    `<p class="sd-note">${t('{n} de {max} muestras', { n: samples, max: SCOPE_SAMPLES })}. ` +
    `${t('Cada Paso guarda una muestra de los canales. Reiniciar la borra.')}</p>` +
    `<div class="sd-row"><button class="sd-btn" type="button" data-scope-open="${escapeAttr(comp.id)}">` +
    `${t('Abrir en el osciloscopio')}</button>` +
    `<button class="sd-btn" type="button" data-scope-clear="${escapeAttr(comp.id)}">` +
    `${t('Borrar traza')}</button>` +
    `<button class="sd-btn" type="button" data-scope-csv="${escapeAttr(comp.id)}">` +
    `${t('Traza a CSV')}</button></div></section>`;
}

/* ============================================================
   La tabla, dentro de las otras tres vistas
   ------------------------------------------------------------
   El esquemático, el 2D y el 3D enseñan la MISMA tabla que la primera
   pestaña, con lo que el simulador está dando en este instante. La fila
   activa va resaltada y las que no coinciden con lo pedido, en rojo.
   Pulsar una fila lleva el circuito a ese estado: la tabla deja de ser
   un sitio al que ir y pasa a ser un mando más.
   ============================================================ */
function renderTruthPreview() {
  const got = S.check && S.check.got;
  if (!got || !got.length) return '';
  const vars = VAR_NAMES.slice(0, S.nVars);
  const outs = S.circuit.comps.filter(c => c.kind === 'out').map(c => c.name);
  if (!vars.length || !outs.length) return '';

  const badRows = new Set((S.check.bad || []).map(b => b.row));
  const active = vars.reduce((acc, v, i) => acc | ((S.inputs[v] ? 1 : 0) << (S.nVars - 1 - i)), 0);

  let head = '';
  for (const v of vars) head += `<th>${v}</th>`;
  for (const o of outs) head += `<th>${escapeHtml(o)}</th>`;

  let rows = '';
  for (let r = 0; r < got.length; r++) {
    const bits = rowBits(r, S.nVars);
    const cls = r === active ? 'on' : badRows.has(r) ? 'bad' : '';
    rows += `<tr class="${cls}" data-tt-row="${r}">` +
      bits.map(b => `<td>${b}</td>`).join('') +
      outs.map((_, o) => `<td>${got[r][o]}</td>`).join('') +
      `</tr>`;
  }

  return `<section class="sd-sec"><div class="sd-h">${t('Tabla de verdad')}</div>` +
    `<div class="sd-tt"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>` +
    `<p class="sd-note">${t('Pulsa una fila para llevar el circuito a ese estado.')}</p></section>`;
}

function renderSide() {
  /* La tabla no tiene panel: va sola a pantalla completa. El `hidden`
     se pone aquí y no en `setView()` porque es este el que decide si hay
     panel que enseñar; sin esta línea el atributo se queda como venga en
     el HTML y el panel no se ve nunca, aunque su contenido se dibuje. */
  el.side.hidden = S.view === 'table' || S.view === 'ide';
  if (S.view === 'table' || S.view === 'ide') return;

  /* La guía, arriba del todo del panel y en las dos vistas de la placa:
     es lo que se mira mientras se monta. */
  const guide = S.guideOpen ? guideHtml() : '';

  if (S.view === 'sch') {
    const counts = countByType(S.circuit);
    const chips = Object.entries(counts)
      .map(([type, n]) => `<li><span>${gateLabel(type, 2)}</span><b>${n}</b></li>`).join('');

    const libCount = S.circuit.comps.filter(c => c.kind === 'lib').length;
    const chipCount = S.circuit.comps.filter(c => c.kind === 'chip').length;
    const nets = buildNets(S.circuit);
    const solved = evaluate(S.circuit, S.inputs, nets);
    const valOfPin = (comp, pin) => {
      const net = netAt(S.circuit, nets, comp, pin);
      return net ? (Number(solved.values.get(net)) || 0) : 0;
    };

    const sel = S.selComp;
    let selHtml = '';
    if (sel && sel.kind === 'error') {
      selHtml = `<section class="sd-sec"><div class="sd-h">${t('Aviso')}</div>` +
        `<div class="sd-check bad">${escapeHtml(sel.message)}</div></section>`;
    } else if (sel && sel.kind === 'gate') {
      /* El número de entradas se puede cambiar después de colocarla,
         como en Logisim: al reducir, los cables de las patas que sobran
         se podan (los quita el modelo, no el dibujo). */
      selHtml = `<section class="sd-sec"><div class="sd-h">${t('Compuerta')}</div>` +
        `<p class="sd-note">${gateLabel(sel.type, sel.nIns)}</p>` +
        `<label class="sd-field"><span>${t('Entradas')}</span><select data-gate-ins="${sel.id}">` +
        [1, 2, 3, 4, 5, 6, 7, 8].map(n =>
          `<option value="${n}"${n === sel.nIns ? ' selected' : ''}>${n}</option>`).join('') +
        `</select></label></section>`;
    } else if (sel && (sel.kind === 'in' || sel.kind === 'out')) {
      const bits = sel.bits || 1;
      const value = sel.kind === 'in' ? (S.inputs[sel.name] || 0) : valOfPin(sel, 0);
      selHtml = `<section class="sd-sec"><div class="sd-h">${sel.kind === 'in' ? t('Entrada') : t('Salida')}</div>` +
        `<p class="sd-note">${escapeHtml(sel.name)} · ${valueLabel(value, bits)}</p>` +
        (sel.kind === 'in'
          ? `<div class="sd-row"><button class="sd-btn" type="button" data-sch-input="${escapeAttr(sel.name)}" data-val="${value ? 0 : 1}">` +
            `${t('Cambiar a {v}', { v: value ? 0 : 1 })}</button></div>` +
            `<label class="sd-field"><span>${t('Bits')}</span><input type="number" min="1" max="32" value="${bits}" data-in-bits="${sel.id}"></label>`
          : '') +
        `</section>`;
    } else if (sel && sel.kind === 'lib') {
      const def = LIB_DEFS[sel.lib];
      const pins = libPins(sel);
      const ins = pins.filter(p => p.dir === 'in').length;
      let pinRows = '';
      pins.forEach((p, i) => {
        const v = p.dir === 'in' ? valOfPin(sel, i) : valOfPin(sel, ins + (i - ins));
        pinRows += `<li class="${v ? 'on' : ''}"><span>${escapeHtml(p.name)}${p.w > 1 ? '·' + p.w : ''}</span><b>${valueLabel(v, p.w)}</b></li>`;
      });
      selHtml = `<section class="sd-sec"><div class="sd-h">${t(def ? def.label : sel.lib)}</div>` +
        `<p class="sd-note">${escapeHtml(sel.id)}${def ? ' · ' + t(def.cat) : ''}</p>` +
        `<ul class="sd-list sd-pins">${pinRows}</ul></section>` +
        renderLibParams(sel);

      if (sel.lib === 'button' || sel.lib === 'dipswitch') {
        const st = libState(sel);
        selHtml += `<section class="sd-sec"><div class="sd-h">${t('Valor')}</div>` +
          `<label class="sd-field"><span>${valueLabel(st.v || 0, sel.bits || 1)}</span>` +
          `<input type="number" min="0" max="${(2 ** (sel.bits || 1)) - 1}" value="${st.v || 0}" data-lib-state="${sel.id}"></label></section>`;
      }
      if (sel.lib === 'oscilloscope') selHtml += scopePanel(sel);
      if (sel.lib === 'sub') selHtml += subSymbolPanel(sel);
    } else if (sel && sel.kind === 'chip') {
      const meta = chipMeta(sel.chip);
      if (meta) {
        let rows = '';
        for (let p = 1; p <= meta.pins; p++) {
          const dir = meta.dirs[p];
          if (dir === 'pwr' || dir === 'nc') continue;
          const net = netAt(S.circuit, nets, sel, p - 1);
          const v = net ? (Number(solved.values.get(net)) || 0) : 0;
          rows += `<li class="${v ? 'on' : ''}"><span>${p} · ${escapeHtml((meta.def.pinNames && meta.def.pinNames[p]) || '')}` +
            ` <em>${dir === 'out' ? t('salida') : t('entrada')}</em></span>` +
            `<b>${net ? v : '—'}</b></li>`;
        }
        selHtml = `<section class="sd-sec"><div class="sd-h">${meta.name} · ${escapeHtml(sel.id)}</div>` +
          `<p class="sd-note">${escapeHtml(t(meta.title))} · ${meta.pins} ${t('patas')}</p>` +
          `<ul class="sd-list sd-pins">${rows}</ul></section>`;
      }
    } else if (sel && sel.kind === 'wire') {
      selHtml = `<section class="sd-sec"><div class="sd-h">${t('Cable')}</div>` +
        `<p class="sd-note">${t('Seleccionado. Pulsa Supr para quitarlo.')}</p></section>`;
    }

    /* Selección múltiple: el panel dice cuántas hay y qué se puede
       hacer con ellas, que es lo único que hace falta saber. */
    const manyHtml = S.selCount > 1
      ? `<section class="sd-sec"><div class="sd-h">${t('Selección')}</div>` +
        `<p class="sd-note">${t('{n} piezas marcadas. Supr las borra, Ctrl+D las duplica, las flechas las mueven y arrastrando una se mueve el grupo.', { n: S.selCount })}</p></section>`
      : '';

    el.side.innerHTML = guide +
      sheetsPanel() +
      `<section class="sd-sec"><div class="sd-h">${t('Circuito')}</div>` +
      `<ul class="sd-list"><li><span>${t('Compuertas')}</span><b>${gateCount(S.circuit)}</b></li>` +
      `<li><span>${t('Integrados')}</span><b>${chipCount}</b></li>` +
      `<li><span>${t('Piezas de biblioteca')}</span><b>${libCount}</b></li>` +
      `<li><span>${t('Cables')}</span><b>${S.circuit.wires.length}</b></li>` +
      `<li><span>${t('Redes')}</span><b>${nets.netList.length}</b></li>` +
      `<li><span>${t('Profundidad')}</span><b>${circuitDepth(S.circuit)}</b></li>` +
      `<li><span>${t('Salidas')}</span><b>${S.nOuts}</b></li></ul>${chips ? `<ul class="sd-list">${chips}</ul>` : ''}</section>` +
      `<section class="sd-sec"><div class="sd-h">${t('Comprobación')}</div>` +
      `<div class="sd-check ${S.check && S.check.ok && !S.error ? 'ok' : 'bad'}">` +
      `${S.error ? escapeHtml(errorText(S.error))
        : S.check && S.check.ok ? t('La tabla y el circuito coinciden fila por fila.')
          : t('Todavía hay filas distintas.')}</div></section>` +
      renderTruthPreview() +
      vectorsPanel() +
      logPanel() +
      manyHtml + selHtml;
    return;
  }

  /* 2D y 3D: el montaje del laboratorio. */
  /* Un bus que ya no existe —sus cables se borraron por otro camino— no
     puede seguir elegido: el panel diría «0 cables» y no habría forma de
     soltarlo. */
  if (S.selBus && !(S.lab.buses || []).some(b => b.id === S.selBus)) S.selBus = null;
  const schLibs = S.circuit.comps.filter(c => c.kind === 'lib').length;
  const chips = S.board ? S.board.chips : [];
  const sws = S.board ? S.board.switches : [];
  const leds = S.board ? S.board.leds : [];
  const wires = S.board ? S.board.wires : [];

  const kindLabel = k => k === 'clock' ? t('Reloj')
    : k === 'button' ? t('Pulsador')
      : k === 'vcc' ? 'VCC'
        : k === 'gnd' ? 'GND'
          : t('Interruptor');

  let selHtml = '';
  if (S.selBus) {
    const b = (S.lab.buses || []).find(x => x.id === S.selBus);
    const n = b ? b.wires.length : 0;
    selHtml = `<section class="sd-sec"><div class="sd-h">${t('Bus')} · ${escapeHtml(S.selBus)}</div>` +
      `<p class="sd-note">${t('{n} cables agrupados. Supr los borra.', { n })}</p>` +
      `<div class="sd-row"><button class="sd-btn" type="button" data-ungroup-bus="${escapeHtml(S.selBus)}">` +
      `${t('Deshacer bus')}</button></div></section>`;
  } else if (S.selWire) {
    /* Un cable suelto del montaje: si sus vecinos forman una racha de
       puerto, el panel ofrece agruparlos. El botón dice cuántos, para
       que nadie se lleve la sorpresa después. */
    const run = busRun(S.lab, S.selWire);
    const inBus = busOfWire(S.lab, S.selWire);
    selHtml = `<section class="sd-sec"><div class="sd-h">${t('Cable')}</div>` +
      `<p class="sd-note">${t('Seleccionado. Pulsa Supr para quitarlo.')}</p>` +
      (inBus
        ? `<p class="sd-note">${t('Va en el bus {id}, con {n} cables.', { id: inBus.id, n: inBus.wires.length })}</p>` +
          `<div class="sd-row"><button class="sd-btn" type="button" data-ungroup-bus="${escapeHtml(inBus.id)}">` +
          `${t('Deshacer bus')}</button></div>`
        : run.length > 1
          ? `<div class="sd-row"><button class="sd-btn" type="button" data-group-bus="1">` +
            `${t('Agrupar {n} cables en bus', { n: run.length })}</button></div>`
          : '') +
      `</section>`;
  }

  const errs = [];
  for (const e of S.labErrors) {
    if (e.kind === 'conflict') errs.push(t('Dos salidas están cableadas al mismo punto.'));
    else if (e.kind === 'oscillate') errs.push(t('El circuito oscila: no se puede resolver.'));
  }

  let checkHtml = '';
  if (S.labCheck) {
    const n = S.labCheck.bad.length;
    checkHtml = `<section class="sd-sec"><div class="sd-h">${t('Comprobación')}</div>` +
      `<div class="sd-check ${S.labCheck.ok ? 'ok' : 'bad'}">` +
      `${S.labCheck.ok
        ? t('El montaje hace lo que dice la tabla, fila por fila.')
        : n === 1
          ? t('1 fila no coincide con el montaje.')
          : t('{n} filas no coinciden con el montaje.', { n })}</div></section>`;
  }
  if (errs.length) {
    checkHtml += `<section class="sd-sec"><div class="sd-h">${t('Aviso')}</div>` +
      `<div class="sd-check bad">${escapeHtml(errs[0])}</div></section>`;
  }

  /* Patas del integrado seleccionado, con su valor: es el «pinout en
     vivo» que hace falta para cablear sin adivinar. */
  let pinHtml = '';
  if (S.selChip) {
    const comp = compById(S.lab, S.selChip);
    const def = comp ? (comp.kind === 'module' ? moduleDef(comp) : chipDef(comp.type)) : null;
    if (comp && def) {
      let rows = '';
      for (let p = 1; p <= def.pins; p++) {
        const name = (def.pinNames && def.pinNames[p]) || '';
        const v = S.pinValues.get(comp.id + ':' + p) ? 1 : 0;
        rows += `<li class="${v ? 'on' : ''}"><span>${p}${name ? ' · ' + escapeHtml(name) : ''}</span><b>${v}</b></li>`;
      }
      /* Un integrado puesto a mano se dibuja en el esquemático con su
         símbolo, así que ya no hay que avisar de que «no aparece». Lo que
         sí se dice es dónde está, para que se encuentre. */
      const enPlano = !!(comp.link && S.circuit.comps.some(c => c.id === comp.link));
      pinHtml = `<section class="sd-sec"><div class="sd-h">${def.name} · ${comp.id}</div>` +
        (enPlano
          ? `<p class="sd-note">${t('Dibujado en el esquemático con su símbolo: cablear aquí o allí es lo mismo.')}</p>`
          : comp.manual
            ? `<p class="sd-note">${t('Añadido a mano sin símbolo en el plano: se cablea y se simula en la placa.')}</p>`
            : '') +
        `<ul class="sd-list sd-pins">${rows}</ul></section>`;
    }
  }

  /* La PLA no se cablea y ya está: hay que programarla. El editor vive
     en el panel para no abrir un diálogo encima del dibujo, y escribe
     directamente en `comp.state.terms`, que es lo que lee `eval`. */
  let plaHtml = '';
  if (S.selChip) {
    const comp = compById(S.lab, S.selChip);
    const def = comp ? (comp.kind === 'module' ? moduleDef(comp) : chipDef(comp.type)) : null;
    if (comp && def && def.programmable) plaHtml = renderPla(comp, def);
  }

  /* El monoestable necesita sus RC a la vista: es lo único que decide
     cuánto dura su pulso, y no se cablea. */
  let rcHtml = '';
  if (S.selChip) {
    const comp = compById(S.lab, S.selChip);
    const def = comp ? (comp.kind === 'module' ? moduleDef(comp) : chipDef(comp.type)) : null;
    if (comp && def && def.rc) rcHtml = renderRc(comp, def);
  }

  el.side.innerHTML = guide +
    `<section class="sd-sec"><div class="sd-h">${t('Integrados')}</div>` +
    `<ul class="sd-list">${chips.map(c =>
      `<li data-chip="${c.id}" class="${c.id === S.selChip ? 'sel' : ''}">` +
      `<span>${c.title || (chipDef(c.chip) || {}).name || c.chip}` +
      `${c.module ? ` <em>${t('módulo')}</em>` : ''}</span>` +
      `<b>${c.id} · ${t('col.')} ${c.col}</b></li>`).join('') || `<li class="empty">${t('Sin integrados')}</li>`}</ul></section>` +
    `<section class="sd-sec"><div class="sd-h">${t('Piezas')}</div>` +
    `<ul class="sd-list">${sws.map(s => {
      /* El reloj es el «temporizador» del 097: cada uno lleva su
         frecuencia, así que se elige desde su propia fila. */
      const hzSel = s.kind === 'clock'
        ? `<select class="sd-hz" data-clock-hz="${s.comp}" aria-label="${escapeAttr(t('Frecuencia del reloj'))}">` +
          CLOCK_HZ.map(h => `<option value="${h}"${(clockHz(s.comp) === h ? ' selected' : '')}>` +
            `${String(h).replace('.', ',')} Hz</option>`).join('') + `</select>`
        : '';
      return `<li data-comp="${s.comp || ''}" class="${s.on ? 'on' : ''}">` +
        `<span>${s.name} <em>${kindLabel(s.kind)}</em></span>${hzSel}<b>${s.on ? 1 : 0}</b></li>`;
    }).join('') || `<li class="empty">—</li>`}</ul></section>` +
    `<section class="sd-sec"><div class="sd-h">${t('Salidas')}</div>` +
    `<ul class="sd-list">${leds.map(l => {
      const on = S.values.get(l.net) ? 1 : 0;
      return `<li class="${on ? 'on' : ''}"><span>${l.name}</span><b>${on}</b></li>`;
    }).join('') || `<li class="empty">—</li>`}</ul></section>` +
    `<section class="sd-sec"><div class="sd-h">${t('Montaje')}</div>` +
    `<p class="sd-note">${t('{n} integrados · {p} piezas · {c} cables', { n: chips.length, p: sws.length + leds.length, c: wires.length })}</p>` +
    (S.board && S.board.bands > 1
      ? `<p class="sd-note">${t('Repartido en {n} matrices: la placa crece hacia abajo.', { n: S.board.bands })}</p>`
      : '') +
    (S.board && S.board.overflow
      ? `<div class="sd-check bad">${t('El montaje ocupa {n} matrices; con tantos integrados cuesta leerlo. Conviene simplificar la función.', { n: S.board.bands })}</div>`
      : '') +
    (schLibs
      ? `<p class="sd-note">${t('{n} piezas de biblioteca bajan a la placa como módulos y se simulan con el mismo motor que el esquemático.', { n: schLibs })}</p>`
      : '') +
    (S.labCustom
      ? `<p class="sd-note">${t('Montado a mano: la tabla ya no lo reconstruye.')}</p>` +
        (S.labStale
          ? `<div class="sd-check bad">${t('El esquemático ha cambiado después de montar la placa: el montaje es anterior. Vuelve a la traducción para rehacerlo, o sigue montando a mano.')}</div>`
          : '') +
        `<button class="sd-btn" id="btnResetLab" type="button">${t('Volver a la traducción')}</button>`
      : '') +
    `</section>` +
    checkHtml +
    renderTruthPreview() +
    pinHtml +
    plaHtml +
    rcHtml +
    logPanel() +
    selHtml;
}

/* ============================================================
   Editor de la PLA
   ------------------------------------------------------------
   Ocho filas de término producto y cuatro columnas de salida. Cada
   celda de entrada da tres vueltas al pulsarla: «no importa» → tal
   cual → negada. La fila se cumple cuando coinciden todas sus
   entradas; las salidas que marque se encienden.
   ============================================================ */
const PLA_LETTERS = ['A', 'B', 'C', 'D'];

function plaState(comp, def) {
  if (!comp.state) comp.state = def.init();
  if (!Array.isArray(comp.state.terms)) comp.state.terms = blankPla().terms;
  return comp.state;
}

function renderPla(comp, def) {
  const st = plaState(comp, def);
  const terms = st.terms;

  let rows = '';
  terms.forEach((term, i) => {
    let cells = '';
    for (let j = 0; j < 4; j++) {
      const want = term.p[j];
      const cls = want === -1 ? 'any' : want === 1 ? 'pos' : 'neg';
      cells += `<button class="pla-cell ${cls}" type="button" data-pla-in="${i}:${j}" ` +
        `title="${escapeAttr(t('Entrada') + ' ' + PLA_LETTERS[j])}">` +
        `${want === -1 ? '·' : PLA_LETTERS[j]}</button>`;
    }
    let outs = '';
    for (let j = 0; j < 4; j++) {
      const on = !!(term.o & (1 << j));
      outs += `<button class="pla-cell pla-out${on ? ' on' : ''}" type="button" data-pla-out="${i}:${j}">` +
        `${on ? 1 : 0}</button>`;
    }
    rows += `<div class="pla-row"><span class="pla-n">${i + 1}</span>` +
      cells + `<span class="pla-sep"></span>` + outs + `</div>`;
  });

  /* Resumen en forma de suma de mintermos: es como se lee una PLA de
     verdad y ocupa dos renglones en vez de una tabla de 16 filas. */
  const table = plaTable(st);
  const sums = [0, 1, 2, 3].map(j => {
    const ms = [];
    table.forEach(r => { if (r.out[j]) ms.push((r.inp[0] << 3) | (r.inp[1] << 2) | (r.inp[2] << 1) | r.inp[3]); });
    return ms;
  });
  const empty = sums.every(ms => !ms.length);
  const sumHtml = sums.map((ms, j) =>
    `<li><span>F${j}</span><b>${ms.length ? 'Σm(' + ms.join(', ') + ')' : '0'}</b></li>`).join('');

  return `<section class="sd-sec"><div class="sd-h">${t('Matriz programable')}</div>` +
    `<div class="pla-grid">` +
    `<div class="pla-row pla-head"><span class="pla-n">#</span>` +
    PLA_LETTERS.map(l => `<span>${l}</span>`).join('') +
    `<span class="pla-sep"></span>` +
    [0, 1, 2, 3].map(j => `<span>F${j}</span>`).join('') +
    `</div>${rows}</div>` +
    (empty ? `<p class="sd-note">${t('La matriz está vacía: todas las salidas valen 0. Marca las entradas y las salidas de cada término.')}</p>` : '') +
    `<ul class="sd-list sd-pla-sums">${sumHtml}</ul>` +
    `<p class="sd-note">${t('Un término se cumple cuando coinciden todas sus entradas. Las salidas se encienden con la OR de los términos que las marcan.')}</p>` +
    `<button class="sd-btn" id="btnClearPla" type="button">${t('Borrar matriz')}</button>` +
    `</section>`;
}

/* Pasa al siguiente valor de una celda de entrada. */
function cyclePlaIn(comp, def, i, j) {
  if (lockedOut()) return;
  const st = plaState(comp, def);
  const term = st.terms[i];
  if (!term) return;
  term.p[j] = term.p[j] === -1 ? 1 : term.p[j] === 1 ? 0 : -1;
}

function togglePlaOut(comp, def, i, j) {
  if (lockedOut()) return;
  const st = plaState(comp, def);
  const term = st.terms[i];
  if (!term) return;
  term.o ^= (1 << j);
}

/* ============================================================
   Editor del monoestable 74123
   ------------------------------------------------------------
   Su ancho de pulso no es un número de patas: sale de R·C. Logisim no
   simula el condensador —lo dice su propio `Ttl74123`— y cuenta el pulso
   en ticks del simulador con `t = 0,45·R·C·f`. Aquí se hace lo mismo, así
   que el panel enseña las dos cosas: lo que se escribe (kΩ y pF) y lo que
   va a durar de verdad (ticks), que es lo único que el motor mira. Sin
   ese segundo número, cambiar R y no ver nada moverse parece un fallo.
   ============================================================ */
const RC_DEF = { r1: 10, c1: 100000, r2: 10, c2: 100000 };

function rcState(comp, def) {
  if (!comp.state) comp.state = def.init();
  if (!comp.state.rc) comp.state.rc = { ...RC_DEF };
  return comp.state;
}

function renderRc(comp, def) {
  if (!def || !def.rc) return '';
  const st = rcState(comp, def);
  const hz = (S.lab && S.lab.tickHz) || S.tickHz || 1;

  const mitad = (n, r, c) => {
    const w = widthTicks(st.rc[r], st.rc[c], hz);
    return `<div class="sd-rc-half"><div class="sd-h">${t('Mitad {n}', { n })}</div>` +
      `<label class="sd-field"><span>${t('R (kΩ)')}</span>` +
      `<input type="number" min="0" step="0.1" value="${escapeAttr(st.rc[r])}" ` +
      `data-rc="${r}" data-rc-chip="${escapeAttr(comp.id)}"></label>` +
      `<label class="sd-field"><span>${t('C (pF)')}</span>` +
      `<input type="number" min="0" step="1" value="${escapeAttr(st.rc[c])}" ` +
      `data-rc="${c}" data-rc-chip="${escapeAttr(comp.id)}"></label>` +
      `<p class="sd-note">${t('Pulso de {n} ticks.', { n: w })}</p></div>`;
  };

  return `<section class="sd-sec"><div class="sd-h">${t('Temporización RC')}</div>` +
    mitad(1, 'r1', 'c1') + mitad(2, 'r2', 'c2') +
    `<div class="sd-hint">${t('Logisim no simula el RC: cuenta el pulso en ticks. t = 0,45 · R · C · f, con R en kΩ, C en pF y f en hercios.')}</div>` +
    `</section>`;
}

/* ============================================================
   5 · Vistas
   ============================================================ */
/* Red que hay que señalar en las vistas: la de la pata que se está
   cableando o la del cable elegido.

   La red se busca en `S.board.points` y no en `comp.pinNet`. El motivo
   es que hay dos numeraciones de red —la del plano (`buildBoard`) y la
   del laboratorio (`labToBoard`)— y las vistas hablan la segunda: el
   nombre que guarda `pinNet` viene de la primera, así que compararlo
   con el que pinta el 2D no encendía nada. Preguntando a `points` sale
   el nombre exacto que usa el dibujo, sin traducir nada. */
/* Foco del esquemático sincronizado: el integrado elegido en la placa
   → sus compuertas y patas en el plano. Cada integrado sabe a qué pata
   del plano va cada una de las suyas (`_cpin`, de `lab/links.js`); uno
   puesto a mano desde el plano (`link`) es la misma pieza, entera. El
   rótulo de cada pata es «U1·3»: el integrado y SU número de pata. */
function syncMirrorFocus() {
  if (!mirror2d && !mirror3d) return;
  let next = null;
  const comp = S.selChip ? compById(S.lab, S.selChip) : null;
  if (comp && comp.kind === 'chip') {
    const name = comp.ref || comp.id;
    const comps = new Set();
    const pins = new Map();
    if (comp._cpin) {
      for (const [pin, at] of Object.entries(comp._cpin)) {
        if (!at) continue;
        comps.add(at.comp);
        pins.set(at.comp + ':' + at.pin, name + '·' + pin);
      }
    }
    if (comp.link) comps.add(comp.link);
    if (comps.size) next = { comps, pins };
  }
  if (mirror2d) mirror2d.setFocus(next);
  if (mirror3d) mirror3d.setFocus(next);
}

function highlightNet() {
  if (S.pendingPin && S.board && S.board.points) {
    for (const [net, list] of S.board.points) {
      for (const p of list) {
        if (p.kind === 'pin' && p.chip && p.chip.id === S.pendingPin.comp &&
          p.pin === S.pendingPin.pin) return net;
      }
    }
  }
  /* La guía de montaje: mientras está abierta, la red que señala el paso
     es la que se enciende en el 2D y en el 3D. Va antes que el cable
     elegido (el paso manda) y después de `pendingPin`: si el usuario
     está cableando a mano, manda lo que está haciendo. */
  if (S.guideNet) return S.guideNet;
  if (S.selBus && S.board) {
    const b = (S.board.buses || []).find(x => x.id === S.selBus);
    if (b && b.nets && b.nets.length) return b.nets[0];
  }
  if (S.selWire && S.board) {
    const w = S.board.wires.find(x => x.id === S.selWire);
    if (w && w.net) return w.net;
  }
  return null;
}

/* ---------- carga de cada red (modo «Corriente» del 3D) ----------
   El cálculo vive en `lab/analysis.js` para poder probarlo sin navegador:
   lo que hace es multiplicar el número de entradas colgadas de una red
   por lo que pide cada entrada TTL (IIH = 20 µA en alta, IIL = 0,4 mA en
   baja, datasheet 74LS de TI). Es una ESTIMACIÓN y así se rotula en la
   leyenda: el laboratorio digital no resuelve corrientes. */

function renderViews() {
  /* `advance` y no `evaluate`: así un cambio de entrada que alimenta
     un reloj también produce su flanco, como en Logisim. Los tres
     lienzos reciben la misma foto de valores. Las redes se piden aquí
     una vez y se comparten con el zumbador, que si no tendría que
     rehacerlas para saber qué pata está conectada. */
  const nets = buildNets(S.circuit);
  const solved = advance(S.circuit, S.inputs, nets).values;
  S.schValues = solved;
  /* La carga de cada red se calcula una vez y se guarda: la usan el 3D y
     la leyenda, y así las dos dicen lo mismo. */
  S.analysis = netLoad(S.lab, S.values);
  updateBuzzers(S.circuit, nets, solved);
  if (editor) {
    editor.setValues(solved);
    fitSchIfResized();
  }
  if (mirror2d) mirror2d.setValues(solved);
  if (mirror3d) mirror3d.setValues(solved);
  syncMirrorFocus();

  const opts = {
    selectedChip: S.selChip,
    selectedWire: S.selWire,
    selectedBus: S.selBus,
    highlightNet: highlightNet(),
    /* Para que el 2D pinte el punto de cada pata como 0, 1, E o Z y no
       disfrace un conflicto de 1. La misma función que usan la sonda y
       el registro: una sola definición de «qué hay en esta red». */
    netState: net => netState(S.lab, net),
    /* Lo que necesitan los modos «Voltaje» y «Corriente» del 3D: la
       carga estimada de cada red y en qué modo está la vista. Se calcula
       siempre (es O(patas)) para que cambiar de modo no tenga que
       rehacer nada más que el repintado. */
    analysis: S.analysis,
    viewMode: S.viewMode3d
  };

  if (view2d && S.board) view2d.render(S.board, S.values, opts);
  if (view3d && S.board && S.view === '3d') {
    /* El primer extremo del cable se sincroniza aquí y no en cada sitio
       que toca `pendingPin`: hay media docena de caminos que lo ponen a
       null (borrar, deshacer, cambiar de entorno…), y basta con que uno
       se olvide para que el 3D se quede con una goma colgando. */
    view3d.setCableFrom(S.pendingPin);
    view3d.render(S.board, S.values, opts);
  }
  syncLegend();
}

/* Leyenda del modo de análisis. Dice qué significa el color y con qué
   escala; en «Normal» se esconde. Se refresca desde `renderViews` porque
   el fondo de escala de la corriente depende del montaje: al añadir una
   pata que carga una red, el máximo cambia y la leyenda tiene que
   decirlo. Se compara antes de escribir para no tocar el DOM en cada
   tick de la simulación. */
let legendKey = '';
function syncLegend() {
  const box = $('view3Legend');
  if (!box) return;
  const mode = S.viewMode3d;
  box.hidden = mode === 'std';
  if (mode === 'std') { legendKey = 'std'; return; }

  let hiText;
  let capText;
  let noteText;
  if (mode === 'volt') {
    capText = t('Tensión de la red');
    hiText = '5 V';
    noteText = t('Nivel bajo y nivel alto (VOH típico de la serie 74LS).');
  } else {
    const max = maxLoad(S.analysis);
    capText = t('Carga de la red');
    hiText = (max > 1 ? max.toFixed(1) : String(max)).replace('.', ',') + ' mA';
    noteText = t('Estimación: 20 µA por entrada en alta y 0,4 mA en baja (74LS).');
  }
  const key = mode + '|' + hiText;
  if (key === legendKey) return;
  legendKey = key;

  box.setAttribute('data-mode', mode);
  const cap = $('view3Cap');
  const lo = $('view3Lo');
  const hi = $('view3Hi');
  const note = $('view3Note');
  if (cap) cap.textContent = capText;
  if (lo) lo.textContent = mode === 'volt' ? '0 V' : '0 mA';
  if (hi) hi.textContent = hiText;
  if (note) note.textContent = noteText;
}

/* El esquemático se reencuadra **sólo cuando cambia de tamaño**: al cambiar
   de implementación el árbol crece o mengua y hay que volver a encuadrarlo,
   pero hacerlo en cada dibujo haría saltar la vista mientras se arrastra una
   compuerta. Es la misma regla que la cámara del 3D. */
let schBounds = null;
function fitSchIfResized() {
  if (!editor || !S.circuit) return;
  const b = circuitBounds(S.circuit);
  const changed = !schBounds ||
    Math.abs(b.w - schBounds.w) > 4 || Math.abs(b.h - schBounds.h) > 4;
  schBounds = b;
  if (changed) editor.fit();
}

function renderAll() {
  /* La guía se recalcula antes de pintar el panel: si se acaba de añadir
     una pieza o de tender un cable, la lista de pasos tiene que
     enterarse en el mismo repintado. */
  if (S.guideOpen) guideRebuild();
  renderTable();
  renderExprs();
  renderPalette();
  renderSide();
  renderViews();
  updateStatus();
  syncGuideButtons();
}

function updateStatus() {
  const bits = VAR_NAMES.slice(0, S.nVars).map(v => `${v}=${S.inputs[v] ? 1 : 0}`).join(' ');
  const { outputs } = outputsNow();
  const outs = OUT_NAMES.slice(0, S.nOuts).map(o => `${o}=${outputs[o] === 1 ? 1 : 0}`).join(' ');

  let msg = `${bits} → ${outs}`;
  if (S.error) msg += ' · ' + errorText(S.error);
  else if (S.check && !S.check.ok && S.check.bad.length) {
    msg += ' · ' + t('{n} filas no coinciden', { n: S.check.bad.length });
  }
  /* El circuito que se está viendo no es mínimo, aunque lo parezca. */
  if (S.approx && S.approx.length) {
    msg += ' · ' + t('{n} salidas en forma aproximada', { n: S.approx.length });
  }
  if (S.labErrors.length) {
    msg += ' · ' + t('El montaje tiene {n} avisos', { n: S.labErrors.length });  }
  el.status.textContent = msg;
}

function outputsNow() {
  const diag = analyze(S.circuit);
  const { values } = evaluate(S.circuit, S.inputs, diag.nets);
  const outputs = {};
  for (const comp of S.circuit.comps) {
    if (comp.kind !== 'out') continue;
    const net = diag.nets.netOf.get(comp.id + ':0');
    outputs[comp.name] = net && values.get(net) ? 1 : 0;
  }
  return { outputs, values };
}

function setStatus(msg, isErr) {
  el.status.textContent = msg;
  el.status.classList.toggle('err', !!isErr);
  clearTimeout(setStatus._t);
  setStatus._t = setTimeout(updateStatus, 4200);
  /* Todo lo que se dice abajo se guarda arriba, en el registro: un aviso
     de tres segundos no se puede releer, y menos si se va la vista. */
  logEvent(msg, isErr);
}

/* ---------- registro ---------- */
/* El «log» de Logisim, sin ventana flotante: las últimas 40 líneas del
   panel, con la hora. Se descartan las repeticiones seguidas, porque
   arrastrar una pieza dice lo mismo veinte veces. */
export const LOG_MAX = 40;

function logEvent(msg, isErr) {
  if (!msg) return;
  const last = S.log[S.log.length - 1];
  if (last && last.msg === msg) { last.n++; last.t = Date.now(); return; }
  S.log.push({ msg: String(msg), err: !!isErr, t: Date.now(), n: 1 });
  while (S.log.length > LOG_MAX) S.log.shift();
  if (S.view !== 'table') renderLogOnly();
}

/* Repinta sólo la lista del registro: `renderSide()` entero perdería el
   cursor del cuadro de vectores cada vez que se dice algo. */
function renderLogOnly() {
  const box = $('sdLog');
  if (!box) return;
  box.innerHTML = S.log.slice(-12).reverse().map(e =>
    `<li class="${e.err ? 'err' : ''}"><span>${new Date(e.t).toLocaleTimeString()}</span>` +
    `<b>${escapeHtml(e.msg)}${e.n > 1 ? ' ×' + e.n : ''}</b></li>`).join('');
}

/* ---------- navegación ---------- */
function setView(name) {
  S.view = name;
  el.body.setAttribute('data-view', name);
  el.tabs.forEach(tab => {
    const on = tab.getAttribute('data-view') === name;
    tab.classList.toggle('on', on);
    tab.setAttribute('aria-selected', String(on));
  });
  for (const [id, sec] of Object.entries(el.views)) sec.classList.toggle('on', id === name);
  for (const [id, ctx] of Object.entries(el.ctx)) ctx.hidden = id !== name;

  renderPalette();
  renderSide();

  if (name === 'sch' && editor) {
    requestAnimationFrame(() => { editor.render(); editor.fit(); });
  }
  if (name === '2d' && mirror2d) {
    requestAnimationFrame(() => { mirror2d.render(); mirror2d.fit(); });
  }
  if (name === '3d' && mirror3d) {
    requestAnimationFrame(() => { mirror3d.render(); mirror3d.fit(); });
  }
  if (name === '2d' && view2d && S.board) {
    view2d.render(S.board, S.values, {
      selectedChip: S.selChip, selectedWire: S.selWire, selectedBus: S.selBus, highlightNet: highlightNet(),
      netState: net => netState(S.lab, net)
    });
  }
  if (name === '3d') {
    if (!view3d) {
      import('./view3d.js').then(mod => {
        view3d = mod.createView3d(el.canvas3d, {
          onChipMove: moveChip,
          onRotate: id => rotateChip(id),
          onToggle: toggleInput,
          onPin: pickPin,
          onHole: addWireVia,
          onHoleEnd: finishWireAtHole,
          onPart: togglePart,
          onWire: selectWire,
          onBus: selectBus,
          onContext: showBoardContext,
          onMcu: id => {
            if (ide) ide.select(id);
            setStatus(t('Arduino elegido. Su sketch se edita en la pestaña Arduino.'));
          },
          onSelectChip: id => { S.selChip = id; S.selWire = null; S.selBus = null; renderSide(); renderViews(); },
          onZoneDone: aplicado => {
            syncZone3d(false);
            if (aplicado) setStatus(t('Vista acercada a la zona.'));
          }
        });
        view3d.render(S.board, S.values, {
          selectedChip: S.selChip, selectedWire: S.selWire, selectedBus: S.selBus, highlightNet: highlightNet(),
      netState: net => netState(S.lab, net)
        });
        if (S.cable3d === 'staple') view3d.setCableStyle('staple');
        /* Handle de sólo lectura para las sondas: el 3D es WebGL y no
           hay DOM que consultar para saber qué se dibujó. */
        window.__bw3d = view3d;
      }).catch(e => {
        setStatus(t('No se pudo cargar la vista 3D: {msg}', { msg: e.message }), true);
      });
    } else {
      view3d.setActive(true);
      view3d.render(S.board, S.values, {
        selectedChip: S.selChip, selectedWire: S.selWire, selectedBus: S.selBus, highlightNet: highlightNet(),
      netState: net => netState(S.lab, net)
      });
    }
  } else if (view3d) {
    view3d.setActive(false);
  }
}

/* ============================================================
   6 · Acciones del laboratorio
   ------------------------------------------------------------
   Todo lo que se hace sobre la placa pasa por aquí. El modelo es
   `S.lab`; `recalc()` lo resuelve y `labToBoard()` lo deja con la forma
   que comen las vistas. Ninguna vista guarda estado propio.
   ============================================================ */

/* Primera columna libre, contando el ancho real de cada integrado. */
/* Primer hueco libre para un integrado. Cuando la fila se acaba, se pasa
   a la banda de abajo: la placa crece hacia abajo en vez de dejar el
   integrado fuera del tablero. */
/* Primer hueco libre de la placa para una pieza de `width` columnas.
   El ancho importa: probar con 7 (lo que mide un DIP-14) da por bueno
   un sitio donde un DIP-24 no entra, y `addChip` lo empujaría hacia
   atrás encima del vecino. */
function nextFreeSlot(width = 7) {
  const half = Math.max(1, Math.ceil(width));
  for (let band = 0; band < MAX_BANDS + 2; band++) {
    let maxCol = 1;
    for (const c of S.lab.comps) {
      if (c.kind !== 'chip' || (c.band || 0) !== band) continue;
      const def = chipDef(c.type);
      const w = def ? Math.ceil(def.pins / 2) : 7;
      maxCol = Math.max(maxCol, c.col + w);
    }
    const next = maxCol <= 1 ? 2 : maxCol + 1;
    if (next + half - 1 <= BOARD.cols - 1) return { col: next, band };
  }
  return { col: 2, band: MAX_BANDS };
}

function markCustom() {
  S.labCustom = true;
  stopRun();
}

/* Añadir un integrado. Entra en los dos sitios a la vez: se monta en la
   placa (donde se cablea pata a pata) y se dibuja en el esquemático con
   su símbolo. Son la misma pieza: `link` es el hilo que los une. */
/* ¿Caben `width` columnas a partir de `col` en esta banda? Es la regla
   de `chipFits()`, pero para una pieza que todavía no existe: soltar en
   el 3D y en el 2D necesita saberlo ANTES de crearla. */
function freeSlotFor(width, col, band) {
  const b = Math.max(0, Math.round(band || 0));
  if (col < 1 || col + width - 1 > 62) return false;
  for (const c of S.lab.comps) {
    if ((c.band || 0) !== b) continue;
    let cw = 0;
    if (c.kind === 'chip') {
      const def = chipDef(c.type);
      cw = def ? Math.ceil(def.pins / 2) : 7;
    } else if (c.kind === 'module') {
      cw = Math.ceil((boardPins(c).length || 14) / 2);
    } else continue;
    if (col <= c.col + cw - 1 && col + cw - 1 >= c.col) return false;
  }
  return true;
}

function addLabChip(chipId, at = null) {
  if (lockedOut()) return;
  if (!chipId || !chipDef(chipId)) return;
  const def = chipDef(chipId);
  const half = Math.ceil(def.pins / 2);
  /* Si viene de arrastrar y soltar, cae donde se suelta; si ahí no cabe,
     al primer hueco libre. Colocarla encima de otra sería conectar patas
     que nadie ha cableado. */
  let slot = null;
  let aviso = '';
  if (at && Number.isFinite(at.col)) {
    const want = Math.max(1, Math.min(BOARD.cols - half, Math.round(at.col)));
    const band = Math.max(0, Math.round(at.band || 0));
    if (freeSlotFor(half, want, band)) slot = { col: want, band };
    else aviso = t('Ahí no cabe: otro integrado ocupa esos huecos. Se coloca en el primer hueco libre.');
  }
  if (!slot) slot = nextFreeSlot(half);
  const chip = addChip(S.lab, chipId, slot.col, true, slot.band);
  const comp = placeChipOnSchematic(chipId);
  if (comp) chip.link = comp.id;
  markCustom();
  S.selChip = chip.id;
  recalc();
  renderAll();
  commit('add');
  setStatus(aviso || t('Integrado {name} añadido al esquemático y a la placa, en la columna {col}.',
    { name: chipDef(chipId).name, col: chip.col }), !!aviso);
  afterBoardEdit();
}

/* Soltar algo de la paleta sobre la placa. La vista dice dónde cae; la
   aplicación decide qué significa. Es el único camino para las dos
   vistas: si mañana hay una tercera, sólo tiene que saber decir
   `dropAt()`. */
function dropOnBoard(name, ev) {
  const item = S.drag;
  S.drag = null;
  if (!item) return;
  const view = name === '2d' ? view2d : view3d;
  const at = view && view.dropAt ? view.dropAt(ev.clientX, ev.clientY) : null;
  if (item.kind === 'chip') addLabChip(item.id, at);
  else if (item.kind === 'part') addPart(item.id);
  else if (item.kind === 'lib') placeLibOnSchematic(item.id);
}

/* Coloca el símbolo de un integrado en el plano, a la derecha de lo que
   ya hay. Devuelve el componente del circuito (o null). */
function placeChipOnSchematic(chipId) {
  if (lockedOut()) return;
  const meta = chipMeta(chipId);
  if (!meta) return null;
  const b = circuitBounds(S.circuit);
  let x = b.x + b.w + 70;
  let y = b.y;
  if (x > 2200) { x = 60; y = b.y + b.h + 100; }
  const comp = addChipComp(S.circuit, chipId, x, y);
  if (!comp) return null;
  S.custom = true;
  S.selComp = { kind: 'chip', id: comp.id };
  return comp;
}

/* Añadir un integrado desde el propio esquemático: el símbolo aparece en
   el plano y el integrado se monta en la placa. */
function addChipToSchematic(chipId) {
  if (lockedOut()) return;
  const comp = placeChipOnSchematic(chipId);
  if (!comp) return;
  recalc();
  renderAll();
  if (editor) editor.render();
  commit('add');
  setStatus(t('Integrado {name} dibujado en el esquemático y montado en la placa.',
    { name: chipMeta(chipId).name }));
}

/* Añadir una pieza de biblioteca desde el 2D/3D: se coloca en el plano
   (a la derecha de lo que ya hay) y el puente la monta en la placa. Así
   el gesto funciona igual en cualquiera de las cuatro vistas. */
function placeLibOnSchematic(key) {
  if (lockedOut()) return;
  if (!LIB_DEFS[key]) return;
  const b = circuitBounds(S.circuit);
  let x = b.x + b.w + 60;
  let y = b.y;
  if (x > 1600) { x = 60; y = b.y + b.h + 80; }
  const comp = addLib(S.circuit, key, x, y);
  if (!comp) return;
  S.custom = true;
  S.selComp = { kind: 'lib', id: comp.id };
  recalc();
  renderAll();
  if (editor) editor.render();
  commit('add');
  /* No todas las piezas de la biblioteca bajan a la placa: el túnel, la
     sonda, el «no conectar» y la constante son ayudas de dibujo del
     plano. Decir que se ha montado cuando no se ha montado es mentir. */
  const enPlaca = S.lab.comps.some(c => c.kind === 'module' && c.link === comp.id);
  setStatus(enPlaca
    ? t('Módulo {name} añadido al esquemático y a la placa.', { name: t(LIB_DEFS[key].label) })
    : t('{name} añadido al esquemático. Es una ayuda de dibujo: no se monta en la placa.', { name: t(LIB_DEFS[key].label) }));
}

/* Añadir una pieza: interruptor, pulsador, reloj, LED, VCC o GND. */
function addPart(kind) {
  if (lockedOut()) return;
  /* Banco de ocho. Son ocho piezas de verdad —cada una con su pata, su
     nombre y su cable—, no una pieza compuesta: así se cablean una a una
     como en el 097 y el guardado no necesita saber nada nuevo. Lo que
     ahorra es montar la tira de un contador de 4 bits de una vez. */
  if (kind === 'sw8') { addBank('sw', 8); return; }
  if (kind === 'led8') { addBank('led', 8); return; }
  markCustom();
  let comp = null;
  if (kind === 'sw') comp = addSwitch(S.lab);
  else if (kind === 'btn') comp = addButton(S.lab);
  else if (kind === 'clk') comp = addClock(S.lab);
  else if (kind === 'led') comp = addLed(S.lab);
  else if (kind === 'display') comp = addDisplay(S.lab);
  else if (kind === 'uno') comp = addMcu(S.lab, DEFAULT_SKETCH);
  else if (kind === 'vcc') comp = addVcc(S.lab);
  else if (kind === 'gnd') comp = addGnd(S.lab);
  if (!comp) return;
  recalc();
  renderAll();
  commit('add');
  const names = {
    sw: 'Interruptor', btn: 'Pulsador', clk: 'Reloj', led: 'LED',
    display: 'Visualizador de 7 segmentos', vcc: 'VCC', gnd: 'GND', uno: 'Arduino Uno'
  };
  setStatus(kind === 'uno'
    ? t('Arduino Uno añadido debajo de la protoboard. Escribe su sketch en la pestaña Arduino.')
    : t('{name} añadido.', { name: t(names[kind]) }));
  if (kind === 'uno' && ide) ide.select(comp.id);
  afterBoardEdit();
  return comp;
}

/* Banco de `n` piezas iguales en la tira. Un solo `commit` y un solo
   mensaje: deshacerlo devuelve la tira entera, no siete de las ocho. */
function addBank(kind, n) {
  markCustom();
  const make = kind === 'sw' ? addSwitch : addLed;
  for (let i = 0; i < n; i++) make(S.lab);
  recalc();
  renderAll();
  commit('add');
  setStatus(kind === 'sw'
    ? t('8 interruptores añadidos.')
    : t('8 LED añadidos.'));
  afterBoardEdit();
}

/* Mover un integrado de columnas (y, en el 3D, de banda). */
function moveChip(id, col, band) {
  if (lockedOut()) return;
  const comp = compById(S.lab, id);
  if (!comp) return;
  /* No se puede soltar un integrado encima de otro: sus patas caerían en los
     mismos agujeros y el montaje conectaría cosas que nadie ha cableado. */
  if (!chipFits(S.lab, id, col, Number.isFinite(band) ? band : (comp.band || 0))) {
    setStatus(t('Ahí no cabe: otro integrado ocupa esos huecos.'), true);
    renderViews();
    return;
  }
  comp.col = col;
  if (Number.isFinite(band)) comp.band = Math.max(0, Math.round(band));
  /* Si el montaje es la traducción, hay que recordar la columna para
     que el siguiente recálculo no devuelva el integrado a su sitio. */
  S.chipCols[id] = col;
  recalc();
  renderViews();
  renderSide();
  commit('move');
}

/* Pulsar un interruptor de variable (desde el panel o desde el 3D). */
function toggleInput(name) {
  const comp = compByName(S.lab, name);
  if (comp && comp.kind === 'switch') {
    comp.closed = !comp.closed;
    S.inputs[name] = comp.closed ? 1 : 0;
  } else {
    S.inputs[name] = S.inputs[name] ? 0 : 1;
    syncSwitches();
  }
  afterInput();
}

/* Pulsar una pieza del laboratorio (pulsador, reloj o interruptor). */
function togglePart(compId) {
  const comp = compById(S.lab, compId);
  if (!comp) return;
  if (comp.kind === 'switch') {
    comp.closed = !comp.closed;
    if (comp.name && S.inputs[comp.name] !== undefined) {
      S.inputs[comp.name] = comp.closed ? 1 : 0;
    }
  } else if (comp.kind === 'button') {
    comp.pressed = !comp.pressed;
  } else if (comp.kind === 'clock') {
    comp.value = comp.value ? 0 : 1;
  } else {
    return;
  }
  afterInput();
}

/* ---------- osciloscopio de señales digitales ----------
   La ventana se crea la primera vez que se pide y no antes: quien no la
   abre no paga ni un nodo. `readNet` es lo único que la ventana sabe del
   motor —de qué valor está una red ahora mismo—, y con eso dibuja. */
let scopeWin = null;

function ensureScope() {
  if (scopeWin) return scopeWin;
  scopeWin = createScope({
    onCsv(texto) {
      if (!texto) { setStatus(t('El osciloscopio no tiene muestras todavía.'), true); return; }
      downloadText(texto, 'osciloscopio-digital.csv', 'text/csv;charset=utf-8');
      setStatus(t('Trazas del osciloscopio descargadas.'));
    }
  });
  /* Asa de sólo lectura para las sondas, como `__bwlab` o `__bw3d`: la
     ventana vive en el DOM, pero sus canales y su caja no se pueden
     preguntar sin esto. */
  window.__bwscope = scopeWin;
  return scopeWin;
}

/* Un canal por red, con el nombre de la red por rótulo. Si la red ya
   está en la ventana no se duplica: se abre y se señala. */
function addScopeChannel(net, label) {
  if (!net) return null;
  const sc = ensureScope();
  const c = sc.addChannel({ net, label: label || net });
  sc.open();
  if (!c) { setStatus(t('El osciloscopio ya tiene {n} canales: quita uno para añadir otro.', { n: sc.channels().length }), true); return null; }
  setStatus(t('{name} añadido al osciloscopio.', { name: c.label }));
  return c;
}

/* Una muestra de cada canal, con los valores que acaba de resolver el
   motor. Se llama donde se llamaba `sampleScopes()`: la ventana enseña
   exactamente lo que el simulador acaba de dar, no una onda inventada. */
function sampleScopeWin() {
  if (!scopeWin || !scopeWin.isOpen() || !scopeWin.channels().length) return;
  const vals = S.values;
  scopeWin.sample(net => (vals && vals.get(net) ? 1 : 0));
}

/* La ventana abierta con los canales de un osciloscopio del plano: sus
   entradas son las redes que ya está mirando. Es lo que hace el botón
   «Abrir en el osciloscopio» del panel. */
function openScopeFor(comp) {
  if (!comp) return;
  const nets = buildNets(S.circuit);
  const n = Math.max(1, Math.min(8, comp.nIns || 4));
  const sc = ensureScope();
  for (let i = 0; i < n; i++) {
    const net = netAt(S.circuit, nets, comp, i);
    if (net) sc.addChannel({ net, label: t('Canal {n}', { n: i + 1 }) + ' · ' + net });
  }
  sc.open();
  setStatus(t('Osciloscopio abierto con los canales de esta pieza.'));
}

/* ---------- osciloscopio ----------
   La traza no la calcula el motor: la MIDE la aplicación en cada paso,
   leyendo las redes que llegan a los canales. Así el osciloscopio
   enseña exactamente lo que el simulador acaba de resolver, y no una
   onda inventada al lado. */
function sampleScopes() {
  /* La ventana flotante se muestrea SIEMPRE, tenga o no un osciloscopio
     del plano: sus canales son redes sueltas y no dependen de que haya
     una pieza mirándolas. Va antes del `return` de abajo a propósito. */
  sampleScopeWin();
  const c = S.circuit;
  if (!c) return;
  const scopes = c.comps.filter(x => x.kind === 'lib' && x.lib === 'oscilloscope');
  if (!scopes.length) return;
  const nets = buildNets(c);
  const values = evaluate(c, S.inputs, nets).values;
  for (const comp of scopes) {
    const tr = scopeSeries(comp);
    const n = Math.max(1, Math.min(8, comp.nIns || 4));
    for (let i = 0; i < n; i++) {
      const arr = tr[i] || (tr[i] = []);
      const net = netAt(c, nets, comp, i);
      arr.push(net ? (Number(values.get(net)) || 0) : 0);
      while (arr.length > SCOPE_SAMPLES) arr.shift();
    }
  }
}

function clearScopes() {
  for (const comp of S.circuit.comps) {
    if (comp.kind === 'lib' && comp.lib === 'oscilloscope' && comp.state) comp.state.tr = [];
  }
}

function afterInput() {
  recalc();
  /* Un pulsador o un interruptor puede ser la interrupción de un Arduino. */
  if (ide) ide.sense();
  sampleScopes();
  renderViews();
  renderSide();
  updateStatus();
}

/* Un paso de reloj: alterna todos los relojes y resuelve. Cada paso
   deja una foto en la pila de estados («Subir/Bajar un estado»). */
function stepLab() {
  tick(S.lab);
  afterInput();
  simPush();
}

/* Simulación continua: cada `ms` se avanza el tiempo del laboratorio y
   cada reloj conmuta según su propia frecuencia. El botón está en el 2D,
   en el 3D y en el esquemático; el del plano avanza el reloj del dibujo
   (`pulseClock`), que es lo que hace el «Simular» de Logisim. */
const runButtons = () => [$('btnRun'), $('btnRun3'), $('btnRunSch')].filter(Boolean);

const SPEEDS = [1200, 600, 300, 150, 60];
let runMs = 600;

function startRun(ms) {
  if (S.running) { stopRun(); return; }
  runMs = Number(ms) || runMs || 600;
  S.running = true;
  S.runTimer = setInterval(() => {
    if (S.view === 'sch') {
      /* Con el reloj apagado («Reloj activo» sin marcar) se sigue
         repintando, pero los relojes no conmutan. */
      if (!S.tickOff) pulseClock(S.circuit, S.inputs);
      sampleScopes();
      renderAll();
    } else {
      if (!S.tickOff) tickClocks(S.lab, runMs);
      afterInput();
    }
  }, runMs);
  for (const btn of runButtons()) {
    btn.classList.add('on');
    btn.setAttribute('aria-pressed', 'true');
  }
  setStatus(t('Simulando. Pulsa otra vez para parar.'));
}

function stopRun() {
  if (S.runTimer) clearInterval(S.runTimer);
  S.runTimer = null;
  S.running = false;
  for (const btn of runButtons()) {
    btn.classList.remove('on');
    btn.setAttribute('aria-pressed', 'false');
  }
}

/* Punto de paso del cable que se está tendiendo: el agujero pulsado se
   guarda como pliegue y el cable sigue. Es el gesto del `WiringTool` de
   CRUMB, donde cada clic añade un punto a `wirePoints` en vez de cerrar
   el cable.

   Se guarda en coordenadas de PLACA y no como agujero: el pliegue es un
   doblez del hilo, no una conexión. El cable pasa por encima del agujero
   y sólo une sus dos extremos, igual que en una protoboard de verdad. */
function addWireVia(hole) {
  if (lockedOut()) return;
  if (!S.pendingPin || !hole) return;
  const p = hole.rail
    ? railXY(hole.rail, hole.row === '+' ? '+' : '−', hole.col, hole.band || 0)
    : holeXY(hole.col, hole.row, hole.band || 0);
  /* Se guarda el agujero además de la coordenada: el pliegue es un doblez
     Y una conexión. Un puente que pasa por un agujero está enchufado en
     él, así que une su tira; sin el agujero sería un simple adorno. */
  S.wireVia.push({
    x: p.x, y: p.y,
    col: hole.col, row: hole.row, band: hole.band || 0,
    ...(hole.rail ? { rail: hole.rail } : {})
  });
  if (view2d) view2d.setCableVia(S.wireVia);
  if (view3d) view3d.setCableVia(S.wireVia);
  setStatus(t('Pliegue {n} puesto. Sigue cableando o cierra en una pata.', { n: S.wireVia.length }));
}

/* Cablear: primer extremo, pliegues opcionales y segundo extremo. */
function pickPin(pin) {
  if (lockedOut()) return;
  if (!pin || !pin.comp) return;
  const a = S.pendingPin;

  if (!a) {
    S.pendingPin = { comp: pin.comp, pin: pin.pin };
    S.wireVia = [];
    /* El modo cable del 2D es lo que hace que los agujeros se puedan
       pulsar: sin él, `.d2-hole` tiene `pointer-events:none` y no hay
       forma de doblar el cable. */
    if (view2d) {
      view2d.setCableMode(true);
      view2d.setCableFrom(S.pendingPin);
      view2d.setCableVia([]);
    }
    /* El 3D necesita el mismo primer extremo para dibujar su cable de
       goma hasta el agujero que hay debajo del puntero. */
    if (view3d) {
      view3d.setCableFrom(S.pendingPin);
      view3d.setCableVia([]);
    }
    /* Repintar aquí es lo que enciende la red del primer extremo: el
       resaltado sale de `pendingPin`, y sin este `renderViews` no se
       vería hasta el siguiente cambio. */
    renderViews();
    setStatus(t('Primer extremo elegido. Pulsa otra pata; un agujero dobla el cable y un doble clic lo termina ahí.'));
    return;
  }

  if (a.comp === pin.comp && a.pin === pin.pin) { renderViews(); return; }
  closeCable(pin);
}

/* Cerrar el cable en `b`, que puede ser una pata o un agujero libre. Lo
   usan las dos formas de terminar: pulsar una pata y hacer doble clic en
   un agujero. */
function closeCable(b) {
  const a = S.pendingPin;
  const via = S.wireVia.slice();
  S.pendingPin = null;
  S.wireVia = [];
  if (view2d) { view2d.clearCable(); view2d.setCableMode(false); }
  if (view3d) { view3d.setCableFrom(null); view3d.setCableVia([]); }
  if (!a) { renderViews(); return; }

  const w = addWire(S.lab, a, b, via);
  if (!w) {
    setStatus(t('Ese cable ya existe.'), true);
    renderViews();
    return;
  }
  markCustom();
  /* Al esquemático sólo vuelve lo que va de pata a pata: un cable que
     termina en un agujero no tiene pata al otro lado que dibujar. */
  const dosPatas = b.comp != null && a.comp != null;
  const alPlano = dosPatas ? pushWireToCircuit(a, b) : false;
  recalc();
  if (alPlano && syncTableFromCircuit()) recalc();
  renderAll();
  commit('wire');
  if (!dosPatas) {
    setStatus(t('Cable empalmado en un agujero libre: queda unido a su tira.'));
  } else {
    setStatus(alPlano
      ? t('Cable añadido al esquemático y a la tabla.')
      : t('Cable añadido a la placa. Esa pata no tiene equivalente en el esquemático, así que el plano no cambia.'));
  }
  /* Con «La placa manda», además de empujar el cable se rehace el plano
     entero desde la placa: así el esquemático es SIEMPRE lo que hay montado. */
  afterBoardEdit();
}

/* Doble clic en un agujero: el cable termina AHÍ en vez de doblar. Es el
   empalme: la punta queda enchufada en la tira de ese agujero, que es lo
   que hace un jumper cuando se mete en un hueco libre. */
function finishWireAtHole(hole) {
  if (lockedOut() || !S.pendingPin || !hole) return;
  const end = hole.rail
    ? { rail: hole.rail, row: hole.row === '+' ? '+' : '\u2212', col: hole.col, band: hole.band || 0 }
    : { col: hole.col, row: hole.row, band: hole.band || 0 };
  /* El doble clic ya ha dejado un pliegue en ese agujero (el primer clic
     lo puso): se quita, que si no el cable acaba con un codo de más. */
  S.wireVia = S.wireVia.filter(v =>
    !(v.col === end.col && v.row === end.row && (v.band || 0) === (end.band || 0)));
  closeCable(end);
}

function selectWire(id) {
  S.selWire = id;
  S.selBus = null;
  S.selChip = null;
  renderSide();
  renderViews();
}

/* Un bus se elige entero: no es un cable, es el grupo. */
function selectBus(id) {
  S.selBus = id;
  S.selWire = null;
  S.selChip = null;
  renderSide();
  renderViews();
}

/* «Agrupar en bus»: coge la racha de cables paralelos del cable elegido
   —los que van entre los mismos dos sitios con el mismo desplazamiento
   de pata— y los dibuja como una sola línea con derivaciones. No toca
   ninguna red: el bus es cómo se ve el cable plano, no otra conexión. */
function groupSelectedWire() {
  if (lockedOut()) return;
  if (!S.selWire) return;
  const run = busRun(S.lab, S.selWire);
  if (run.length < 2) {
    setStatus(t('Para hacer un bus hacen falta al menos dos cables en paralelo entre los mismos dos puntos.'), true);
    return;
  }
  const bus = addBus(S.lab, run.map(w => w.id));
  if (!bus) {
    setStatus(t('Esos cables no se pueden agrupar: alguno ya va en otro bus.'), true);
    return;
  }
  S.selBus = bus.id;
  S.selWire = null;
  markCustom();
  /* `recalc` es lo que vuelve a pasar el laboratorio a las vistas (y lo
     que lo guarda). Sin él, el bus existiría en el modelo y no en la
     pantalla: el fallo más tonto y más difícil de ver de todos. */
  recalc();
  renderAll();
  commit('bus');
  setStatus(t('{n} cables agrupados en un bus. Supr lo borra; «Deshacer bus» deja los cables sueltos.', { n: run.length }));
}

function ungroupSelectedBus(id = null) {
  if (lockedOut()) return;
  const busId = id || S.selBus || (S.selWire ? (busOfWire(S.lab, S.selWire) || {}).id : null);
  if (!busId) return;
  if (!ungroupBus(S.lab, busId)) return;
  S.selBus = null;
  markCustom();
  recalc();
  renderAll();
  commit('bus');
  setStatus(t('Bus deshecho: los cables vuelven a ir sueltos.'));
}

/* ---------- menú contextual de la placa ----------
   Lo que en CRUMB se hace con el botón derecho: girar, duplicar, borrar,
   agrupar. Se crea una sola vez y se rellena por uso; las acciones viven
   en el elemento (`_items`) y no en el cierre del `click`, para no ir
   acumulando oyentes cada vez que se abre. */
let ctxMenu = null;
function ctxClose() {
  if (!ctxMenu) return;
  ctxMenu.hidden = true;
  ctxMenu.innerHTML = '';
  ctxMenu._items = [];
}
function ctxOpen(ev, items) {
  const list = items.filter(Boolean);
  if (!list.length) { ctxClose(); return; }
  if (!ctxMenu) {
    ctxMenu = document.createElement('div');
    ctxMenu.className = 'ctx-menu';
    ctxMenu.hidden = true;
    ctxMenu.setAttribute('role', 'menu');
    document.body.appendChild(ctxMenu);
    /* Se cierra al pulsar fuera (en captura, para que el clic no llegue
       además al lienzo y seleccione otra cosa) y con Escape. */
    document.addEventListener('pointerdown', e => {
      if (!ctxMenu.hidden && !ctxMenu.contains(e.target)) ctxClose();
    }, true);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !ctxMenu.hidden) { e.stopPropagation(); ctxClose(); }
    }, true);
    window.addEventListener('blur', ctxClose);
    ctxMenu.addEventListener('click', e => {
      const b = e.target.closest('[data-ctx]');
      if (!b) return;
      const item = (ctxMenu._items || [])[Number(b.getAttribute('data-ctx'))];
      ctxClose();
      if (item && item.run) item.run();
    });
  }
  ctxMenu._items = list;
  ctxMenu.innerHTML = list.map((it, i) => it.sep
    ? '<div class="ctx-sep"></div>'
    : `<button class="ctx-item${it.danger ? ' danger' : ''}" type="button" role="menuitem" data-ctx="${i}">` +
      `${escapeHtml(it.label)}</button>`).join('');
  ctxMenu.hidden = false;
  ctxMenu.style.left = '0px';
  ctxMenu.style.top = '0px';
  const r = ctxMenu.getBoundingClientRect();
  ctxMenu.style.left = Math.max(4, Math.min(ev.clientX, window.innerWidth - r.width - 8)) + 'px';
  ctxMenu.style.top = Math.max(4, Math.min(ev.clientY, window.innerHeight - r.height - 8)) + 'px';
}

/* Quitar una pieza de la placa (interruptor, LED, display…). Si venía del
   plano, se va de los dos sitios: dejarla en el esquemático sería un
   fantasma que vuelve a montarse en el siguiente recálculo. */
function deletePart(id) {
  if (lockedOut()) return;
  const comp = compById(S.lab, id);
  if (!comp) return;
  if (comp.link) removeCircuitComp(S.circuit, comp.link);
  removeComp(S.lab, id);
  markCustom();
  recalc();
  afterBoardEdit();
  renderAll();
  commit('delete');
  setStatus(t('Pieza quitada de la placa.'));
}

/* Qué se puede hacer con lo que se ha pulsado con el botón derecho. La
   vista sólo dice QUÉ y DÓNDE; la lista de acciones se arma aquí. */
function showBoardContext(hit) {
  if (!hit || lockedOut()) return;
  const ev = { clientX: hit.clientX, clientY: hit.clientY };
  if (hit.kind === 'chip') {
    if (!compById(S.lab, hit.id)) return;
    ctxOpen(ev, [
      { label: t('Girar 180°'), run: () => rotateChip(hit.id) },
      { label: t('Duplicar'), run: () => duplicateChip(hit.id) },
      { sep: true },
      { label: t('Seleccionar'), run: () => { S.selChip = hit.id; S.selWire = null; S.selBus = null; renderSide(); renderViews(); } },
      { label: t('Borrar'), danger: true, run: () => { S.selChip = hit.id; S.selWire = null; S.selBus = null; deleteSelection(); } }
    ]);
    return;
  }
  if (hit.kind === 'wire') {
    if (!S.lab.wires.some(w => w.id === hit.id)) return;
    const bus = busOfWire(S.lab, hit.id);
    const run = busRun(S.lab, hit.id);
    /* El canal del osciloscopio es la RED del cable, no el cable: dos
       cables de la misma red son el mismo nodo y dibujarlos dos veces
       sería engañar con dos ondas iguales. */
    const bw = S.board ? S.board.wires.find(x => x.id === hit.id) : null;
    ctxOpen(ev, [
      bus
        ? { label: t('Deshacer bus'), run: () => ungroupSelectedBus(bus.id) }
        : run.length > 1
          ? { label: t('Agrupar {n} cables en bus', { n: run.length }), run: () => { selectWire(hit.id); groupSelectedWire(); } }
          : null,
      { label: t('Añadir al osciloscopio'), run: () => addScopeChannel(bw && bw.net, bw && bw.net) },
      { sep: true },
      { label: t('Borrar cable'), danger: true, run: () => { selectWire(hit.id); deleteSelection(); } }
    ]);
    return;
  }
  if (hit.kind === 'bus') {
    if (!(S.lab.buses || []).some(b => b.id === hit.id)) return;
    ctxOpen(ev, [
      { label: t('Deshacer bus'), run: () => ungroupSelectedBus(hit.id) },
      { label: t('Borrar bus'), danger: true, run: () => { S.selBus = hit.id; S.selWire = null; S.selChip = null; deleteSelection(); } }
    ]);
    return;
  }
  if (hit.kind === 'part') {
    const comp = compById(S.lab, hit.id);
    if (!comp) return;
    const conmuta = comp.kind === 'switch' || comp.kind === 'button' || comp.kind === 'clock';
    ctxOpen(ev, [
      conmuta ? { label: t('Cambiar valor'), run: () => togglePart(hit.id) } : null,
      { label: t('Borrar'), danger: true, run: () => deletePart(hit.id) }
    ]);
  }
}

/* Supr: quitar lo seleccionado (un cable o un integrado). */
function deleteSelection() {
  if (lockedOut()) return;
  let alPlano = false;
  if (S.selBus) {
    /* Supr sobre un bus se lo lleva entero, cables incluidos: es lo que
       espera quien dibujó un cable plano y quiere quitarlo de una vez. */
    const bus = (S.lab.buses || []).find(b => b.id === S.selBus);
    if (bus) {
      for (const id of [...bus.wires]) {
        const w = S.lab.wires.find(x => x.id === id);
        if (w && pullWireFromCircuit(w.a, w.b)) alPlano = true;
      }
      removeBus(S.lab, S.selBus);
    }
    S.selBus = null;
  } else if (S.selWire) {
    const w = S.lab.wires.find(x => x.id === S.selWire);
    if (w) alPlano = pullWireFromCircuit(w.a, w.b);
    removeWire(S.lab, S.selWire);
    S.selWire = null;
  } else if (S.selChip) {
    /* Si el integrado estaba dibujado en el plano, se va de los dos
       sitios: dejarlo en el esquemático sería un fantasma que vuelve a
       montarse en la placa en el siguiente recálculo. */
    const comp = compById(S.lab, S.selChip);
    if (comp && comp.link) removeCircuitComp(S.circuit, comp.link);
    removeComp(S.lab, S.selChip);
    S.selChip = null;
  } else {
    return false;
  }
  markCustom();
  recalc();
  afterBoardEdit();
  if (alPlano && syncTableFromCircuit()) recalc();
  renderAll();
  commit('delete');
  return true;
}

/* Descartar lo montado a mano y volver a la traducción del circuito. */
function resetLab() {
  if (lockedOut()) return;
  S.labCustom = false;
  S.chipCols = {};
  S.selChip = null;
  S.selWire = null;
  S.selBus = null;
  S.pendingPin = null;
  stopRun();
  recalc();
  renderAll();
  commit('reset');
  setStatus(t('El montaje vuelve a ser la traducción del circuito.'));
}

/* ============================================================
   7 · Guardar y abrir un archivo
   ------------------------------------------------------------
   El 097 tenía «Almacenar en…» y «Recuperar…» en el menú Circuitos.
   Aquí el circuito entero cabe en un JSON —la tabla, el montaje y el
   estado de las piezas—, así que se descarga y se vuelve a abrir sin
   servidor de por medio. La clave de localStorage sigue siendo el
   guardado automático; esto es el guardado con nombre y apellidos.
   ============================================================ */
const FILE_APP = 'breadwire';
const FILE_KIND = 'digital';
const FILE_VERSION = 1;

function digitalSnapshot() {
  return {
    app: FILE_APP, kind: FILE_KIND, v: FILE_VERSION,
    pinmap: PINMAP_VERSION,
    savedAt: new Date().toISOString(),
    table: {
      nVars: S.nVars, nOuts: S.nOuts, impl: S.impl,
      cells: S.cells.map(r => r.slice()),
      exprs: S.exprs.slice()
    },
    circuit: {
      custom: !!S.custom,
      seq: S.circuit.seq || 0,
      comps: S.circuit.comps.map(c => JSON.parse(JSON.stringify(c))),
      wires: S.circuit.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b } }))
    },
    lab: {
      custom: !!S.labCustom,
      /* Sin los campos privados (`_mcu`, `_def`…): el micro en marcha de
         un Arduino no es parte del montaje y no puede viajar al archivo. */
      comps: S.lab.comps.map(c => JSON.parse(JSON.stringify(plainComp(c)))),
      wires: S.lab.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b }, via: (w.via || []).map(p => ({ x: p.x, y: p.y })) })),
      counters: { ...S.lab.counters },
      seq: S.lab.seq
    },
    /* Los subcircuitos viajan con el archivo: si no, un circuito que
       usa uno abriría con la caja vacía. */
    subs: JSON.parse(JSON.stringify(S.subs || {}))
  };
}

function saveToFile(name) {
  const base = String(name || 'circuito-digital').trim() || 'circuito-digital';
  const file = /\.json$/i.test(base) ? base : base + '.json';
  try {
    const snap = digitalSnapshot();
    const blob = new Blob([JSON.stringify(snap, null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    /* El archivo recién guardado encabeza «Abrir reciente»: se guarda la
       copia entera, así que se puede reabrir sin buscarla en el disco. */
    rememberRecent(file, snap);
    setStatus(t('Circuito guardado en {file}.', { file }));
  } catch (err) {
    setStatus(t('No se pudo guardar el archivo: {msg}', { msg: err.message }), true);
  }
}

/* Exportar el proyecto: un solo archivo con TODAS las hojas, que es lo
   que hace «Archivo → Exportar proyecto» en Logisim (allí un .jar con
   todos los circuitos; aquí un JSON, que es lo que el navegador puede
   leer y volver a abrir). Al abrirlo se recuperan las hojas, cuál era la
   principal y cuál estaba abierta. */
function projectSnapshot() {
  const sheets = {};
  for (const [name, s] of Object.entries(S.sheets || {})) {
    if (s && s.circuit) sheets[name] = JSON.parse(JSON.stringify(s.circuit));
  }
  return {
    ...digitalSnapshot(),
    project: true,
    main: S.mainSheet,
    open: S.sheetName,
    order: sheetNames(),
    sheets
  };
}

/* El proyecto de esta página tal como está AHORA. `localStorage` no
   sirve para eso: mientras el montaje y el circuito son la traducción
   automática de la tabla, `saveLab()`/`saveCircuit()` borran sus claves
   y el proyecto entero vive en memoria. Lo usa `collectProject()` (el
   engranaje y la capa de cuenta) para no exportar un archivo vacío. */
registerProjectSnapshot('digital', projectSnapshot);

function exportProjectFile(name) {
  const base = String(name || 'proyecto-digital').trim() || 'proyecto-digital';
  const file = /\.json$/i.test(base) ? base : base + '.json';
  try {
    const snap = projectSnapshot();
    const blob = new Blob([JSON.stringify(snap, null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    rememberRecent(file, snap);
    setStatus(t('Proyecto exportado en {file}: {n} hojas.', {
      file, n: Object.keys(snap.sheets).length + 1
    }));
  } catch (err) {
    setStatus(t('No se pudo exportar el proyecto: {msg}', { msg: err.message }), true);
  }
}

/* ---------- VHDL del circuito abierto ----------
   Lo que en Logisim es «Generar ficheros de simulación VHDL»: un `.vhd`
   con la entidad y la arquitectura del plano, para llevarlo a Vivado o a
   Quartus. Se traduce lo que se puede traducir y se dice lo que no: un
   fichero que parece completo y no lo es cuesta una tarde en el
   sintetizador, y el error no señala al culpable. */
function exportVhdl() {
  try {
    const hoja = S.sheetName || 'circuito';
    const r = toVhdl(S.circuit, { entity: hoja, sheet: hoja });
    const file = vhdlFileName(hoja);
    downloadText(r.text, file, 'text/x-vhdl;charset=utf-8');
    if (r.skipped.length) {
      setStatus(t('VHDL exportado en {file}: {n} piezas traducidas, {m} sin traducir ({lista}).', {
        file, n: r.translated, m: r.skipped.length, lista: r.skipped.join(', ')
      }), true);
    } else {
      setStatus(t('VHDL exportado en {file}: {n} piezas traducidas, ninguna fuera.', {
        file, n: r.translated
      }));
    }
    return r;
  } catch (err) {
    setStatus(t('No se pudo generar el VHDL: {msg}', { msg: err.message }), true);
    return null;
  }
}

/* Vuelca un archivo leído sobre el estado. Devuelve false si no es un
   circuito de breadwire, en vez de dejar el editor a medias. */
function applySnapshot(data) {
  if (!data || data.app !== FILE_APP || data.kind !== FILE_KIND) return false;
  /* Un archivo guardado antes del patillaje del datasheet: sus cables a
     integrados se pasan a las patas nuevas (por nombre de pata). */
  if (data.pinmap !== PINMAP_VERSION) {
    data = JSON.parse(JSON.stringify(data));
    if (data.lab) noteMigration(migrateLabData(data.lab, PIN_MIGRATION));
    if (data.circuit) noteMigration(migrateCircuitData(data.circuit, PIN_MIGRATION));
    for (const c of Object.values(data.sheets || {})) noteMigration(migrateCircuitData(c, PIN_MIGRATION));
    for (const sub of Object.values(data.subs || {})) if (sub && sub.circuit) noteMigration(migrateCircuitData(sub.circuit, PIN_MIGRATION));
    announceMigration();
  }
  const tb = data.table || {};
  const nVars = Number(tb.nVars);
  const nOuts = Number(tb.nOuts);
  if (!(nVars >= 2 && nVars <= MAX_VARS) || !(nOuts >= 1 && nOuts <= MAX_OUTS)) return false;

  S.nVars = nVars;
  S.nOuts = nOuts;
  S.subs = (data.subs && typeof data.subs === 'object') ? JSON.parse(JSON.stringify(data.subs)) : {};
  saveSubs();

  /* Un proyecto exportado trae TODAS las hojas. Se restauran antes de
     abrir la que estaba abierta, que pasa a ser el circuito actual: así
     el archivo de proyecto y el de una hoja suelta son el mismo formato y
     «Abrir» sirve para los dos. */
  let circ = data.circuit;
  if (data.sheets && typeof data.sheets === 'object') {
    const sheets = {};
    for (const [n, c] of Object.entries(data.sheets)) {
      if (c && Array.isArray(c.comps)) sheets[n] = { name: n, circuit: c };
    }
    S.sheets = sheets;
    S.mainSheet = typeof data.main === 'string' ? data.main : 'main';
    S.sheetOrder = Array.isArray(data.order) ? data.order.filter(n => typeof n === 'string') : [];
    S.sheetName = typeof data.open === 'string' ? data.open : S.mainSheet;
    const open = S.sheets[S.sheetName];
    if (open) {
      delete S.sheets[S.sheetName];
      circ = { custom: true, ...open.circuit };
    }
    saveSheets();
  }

  S.cells = makeCells(nVars, nOuts);
  if (Array.isArray(tb.cells)) {
    const rows = Math.min(S.cells.length, tb.cells.length);
    for (let i = 0; i < rows; i++) {
      for (let o = 0; o < nOuts; o++) S.cells[i][o] = tb.cells[i][o] ? 1 : 0;
    }
  }
  S.exprs = new Array(nOuts).fill('');
  if (Array.isArray(tb.exprs)) {
    for (let o = 0; o < nOuts && o < tb.exprs.length; o++) S.exprs[o] = String(tb.exprs[o] || '');
  }
  S.impl = IMPLS.includes(tb.impl) ? tb.impl : 'sop';
  S.inputs = blankInputs();
  S.chipCols = {};
  S.selComp = null;
  S.selChip = null;
  S.selWire = null;
  S.selBus = null;
  S.pendingPin = null;
  stopRun();

  el.varSel.value = String(S.nVars);
  el.outSel.value = String(S.nOuts);
  $('implSel').value = S.impl;
  if (!(circ && circ.custom && applyCircuitData(circ))) {
    const notes = [];
    S.circuit = fromTable(S.cells, S.nVars, S.nOuts, S.impl, notes);
    S.approx = notes;
    S.custom = false;
  }

  const lab = data.lab || {};
  const comps = Array.isArray(lab.comps)
    ? lab.comps.filter(c => c && (c.kind || chipDef(c.type)))
    : [];
  if (lab.custom && comps.length) {
    /* Abrir otro montaje para los Arduino que estuvieran corriendo: su
       sketch es el del montaje que se cierra. */
    if (ide) ide.stopAll();
    const fresh = createLab();
    fresh.comps = comps.map(c => {
      const def = chipDef(c.type);
      return { ...plainComp(c), state: c.state || (def && def.init ? def.init() : null) };
    });
    fresh.wires = (lab.wires || []).filter(w => w && w.a && w.b);
    fresh.counters = lab.counters || {};
    fresh.seq = lab.seq || 0;
    /* Los contadores van por delante de los ids ya usados, o el
       siguiente integrado saldría como U1 otra vez. */
    for (const c of fresh.comps) {
      const m = /^([A-Za-z]+)(\d+)$/.exec(String(c.id || ''));
      if (m) fresh.counters[m[1]] = Math.max(fresh.counters[m[1]] || 0, Number(m[2]));
    }
    fresh.tickHz = S.tickHz || 1;
    S.lab = fresh;
    S.labCustom = true;
    for (const c of S.lab.comps) {
      if (c.kind === 'switch' && c.name) S.inputs[c.name] = c.closed ? 1 : 0;
    }
    recalc();
  } else {
    S.labCustom = false;
    recalc();
  }

  renderAll();
  if (editor) { editor.render(); editor.fit(); }
  return true;
}

/* ============================================================
   7 bis · Deshacer y rehacer
   ------------------------------------------------------------
   Cada paso guarda una foto de lo que había antes. La foto es la misma
   que la del archivo guardado (`digitalSnapshot`), pero sin la fecha:
   tabla, circuito, montaje y subcircuitos. Lo que no viaja es lo que no
   es estado del usuario —la selección, los valores resueltos, el
   temporizador—, que se recalcula al restaurar.
   ============================================================ */
const clone = o => JSON.parse(JSON.stringify(o));

/* Los módulos guardan cachés de dibujo (`_def`, `_pins`) que no son
   estado: se quedan fuera de la foto. */
function labForHistory(lab) {
  return {
    comps: lab.comps.map(c => {
      const o = {};
      for (const k of Object.keys(c)) if (k.charAt(0) !== '_') o[k] = clone(c[k]);
      return o;
    }),
    wires: lab.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b }, via: (w.via || []).map(p => ({ x: p.x, y: p.y })) })),
    /* Los buses también son un paso del historial: sin ellos, deshacer
       cualquier cosa devolvía los cables pero deshacía el grupo. */
    buses: (lab.buses || []).map(b => ({ id: b.id, wires: [...b.wires] })),
    counters: { ...lab.counters },
    seq: lab.seq
  };
}

function histCapture() {
  const data = {
    nVars: S.nVars,
    nOuts: S.nOuts,
    impl: S.impl,
    cells: S.cells.map(r => r.slice()),
    exprs: S.exprs.slice(),
    custom: !!S.custom,
    labCustom: !!S.labCustom,
    chipCols: { ...S.chipCols },
    circuit: {
      seq: S.circuit.seq || 0,
      comps: clone(S.circuit.comps),
      wires: S.circuit.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b } }))
    },
    lab: labForHistory(S.lab),
    subs: clone(S.subs),
    /* Las hojas también: cambiar de hoja es un paso más del historial, y
       deshacerlo tiene que devolver el circuito Y la hoja en la que se
       estaba (si no, el circuito volvería a la hoja equivocada). */
    sheets: clone(S.sheets),
    sheetName: S.sheetName,
    mainSheet: S.mainSheet,
    /* El orden manual de las hojas viaja con ellas: deshacer «subir la
       hoja» tiene que devolver la lista como estaba. */
    sheetOrder: (S.sheetOrder || []).slice()
  };
  /* La firma es el propio JSON: comparar cadenas es más barato y más
     fiable que comparar objeto a objeto. */
  return { sig: JSON.stringify(data), data };
}

function histApply(data) {
  S.nVars = data.nVars;
  S.nOuts = data.nOuts;
  S.impl = data.impl;
  S.cells = data.cells.map(r => r.slice());
  S.exprs = data.exprs.slice();
  S.custom = !!data.custom;
  S.labCustom = !!data.labCustom;
  S.chipCols = { ...data.chipCols };
  S.subs = clone(data.subs || {});
  S.sheets = clone(data.sheets || {});
  S.sheetName = data.sheetName || 'main';
  S.mainSheet = data.mainSheet || 'main';
  S.sheetOrder = Array.isArray(data.sheetOrder) ? data.sheetOrder.slice() : [];
  S.circuit = {
    comps: clone(data.circuit.comps),
    wires: data.circuit.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b } })),
    seq: Number(data.circuit.seq) || 0
  };

  const lab = createLab();
  lab.comps = data.lab.comps.map(c => {
    const def = chipDef(c.type);
    return { ...clone(c), state: c.state ? clone(c.state) : (def && def.init ? def.init() : null) };
  });
  lab.wires = data.lab.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b }, via: (w.via || []).map(p => ({ x: p.x, y: p.y })) }));
  /* Un bus del historial cuyos cables ya no estén se descarta: es la
     misma regla que al cargar del disco. */
  const histWireIds = new Set(lab.wires.map(w => w.id));
  lab.buses = ((data.lab && data.lab.buses) || [])
    .map(b => ({ id: b.id, wires: (b.wires || []).filter(id => histWireIds.has(id)) }))
    .filter(b => b.wires.length >= 2);
  lab.counters = { ...data.lab.counters };
  lab.seq = data.lab.seq || 0;
  for (const c of lab.comps) {
    const m = /^([A-Za-z]+)(\d+)$/.exec(String(c.id || ''));
    if (m) lab.counters[m[1]] = Math.max(lab.counters[m[1]] || 0, Number(m[2]));
  }
  lab.tickHz = S.tickHz || 1;
  S.lab = lab;
  S.inputs = blankInputs();
  for (const c of lab.comps) {
    if (c.kind === 'switch' && c.name) S.inputs[c.name] = c.closed ? 1 : 0;
  }

  S.selComp = null;
  S.selChip = null;
  S.selWire = null;
  S.selBus = null;
  S.pendingPin = null;
  stopRun();
  recalc();
  renderAll();
  if (editor) { editor.render(); }
  if (el.varSel) el.varSel.value = String(S.nVars);
  if (el.outSel) el.outSel.value = String(S.nOuts);
  const impl = $('implSel');
  if (impl) impl.value = S.impl;
  updateHistButtons();
}

const history = createHistory({ capture: histCapture, apply: histApply });

/* Apunta el estado actual. `label` funde los gestos seguidos de la
   misma clase (arrastrar un integrado no deja treinta pasos). */
function commit(label) {
  history.commit(label);
  updateHistButtons();
}

function updateHistButtons() {
  const u = $('btnUndo');
  const r = $('btnRedo');
  if (u) u.disabled = !history.canUndo();
  if (r) r.disabled = !history.canRedo();
}

/* El rótulo del widget de zoom. Lo llama el editor cada vez que cambia
   la escala (rueda, lupas, encuadre, zoom por zona), así que el número
   nunca se queda atrás. */
function setZoomLabel(k) {
  const lbl = $('zoomLevel');
  if (lbl) lbl.textContent = Math.round((Number(k) || 1) * 100) + '%';
}

/* El botón del zoom por zona y el cursor del lienzo tienen que seguir al
   modo real: el editor lo apaga solo al cerrar el recuadro o con Escape,
   así que no basta con encenderlo al pulsar. */
function syncZoneUi(on) {
  const btn = $('zoomArea');
  if (btn) btn.classList.toggle('on', !!on);
  const view = $('view-sch');
  if (view) view.classList.toggle('zooming', !!on);
}

/* ============================================================
   7 ter · Fijar el circuito (el candado del traductor)
   ------------------------------------------------------------
   Con el candado puesto no se dibuja, ni se cablea, ni se edita la
   tabla: sólo se simula. Es lo que hace falta para enseñar un montaje
   en clase sin que se desmonte de un clic. El estado vive en
   `localStorage` para que recargar la página no lo suelte.
   ============================================================ */
const LOCK_KEY = 'wireboard.digital.lock.v1';

function readLock() {
  try { return localStorage.getItem(LOCK_KEY) === '1'; } catch (_) { return false; }
}

function saveLock() {
  try {
    if (S.locked) localStorage.setItem(LOCK_KEY, '1');
    else localStorage.removeItem(LOCK_KEY);
  } catch (_) { /* sin sitio */ }
}

/* Devuelve `true` —y avisa— cuando hay que parar porque está fijado.
   Se llama al principio de cada acción que cambia el circuito. */
function lockedOut() {
  if (!S.locked) return false;
  setStatus(t('El circuito está fijado. Pulsa «Fijar» para poder editarlo.'), true);
  return true;
}

function setLocked(on, announce) {
  S.locked = !!on;
  saveLock();
  if (editor) editor.setReadOnly(S.locked);
  const btn = $('btnLock');
  if (btn) {
    btn.setAttribute('aria-pressed', S.locked ? 'true' : 'false');
    btn.classList.toggle('on', S.locked);
    const txt = btn.querySelector('.lock-txt');
    if (txt) txt.textContent = S.locked ? t('Fijado') : t('Fijar');
  }
  $('digBody').classList.toggle('locked', S.locked);
  /* Un cable a medias no puede sobrevivir al candado: se quedaría
     colgado esperando el segundo extremo para siempre. */
  if (S.locked) {
    S.pendingPin = null;
    if (view2d) view2d.clearCable();
    if (editor) editor.cancelArm();
    renderViews();
  }
  if (announce) setStatus(t(S.locked
    ? 'Circuito fijado: se puede simular, pero no editar.'
    : 'Circuito desbloqueado.'));
}

function undoStep() {
  if (!history.undo()) { setStatus(t('No hay nada que deshacer.')); return; }
  updateHistButtons();
  setStatus(t('Deshecho.'));
}

function redoStep() {
  if (!history.redo()) { setStatus(t('No hay nada que rehacer.')); return; }
  updateHistButtons();
  setStatus(t('Rehecho.'));
}

function openFromFile(file) {
  if (lockedOut()) return;
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    let data = null;
    try { data = JSON.parse(String(reader.result || 'null')); } catch (_) { data = null; }
    if (!applySnapshot(data)) {
      setStatus(t('Ese archivo no es un circuito de breadwire.'), true);
      return;
    }
    /* Abrir un archivo es un paso del historial, como cualquier otro
       cambio: si no, lo que había antes se perdía sin vuelta atrás. */
    commit('circ');
    rememberRecent(file.name, data);
    setStatus(t('Circuito abierto: {n} integrados y {c} cables.',
      { n: S.lab.comps.length, c: S.lab.wires.length }));
  };
  reader.onerror = () => setStatus(t('No se pudo leer el archivo.'), true);
  reader.readAsText(file);
}

/* ============================================================
   7 ter · Girar, duplicar, subcircuitos y exportar
   ============================================================ */

/* Girar 180° el integrado. En una protoboard de verdad un DIP no se
   puede girar 90°: sus dos filas de patas tienen que caer a un lado y
   otro del canal, o la tira las une todas. Lo que sí se hace —y es lo
   que resuelve «el pin 1 me queda lejos»— es girarlo media vuelta. */
function rotateChip(id) {
  if (lockedOut()) return;
  const target = id || S.selChip;
  if (!target) { setStatus(t('Elige un integrado para girarlo.'), true); return; }
  const comp = compById(S.lab, target);
  if (!comp) return;
  comp.rot = (comp.rot || 0) === 180 ? 0 : 180;
  markCustom();
  recalc();
  renderAll();
  commit('rotate');
  setStatus(t('Integrado girado 180°: el pin 1 pasa al otro extremo.'));
}

/* Otra copia del integrado, en el primer hueco libre. Repetir el mismo
   subcircuito deja de ser un trabajo manual. */
function duplicateChip(id) {
  if (lockedOut()) return;
  const target = id || S.selChip;
  const comp = target ? compById(S.lab, target) : null;
  if (!comp || comp.kind !== 'chip') {
    setStatus(t('Elige un integrado para duplicarlo.'), true);
    return;
  }
  const def = chipDef(comp.type);
  const slot = nextFreeSlot(Math.ceil((def ? def.pins : 14) / 2));
  const copy = addChip(S.lab, comp.type, slot.col, true, slot.band);
  if (!copy) return;
  copy.rot = comp.rot || 0;
  const schComp = placeChipOnSchematic(comp.type);
  if (schComp) copy.link = schComp.id;
  markCustom();
  S.selChip = copy.id;
  recalc();
  renderAll();
  commit('add');
  setStatus(t('{name} duplicado en la columna {col}.', { name: def ? def.name : comp.type, col: copy.col }));
}

/* Reparto limpio: los integrados del circuito en fila y los que se
   añadieron a mano detrás, sin solaparse. Cuando la fila se acaba, se
   sigue en la matriz de abajo: la placa crece hacia abajo en vez de
   apilar integrados fuera del tablero. Vale para el 2D y el 3D, que son
   el mismo montaje. */
function tidyBoard() {
  if (lockedOut()) return;
  const auto = [];
  const manual = [];
  for (const c of S.lab.comps) {
    if (c.kind !== 'chip') continue;
    (c.manual ? manual : auto).push(c);
  }
  let band = 0;
  let col = 2;
  for (const c of auto.concat(manual)) {
    const def = chipDef(c.type);
    const half = def ? Math.ceil(def.pins / 2) : 7;
    if (col + half > BOARD.cols - 1) {
      band += 1;
      col = 2;
    }
    c.col = Math.min(BOARD.cols - half, col);
    c.band = band;
    S.chipCols[c.id] = c.col;
    col += half + 1;
  }
  recalc();
  renderAll();
  commit('tidy');
  setStatus(t('Integrados repartidos en la placa.'));
}

/* ---------- guía de montaje ----------
   Los pasos se DEDUCEN del montaje (`js/digital/guide.js`), no se
   escriben a mano: si se añade una pieza o se tiende un cable, la lista
   cambia con él y no puede quedarse desfasada. Mientras la guía está
   abierta, el paso actual enciende su red en el 2D y en el 3D con el
   mismo resaltado que se usa al cablear, y en los pasos de colocación se
   marca el integrado.

   El panel va en la columna de la derecha (`#side`), no flotando sobre
   la placa: flotando tapaba justo la tira de interruptores y las
   primeras columnas, que es donde manda poner las piezas. */
function guideRebuild() {
  const { steps } = buildGuide(S.lab);
  const i = S.guide ? Math.max(0, Math.min(S.guide.i, steps.length - 1)) : 0;
  S.guide = { steps, i };
  return S.guide;
}

/* El panel de la guía, como una sección más del panel derecho. */
function guideHtml() {
  const g = S.guide;
  if (!g || !g.steps.length) return '';
  const step = g.steps[g.i];
  const list = g.steps.map((s, k) => {
    const cls = k < g.i ? ' class="done"' : k === g.i ? ' class="now"' : '';
    return `<li${cls} data-guide="step:${k}">${escapeHtml(t(s.label))}</li>`;
  }).join('');
  return `<section class="sd-sec dg-guide">` +
    `<div class="sd-h">${t('Guía de montaje')}` +
    `<span class="dg-guide-count">${stepCounter(g.i, g.steps.length)}</span>` +
    `<button class="dg-guide-x" type="button" data-guide="close" title="${escapeAttr(t('Cerrar la guía'))}" aria-label="${escapeAttr(t('Cerrar la guía'))}">×</button></div>` +
    `<div class="dg-guide-now">${escapeHtml(t(step ? step.label : 'No hay nada que montar todavía.'))}</div>` +
    `<ol class="dg-guide-list">${list}</ol>` +
    `<div class="dg-guide-foot">` +
    `<button class="dg-guide-btn" type="button" data-guide="prev"${g.i <= 0 ? ' disabled' : ''}>${t('Anterior')}</button>` +
    `<button class="dg-guide-btn accent" type="button" data-guide="next"${g.i >= g.steps.length - 1 ? ' disabled' : ''}>${t('Siguiente')}</button>` +
    `</div></section>`;
}

/* Ir a un paso: deja las dos vistas enseñando lo que toca. */
function guideGo(i) {
  if (!S.guideOpen) return;
  const g = S.guide || guideRebuild();
  if (!g.steps.length) return;
  g.i = Math.max(0, Math.min(Number(i) || 0, g.steps.length - 1));
  const step = g.steps[g.i];
  /* Una sola cosa resaltada a la vez: o la red del paso, o el integrado
     que hay que colocar. Si no, el 2D acaba con tres avisos distintos y
     ninguno se entiende. */
  S.guideNet = step.net || null;
  S.selChip = step.select || null;
  S.selWire = null;
  S.pendingPin = null;
  renderSide();
  renderViews();
  if (step.label) setStatus(t(step.label));
}

/* Botones de la barra: los dos dicen lo mismo que el estado. */
function syncGuideButtons() {
  for (const id of ['btnGuide2d', 'btnGuide3d']) {
    const b = $(id);
    if (b) b.setAttribute('aria-pressed', S.guideOpen ? 'true' : 'false');
  }
  const body = $('digBody');
  if (body) body.classList.toggle('guide-open', !!S.guideOpen);
}

function toggleGuide(force) {
  const want = force === undefined ? !S.guideOpen : !!force;
  S.guideOpen = want;
  if (!want) {
    S.guideNet = null;
    S.guide = null;
    S.selChip = null;
    syncGuideButtons();
    renderSide();
    renderViews();
    setStatus(t('Guía cerrada.'));
    return;
  }
  const g = guideRebuild();
  if (!g.steps.length) {
    S.guideOpen = false;
    syncGuideButtons();
    renderSide();
    setStatus(t('La placa está vacía: no hay nada que guiar.'), true);
    return;
  }
  guideGo(g.i);
  syncGuideButtons();
}

/* ---------- subcircuitos ---------- */
/* Una hoja se guarda con su interfaz —las entradas y salidas que tiene
   dibujadas— y se coloca desde la paleta como una pieza más. Lo que
   viaja es el circuito, no una referencia: dos instancias del mismo
   contador no comparten la cuenta. */
const SUBS_KEY = 'wireboard.digital.subs.v1';

/* Los subcircuitos se guardan como un objeto suelto (sin campo de
   versión), así que la marca del patillaje va en su propia clave. */
const SUBS_PINMAP_KEY = SUBS_KEY + '.pinmap';

function saveSubs() {
  try {
    localStorage.setItem(SUBS_KEY, JSON.stringify(S.subs || {}));
    localStorage.setItem(SUBS_PINMAP_KEY, String(PINMAP_VERSION));
  } catch (_) { /* sin sitio */ }
  announceChange('digital');
}

function readSubs() {
  try {
    const data = JSON.parse(localStorage.getItem(SUBS_KEY) || '{}');
    if (data && typeof data === 'object' && localStorage.getItem(SUBS_PINMAP_KEY) !== String(PINMAP_VERSION)) {
      for (const sub of Object.values(data)) if (sub && sub.circuit) noteMigration(migrateCircuitData(sub.circuit, PIN_MIGRATION));
    }
    return data && typeof data === 'object' ? data : {};
  } catch (_) { return {}; }
}

function saveAsSub() {
  const c = S.circuit;
  const ins = c.comps.filter(x => x.kind === 'in');
  const outs = c.comps.filter(x => x.kind === 'out');
  if (!ins.length || !outs.length) {
    setStatus(t('Para guardar un subcircuito, la hoja necesita al menos una entrada y una salida.'), true);
    return;
  }
  const suggested = `SUB${Object.keys(S.subs).length + 1}`;
  let name = '';
  try { name = String(window.prompt(t('Nombre del subcircuito'), suggested) || '').trim(); } catch (_) { name = ''; }
  if (!name) return;
  if (c.comps.some(x => x.lib === 'sub' && x.subName === name)) {
    setStatus(t('Esa hoja ya contiene una instancia de «{name}»: no puede contenerse a sí misma.', { name }), true);
    return;
  }
  S.subs[name] = {
    name,
    inputs: ins.map(i => ({ name: i.name, bits: i.bits || 1 })),
    outputs: outs.map(o => ({ name: o.name, bits: o.bits || 1 })),
    /* Si la hoja ya tenía apariencia, se conserva: volver a guardar el
       circuito no es razón para perder el símbolo dibujado. */
    art: (S.subs[name] && S.subs[name].art) || '',
    circuit: {
      seq: c.seq || 0,
      comps: JSON.parse(JSON.stringify(c.comps)),
      wires: c.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b } }))
    }
  };
  saveSubs();
  renderPalette();
  commit('sub');
  setStatus(t('«{name}» guardado como subcircuito. Está en la paleta, listo para colocar.', { name }));
}

/* ---------- hojas ---------- */
/* Un proyecto tiene varias hojas, como un `.circ` de Logisim, y una de
   ellas es la principal: la que se exporta y la que se mira primero.

   La hoja abierta vive en `S.circuit` y NO en `S.sheets`. Es a propósito:
   hay seis caminos que reasignan `S.circuit` (generar desde la tabla,
   hoja en blanco, importar, deshacer…) y si la hoja abierta estuviera
   dentro de un mapa habría que acordarse de escribirlo en los seis. Con
   esta regla, cambiar de hoja es «guardar la que estaba y cargar la
   otra», y no hay estado duplicado. */
const SHEETS_KEY = 'wireboard.digital.sheets.v1';

function saveSheets() {
  try {
    localStorage.setItem(SHEETS_KEY, JSON.stringify({
      pinmap: PINMAP_VERSION,
      sheets: S.sheets || {}, name: S.sheetName, main: S.mainSheet,
      order: S.sheetOrder || []
    }));
  } catch (_) { /* sin sitio */ }
  announceChange('digital');
}

function readSheets() {
  try {
    const d = JSON.parse(localStorage.getItem(SHEETS_KEY) || '{}');
    if (!d || typeof d !== 'object') return null;
    if (d.pinmap !== PINMAP_VERSION && d.sheets) {
      for (const sh of Object.values(d.sheets)) if (sh && sh.circuit) noteMigration(migrateCircuitData(sh.circuit, PIN_MIGRATION));
    }
    return {
      sheets: d.sheets && typeof d.sheets === 'object' ? d.sheets : {},
      name: typeof d.name === 'string' ? d.name : 'main',
      main: typeof d.main === 'string' ? d.main : 'main',
      order: Array.isArray(d.order) ? d.order.filter(n => typeof n === 'string') : []
    };
  } catch (_) { return null; }
}

function snapshotCircuit() {
  return {
    seq: S.circuit.seq || 0,
    comps: JSON.parse(JSON.stringify(S.circuit.comps)),
    wires: S.circuit.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b } }))
  };
}

/* Las hojas que hay, en orden. Si el usuario no ha movido ninguna, la
   principal va primero y luego por nombre; en cuanto hay un orden
   manual (`S.sheetOrder`), manda ése, que es lo que se espera de
   «Subir la hoja» y «Bajar la hoja». */
function sheetNames() {
  const names = [S.sheetName, ...Object.keys(S.sheets)];
  const uniq = [...new Set(names)];
  const order = Array.isArray(S.sheetOrder) ? S.sheetOrder : [];
  return uniq.sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia !== -1 || ib !== -1) {
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      if (ia !== ib) return ia - ib;
    }
    if (a === S.mainSheet) return -1;
    if (b === S.mainSheet) return 1;
    return a.localeCompare(b, 'es');
  });
}

function openSheet(name) {
  if (lockedOut()) return;
  if (!name || name === S.sheetName || !S.sheets[name]) return;
  S.sheets[S.sheetName] = { name: S.sheetName, circuit: snapshotCircuit() };
  const target = S.sheets[name];
  delete S.sheets[name];
  S.circuit = JSON.parse(JSON.stringify(target.circuit));
  S.sheetName = name;
  S.custom = true;
  S.chipCols = {};
  S.selComp = null;
  S.selChip = null;
  S.selWire = null;
  S.pendingPin = null;
  S.labCustom = false;
  stopRun();
  saveSheets();
  recalc();
  renderAll();
  renderPalette();
  if (editor) { editor.render(); editor.fit(); }
  commit('sheet');
  setStatus(t('Hoja «{name}» abierta.', { name }));
}

function setMainSheet() {
  S.mainSheet = S.sheetName;
  saveSheets();
  renderSide();
  commit('sheet');
  setStatus(t('«{name}» es la hoja principal del proyecto.', { name: S.sheetName }));
}

/* Hoja nueva: la de antes se guarda, no se pierde. */
function addSheet() {
  if (lockedOut()) return;
  let n = Object.keys(S.sheets).length + 2;
  let name = t('Hoja {n}', { n });
  while (S.sheets[name] || name === S.sheetName) { n++; name = t('Hoja {n}', { n }); }
  S.sheets[S.sheetName] = { name: S.sheetName, circuit: snapshotCircuit() };
  S.circuit = newCircuit();
  S.sheetName = name;
  S.custom = true;
  S.chipCols = {};
  S.selComp = null;
  S.selChip = null;
  S.selWire = null;
  S.pendingPin = null;
  S.labCustom = false;
  stopRun();
  saveSheets();
  recalc();
  renderAll();
  renderPalette();
  if (editor) { editor.render(); editor.fit(); }
  commit('sheet');
  setStatus(t('Hoja «{name}» en blanco. La tabla sigue ahí; el circuito es nuevo.', { name }));
}

/* Hoja en blanco: la forma de dibujar el circuito padre sin borrar a
   mano lo que había. Con deshacer, no se pierde nada. */
function newSheet() {
  addSheet();
}

function sheetsPanel() {
  const names = sheetNames();
  if (names.length < 2 && !S.sheets[S.sheetName]) {
    /* Con una sola hoja y sin nada guardado, la lista no dice nada: se
       deja sólo el botón de añadir. */
  }
  const rows = names.map(n => {
    const open = n === S.sheetName;
    const main = n === S.mainSheet;
    return `<li class="sd-sheet${open ? ' on' : ''}">` +
      `<button class="sd-sheet-open" type="button" data-sheet="${escapeAttr(n)}"${open ? ' aria-current="true"' : ''}>` +
      `${escapeHtml(n)}</button>` +
      (main ? `<span class="sd-sheet-main" title="${escapeAttr(t('Hoja principal'))}">${t('principal')}</span>` : '') +
      `</li>`;
  }).join('');

  return `<section class="sd-sec"><div class="sd-h">${t('Hojas')}</div>` +
    `<ul class="sd-list sd-sheets">${rows}</ul>` +
    `<div class="sd-row">` +
    `<button class="sd-btn" type="button" data-sheet-new="1">${t('Añadir hoja')}</button>` +
    (S.sheetName === S.mainSheet ? ''
      : `<button class="sd-btn" type="button" data-sheet-main="1">${t('Marcar principal')}</button>`) +
    `</div></section>`;
}

/* ---------- importar de Logisim ---------- */
/* Un `.circ` es el formato de Logisim. Se convierte a nuestro modelo y, si
   el fichero trae varias hojas, las que no son la principal se guardan
   como subcircuitos para poder colocarlas.

   Las entradas se renombran A, B, C… porque el resto de la aplicación
   —la tabla, la comprobación fila por fila, el montaje— habla ese idioma:
   con los nombres de Logisim (`Input1`, `Carry_in`) la tabla saldría toda
   a cero sin que nadie supiera por qué. Las salidas sí conservan su
   nombre, que es lo que se lee en la tabla. */
function importCircText(text, fileName) {
  let res = null;
  try {
    res = importCirc(text);
  } catch (err) {
    setStatus(t('No se pudo leer «{name}»: {msg}', { name: fileName || '.circ', msg: err.message }), true);
    return;
  }
  if (!res || !res.sheets.length) {
    setStatus(t('El fichero no tiene ningún circuito.'), true);
    return;
  }

  const main = res.sheets.find(s => s.name === res.main) || res.sheets[0];
  let subs = 0;
  for (const s of res.sheets) {
    if (s.name === main.name) continue;
    S.subs[s.name] = { name: s.name, inputs: s.inputs, outputs: s.outputs, circuit: s.circuit };
    subs++;
  }
  if (subs) saveSubs();

  /* Las demás hojas del fichero entran como hojas del proyecto, no sólo
     como piezas: así se pueden abrir, editar y marcar como principal.
     La hoja que estaba abierta se guarda antes de que la sustituya. */
  S.sheets[S.sheetName] = { name: S.sheetName, circuit: snapshotCircuit() };
  for (const s of res.sheets) {
    if (s === main) continue;
    S.sheets[s.name] = { name: s.name, circuit: JSON.parse(JSON.stringify(s.circuit)) };
  }
  S.sheetName = main.name;
  S.mainSheet = main.name;
  saveSheets();

  S.circuit = main.circuit;
  S.custom = true;
  S.chipCols = {};
  S.selComp = null;
  S.selChip = null;
  S.selWire = null;
  S.pendingPin = null;
  S.labCustom = false;
  stopRun();

  const ins = S.circuit.comps.filter(c => c.kind === 'in');
  const outs = S.circuit.comps.filter(c => c.kind === 'out');
  ins.forEach((c, i) => { c.name = VAR_NAMES[i] || c.name; });

  if (ins.length && outs.length && ins.length <= MAX_VARS) {
    S.nVars = ins.length;
    S.nOuts = Math.min(MAX_OUTS, outs.length);
    const outNames = outs.slice(0, S.nOuts).map(o => o.name);
    S.cells = tableFromCircuit(S.circuit, S.nVars, S.nOuts, outNames, VAR_NAMES.slice(0, S.nVars));
    S.exprs = new Array(S.nOuts).fill('');
    for (let o = 0; o < S.nOuts; o++) {
      S.exprs[o] = expressionOf(S.cells, o, S.nVars, exprFormat()).expression;
    }
    el.varSel.value = String(S.nVars);
    el.outSel.value = String(S.nOuts);
  }

  recalc();
  renderAll();
  renderPalette();
  if (editor) { editor.render(); editor.fit(); }
  setView('sch');
  commit('circ');

  /* El parte, en una línea: qué entró, qué no, y por qué. */
  const piezas = main.stats.comps;
  const cables = main.stats.wires;
  const fuera = Object.entries(res.skipped);
  const trozos = [t('Esquemático importado: {n} piezas y {w} cables.', { n: piezas, w: cables })];
  if (subs) trozos.push(t('{n} hojas más guardadas como subcircuitos.', { n: subs }));
  if (ins.length) trozos.push(t('Las entradas se han renombrado {list}.', { list: VAR_NAMES.slice(0, Math.min(ins.length, MAX_VARS)).join(', ') }));
  if (fuera.length) {
    trozos.push(t('Sin colocar: {list}.', {
      list: fuera.map(([k, n]) => (n > 1 ? k + ' ×' + n : k)).join(', ')
    }));
  }
  setStatus(trozos.join(' '), fuera.length > 0);
}

function pickCircFile() {
  const input = $('circFile');
  if (!input) return;
  input.value = '';
  input.click();
}

/* ---------- exportar ---------- */
function exportTableCsv() {
  const csv = tableCsv({
    vars: VAR_NAMES.slice(0, S.nVars),
    outs: OUT_NAMES.slice(0, S.nOuts),
    cells: S.cells,
    impl: S.impl
  });
  downloadText(csv, 'tabla-verdad.csv', 'text/csv;charset=utf-8');
  setStatus(t('Tabla descargada en tabla-verdad.csv.'));
}

function exportDrawing(svg, kind, filename, title) {
  if (!svg) { setStatus(t('Esa vista no está dibujada todavía.'), true); return; }
  try {
    if (kind === 'svg') {
      exportSvgFile(svg, filename + '.svg');
      setStatus(t('{name}.svg descargado.', { name: filename }));
    } else if (kind === 'pdf') {
      /* El PDF lleva la hoja A4 con título y pie; el subtítulo dice de
         qué circuito es, para que dos planos no se confundan impresos. */
      exportPdfFile(svg, filename + '.pdf', {
        title: title || t('Esquemático lógico'),
        subtitle: t('{n} variables · {m} salidas · {impl}', {
          n: S.nVars, m: S.nOuts, impl: implLabel(S.impl)
        })
      })
        .then(() => setStatus(t('{name}.pdf descargado.', { name: filename })))
        .catch(err => setStatus(t('No se pudo crear el PDF: {msg}', { msg: err.message }), true));
    } else {
      exportPngFile(svg, filename + '.png')
        .then(() => setStatus(t('{name}.png descargado.', { name: filename })))
        .catch(err => setStatus(t('No se pudo crear el PNG: {msg}', { msg: err.message }), true));
    }
  } catch (err) {
    setStatus(t('No se pudo exportar: {msg}', { msg: err.message }), true);
  }
}

/* La vista 3D no es un SVG: es un lienzo WebGL, así que no valen
   `exportSvgFile` ni el PDF vectorial. Lo que se lleva el usuario es la
   foto del ángulo que ha colocado, que para una hoja de montaje impresa
   es justo lo que hace falta. */
function exportSnapshot3d() {
  if (!view3d) { setStatus(t('La vista 3D no está dibujada todavía.'), true); return; }
  try {
    const url = view3d.snapshot();
    const bin = atob(url.slice(url.indexOf(',') + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    downloadBlob(new Blob([bytes], { type: 'image/png' }), 'montaje-3d.png');
    setStatus(t('montaje-3d.png descargado.'));
  } catch (err) {
    setStatus(t('No se pudo crear el PNG: {msg}', { msg: err.message }), true);
  }
}

/* Nombre legible de la forma de implementar, para el pie del PDF. */
function implLabel(impl) {
  return {
    sop: t('suma de productos'),
    pos: t('producto de sumas'),
    two: t('dos entradas'),
    nand: t('sólo NAND')
  }[impl] || impl;
}

/* ============================================================
   8 · Arranque
   ============================================================ */
function buildSelects() {
  el.varSel.innerHTML = Array.from({ length: MAX_VARS - 1 }, (_, i) => i + 2)
    .map(n => `<option value="${n}"${n === S.nVars ? ' selected' : ''}>${n} · ${VAR_NAMES.slice(0, n).join(' ')}</option>`).join('');
  el.outSel.innerHTML = Array.from({ length: MAX_OUTS }, (_, i) => i + 1)
    .map(n => `<option value="${n}"${n === S.nOuts ? ' selected' : ''}>${n}</option>`).join('');
  el.exSel.innerHTML = EXAMPLES.map(e => `<option value="${e.id}">${t(e.name)}</option>`).join('');

  fillChipSelect(el.chipSel, '');
  fillChipSelect(el.chipSel3, '');
  fillChipSelect(el.chipSelSch, '');
}

/* ---------- buscador de integrados ---------- */
/* Ciento cinco piezas en un desplegable plano obligan a saberse el
   número de memoria. Aquí van agrupadas por familia y filtradas por lo
   que se escriba: vale el número (138), el nombre (74LS138) o lo que
   hace (decodificador). */
function chipMatches(id, def, q) {
  if (!q) return true;
  const hay = `${id} ${def.name || ''} ${def.title || ''} ${def.cat || ''}`.toLowerCase();
  return q.split(/\s+/).filter(Boolean).every(part => hay.includes(part));
}

function chipOptionsHtml(query) {
  const q = String(query || '').trim().toLowerCase();
  const seen = new Set();
  let html = '';
  for (const group of CHIP_GROUPS) {
    const items = (group.chips || [])
      .filter(id => LAB_CHIPS[id] && !seen.has(id))
      .filter(id => chipMatches(id, LAB_CHIPS[id], q));
    items.forEach(id => seen.add(id));
    if (!items.length) continue;
    html += `<optgroup label="${escapeAttr(t(group.name))}">` +
      items.map(id => `<option value="${id}">${LAB_CHIPS[id].name} · ${escapeHtml(t(LAB_CHIPS[id].title))}</option>`).join('') +
      '</optgroup>';
  }
  const rest = Object.entries(LAB_CHIPS).filter(([id]) => !seen.has(id)).filter(([id, def]) => chipMatches(id, def, q));
  if (rest.length) {
    html += `<optgroup label="${escapeAttr(t('Otros'))}">` +
      rest.map(([id, def]) => `<option value="${id}">${def.name} · ${escapeHtml(t(def.title))}</option>`).join('') +
      '</optgroup>';
  }
  return html || `<option value="">${escapeHtml(t('Ningún integrado coincide'))}</option>`;
}

function fillChipSelect(sel, query) {
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = chipOptionsHtml(query);
  if (prev && sel.querySelector(`option[value="${CSS.escape(prev)}"]`)) sel.value = prev;
}

function loadExample(id) {
  if (lockedOut()) return;
  const ex = EXAMPLES.find(e => e.id === id) || EXAMPLES[0];
  S.nVars = ex.nVars;
  S.nOuts = ex.nOuts;
  S.cells = ex.cells.map(r => r.slice());
  S.exprs = new Array(S.nOuts).fill('');
  S.inputs = blankInputs();
  S.chipCols = {};
  S.selChip = null;
  S.selWire = null;
  S.pendingPin = null;
  S.labCustom = false;
  stopRun();
  el.varSel.value = String(S.nVars);
  el.outSel.value = String(S.nOuts);

  /* La ecuación de partida es la minimizada, para que el usuario
     pueda editarla en vez de escribirla desde cero. */
  for (let o = 0; o < S.nOuts; o++) S.exprs[o] = expressionOf(S.cells, o, S.nVars, exprFormat()).expression;

  regenerate(true);
  renderAll();
  if (editor) editor.fit();
  commit('example');
}

function bind() {
  el.tabs.forEach(tab => tab.addEventListener('click', () => setView(tab.getAttribute('data-view'))));

  el.varSel.addEventListener('change', () => {
    if (lockedOut()) { el.varSel.value = String(S.nVars); return; }
    S.nVars = Number(el.varSel.value);
    S.cells = makeCells(S.nVars, S.nOuts, S.cells);
    S.inputs = blankInputs();
    tableChanged();
    renderAll();
    commit('table');
  });

  el.outSel.addEventListener('change', () => {
    if (lockedOut()) { el.outSel.value = String(S.nOuts); return; }
    S.nOuts = Number(el.outSel.value);
    S.cells = makeCells(S.nVars, S.nOuts, S.cells);
    S.exprs = new Array(S.nOuts).fill('');
    for (let o = 0; o < S.nOuts; o++) S.exprs[o] = expressionOf(S.cells, o, S.nVars, exprFormat()).expression;
    tableChanged();
    renderAll();
    commit('table');
  });

  const setMode = mode => {
    S.mode = mode;
    el.modeTable.classList.toggle('on', mode === 'table');
    el.modeExpr.classList.toggle('on', mode === 'expr');
    if (mode === 'expr') {
      for (let o = 0; o < S.nOuts; o++) S.exprs[o] = expressionOf(S.cells, o, S.nVars, exprFormat()).expression;
    }
    renderExprs();
  };
  el.modeTable.addEventListener('click', () => setMode('table'));
  el.modeExpr.addEventListener('click', () => setMode('expr'));

  el.exSel.addEventListener('change', () => loadExample(el.exSel.value));

  el.dtBody.addEventListener('click', ev => {
    if (lockedOut()) return;
    const btn = ev.target.closest('.dt-y');
    if (!btn || S.mode === 'expr') return;
    const r = Number(btn.getAttribute('data-row'));
    const o = Number(btn.getAttribute('data-out'));
    const v = S.cells[r][o];
    S.cells[r][o] = v === 0 ? 1 : v === 1 ? 'x' : 0;
    tableChanged();
    renderAll();
    commit('cell');
  });

  const forEachCell = fn => {
    for (let r = 0; r < S.cells.length; r++) {
      for (let o = 0; o < S.nOuts; o++) S.cells[r][o] = fn(S.cells[r][o], r, o);
    }
  };
  el.btnAll0.addEventListener('click', () => {
    if (lockedOut()) return; forEachCell(() => 0); tableChanged(); renderAll(); commit('cell'); });
  el.btnAll1.addEventListener('click', () => {
    if (lockedOut()) return; forEachCell(() => 1); tableChanged(); renderAll(); commit('cell'); });
  el.btnInvert.addEventListener('click', () => {
    if (lockedOut()) return;
    forEachCell(v => (v === 1 ? 0 : v === 0 ? 1 : v));
    tableChanged();
    renderAll();
    commit('cell');
  });

  const gen = () => {
    if (lockedOut()) return;
    regenerate();
    setView('sch');
    renderAll();
    commit('gen');
  };
  el.btnGen.addEventListener('click', gen);
  $('btnGen2').addEventListener('click', gen);

  /* Guardar y abrir: el archivo lleva tabla, montaje y estado. */
  /* Sin el evento: `saveToFile(name)` tomaba el clic por el nombre y el
     archivo salía como «[object PointerEvent].json». */
  el.btnSaveFile.addEventListener('click', () => saveToFile());
  el.btnOpenFile.addEventListener('click', () => el.fileOpen.click());
  el.fileOpen.addEventListener('change', () => {
    const file = el.fileOpen.files && el.fileOpen.files[0];
    openFromFile(file);
    /* Se limpia para poder abrir el mismo archivo dos veces seguidas. */
    el.fileOpen.value = '';
  });

  /* ---------- candado ---------- */
  const lockBtn = $('btnLock');
  if (lockBtn) lockBtn.addEventListener('click', () => setLocked(!S.locked, true));

  /* ---------- zoom del esquemático ----------
     El mismo widget del traductor: las lupas suman 10 puntos
     porcentuales exactos (100 % → 110 % → 120 %), el rótulo dice dónde
     está la vista y la última lupa encuadra una zona arrastrando un
     recuadro. */
  const ZOOM_PCT = 0.1;
  const zoomStep = d => {
    if (!editor) return;
    setZoomLabel(editor.zoomByPercent(d));
  };
  const zoneBtn = $('zoomArea');
  $('zoomIn').addEventListener('click', () => zoomStep(ZOOM_PCT));
  $('zoomOut').addEventListener('click', () => zoomStep(-ZOOM_PCT));
  $('zoomFit').addEventListener('click', () => editor && editor.fit());
  zoneBtn.addEventListener('click', () => {
    if (!editor) return;
    const on = editor.setZoneMode(!editor.isZoneMode());
    syncZoneUi(on);
    setStatus(t(on
      ? 'Arrastra un recuadro sobre el esquemático para encuadrar esa zona.'
      : 'Zoom por zona cancelado.'));
  });
  $('btnDelSch').addEventListener('click', () => editor && editor.deleteSelection());

  /* Deshacer y rehacer: valen en las cuatro vistas. */
  $('btnUndo').addEventListener('click', undoStep);
  $('btnRedo').addEventListener('click', redoStep);
  $('btnDupSch').addEventListener('click', () => {
    if (!editor || !editor.duplicateSelection()) setStatus(t('Elige una pieza para duplicarla.'), true);
  });
  /* Giro y espejo: los mismos gestos que las teclas R, H y V. */
  $('btnRotSch').addEventListener('click', (ev) => {
    if (!editor || !editor.rotateSelection(ev.shiftKey ? -1 : 1)) {
      setStatus(t('Elige una pieza para girarla.'), true);
    }
  });
  $('btnFlipHSch').addEventListener('click', () => {
    if (!editor || !editor.flipSelection('h')) setStatus(t('Elige una pieza para espejarla.'), true);
  });
  $('btnFlipVSch').addEventListener('click', () => {
    if (!editor || !editor.flipSelection('v')) setStatus(t('Elige una pieza para espejarla.'), true);
  });
  /* Z-order: el orden del array es el orden en que se pinta. */
  $('btnFrontSch').addEventListener('click', () => {
    if (!editor || !editor.reorderSelection('front')) setStatus(t('Elige una pieza para traerla al frente.'), true);
    else setStatus(t('Pieza traída al frente.'));
  });
  $('btnBackSch').addEventListener('click', () => {
    if (!editor || !editor.reorderSelection('back')) setStatus(t('Elige una pieza para mandarla al fondo.'), true);
    else setStatus(t('Pieza mandada al fondo.'));
  });
  $('btnSubSave').addEventListener('click', saveAsSub);
  $('btnNewSheet').addEventListener('click', newSheet);

  /* Importar un `.circ` de Logisim: se elige el fichero y se lee como
     texto. `FileReader` en vez de `file.text()` para no depender de
     versiones nuevas del navegador. */
  $('btnCircImport').addEventListener('click', pickCircFile);
  $('circFile').addEventListener('change', ev => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => importCircText(String(reader.result || ''), file.name);
    reader.onerror = () => setStatus(t('No se pudo leer «{name}»: {msg}', { name: file.name, msg: 'FileReader' }), true);
    reader.readAsText(file);
  });
  $('btnSchSvg').addEventListener('click', () => exportDrawing(el.svgSch, 'svg', 'esquematico'));
  $('btnSchPng').addEventListener('click', () => exportDrawing(el.svgSch, 'png', 'esquematico'));
  $('btnSchPdf').addEventListener('click', () => exportDrawing(el.svgSch, 'pdf', 'esquematico', t('Esquemático lógico')));
  $('btnCsv').addEventListener('click', exportTableCsv);

  /* Buscador de integrados: cada caja filtra su propio desplegable. */
  for (const input of document.querySelectorAll('[data-chip-filter]')) {
    input.addEventListener('input', () => {
      fillChipSelect($(input.getAttribute('data-chip-filter')), input.value);
    });
  }

  $('implSel').addEventListener('change', () => {
    S.impl = $('implSel').value;
    regenerate();
    renderAll();
    commit('impl');
  });

  /* Camino inverso al de «Generar circuito»: la tabla se reconstruye
     evaluando el esquemático dibujado. Es el «Analyze Circuit» de
     Logisim, pero sin salir del entorno. */
  const tableFromSch = $('btnTableFromSch');
  if (tableFromSch) tableFromSch.addEventListener('click', () => {
    const ins = S.circuit.comps.filter(c => c.kind === 'in')
      .sort((a, b) => VAR_NAMES.indexOf(a.name) - VAR_NAMES.indexOf(b.name));
    const outs = S.circuit.comps.filter(c => c.kind === 'out');
    if (!ins.length || !outs.length) {
      setStatus(t('El circuito no tiene entradas y salidas para volver a la tabla.'), true);
      return;
    }
    const prefix = ins.every((c, i) => c.name === VAR_NAMES[i]);
    if (!prefix) {
      setStatus(t('Para volver a la tabla, las entradas deben llamarse A, B, C… en orden.'), true);
      return;
    }
    if (ins.length > MAX_VARS) {
      setStatus(t('Demasiadas variables: como mucho {n}.', { n: MAX_VARS }), true);
      return;
    }
    S.nVars = ins.length;
    S.nOuts = Math.min(MAX_OUTS, outs.length);
    const outNames = outs.slice(0, S.nOuts).map(o => o.name);
    S.cells = tableFromCircuit(S.circuit, S.nVars, S.nOuts, outNames, ins.map(c => c.name));
    S.exprs = new Array(S.nOuts).fill('');
    for (let o = 0; o < S.nOuts; o++) S.exprs[o] = expressionOf(S.cells, o, S.nVars, exprFormat()).expression;
    el.varSel.value = String(S.nVars);
    el.outSel.value = String(S.nOuts);
    S.custom = true;
    recalc();
    renderAll();
    setView('table');
    commit('table');
    setStatus(t('Tabla reconstruida desde el circuito.'));
  });

  /* Buscar en la paleta: se filtra en el acto, sin volver a dibujarla.
     Se guarda lo escrito en `S.palFilter` para que un redibujado (al
     colocar una pieza, por ejemplo) no borre la búsqueda. */
  el.palette.addEventListener('input', ev => {
    const box = ev.target.closest('#palSearch');
    if (!box) return;
    S.palFilter = box.value;
    applyPalFilter();
  });

  el.palette.addEventListener('click', ev => {
    const chip = ev.target.closest('[data-chip]');
    if (chip) { addLabChip(chip.getAttribute('data-chip')); return; }

    /* Subcircuito guardado: se arma con su definición. */
    const subBtn = ev.target.closest('[data-sub]');
    if (subBtn && editor) {
      const def = S.subs[subBtn.getAttribute('data-sub')];
      if (def) editor.arm({ kind: 'sub', def });
      return;
    }

    /* Pieza de la biblioteca: se arma y el siguiente clic la coloca. */
    const libBtn = ev.target.closest('[data-lib]');
    if (libBtn) {
      const key = libBtn.getAttribute('data-lib');
      /* En el plano se arma para colocarla donde el usuario pinche; en
         la placa se coloca sola y aparece en los dos sitios. */
      if (S.view === 'sch' && editor) editor.arm({ kind: 'lib', key });
      else placeLibOnSchematic(key);
      return;
    }

    const insBtn = ev.target.closest('[data-ins]');
    if (insBtn) {
      S.gateIns = Number(insBtn.getAttribute('data-ins'));
      renderPalette();
      return;
    }

    const add = ev.target.closest('[data-add]');
    if (!add) return;
    const kind = add.getAttribute('data-add');

    if (kind === 'gate') {
      editor.arm({
        kind: 'gate',
        type: add.getAttribute('data-type'),
        nIns: add.getAttribute('data-type') === 'not' ? 1 : S.gateIns
      });
    } else if (kind === 'in') {
      editor.arm({ kind: 'in', name: add.getAttribute('data-name') });
    } else if (kind === 'out') {
      editor.arm({ kind: 'out', name: add.getAttribute('data-name') });
    } else {
      addPart(kind);
    }
  });

  /* Atajos de una tecla para colocar, como en el traductor: la letra arma
     la pieza y el siguiente clic en el lienzo la pone. Se eligen letras que
     no choquen con nada de lo que ya escucha el plano (Espacio para
     desplazar, flechas para mover, Supr, Escape) ni con los números de
     vista (1–4) ni con los Ctrl+ (A, C, V, D, Z, Y). */
  const SHORTCUTS = {
    a: { kind: 'gate', type: 'and' },
    o: { kind: 'gate', type: 'or' },
    n: { kind: 'gate', type: 'not' },
    q: { kind: 'gate', type: 'nand' },
    r: { kind: 'gate', type: 'nor' },
    x: { kind: 'gate', type: 'xor' },
    i: { kind: 'in' },
    u: { kind: 'out' },
    l: { kind: 'lib', key: 'led' },
    c: { kind: 'lib', key: 'clock' },
    k: { kind: 'lib', key: 'const' },
    t: { kind: 'lib', key: 'tunnel' },
    s: { kind: 'lib', key: 'splitter' },
    p: { kind: 'lib', key: 'probe' }
  };
  document.addEventListener('keydown', ev => {
    if (S.view !== 'sch' || !editor || editor.isReadOnly()) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const tag = (ev.target && ev.target.tagName) || '';
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return;
    const spec = SHORTCUTS[String(ev.key).toLowerCase()];
    if (!spec) return;
    ev.preventDefault();
    if (spec.kind === 'gate') {
      editor.arm({ kind: 'gate', type: spec.type, nIns: spec.type === 'not' ? 1 : S.gateIns });
    } else if (spec.kind === 'in' || spec.kind === 'out') {
      editor.arm({ kind: spec.kind });
    } else {
      editor.arm({ kind: 'lib', key: spec.key });
    }
    setStatus(t('Pieza armada: pulsa en el lienzo para colocarla.'));
  });

  $('btnAddChip').addEventListener('click', () => addLabChip(el.chipSel.value));
  const btnAddChipSch = $('btnAddChipSch');
  if (btnAddChipSch) btnAddChipSch.addEventListener('click', () => addChipToSchematic(el.chipSelSch.value));
  $('btnAddChip3').addEventListener('click', () => addLabChip(el.chipSel3.value));
  $('btnAddSw').addEventListener('click', () => addPart('sw'));
  $('btnAddSw3').addEventListener('click', () => addPart('sw'));
  $('btnAddLed').addEventListener('click', () => addPart('led'));
  $('btnAddLed3').addEventListener('click', () => addPart('led'));
  /* Bancos de ocho: el mismo botón en el 2D y en el 3D. */
  for (const id of ['btnAddSwBank', 'btnAddSwBank3']) {
    const b = $(id); if (b) b.addEventListener('click', () => addPart('sw8'));
  }
  for (const id of ['btnAddLedBank', 'btnAddLedBank3']) {
    const b = $(id); if (b) b.addEventListener('click', () => addPart('led8'));
  }
  for (const id of ['btnAddUno', 'btnAddUno3']) {
    const b = $(id); if (b) b.addEventListener('click', () => addPart('uno'));
  }
  /* Forma de los cables del 3D: arco (la de siempre) o grapa (la de CRUMB). */
  const cab3 = $('cable3Sel');
  if (cab3) {
    cab3.addEventListener('change', () => {
      S.cable3d = cab3.value === 'staple' ? 'staple' : 'arc';
      if (view3d) view3d.setCableStyle(S.cable3d);
      setStatus(S.cable3d === 'staple'
        ? t('Cables en grapa: suben, cruzan a su altura y bajan, como los puentes de hilo rígido.')
        : t('Cables en arco.'));
    });
  }

  /* Zoom por zona en la placa: el mismo gesto que la lupa del esquemático. */
  const z2 = $('btnZoom2d');
  if (z2) z2.addEventListener('click', () => {
    if (!view2d) return;
    const on = view2d.setZoneMode(!view2d.isZoneMode());
    syncZone2d(on);
    setStatus(t(on
      ? 'Arrastra un recuadro sobre la placa para encuadrar esa zona.'
      : 'Zoom por zona cancelado.'));
  });
  const z3 = $('btnZoom3d');
  if (z3) z3.addEventListener('click', () => {
    if (!view3d) return;
    const on = view3d.setZoneMode(!view3d.isZoneMode());
    syncZone3d(on);
    setStatus(t(on
      ? 'Arrastra un recuadro sobre el montaje para encuadrar esa zona.'
      : 'Zoom por zona cancelado.'));
  });

  /* Sonido del zumbador: un solo interruptor para toda la página, porque
     el zumbador no se oye por vista sino por circuito. El estado se
     guarda, así que quien lo apaga no lo vuelve a oír al recargar. */
  initAudio();
  const sound = $('btnSound');
  const syncSound = () => {
    if (!sound) return;
    const on = soundEnabled();
    sound.setAttribute('aria-pressed', String(on));
    sound.classList.toggle('off', !on);
    sound.title = on ? 'Sonido del zumbador' : 'Sonido silenciado';
    sound.setAttribute('aria-label', sound.title);
  };
  if (sound) sound.addEventListener('click', () => { toggleSound(); syncSound(); renderViews(); });
  syncSound();

  const step = $('btnStep');
  if (step) step.addEventListener('click', stepLab);
  const step3 = $('btnStep3');
  if (step3) step3.addEventListener('click', stepLab);
  const run = $('btnRun');
  if (run) run.addEventListener('click', () => startRun());
  const run3 = $('btnRun3');
  if (run3) run3.addEventListener('click', () => startRun());

  /* Velocidad de simulación: los dos selectores (2D y 3D) valen lo mismo
     y, si está corriendo, el temporizador se reinicia al nuevo ritmo. */
  const speeds = Array.from(document.querySelectorAll('.speed-sel'));
  for (const sel of speeds) {
    sel.addEventListener('change', () => {
      runMs = Number(sel.value) || 600;
      for (const other of speeds) other.value = String(runMs);
      if (S.running) { stopRun(); startRun(runMs); }
    });
  }
  /* «La placa manda»: al encenderlo se aplica ya, y a partir de ahí cada
     cambio eléctrico del montaje rehace el esquemático y la tabla. Está en
     las dos barras (2D y 3D) y las dos mandan sobre el mismo estado. */
  const syncDrivesUi = () => {
    for (const id of ['btnLabDrives', 'btnLabDrives3']) {
      const b = $(id);
      if (!b) continue;
      b.setAttribute('aria-pressed', String(!!S.labDrives));
      b.classList.toggle('on', !!S.labDrives);
    }
  };
  const toggleDrives = () => {
    S.labDrives = !S.labDrives;
    syncDrivesUi();
    if (S.labDrives) {
      const res = applyLabToCircuit();
      if (res && !res.notes.length && !res.chips) {
        setStatus(t('La placa manda: monta un integrado y cablea; el plano y la tabla se harán solos.'));
      }
    } else {
      setStatus(t('La placa ya no manda: el esquemático vuelve a ser lo que edites en él.'));
    }
  };
  syncDrivesUi();
  for (const id of ['btnLabDrives', 'btnLabDrives3']) {
    const b = $(id);
    if (b) b.addEventListener('click', toggleDrives);
  }

  const del = $('btnDel2d');
  if (del) del.addEventListener('click', deleteSelection);
  const del3 = $('btnDel3');
  if (del3) del3.addEventListener('click', deleteSelection);

  const rot = $('btnRot2d');
  if (rot) rot.addEventListener('click', () => rotateChip());
  const dup = $('btnDup2d');
  if (dup) dup.addEventListener('click', () => duplicateChip());
  /* El 3D es el mismo montaje, así que girar, duplicar y ordenar son las
     mismas funciones. Faltaban sus botones: en la vista 3D no había
     forma de girar un integrado sin irse al 2D. */
  const rot3 = $('btnRot3');
  if (rot3) rot3.addEventListener('click', () => rotateChip());
  const dup3 = $('btnDup3');
  if (dup3) dup3.addEventListener('click', () => duplicateChip());
  const bSvg = $('btnBoardSvg');
  if (bSvg) bSvg.addEventListener('click', () => exportDrawing(el.svg2d, 'svg', 'montaje'));
  const bPng = $('btnBoardPng');
  if (bPng) bPng.addEventListener('click', () => exportDrawing(el.svg2d, 'png', 'montaje'));
  const bPdf = $('btnBoardPdf');
  if (bPdf) bPdf.addEventListener('click', () => exportDrawing(el.svg2d, 'pdf', 'montaje', t('Montaje en protoboard')));
  const b3Png = $('btnBoard3Png');
  if (b3Png) b3Png.addEventListener('click', exportSnapshot3d);

  /* Encuadrar el 3D: después de orbitar y acercarse no hay forma de
     volver al encuadre inicial si no es con un botón. */
  const fit3 = $('btnFit3');
  if (fit3) fit3.addEventListener('click', () => { if (view3d) view3d.reset(); });

  /* Punto de vista: la diagonal de siempre, la vertical para contar
     columnas y el frente y el lado para leer la serigrafía de un
     integrado. Orbitar a mano nunca deja la cámara exactamente vertical,
     y en la vertical el montaje se lee como el 2D. */
  const v3 = $('view3Sel');
  if (v3) {
    v3.addEventListener('change', () => {
      if (view3d) view3d.setView(v3.value);
    });
  }

  /* ---------- análisis del 3D (Voltaje / Corriente) ----------
     CRUMB tiene un `AnalysisTool` que apaga el suelo y colorea por tensión
     o por corriente. Aquí el dato lo pone `netLoad()` y la vista sólo
     pinta; por eso el desplegable cambia el modo, repinta y actualiza la
     leyenda, que es lo único que explica el color. */
  const vm3 = $('viewMode3Sel');
  if (vm3) {
    vm3.addEventListener('change', () => {
      S.viewMode3d = vm3.value === 'volt' || vm3.value === 'curr' ? vm3.value : 'std';
      if (view3d) view3d.setViewMode(S.viewMode3d);
      renderViews();
      syncLegend();
    });
  }

  const proj3 = $('btnProj3');
  if (proj3) {
    proj3.addEventListener('click', () => {
      if (!view3d) return;
      S.proj3d = S.proj3d === 'ortho' ? 'persp' : 'ortho';
      view3d.setProjection(S.proj3d);
      proj3.setAttribute('aria-pressed', S.proj3d === 'ortho' ? 'true' : 'false');
      setStatus(S.proj3d === 'ortho'
        ? t('Proyección ortogonal: sin escorzo, para contar columnas.')
        : t('Proyección en perspectiva.'));
    });
  }

  const grid3 = $('btnGrid3');
  if (grid3) {
    grid3.addEventListener('click', () => {
      if (!view3d) return;
      S.grid3d = !S.grid3d;
      view3d.setGrid(S.grid3d);
      grid3.setAttribute('aria-pressed', S.grid3d ? 'true' : 'false');
    });
  }

  for (const id of ['btnTidy', 'btnTidy3']) {
    const b = $(id);
    if (b) b.addEventListener('click', tidyBoard);
  }

  /* ---------- guía de montaje ----------
     La misma guía en el 2D y en el 3D (ids con y sin el 3). El paso se
     deduce del montaje cada vez que se pinta, así que añadir una pieza o
     tender un cable cambia la lista sin que nadie la mantenga a mano.
     Los botones del panel van por delegación (`data-guide`), porque el
     panel se repinta entero en cada paso. */
  for (const id of ['btnGuide2d', 'btnGuide3d']) {
    const b = $(id);
    if (b) b.addEventListener('click', () => toggleGuide());
  }

  el.side.addEventListener('click', ev => {
    /* Las dos caras del símbolo del subcircuito: disposición y apariencia. */
    const artTab = ev.target.closest('[data-art-tab]');
    if (artTab) {
      S.artTab = artTab.getAttribute('data-art-tab') === 'lay' ? 'lay' : 'art';
      renderSide();
      return;
    }
    const layBtn = ev.target.closest('[data-lay]');
    if (layBtn) {
      moveSubPin(Number(layBtn.getAttribute('data-lay-i')), layBtn.getAttribute('data-lay'));
      return;
    }

    /* Puntos de control del símbolo: un tirador elige el vértice, y la
       cruz del medio de un segmento añade uno justo ahí. */
    const cpAdd = ev.target.closest('[data-cp-add]');
    if (cpAdd) {
      const [ln, sg] = String(cpAdd.getAttribute('data-cp-add')).split(':').map(Number);
      S.artSel = { line: ln, i: sg };
      addControlPoint(sg);
      return;
    }
    const cp = ev.target.closest('[data-cp]');
    if (cp) {
      const [ln, i] = String(cp.getAttribute('data-cp')).split(':').map(Number);
      S.artSel = { line: ln, i };
      renderSide();
      return;
    }
    const cpBtn = ev.target.closest('[data-art-cp]');
    if (cpBtn) {
      if (cpBtn.getAttribute('data-art-cp') === 'add') addControlPoint();
      else removeControlPoint();
      return;
    }

    /* Apariencia del subcircuito: aplicar, poner el ejemplo o quitarla. */
    const artApply = ev.target.closest('[data-art-apply]');
    if (artApply) {
      const comp = circuitCompById(S.circuit, artApply.getAttribute('data-art-apply'));
      const box = $('artText');
      if (!comp) return;
      const parsed = parseArt(box ? box.value : '');
      if (parsed.error) { setStatus(t('La apariencia tiene un error: {msg}', { msg: parsed.error }), true); return; }
      setSubArt(comp.subName, box ? box.value : '');
      artDraftClear();
      renderSide();
      setStatus(parsed.shapes.length
        ? t('Apariencia aplicada a «{name}».', { name: comp.subName })
        : t('«{name}» vuelve a verse como una caja con sus patas.', { name: comp.subName }));
      return;
    }
    const artSample = ev.target.closest('[data-art-sample]');
    if (artSample) {
      const comp = circuitCompById(S.circuit, artSample.getAttribute('data-art-sample'));
      const box = $('artText');
      if (box) { box.value = ART_EJEMPLO; box.focus(); }
      if (comp) artDraftSet(comp, ART_EJEMPLO, null);
      return;
    }
    const artClear = ev.target.closest('[data-art-clear]');
    if (artClear) {
      const comp = circuitCompById(S.circuit, artClear.getAttribute('data-art-clear'));
      if (!comp) return;
      setSubArt(comp.subName, '');
      artDraftClear();
      renderSide();
      setStatus(t('«{name}» vuelve a verse como una caja con sus patas.', { name: comp.subName }));
      return;
    }

    /* Hojas: abrir una, añadir una en blanco o marcar la abierta como
       principal. */
    const sheetBtn = ev.target.closest('[data-sheet]');
    if (sheetBtn) { openSheet(sheetBtn.getAttribute('data-sheet')); return; }
    if (ev.target.closest('[data-sheet-new]')) { addSheet(); return; }
    if (ev.target.closest('[data-sheet-main]')) { setMainSheet(); return; }

    /* Guía de montaje: cerrar, avanzar, retroceder o saltar a un paso. */
    const gbtn = ev.target.closest('[data-guide]');
    if (gbtn) {
      const what = gbtn.getAttribute('data-guide');
      if (what === 'close') toggleGuide(false);
      else if (what === 'prev') guideGo((S.guide ? S.guide.i : 0) - 1);
      else if (what === 'next') guideGo((S.guide ? S.guide.i : 0) + 1);
      else if (what.indexOf('step:') === 0) guideGo(Number(what.slice(5)));
      return;
    }

    /* Vectores de prueba: cargar los de la tabla o ejecutarlos. */
    const vecBtn = ev.target.closest('[data-vec]');
    if (vecBtn) {
      if (vecBtn.getAttribute('data-vec') === 'fromTable') loadVectorsFromTable();
      else runTestVectors();
      return;
    }

    if (ev.target.closest('#btnResetLab')) { resetLab(); return; }

    /* Una fila de la tabla: lleva el circuito a ese estado, aquí y en
       las tres vistas a la vez (mismas entradas, mismos interruptores). */
    const ttRow = ev.target.closest('[data-tt-row]');
    if (ttRow) {
      const bits = rowBits(Number(ttRow.getAttribute('data-tt-row')), S.nVars);
      VAR_NAMES.slice(0, S.nVars).forEach((name, i) => {
        S.inputs[name] = bits[i];
        const sw = S.lab.comps.find(c => c.kind === 'switch' && c.name === name);
        if (sw) sw.closed = !!bits[i];
      });
      recalc();
      renderAll();
      return;
    }

    const schInput = ev.target.closest('[data-sch-input]');
    if (schInput) {
      S.inputs[schInput.getAttribute('data-sch-input')] = Number(schInput.getAttribute('data-val')) || 0;
      renderAll();
      return;
    }

    /* Un desplegable dentro de una fila no es un clic en la fila. */
    if (ev.target.closest('select')) return;

    if (ev.target.closest('#btnClearPla')) {
      const comp = S.selChip ? compById(S.lab, S.selChip) : null;
      const def = comp ? chipDef(comp.type) : null;
      if (comp && def && def.programmable) {
        comp.state = def.init();
        recalc();
        renderAll();
        commit('pla');
      }
      return;
    }

    const cin = ev.target.closest('[data-pla-in]');
    if (cin) {
      const comp = S.selChip ? compById(S.lab, S.selChip) : null;
      const def = comp ? chipDef(comp.type) : null;
      if (comp && def && def.programmable) {
        const [i, j] = cin.getAttribute('data-pla-in').split(':').map(Number);
        cyclePlaIn(comp, def, i, j);
        recalc();
        renderAll();
        commit('pla');
      }
      return;
    }

    const cout = ev.target.closest('[data-pla-out]');
    if (cout) {
      const comp = S.selChip ? compById(S.lab, S.selChip) : null;
      const def = comp ? chipDef(comp.type) : null;
      if (comp && def && def.programmable) {
        const [i, j] = cout.getAttribute('data-pla-out').split(':').map(Number);
        togglePlaOut(comp, def, i, j);
        recalc();
        renderAll();
        commit('pla');
      }
      return;
    }

    /* Cable plano: agrupar los paralelos, o deshacerlo. */
    const gb = ev.target.closest('[data-group-bus]');
    if (gb) { groupSelectedWire(); return; }
    const ub = ev.target.closest('[data-ungroup-bus]');
    if (ub) { ungroupSelectedBus(ub.getAttribute('data-ungroup-bus')); return; }

    const li = ev.target.closest('[data-chip]');
    if (li) { S.selChip = li.getAttribute('data-chip'); S.selWire = null; S.selBus = null; renderSide(); renderViews(); return; }

    const part = ev.target.closest('[data-comp]');
    if (part && part.getAttribute('data-comp')) {
      togglePart(part.getAttribute('data-comp'));
      return;
    }

    const sw = ev.target.closest('[data-var]');
    if (sw) { toggleInput(sw.getAttribute('data-var')); return; }

    /* Vaciar la traza de un osciloscopio concreto: el estado vive en la
       pieza, así que se borra allí y se repinta. */
    const sc = ev.target.closest('[data-scope-clear]');
    if (sc) {
      const comp = circuitCompById(S.circuit, sc.getAttribute('data-scope-clear'));
      if (comp) { libState(comp).tr = []; renderAll(); commit('traza'); }
      return;
    }

    /* Abrir la ventana grande con los canales de esta pieza. La traza del
       panel se queda donde está: es el vistazo, y la ventana es el
       detalle. */
    const scOpen = ev.target.closest('[data-scope-open]');
    if (scOpen) {
      const comp = circuitCompById(S.circuit, scOpen.getAttribute('data-scope-open'));
      if (comp) openScopeFor(comp);
      return;
    }

    /* La traza a CSV: la ventana del osciloscopio son 56 px de alto, y ahí
       no se mira un flanco, se adivina. En una hoja de cálculo sí. */
    const scCsv = ev.target.closest('[data-scope-csv]');
    if (scCsv) {
      const comp = circuitCompById(S.circuit, scCsv.getAttribute('data-scope-csv'));
      if (!comp) return;
      const serie = scopeSeries(comp);
      if (!serie.length || !serie.some(s => s && s.length)) {
        setStatus(t('El osciloscopio no tiene muestras todavía.'), true);
        return;
      }
      downloadText(scopeCsv(serie, comp.nIns || 4), 'traza-osciloscopio.csv', 'text/csv;charset=utf-8');
      setStatus(t('Traza del osciloscopio descargada.'));
      return;
    }
  });

  /* Frecuencia de un reloj: se guarda en la pieza, así que dos relojes
     pueden correr a ritmos distintos sobre la misma placa. */
  /* Mientras se escribe en los vectores no se redibuja el panel: se
     guarda el texto y ya está. Redibujar en cada tecla movería el cursor
     al principio. */
  el.side.addEventListener('input', ev => {
    const box = ev.target.closest('#vecText');
    if (box) S.vectors.text = box.value;

    /* Vista previa de la apariencia: se repinta SÓLO el dibujo, no el
       panel, para no perder el cursor ni el foco en mitad de una línea. */
    const art = ev.target.closest('#artText');
    if (art) {
      const comp = selectedSub();
      if (comp) S.artDraft = { id: comp.id, text: art.value };
      const svg = el.side.querySelector('.sd-artpreview');
      if (svg) svg.innerHTML = artPreviewMarkup(art.value, S.artSel);
    }
  });

  /* ---------- la rejilla del divisor ----------
     Se escucha en el panel entero porque la rejilla se repinta en cada
     cambio: un `addEventListener` por casilla se perdería al primer
     repintado. */
  const divisorSel = () => {
    if (!S.selComp || S.selComp.kind !== 'lib') return null;
    const c = circuitCompById(S.circuit, S.selComp.id);
    return c && c.lib === 'splitter' ? c : null;
  };

  el.side.addEventListener('change', ev => {
    const campo = ev.target.closest('[data-split]');
    if (!campo) return;
    const comp = divisorSel();
    if (!comp || lockedOut()) return;
    const i = Number(campo.getAttribute('data-split-i'));
    const cual = campo.getAttribute('data-split');
    const groups = splitterGroups(comp).map(g => ({ ...g }));
    if (!groups[i]) return;
    groups[i][cual] = Number(campo.value);
    writeSplitter(comp, groups);
    afterLibChange('param');
  });

  el.side.addEventListener('click', ev => {
    const add = ev.target.closest('[data-split-add]');
    const del = ev.target.closest('[data-split-del]');
    if (!add && !del) return;
    const comp = divisorSel();
    if (!comp || lockedOut()) return;
    const groups = splitterGroups(comp).map(g => ({ ...g }));
    if (add) {
      /* La rama nueva continúa donde acaba la última: es lo que se quiere
         el 90 % de las veces (repartir 8 bits en trozos). */
      const last = groups[groups.length - 1];
      const lo = last ? last.lo + last.w : 0;
      groups.push({ lo: Math.min(15, lo), w: 1 });
    } else {
      const i = Number(del.getAttribute('data-split-del'));
      if (groups.length > 1) groups.splice(i, 1);
    }
    writeSplitter(comp, groups);
    afterLibChange('param');
  });

  el.side.addEventListener('change', ev => {
    const param = ev.target.closest('[data-lib-param]');
    if (param && S.selComp && S.selComp.kind === 'lib') {
      const comp = circuitCompById(S.circuit, S.selComp.id);
      if (comp) applyLibParam(comp, param.getAttribute('data-lib-param'), ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value);
      return;
    }

    const libStateField = ev.target.closest('[data-lib-state]');
    if (libStateField) {
      const comp = circuitCompById(S.circuit, libStateField.getAttribute('data-lib-state'));
      if (comp) {
        const st = libState(comp);
        st.v = Math.max(0, Math.min((2 ** (comp.bits || 1)) - 1, Math.round(Number(ev.target.value)) || 0));
        renderAll();
        commit('param');
      }
      return;
    }

    /* R y C del monoestable: se guardan tal cual (en kΩ y pF, como el
       datasheet) y el ancho del pulso se recalcula al asentar, así que no
       hay que tocar el estado del pulso que esté corriendo. */
    const rcField = ev.target.closest('[data-rc]');
    if (rcField) {
      const comp = compById(S.lab, rcField.getAttribute('data-rc-chip'));
      const def = comp ? chipDef(comp.type) : null;
      if (comp && def && def.rc) {
        const st = rcState(comp, def);
        const key = rcField.getAttribute('data-rc');
        st.rc[key] = Math.max(0, Number(ev.target.value) || 0);
        renderSide();
        renderViews();
        commit('param');
      }
      return;
    }

    const gateIns = ev.target.closest('[data-gate-ins]');
    if (gateIns) {
      if (lockedOut()) return;
      const id = gateIns.getAttribute('data-gate-ins');
      if (setGateInputs(S.circuit, id, Number(ev.target.value))) {
        S.custom = true;
        recalc();
        renderAll();
        commit('param');
      }
      return;
    }

    const inBits = ev.target.closest('[data-in-bits]');
    if (inBits) {
      const comp = circuitCompById(S.circuit, inBits.getAttribute('data-in-bits'));
      if (comp) {
        comp.bits = Math.max(1, Math.min(32, Math.round(Number(ev.target.value)) || 1));
        pruneWires(S.circuit);
        S.custom = true;
        recalc();
        renderAll();
        commit('param');
      }
      return;
    }

    const sel = ev.target.closest('[data-clock-hz]');
    if (!sel) return;
    const comp = compById(S.lab, sel.getAttribute('data-clock-hz'));
    if (!comp) return;
    comp.hz = Number(sel.value) || 1;
    comp.acc = 0;
    recalc();
    renderViews();
    renderSide();
    commit('param');
  });

  /* Paso de reloj y reinicio del esquemático. El paso captura TODOS los
     biestables a la vez y vuelve a asentar la lógica. */
  const stepSch = $('btnStepSch');
  if (stepSch) stepSch.addEventListener('click', () => {
    pulseClock(S.circuit, S.inputs);
    sampleScopes();
    renderAll();
    setStatus(t('Un paso de reloj.'));
  });
  /* El «Simular» del plano: el reloj del dibujo avanza solo. Usa el
     mismo temporizador que el del 2D, así que no pueden correr dos a la
     vez ni quedar uno encendido al cambiar de vista. */
  const runSch = $('btnRunSch');
  if (runSch) runSch.addEventListener('click', () => startRun(600));
  const resetSch = $('btnResetSch');
  if (resetSch) resetSch.addEventListener('click', () => {
    resetStates(S.circuit);
    clearScopes();
    renderAll();
    setStatus(t('Biestables y memorias reiniciados.'));
  });

  document.addEventListener('keydown', ev => {
    const tag = (ev.target && ev.target.tagName) || '';
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return;
    const mod = ev.ctrlKey || ev.metaKey;
    if (mod && !ev.altKey) {
      const k = String(ev.key).toLowerCase();
      if (k === 'z') { ev.preventDefault(); if (ev.shiftKey) redoStep(); else undoStep(); return; }
      if (k === 'y') { ev.preventDefault(); redoStep(); return; }
      /* Ctrl+S y Ctrl+O, los mismos atajos del traductor. */
      if (k === 's') { ev.preventDefault(); saveToFile(); return; }
      if (k === 'o') { ev.preventDefault(); $('btnOpenFile').click(); return; }
      /* Ctrl+K es «Buscar una acción» en el menú de Logisim. */
      if (k === 'k') { ev.preventDefault(); openSearch(); return; }
      /* Ctrl+D sobre la placa duplica el integrado; en el plano lo
         atiende el editor, que sabe qué pieza hay seleccionada. */
      if (k === 'd' && S.view !== 'sch') { ev.preventDefault(); duplicateChip(); return; }
      /* Zoom del esquemático, como en el traductor. */
      if (S.view === 'sch' && editor) {
        if (k === '0') { ev.preventDefault(); editor.fit(); return; }
        if (k === '=' || k === '+') { ev.preventDefault(); setZoomLabel(editor.zoomByPercent(ZOOM_PCT)); return; }
        if (k === '-') { ev.preventDefault(); setZoomLabel(editor.zoomByPercent(-ZOOM_PCT)); return; }
      }
      return;
    }
    if (!mod && (ev.key === 'r' || ev.key === 'R') && (S.view === '2d' || S.view === '3d')) {
      if (S.selChip) { ev.preventDefault(); rotateChip(); return; }
    }
    const map = { 1: 'table', 2: 'sch', 3: '2d', 4: '3d' };
    if (map[ev.key]) { ev.preventDefault(); setView(map[ev.key]); return; }
    if (ev.key === 'Escape') {
      /* Escape cancela el cable ENTERO, pliegues incluidos: es lo que
         espera quien se ha equivocado de recorrido a mitad. */
      const habia = S.pendingPin || (S.wireVia && S.wireVia.length);
      S.pendingPin = null;
      S.wireVia = [];
      if (view2d) { view2d.clearCable(); view2d.setCableMode(false); }
      if (view3d) { view3d.setCableFrom(null); view3d.setCableVia([]); }
      renderViews();
      if (habia) setStatus(t('Cable cancelado.'));
      return;
    }
    if (ev.key === 'Delete' || ev.key === 'Backspace') {
      /* En el plano la tecla la atiende el editor, que ya sabe qué tiene
         seleccionado. Aquí se corta para no borrar dos veces. */
      if (S.view === 'sch') return;
      if (deleteSelection()) ev.preventDefault();
    }
  });

  /* La barra de menús se monta al final: necesita el estado, el
     historial y el editor ya creados. */
  mountMenus();
}

function initViews() {
  const ideRoot = el.views.ide;
  if (ideRoot && el.ctx.ide) {
    ide = createIde({
      root: ideRoot,
      bar: el.ctx.ide,
      getLab: () => S.lab,
      addUno: code => {
        if (lockedOut()) return null;
        markCustom();
        const c = addMcu(S.lab, code);
        recalc();
        renderAll();
        commit('add');
        setStatus(t('Arduino Uno añadido debajo de la protoboard. Cablea sus patas en el 2D o en el 3D.'));
        return c;
      },
      /* El sketch es parte del montaje: se guarda con él. */
      onCode: () => saveLab(),
      refresh: refreshFromMcu,
      setStatus
    });
    /* Sonda de sólo lectura para las pruebas de navegador. */
    window.__bwide = ide;
  }
  editor = createEditor(el.svgSch, {
    getCircuit: () => S.circuit,
    /* Supr en el plano sólo borra el plano. El editor escucha la misma
       tecla: si no sabe si está a la vista, borra su selección mientras
       se trabaja en el 2D y se van dos piezas de golpe. */
    isActive: () => S.view === 'sch',
    onChange: why => {
      S.custom = true;
      recalc();
      /* Un arrastre no cambia la lógica: mover una compuerta no puede
         reescribir la tabla de verdad. */
      if (why !== 'move' && syncTableFromCircuit()) recalc();
      renderAll();
      /* El editor avisa de cada cambio: colocar, cablear, mover, borrar.
         El historial funde los arrastres por la etiqueta. */
      commit(why);
    },
    onSelect: (sel, all) => { S.selComp = sel; S.selCount = all ? all.length : 0; renderSide(); },
    onActivate: comp => activateComp(comp),
    /* El editor avisa de cada cambio de escala y el widget lo pinta. */
    onZoom: k => setZoomLabel(k),
    /* Y del modo de zoom por zona, que se apaga solo. */
    onZoneModeChange: on => syncZoneUi(on)
  });

  /* Sonda del esquemático: las demás vistas ya tienen la suya
     (`window.__bw2d`, `window.__bw3d`). Sirve para medir el modelo —la
     caja lógica, el giro— sin depender de cómo quedó pintado. */
  window.__bwsch = {
    editor,
    comps: () => S.circuit.comps,
    circuit: () => S.circuit,
    /* La caja LÓGICA de una pieza (ya girada) y el punto de una pata: es
       lo que hay que medir, porque el dibujo incluye rabitos y rótulos. */
    box: id => {
      const c = S.circuit.comps.find(x => x.id === id);
      return c ? circuitCompBox(c) : null;
    },
    pin: (id, i) => {
      const c = S.circuit.comps.find(x => x.id === id);
      return c ? circuitPinPoint(c, i) : null;
    }
  };

  const mirrorOpts = {
    getCircuit: () => S.circuit,
    readOnly: true,
    onActivate: comp => activateComp(comp)
  };
  mirror2d = createEditor($('svgMirror2d'), mirrorOpts);
  mirror3d = createEditor($('svgMirror3d'), mirrorOpts);
  window.addEventListener('resize', () => {
    if (S.view === '2d' && mirror2d) mirror2d.fit();
    if (S.view === '3d' && mirror3d) mirror3d.fit();
  });

  view2d = createView2d(el.svg2d, {
    onChipMove: moveChip,
    onToggle: toggleInput,
    onPin: pickPin,
    onHole: addWireVia,
    onHoleEnd: finishWireAtHole,
    onPart: togglePart,
    onWire: selectWire,
    onBus: selectBus,
    onContext: showBoardContext,
    onSelectChip: id => { S.selChip = id; S.selWire = null; S.selBus = null; renderSide(); renderViews(); },
    onZoneDone: aplicado => {
      syncZone2d(false);
      if (aplicado) setStatus(t('Vista acercada a la zona.'));
    }
  });
  /* --- arrastrar y soltar: de la paleta a la placa --- */
  /* En CRUMB se coge la pieza del estante y se suelta en la placa. Aquí
     igual, en el 2D y en el 3D: la paleta dice QUÉ se arrastra y la
     vista dice DÓNDE cae (`dropAt`). El clic sigue funcionando y la deja
     en el primer hueco libre, que es más rápido cuando no importa dónde. */
  if (el.palette) {
    el.palette.addEventListener('dragstart', ev => {
      const it = ev.target.closest && ev.target.closest('[data-drag-kind]');
      if (!it) return;
      S.drag = { kind: it.getAttribute('data-drag-kind'), id: it.getAttribute('data-drag-id') };
      try {
        ev.dataTransfer.effectAllowed = 'copy';
        ev.dataTransfer.setData('text/plain', S.drag.id);
      } catch (_) { /* sin dataTransfer: se usa S.drag */ }
    });
    el.palette.addEventListener('dragend', () => { S.drag = null; });
  }
  for (const name of ['2d', '3d']) {
    const box = el.views[name];
    if (!box) continue;
    box.addEventListener('dragover', ev => {
      if (!S.drag) return;
      ev.preventDefault();
      try { ev.dataTransfer.dropEffect = 'copy'; } catch (_) { /* nada */ }
      box.classList.add('drop-ok');
    });
    box.addEventListener('dragleave', ev => {
      if (!box.contains(ev.relatedTarget)) box.classList.remove('drop-ok');
    });
    box.addEventListener('drop', ev => {
      ev.preventDefault();
      box.classList.remove('drop-ok');
      dropOnBoard(name, ev);
    });
  }

  /* Mismo handle de sólo lectura que el 3D, para las sondas: el aro del
     agujero y el cable de goma son SVG, pero saber CUÁL es el agujero
     bajo el puntero no se puede deducir del dibujo. */
  window.__bw2d = view2d;
  /* El montaje vivo, de sólo lectura: lo lee la revisión del diseño
     (`js/design/panel.js`), que también sirve al montaje automático,
     el que no se guarda en localStorage. */
  window.__bwlab = () => S.lab;
}

/* El botón «Zoom» del 2D y del 3D. Se enciende, se arrastra el recuadro y
   se apaga solo; con Escape también. */
function syncZone2d(on) {
  const b = $('btnZoom2d');
  if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false');
}
function syncZone3d(on) {
  const b = $('btnZoom3d');
  if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false');
}

/* ============================================================
   8 · Los menús de Logisim
   ------------------------------------------------------------
   Los cinco menús de Logisim con sus 68 entradas, en una barra de
   verdad (`menubar.js`) alimentada por la tabla de `logisim-menu.js`,
   que es la que se coteja contra el Java del descompilado.

   Aquí viven las ACCIONES. Las que ya existían se llaman tal cual
   (guardar, abrir, deshacer…); las que faltaban están en este bloque:
   proyecto nuevo, fusionar dos `.circ`, guardar como, archivos
   recientes, cortar, seleccionar todo, subir/bajar un paso, mover y
   quitar hojas, revertir la apariencia, medio paso y paso completo,
   frecuencia del reloj, estados arriba/abajo, buscar, referencia de la
   biblioteca y «acerca de».

   La regla: si una entrada del menú dice «hecho», aquí hay una función
   que hace algo de verdad. Las que no aplican a una página web no
   llegan a este despachador: el menú las pinta apagadas con su motivo.
   ============================================================ */

let menuBar = null;

/* La etiqueta de cada paso del historial. `commit()` guarda una clave
   corta ('place', 'wire'…); el desplegable de «Historial» necesita una
   frase, y las frases van al diccionario como todo lo que se ve. */
const HIST_LABEL = {
  '': 'Cambio',
  new: 'Proyecto nuevo',
  add: 'Añadir una pieza',
  place: 'Colocar una pieza',
  wire: 'Tender un cable',
  move: 'Mover una pieza',
  turn: 'Girar o espejar',
  rotate: 'Girar',
  order: 'Cambiar el orden',
  param: 'Cambiar un parámetro',
  sheet: 'Cambiar de hoja',
  reset: 'Reiniciar el montaje',
  pla: 'Programar la PLA',
  traza: 'Borrar una traza',
  sub: 'Guardar un subcircuito',
  delete: 'Borrar',
  cell: 'Editar la tabla',
  table: 'Editar la tabla',
  impl: 'Cambiar la implementación',
  gen: 'Generar el circuito',
  example: 'Cargar un ejemplo',
  circ: 'Importar un .circ',
  art: 'Cambiar la apariencia',
  tidy: 'Ordenar la placa',
  paste: 'Pegar',
  cut: 'Cortar',
  dup: 'Duplicar',
  input: 'Cambiar una entrada'
};
const histLabel = key => t(HIST_LABEL[key] || 'Cambio');

/* Lo que el menú pregunta cada vez que se abre: el historial de este
   momento, los archivos recientes, la frecuencia y las bibliotecas. */
function menuData() {
  const e = history.entries();
  return {
    undo: e.undo.map(histLabel),
    redo: e.redo.map(histLabel),
    recent: recentList(),
    tickHz: S.tickHz || 1,
    libs: LIB_GROUPS.map(g => ({ id: g.name, label: g.name }))
  };
}

/* ---------- archivo ---------- */

/* Proyecto nuevo: tabla en blanco, circuito vacío, montaje vacío y sin
   hojas guardadas. Es lo que hace «Archivo → Nuevo» en Logisim, y es la
   única forma de empezar de cero sin borrar pieza a pieza. */
function newProject() {
  if (lockedOut()) return;
  stopRun();
  S.nVars = 3;
  S.nOuts = 1;
  S.mode = 'table';
  S.cells = makeCells(3, 1);
  S.exprs = [''];
  S.impl = 'sop';
  S.custom = false;
  S.labCustom = false;
  S.chipCols = {};
  S.approx = [];
  S.circuit = newCircuit();
  S.lab = createLab();
  S.lab.tickHz = S.tickHz || 1;
  S.sheets = {};
  S.sheetOrder = [];
  S.sheetName = 'main';
  S.mainSheet = 'main';
  S.inputs = blankInputs();
  S.selComp = null;
  S.selChip = null;
  S.selWire = null;
  S.pendingPin = null;
  S.vectors = { text: '', result: null };
  S.simStack = [];
  S.simPos = -1;
  if (el.varSel) el.varSel.value = '3';
  if (el.outSel) el.outSel.value = '1';
  const impl = $('implSel');
  if (impl) impl.value = 'sop';
  saveSheets();
  recalc();
  renderAll();
  renderPalette();
  if (editor) { editor.render(); editor.fit(); }
  commit('new');
  setStatus(t('Proyecto nuevo: tabla en blanco y circuito vacío.'));
}

/* Archivos recientes. Logisim tiene «Abrir reciente» con una lista; aquí
   la lista se guarda en el navegador con la última copia de cada
   circuito, así que se puede reabrir sin volver a buscar el archivo. */
const RECENT_KEY = 'wireboard.digital.recent.v1';

function recentList() {
  try {
    const d = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(d) ? d.filter(r => r && r.name) : [];
  } catch (_) { return []; }
}

function rememberRecent(name, data) {
  const list = recentList().filter(r => r.name !== name);
  list.unshift({ name, at: Date.now(), data });
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 6))); } catch (_) { /* sin sitio */ }
}

function openRecentFile(i) {
  const r = recentList()[i];
  if (!r || !r.data) { setStatus(t('Ese archivo reciente ya no está.'), true); return; }
  if (!applySnapshot(r.data)) { setStatus(t('Ese archivo no es un circuito de breadwire.'), true); return; }
  commit('circ');
  setStatus(t('Circuito abierto: {n} integrados y {c} cables.',
    { n: S.lab.comps.length, c: S.lab.wires.length }));
}

/* Guardar con nombre: el nombre que se escribe es también el que sale
   en «Abrir reciente». */
function saveAsFile(name) {
  const clean = String(name || '').trim() || 'circuito-digital';
  saveToFile(clean);
  const dlg = menuBar && menuBar.dialog;
  if (dlg) dlg.close();
}

/* Fusionar: trae las hojas de otro `.circ` al proyecto que ya está
   abierto, sin pisar nada. Es lo que hace «Archivo → Fusionar» de
   Logisim con dos ficheros; aquí, además, cada hoja traída queda
   disponible como subcircuito para colocarla. */
function mergeCircText(text, fileName) {
  let res = null;
  try { res = importCirc(text); } catch (err) {
    setStatus(t('No se pudo leer «{name}»: {msg}', { name: fileName || '.circ', msg: err.message }), true);
    return;
  }
  if (!res || !res.sheets.length) { setStatus(t('El fichero no tiene ningún circuito.'), true); return; }

  S.sheets[S.sheetName] = { name: S.sheetName, circuit: snapshotCircuit() };
  let added = 0;
  for (const s of res.sheets) {
    /* Un nombre que ya existe se numera en vez de sobrescribirse: fundir
       no puede borrar una hoja del proyecto que se está editando. */
    let name = s.name;
    let n = 2;
    while (S.sheets[name] || name === S.sheetName) name = s.name + ' (' + (n++) + ')';
    S.sheets[name] = { name, circuit: JSON.parse(JSON.stringify(s.circuit)) };
    S.subs[name] = { name, inputs: s.inputs, outputs: s.outputs, circuit: JSON.parse(JSON.stringify(s.circuit)) };
    added++;
  }
  saveSheets();
  saveSubs();
  S.sheetOrder = sheetNames();
  renderAll();
  renderPalette();
  renderSide();
  commit('circ');
  setStatus(t('{n} hojas traídas de «{name}».', { n: added, name: fileName || '.circ' }));
}

/* Abrir un fichero del disco sin `<input>` fijo en el HTML: el mismo
   patrón para fusionar y para lo que haga falta después. */
function pickTextFile(accept, cb) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = accept;
  inp.style.display = 'none';
  document.body.append(inp);
  inp.addEventListener('change', () => {
    const f = inp.files && inp.files[0];
    if (!f) { inp.remove(); return; }
    const r = new FileReader();
    r.onload = () => { try { cb(String(r.result || ''), f.name); } finally { inp.remove(); } };
    r.onerror = () => { inp.remove(); setStatus(t('No se pudo leer el archivo.'), true); };
    r.readAsText(f);
  });
  inp.click();
}

/* Exportar la imagen de lo que se está viendo. En el plano, el
   esquemático; en la placa, el montaje (o la foto del 3D). */
function exportCurrentImage() {
  if (S.view === 'sch') { exportSvgFile(el.svgSch, 'esquematico'); return; }
  if (S.view === '3d') { exportSnapshot3d(); return; }
  if (S.view === '2d') { exportSvgFile(el.svg2d, 'montaje'); return; }
  setStatus(t('La tabla se descarga en CSV desde su propia barra.'), true);
}

function printCurrent() {
  if (S.view === '3d') { exportSnapshot3d(); return; }
  if (S.view === '2d') { exportPdfFile(el.svg2d, 'montaje', { title: t('Montaje en protoboard') }); return; }
  exportPdfFile(el.svgSch, 'esquematico', { title: t('Esquemático') });
}

/* Preferencias: el panel de la tuerca, que es donde viven el tema y el
   idioma. Se abre desde aquí porque el menú de Logisim también las
   tiene en Archivo. */
function openPreferences() {
  const gear = $('themeGear');
  if (gear) { gear.click(); return; }
  setStatus(t('Las preferencias están en la tuerca de la cabecera.'), true);
}

/* ---------- edición ---------- */

function cutSelection() {
  if (!editor || lockedOut()) return;
  if (!editor.copySelection()) { setStatus(t('No hay nada seleccionado para cortar.'), true); return; }
  if (deleteSelection()) setStatus(t('Cortado. Ctrl+V lo pega.'));
}

function selectAllComps() {
  if (!editor) return;
  editor.selectAll();
  setStatus(t('{n} piezas marcadas.', { n: editor.selectionCount() }));
}

function raiseSelection(dir) {
  if (!editor || lockedOut()) return;
  if (!editor.reorderSelection(dir)) { setStatus(t('Elige una pieza para cambiar su orden.'), true); return; }
  setStatus(dir === 'up' ? t('Una capa más cerca.') : t('Una capa más atrás.'));
}

function clearHistoryNow() {
  history.clear();
  updateHistButtons();
  setStatus(t('Historial limpio: lo que hay ahora es el nuevo punto de partida.'));
}

/* ---------- proyecto (hojas) ---------- */

/* Subir o bajar la hoja en la lista. El orden manual manda sobre el
   alfabético, y se guarda con las hojas para que no se pierda. */
function moveSheet(dir) {
  if (lockedOut()) return;
  const names = sheetNames();
  const i = names.indexOf(S.sheetName);
  const j = i + (dir === 'up' ? -1 : 1);
  if (i < 0 || j < 0 || j >= names.length) {
    setStatus(t('Esa hoja ya está en el extremo.'), true);
    return;
  }
  const next = names.slice();
  const tmp = next[i];
  next[i] = next[j];
  next[j] = tmp;
  S.sheetOrder = next;
  saveSheets();
  renderSide();
  commit('sheet');
  setStatus(t('Hoja «{name}» movida.', { name: S.sheetName }));
}

/* Quitar la hoja abierta y abrir otra. Logisim no deja quedarse sin
   circuitos y aquí tampoco: con una sola hoja, no se hace nada. */
function removeSheet() {
  if (lockedOut()) return;
  const names = sheetNames();
  if (names.length < 2) {
    setStatus(t('Un proyecto necesita al menos una hoja.'), true);
    return;
  }
  const going = S.sheetName;
  const nextName = names.find(n => n !== going);
  const data = S.sheets[nextName];
  if (!data) { setStatus(t('No se pudo abrir otra hoja.'), true); return; }

  delete S.sheets[nextName];
  S.circuit = JSON.parse(JSON.stringify(data.circuit));
  S.sheetName = nextName;
  if (S.mainSheet === going) S.mainSheet = nextName;
  S.sheetOrder = names.filter(n => n !== going);
  S.custom = true;
  S.chipCols = {};
  S.selComp = null;
  S.selChip = null;
  S.selWire = null;
  S.pendingPin = null;
  S.labCustom = false;
  stopRun();
  saveSheets();
  recalc();
  renderAll();
  renderPalette();
  if (editor) { editor.render(); editor.fit(); }
  commit('sheet');
  setStatus(t('Hoja «{name}» quitada.', { name: going }));
}

/* Revertir la apariencia: el subcircuito vuelve a verse como una caja
   con sus patas, que es el dibujo por defecto. */
function revertAppearance() {
  if (lockedOut()) return;
  const comp = selectedSub();
  if (!comp) { setStatus(t('Elige una instancia de subcircuito para revertir su dibujo.'), true); return; }
  setSubArt(comp.subName, '');
  renderSide();
  setStatus(t('«{name}» vuelve a verse como una caja con sus patas.', { name: comp.subName }));
}

function selectedSub() {
  if (!S.selComp || S.selComp.kind !== 'lib') return null;
  const c = circuitCompById(S.circuit, S.selComp.id);
  return c && c.lib === 'sub' ? c : null;
}

/* ---------- puntos de control del símbolo ----------
   Lo mismo que «Añadir/Quitar punto de control» de Logisim, sobre el
   texto del dibujo. Se trabaja sobre un borrador (`S.artDraft`) para que
   pinchar un tirador no borre lo que hay escrito sin aplicar: el panel se
   repinta entero y el textarea se rellena del borrador. */
function artDraftSet(comp, text, sel) {
  S.artDraft = { id: comp.id, text };
  S.artSel = sel || null;
  const box = $('artText');
  if (box) box.value = text;
  const svg = document.querySelector('#side .sd-artpreview');
  if (svg) svg.innerHTML = artPreviewMarkup(text, S.artSel);
}

function artDraftClear() {
  S.artDraft = null;
  S.artSel = null;
}

function addControlPoint(seg) {
  if (lockedOut()) return;
  const comp = selectedSub();
  if (!comp) { setStatus(t('Elige una instancia de subcircuito para editar su símbolo.'), true); return; }
  const res = artAddControl(subArtText(comp), S.artSel ? S.artSel.line : null, seg == null ? null : seg);
  if (res.error) { setStatus(t('No se puede añadir el punto: {msg}', { msg: t(res.error) }), true); return; }
  artDraftSet(comp, res.text, { line: res.line, i: res.i });
  setStatus(t('Punto de control añadido. «Aplicar a la hoja» lo guarda.'));
}

function removeControlPoint() {
  if (lockedOut()) return;
  const comp = selectedSub();
  if (!comp) { setStatus(t('Elige una instancia de subcircuito para editar su símbolo.'), true); return; }
  const res = artRemoveControl(subArtText(comp), S.artSel ? S.artSel.line : null, S.artSel ? S.artSel.i : null);
  if (res.error) { setStatus(t('No se puede quitar el punto: {msg}', { msg: t(res.error) }), true); return; }
  artDraftSet(comp, res.text, { line: res.line, i: res.i });
  setStatus(t('Punto de control quitado. «Aplicar a la hoja» lo guarda.'));
}

/* Editar la apariencia: abre el panel del subcircuito seleccionado. Si
   no hay ninguno, se dice cómo llegar a él en vez de abrir un panel
   vacío que parece roto. */
function openAppearanceEditor() {
  const comp = selectedSub();
  if (!comp) {
    setStatus(t('Para editar la apariencia, selecciona una instancia de subcircuito en el plano.'), true);
    return;
  }
  if (S.view !== 'sch') setView('sch');
  S.artTab = 'art';
  renderSide();
  const box = $('artText');
  if (box) { box.focus(); box.select && box.select(); }
  setStatus(t('Apariencia de «{name}»: escribe trazos y se ven al momento.', { name: comp.subName }));
}

/* Cargar una biblioteca: deja la paleta filtrada por esa familia. Es lo
   que en Logisim es «Cargar biblioteca incorporada», con las familias
   que aquí existen de verdad. */
function loadLibrary(name) {
  S.palGroup = name || '';
  renderPalette();
  if (name) setStatus(t('Paleta filtrada por «{name}».', { name }));
}

function unloadLibraries() {
  S.palGroup = '';
  S.palFilter = '';
  renderPalette();
  setStatus(t('Paleta sin filtro: están todas las piezas.'));
}

/* ---------- simular ---------- */

/* «Paso» en Logisim propaga sin mover el reloj. Es lo que aquí se hace
   con `settle`; mover los relojes es «medio paso». */
function stepPropagate() {
  if (S.view === 'sch') { renderAll(); }
  else { settle(S.lab); afterInput(); }
  simPush();
  setStatus(t('Un paso de propagación: el reloj no se ha movido.'));
}

function tickHalfStep() {
  if (S.view === 'sch') {
    pulseClock(S.circuit, S.inputs);
    sampleScopes();
    renderAll();
  } else {
    tick(S.lab);
    afterInput();
  }
  simPush();
  setStatus(t('Medio paso de reloj.'));
}

function tickFullStep() {
  for (let i = 0; i < 2; i++) {
    if (S.view === 'sch') pulseClock(S.circuit, S.inputs);
    else tick(S.lab);
  }
  if (S.view === 'sch') { sampleScopes(); renderAll(); } else afterInput();
  simPush();
  setStatus(t('Un paso de reloj completo.'));
}

/* ---------- pila de estados de la simulación ----------
   Logisim guarda un estado por tick y deja subir y bajar por ellos
   («Subir un estado» / «Bajar un estado»). Aquí se guarda la foto de lo
   que puede cambiar al simular —el estado de los biestables, los
   relojes y los interruptores—, no el circuito: deshacer un tick no
   puede mover una pieza de sitio. */
const SIM_STACK_MAX = 60;

function simSnapshot() {
  const pick = c => {
    const o = { id: c.id };
    if (c.state !== undefined && c.state !== null) o.state = clone(c.state);
    if (c.value !== undefined) o.value = c.value;
    if (c.acc !== undefined) o.acc = c.acc;
    if (c.closed !== undefined) o.closed = c.closed;
    if (c.pressed !== undefined) o.pressed = c.pressed;
    return o;
  };
  return {
    lab: S.lab.comps.map(pick),
    circuit: S.circuit.comps.map(pick),
    time: S.lab.time || 0
  };
}

function simPush() {
  if (!Array.isArray(S.simStack)) { S.simStack = []; S.simPos = -1; }
  S.simStack.length = Math.max(0, S.simPos + 1);
  S.simStack.push(simSnapshot());
  if (S.simStack.length > SIM_STACK_MAX) S.simStack.shift();
  S.simPos = S.simStack.length - 1;
}

function simRestore(snap) {
  const put = (comp, o) => {
    if (!comp) return;
    if (o.state !== undefined) comp.state = clone(o.state);
    if (o.value !== undefined) comp.value = o.value;
    if (o.acc !== undefined) comp.acc = o.acc;
    if (o.closed !== undefined) comp.closed = o.closed;
    if (o.pressed !== undefined) comp.pressed = o.pressed;
  };
  for (const o of snap.lab || []) put(compById(S.lab, o.id), o);
  for (const o of snap.circuit || []) put(circuitCompById(S.circuit, o.id), o);
  S.lab.time = snap.time || 0;
  settle(S.lab);
  renderAll();
}

function stateUp() {
  if (!Array.isArray(S.simStack) || S.simPos <= 0) { setStatus(t('No hay estados anteriores.'), true); return; }
  S.simPos--;
  simRestore(S.simStack[S.simPos]);
  setStatus(t('Estado {n} de {total}.', { n: S.simPos + 1, total: S.simStack.length }));
}

function stateDown() {
  if (!Array.isArray(S.simStack) || S.simPos >= S.simStack.length - 1) { setStatus(t('No hay estados posteriores.'), true); return; }
  S.simPos++;
  simRestore(S.simStack[S.simPos]);
  setStatus(t('Estado {n} de {total}.', { n: S.simPos + 1, total: S.simStack.length }));
}

/* Frecuencia del reloj de la simulación. Logisim la llama «tick
   frequency» y va de 0,25 Hz a 2 MHz; aquí el rango es el que se puede
   ver en pantalla (de 0,25 a 64 Hz). */
function setTickHz(hz) {
  const f = Number(hz) || 1;
  S.tickHz = f;
  /* El laboratorio también: el 74123 cuenta su pulso en ticks de esta
     frecuencia, como la «tick frequency» de Logisim. */
  S.lab.tickHz = f;
  /* Y el plano, que tiene su propio contador de pasos. */
  S.circuit.tickHz = f;
  runMs = Math.max(16, Math.round(1000 / f));
  for (const sel of document.querySelectorAll('.speed-sel')) {
    const value = String(runMs);
    if (!Array.from(sel.options).some(o => o.value === value)) {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = (f < 1 ? String(f).replace('.', ',') : f) + ' Hz';
      sel.append(opt);
    }
    sel.value = value;
  }
  if (S.running) { stopRun(); startRun(runMs); }
  setStatus(t('El reloj avanza a {hz} Hz.', { hz: f }));
}

/* Habilitar o deshabilitar el reloj: con el reloj apagado, «Simular»
   sigue propagando pero los relojes no conmutan, que es lo que hace
   «Ticks Enabled» desmarcado en Logisim. */
function toggleTickEnable() {
  S.tickOff = !S.tickOff;
  setStatus(S.tickOff ? t('Reloj detenido: los biestables no cambian solos.')
    : t('Reloj en marcha.'));
}

/* ---------- ayuda ---------- */

function openSearch() {
  if (!menuBar) return;
  const dlg = menuBar.dialog;
  const html =
    `<div class="mb-search"><input id="mbSearchBox" type="search" ` +
    `placeholder="${escapeAttr(t('Escribe el nombre de una acción…'))}" aria-label="${escapeAttr(t('Buscar una acción'))}"></div>` +
    `<div class="mb-results" id="mbResults"></div>`;
  dlg.open(t('Buscar una acción'), html, (body, hide) => {
    const box = body.querySelector('#mbSearchBox');
    const list = body.querySelector('#mbResults');
    const paint = () => {
      const hits = searchActions(box.value);
      list.innerHTML = hits.length ? hits.map(item => {
        const na = item.st === 'na';
        return `<button class="mb-result" type="button" data-act="${na ? '' : item.act || item.id}"${na ? ' disabled' : ''}>` +
          `<span class="mb-where">${escapeHtml(t(menuName(item.menu)))}</span>` +
          `<span class="mb-lbl">${escapeHtml(t(item.label))}</span>` +
          (na ? `<span class="mb-na">${escapeHtml(t('no aplica'))}</span>` : item.key ? `<kbd>${escapeHtml(item.key)}</kbd>` : '') +
          `</button>`;
      }).join('') : `<div class="mb-empty">${escapeHtml(t('Ninguna acción se llama así.'))}</div>`;
    };
    list.addEventListener('click', ev => {
      const b = ev.target.closest('.mb-result');
      if (!b || b.disabled) return;
      const act = b.getAttribute('data-act');
      hide();
      if (act) runMenuAction(act);
    });
    box.addEventListener('input', paint);
    paint();
    box.focus();
  });
}

const MENU_NAMES = { file: 'Archivo', edit: 'Edición', project: 'Proyecto', simulate: 'Simular', help: 'Ayuda' };
const menuName = id => MENU_NAMES[id] || id;

/* Referencia de la biblioteca: qué piezas hay, agrupadas como en la
   paleta. Es el «Library Reference» de la ayuda de Logisim, con lo que
   aquí existe de verdad. */
function openLibraryReference() {
  if (!menuBar) return;
  const libRows = LIB_GROUPS.map(g =>
    `<h3>${escapeHtml(t(g.name))}</h3><ul>` +
    g.keys.filter(k => LIB_DEFS[k]).map(k => `<li><code>${escapeHtml(t(LIB_DEFS[k].label))}</code></li>`).join('') +
    `</ul>`).join('');
  const chipRows = CHIP_GROUPS.map(g => {
    const list = g.chips.filter(id => chipDef(id));
    return `<h3>${escapeHtml(t(g.name))} · ${list.length}</h3><ul>` +
      list.map(id => `<li><code>${chipDef(id).name}</code> · ${escapeHtml(t(chipDef(id).title))}</li>`).join('') +
      `</ul>`;
  }).join('');
  const total = CHIP_GROUPS.reduce((n, g) => n + g.chips.filter(id => chipDef(id)).length, 0);
  menuBar.dialog.open(t('Referencia de la biblioteca'),
    `<p>${escapeHtml(t('{n} integrados en la paleta de la placa, {m} piezas en la biblioteca del plano.', { n: total, m: Object.keys(LIB_DEFS).length }))}</p>` +
    libRows + chipRows);
}

/* Acerca de: las cifras del proyecto y la paridad con Logisim, que es lo
   que se viene a mirar cuando alguien pregunta «¿esto está acabado?». */
function openAbout() {
  if (!menuBar) return;
  const st = menuStats();
  const chips = CHIP_GROUPS.reduce((n, g) => n + g.chips.filter(id => chipDef(id)).length, 0);
  menuBar.dialog.open(t('Acerca de breadwire'),
    `<p><b>breadwire</b> · ${escapeHtml(t('entorno de electrónica digital'))}</p>` +
    `<p>${escapeHtml(t('Traduce un esquemático a un montaje en protoboard (2D y 3D) y simula lo que monta.'))}</p>` +
    `<h3>${escapeHtml(t('Paridad con Logisim'))}</h3>` +
    `<table><tr><th>${escapeHtml(t('Entradas de menú'))}</th><td>${st.total}</td></tr>` +
    `<tr><th>${escapeHtml(t('Hechas aquí'))}</th><td class="mb-ok">${st.hecho}</td></tr>` +
    `<tr><th>${escapeHtml(t('No aplican a una página web'))}</th><td class="mb-na-txt">${st.na}</td></tr>` +
    `<tr><th>${escapeHtml(t('Integrados en la paleta'))}</th><td>${chips}</td></tr>` +
    `<tr><th>${escapeHtml(t('Piezas de biblioteca'))}</th><td>${Object.keys(LIB_DEFS).length}</td></tr></table>` +
    `<p class="mb-na-txt">${escapeHtml(t('Las entradas que no aplican se quedan en el menú, apagadas y con su motivo: esconderlas daría a entender que no existen.'))}</p>`);
}

/* Analizar el circuito: la expresión mínima de cada salida y los
   problemas de cableado que ve el motor. */
function openAnalyze() {
  if (!menuBar) return;
  const res = analyze(S.circuit);
  const rows = [];
  for (let o = 0; o < S.nOuts; o++) {
    const ex = expressionOf(S.cells, o, S.nVars, exprFormat());
    rows.push(`<tr><th>${escapeHtml(OUT_NAMES[o])}</th>` +
      `<td><code>${escapeHtml(ex.expression || '0')}</code></td>` +
      `<td>${escapeHtml(summaryOf(S.cells, o, S.nVars, exprFormat()))}</td></tr>`);
  }
  const probs = (res.problems || []).map(p => `<li>${escapeHtml(t(p.message))}</li>`).join('');
  menuBar.dialog.open(t('Analizar el circuito'),
    `<table><tr><th>${escapeHtml(t('Salida'))}</th><th>${escapeHtml(t('Expresión mínima'))}</th><th>${escapeHtml(t('Minterms'))}</th></tr>${rows.join('')}</table>` +
    `<h3>${escapeHtml(t('Cableado'))}</h3>` +
    (probs ? `<ul>${probs}</ul>` : `<p class="mb-ok">${escapeHtml(t('Sin problemas de cableado.'))}</p>`));
}

/* Estadísticas del circuito: lo que se mira para saber si el montaje es
   razonable antes de ponerse a cablear. */
function openStats() {
  if (!menuBar) return;
  const counts = countByType(S.circuit);
  const gateRows = Object.entries(counts).map(([type, n]) =>
    `<tr><th>${escapeHtml(gateLabel(type, 2))}</th><td>${n}</td></tr>`).join('');
  const nets = buildNets(S.circuit);
  const chips = S.lab.comps.filter(c => c.kind === 'chip').length;
  const modules = S.lab.comps.filter(c => c.kind === 'module').length;
  menuBar.dialog.open(t('Estadísticas del circuito'),
    `<table>${gateRows}` +
    `<tr><th>${escapeHtml(t('Integrados'))}</th><td>${chips}</td></tr>` +
    `<tr><th>${escapeHtml(t('Piezas de biblioteca'))}</th><td>${modules}</td></tr>` +
    `<tr><th>${escapeHtml(t('Cables'))}</th><td>${S.circuit.wires.length}</td></tr>` +
    `<tr><th>${escapeHtml(t('Cables de la placa'))}</th><td>${S.lab.wires.length}</td></tr>` +
    `<tr><th>${escapeHtml(t('Redes'))}</th><td>${nets.netList.length}</td></tr>` +
    `<tr><th>${escapeHtml(t('Profundidad'))}</th><td>${circuitDepth(S.circuit)}</td></tr>` +
    `<tr><th>${escapeHtml(t('Hojas'))}</th><td>${sheetNames().length}</td></tr>` +
    `<tr><th>${escapeHtml(t('Subcircuitos'))}</th><td>${Object.keys(S.subs || {}).length}</td></tr></table>`);
}

function runTutorial() {
  const start = document.querySelector('[data-tutorial-start]');
  if (start) { start.click(); return; }
  setStatus(t('El tutorial está en la tuerca de la cabecera, en «Cómo usar breadwire».'));
}

/* ---------- el despachador ---------- */
function runMenuAction(act, arg) {
  const a = arg || {};
  switch (act) {
    /* Archivo */
    case 'new': newProject(); break;
    case 'merge': pickTextFile('.circ,.xml,text/xml,application/xml', mergeCircText); break;
    case 'open': if (el.btnOpenFile) el.btnOpenFile.click(); break;
    case 'openRecent': openRecentFile(a.n || 0); break;
    case 'save': saveToFile(); break;
    case 'saveAs': askSaveName(); break;
    case 'exportProject': exportProjectFile(); break;
    case 'genVhdl': exportVhdl(); break;
    case 'exportImage': exportCurrentImage(); break;
    case 'print': printCurrent(); break;
    case 'prefs': case 'options': openPreferences(); break;

    /* Edición */
    case 'undo': undoStep(); break;
    case 'redo': redoStep(); break;
    case 'undoTo': history.undoSteps(a.n || 1); updateHistButtons(); break;
    case 'redoTo': history.redoSteps(a.n || 1); updateHistButtons(); break;
    case 'clearHistory': clearHistoryNow(); break;
    case 'cut': cutSelection(); break;
    case 'copy': if (editor && editor.copySelection()) setStatus(t('Copiado. Ctrl+V lo pega.')); else setStatus(t('No hay nada seleccionado para copiar.'), true); break;
    case 'paste': if (editor && editor.pasteClipboard()) setStatus(t('Pegado.')); else setStatus(t('No hay nada que pegar.'), true); break;
    case 'delete': if (!deleteSelection()) setStatus(t('No hay nada seleccionado para borrar.'), true); break;
    case 'duplicate': if (editor && !editor.duplicateSelection()) setStatus(t('Elige una pieza para duplicarla.'), true); break;
    case 'selectAll': selectAllComps(); break;
    case 'raise': raiseSelection('up'); break;
    case 'lower': raiseSelection('down'); break;
    case 'front': raiseSelection('front'); break;
    case 'back': raiseSelection('back'); break;
    case 'addControl': addControlPoint(); break;
    case 'remControl': removeControlPoint(); break;

    /* Proyecto */
    case 'addSheet': addSheet(); break;
    case 'sheetUp': moveSheet('up'); break;
    case 'sheetDown': moveSheet('down'); break;
    case 'setMain': setMainSheet(); break;
    case 'removeSheet': removeSheet(); break;
    case 'revertArt': revertAppearance(); break;
    case 'appearance': openAppearanceEditor(); break;
    case 'layout': openLayoutEditor(); break;
    case 'toggleArt': toggleAppearanceTab(); break;
    case 'analyze': openAnalyze(); break;
    case 'stats': openStats(); break;
    case 'loadLib': loadLibrary(a.lib); break;
    case 'unloadLib': unloadLibraries(); break;

    /* Simular */
    case 'run': startRun(runMs); break;
    case 'step': stepPropagate(); break;
    case 'reset': resetLab(); break;
    case 'tickHalf': tickHalfStep(); break;
    case 'tickFull': tickFullStep(); break;
    case 'tickEnable': toggleTickEnable(); break;
    case 'tickFreq': setTickHz(a.hz); break;
    case 'stateUp': stateUp(); break;
    case 'stateDown': stateDown(); break;
    case 'log': if (S.view === 'table') setView('sch'); setStatus(t('El registro está al final del panel derecho.')); break;
    case 'test': if (S.view === 'table') setView('sch'); setStatus(t('Los vectores de prueba están en el panel derecho.')); break;

    /* Ayuda */
    case 'search': openSearch(); break;
    case 'tutorial': runTutorial(); break;
    case 'guide': toggleGuide(); break;
    case 'library': openLibraryReference(); break;
    case 'about': openAbout(); break;
    default:
      setStatus(t('Esa acción todavía no hace nada.'), true);
  }
}

/* Guardar como: un diálogo con el nombre, que es más claro que el
   `prompt()` del navegador (y se puede probar). */
function askSaveName() {
  if (!menuBar) { saveToFile(); return; }
  menuBar.dialog.open(t('Guardar como'),
    `<div class="mb-search"><input id="mbSaveName" type="text" value="circuito-digital" ` +
    `aria-label="${escapeAttr(t('Nombre del archivo'))}"></div>` +
    `<p class="mb-na-txt">${escapeHtml(t('Se descarga con ese nombre y queda en «Abrir reciente».'))}</p>`,
    (body, hide) => {
      const box = body.querySelector('#mbSaveName');
      box.focus();
      box.select();
      const go = () => { const name = box.value; hide(); saveAsFile(name); };
      box.addEventListener('keydown', ev => { if (ev.key === 'Enter') go(); });
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sim-tool accent';
      btn.textContent = t('Guardar');
      btn.addEventListener('click', go);
      body.append(btn);
    });
}

function mountMenus() {
  const host = $('digMenu');
  if (!host) return;
  menuBar = createMenuBar(host, { run: runMenuAction, data: menuData });
  /* Sonda para las pruebas: la barra y su tabla, sin depender del DOM. */
  window.__bwmenu = {
    bar: menuBar,
    stats: menuStats,
    data: menuData,
    items: allMenuItems,
    run: runMenuAction,
    summary: () => (menuBar ? menuBar.summary() : null)
  };
}

function boot() {
  buildSelects();
  bind();
  initViews();
  S.subs = readSubs();
  /* Las hojas guardadas, antes de montar nada: si el proyecto tenía
     varias, se recuperan con el nombre de la que estaba abierta. */
  const sheetsSaved = readSheets();
  if (sheetsSaved) {
    S.sheets = sheetsSaved.sheets;
    S.sheetName = sheetsSaved.name;
    S.mainSheet = sheetsSaved.main;
    S.sheetOrder = sheetsSaved.order || [];
  }
  /* Se lee antes de montar el ejemplo: al montarlo se recalculla y eso
     borraría la clave del montaje guardado. */
  const saved = readSavedLab();
  const savedCircuit = readSavedCircuit();
  const savedTable = readSavedTable();
  loadExample('mayoria');
  /* La tabla guardada va PRIMERO: es la fuente del circuito y de la
     comprobación. Si además hay un circuito dibujado a mano, el
     `syncTableFromCircuit()` de las dos líneas siguientes manda sobre
     ella, que es la precedencia de siempre (lo dibujado gana). */
  if (savedTable && applySavedTable(savedTable)) recalc();
  /* Un circuito guardado puede tener otra tabla que el ejemplo: si no se
     vuelve a dimensionar, la tabla se queda con las columnas del ejemplo
     y las filas nuevas salen «undefined».

     Pero solo manda si era DEL USUARIO. El que viene de la traducción
     automática de la tabla es estado derivado y puede estar desfasado
     (basta con tocar la tabla y no regenerar); aplicarlo congelaría el
     montaje (`applyCircuitData` pone `S.custom = true`) y
     `syncTableFromCircuit()` se llevaría por delante la tabla que se
     acaba de restaurar. Lo mismo con el montaje: un laboratorio
     automático se vuelve a deducir, no se restaura. Los archivos
     guardados por la propia página no llevan `custom`, y para ellos
     nada cambia. */
  if (savedCircuit && savedCircuit.custom !== false && applyCircuitData(savedCircuit)) {
    syncTableFromCircuit(); recalc();
  }
  if (saved && saved.custom !== false && applySavedLab(saved)) { syncTableFromCircuit(); recalc(); }
  setView('table');
  renderAll();
  /* El registro arranca con una línea de verdad —cuántas piezas y redes
     tiene lo que se acaba de abrir—, como la ventana de log de Logisim al
     cargar: un panel que abre en blanco parece roto. */
  if (S.circuit && S.circuit.comps) {
    const n0 = buildNets(S.circuit);
    logEvent(t('{n} piezas, {m} redes',
      { n: S.circuit.comps.length, m: (n0.netList || []).length }));
  }
  editor.fit();
  /* El estado de arranque es el punto de partida del historial: lo que
     se abra o se cargue después ya se puede deshacer. */
  history.reset();
  updateHistButtons();
  /* El candado se aplica AL FINAL: durante el arranque hay que poder
     montar el ejemplo y el circuito guardado. Si se aplicara antes, el
     ejemplo no se cargaría y la página abriría vacía. */
  setLocked(readLock(), false);
  /* Si al arrancar se pasó algún guardado al patillaje del datasheet, se
     dice ahora, con la página ya montada. */
  announceMigration();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

/* ---------- utilidades ---------- */
function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function escapeAttr(s) { return escapeHtml(s).replace(/'/g, '&#39;'); }
