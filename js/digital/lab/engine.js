/* ============================================================
   Laboratorio digital · modelo, nets y simulación
   ------------------------------------------------------------
   Un circuito del laboratorio es:

     comps   integrados y piezas (interruptor, pulsador, LED, reloj)
     wires   cables entre patas

   No hay netlist intermedio: los nets se calculan uniendo los cables
   (y los interruptores cerrados). Así el usuario puede cablear pata a
   pata y lo que simula es exactamente lo que ve.

   La simulación resuelve por punto fijo:
     1. se evalúan las compuertas con el estado actual;
     2. se aplican los flancos de los chips secuenciales;
     3. se vuelve a evaluar hasta que nada cambia.

   Es el mismo criterio que `sim.js` para el circuito de compuertas,
   pero a nivel de pata y con estado.
   ============================================================ */

import { LAB_CHIPS } from './catalog.js';
import { CHIPS, chipForGate } from '../gates.js';
import { buildBoard, pinHole, MAX_BANDS, BOARD, boardSize, stripSlots, UNO_PIN_COUNT, MCU_IO_PINS, mcuXY } from '../board.js';
import { getBoard } from '../arduino/boards.js';
import {
  LIB_DEFS, libPins, libState, resetLibState, evalLib, nextLib, isSequential, edgeOf,
  isAstable, toggleTimer, defaultParams, clockTiming, clockPhaseStart
} from '../lib.js';

const MAX_PASSES = 200;

/* Piezas que van en la tira de la izquierda (dan o cortan corriente). */
const STRIP_KINDS = new Set(['switch', 'button', 'clock', 'vcc', 'gnd']);

/* ---------- construcción ---------- */
export function createLab() {
  return {
    comps: [],
    wires: [],
    seq: 0,
    counters: {},       /* un contador por prefijo: U1, U2… sin saltos */
    tick: 0,
    /* Frecuencia de paso en Hz: la lee el 74123 para contar su RC en
       ticks: la «tick frequency». */
    tickHz: 1,
    lastPins: new Map(),
    /* Buses de la placa: un grupo de cables que van juntos y se dibujan
       como una sola línea gruesa con derivaciones, que es lo que hace
       un bus de 8. Eléctricamente no cambia nada: cada bit
       sigue siendo su cable y su red. */
    buses: [],
    errors: []
  };
}

/* Un contador por prefijo. Si todos compartieran el mismo, el tercer
   integrado se llamaría U18 porque los cables también gastan números. */
function nextId(lab, prefix) {
  if (!lab.counters) lab.counters = {};
  lab.counters[prefix] = (lab.counters[prefix] || 0) + 1;
  lab.seq = (lab.seq || 0) + 1;
  return prefix + lab.counters[prefix];
}

export function chipDef(type) {
  return LAB_CHIPS[type] || CHIPS[type] || null;
}

export function addChip(lab, type, col = 2, manual = false, band = 0) {
  const def = chipDef(type);
  if (!def) throw new Error('integrado desconocido: ' + type);
  /* Un DIP-24 ocupa 12 columnas: el tope no es 56 para todos. */
  const half = Math.ceil(def.pins / 2);
  const comp = {
    id: nextId(lab, 'U'),
    kind: 'chip',
    type,
    col: Math.max(1, Math.min(BOARD.cols - half, Math.round(col))),
    band: Math.max(0, Math.round(band) || 0),
    manual: !!manual,
    state: def.init ? def.init() : null
  };
  lab.comps.push(comp);
  return comp;
}

/* Piezas de la biblioteca que SÓLO existen en el plano: son ayudas de
   dibujo (un túnel, una sonda, una fuente de constante, el POR) y no
   tienen cuerpo que montar. El resto sí baja a la placa como un módulo
   más. El POR va aquí porque no es una pieza de la placa sino del
   arranque de la simulación: se gasta en el primer paso del esquemático. */
const PLANO_ONLY = new Set(['tunnel', 'probe', 'donotconnect', 'const', 'por', 'note']);

export function addModule(lab, lib, params = {}, col = 2, band = 0, link = null) {
  const def = LIB_DEFS[lib];
  if (!def) throw new Error('módulo desconocido: ' + lib);
  const comp = {
    id: nextId(lab, 'M'),
    kind: 'module',
    lib,
    link,
    col: Math.max(1, Math.round(col)),
    band: Math.max(0, Math.round(band) || 0),
    manual: true,
    state: null
  };
  Object.assign(comp, defaultParams(lib), params || {});
  normalizeParams(comp);
  resetLibState(comp);
  lab.comps.push(comp);
  return comp;
}

/* Los mismos recortes que hace `addLib` en el esquemático: un ancho de 0
   dejaría una pata de ancho cero y el bus se dibujaría mal. */
function normalizeParams(comp) {
  const def = LIB_DEFS[comp.lib];
  if (!def) return;
  for (const p of def.params || []) {
    if (p.type === 'int') comp[p.key] = Math.max(p.min, Math.min(p.max, Math.round(Number(comp[p.key])) || p.def));
    else if (p.type === 'bool') comp[p.key] = !!comp[p.key];
  }
}

/* Patas del módulo tal y como se montan en la placa. Un DIP tiene un
   número par de patas; si la pieza pide nones se le añade una vacía al
   final para que el cuerpo quede centrado, sin tocar la numeración de
   las de verdad. */
export function boardPins(comp) {
  if (comp._pins) return comp._pins;
  const pins = libPins(comp).map(p => ({ name: p.name, dir: p.dir, w: p.w }));
  if (pins.length % 2) pins.push({ name: '', dir: 'nc', w: 1 });
  comp._pins = pins.length ? pins : [{ name: '', dir: 'nc', w: 1 }, { name: '', dir: 'nc', w: 1 }];
  return comp._pins;
}

/* Definición con la forma que esperan las vistas (la misma que un
   integrado del catálogo): nombre, número de patas y nombre de cada una. */
export function moduleDef(comp) {
  if (comp._def) return comp._def;
  const pins = boardPins(comp);
  const pinNames = {};
  pins.forEach((p, i) => { pinNames[i + 1] = p.name + (p.w > 1 ? '·' + p.w : ''); });
  const def = LIB_DEFS[comp.lib];
  comp._def = {
    name: def ? def.label : comp.lib,
    pins: pins.length,
    pinNames,
    module: true
  };
  return comp._def;
}

function forgetShape(comp) {
  comp._pins = null;
  comp._def = null;
}

/* Entradas del módulo, en el orden que espera `lib.js` (sólo las de
   entrada, de arriba abajo). */
function moduleInputs(comp, netOf, values) {
  const pins = libPins(comp);
  const ins = [];
  /* `ins.float` marca las patas sin dueño, igual que en el plano: la
     resistencia de pull-up sólo sube lo que está al aire. */
  const alAire = [];
  for (let i = 0; i < pins.length; i++) {
    if (pins[i].dir !== 'in') continue;
    const net = netOf(comp.id, i + 1);
    const hay = !!net && values.has(net);
    ins.push(hay ? (values.get(net) ? 1 : 0) : 0);
    alAire.push(!hay);
  }
  ins.float = alAire;
  return ins;
}

/* Salidas indexadas por número de pata, que es lo que entiende
   `writeOutputs`. */
function moduleOutputs(comp, outs) {
  const pins = libPins(comp);
  const out = {};
  let k = 0;
  for (let i = 0; i < pins.length; i++) {
    if (pins[i].dir !== 'out') continue;
    out[i + 1] = outs[k++] || 0;
  }
  return out;
}

/* Pone en la placa los módulos que hay en el plano y quita los que ya no
   están. Es el puente que hace que esquemático, 2D y 3D sean el MISMO
   circuito: una RAM, un contador o un 74LS00 dibujados arriba aparecen
   abajo con sus patas, y lo que se cablea abajo es lo que simula.

   El enlace es el id del componente del esquemático (`link`), así que
   renombrar o recolocar arriba no duplica nada abajo. */
export function syncModules(lab, circuit) {
  if (!circuit || !Array.isArray(circuit.comps)) return { added: 0, removed: 0 };

  const wanted = circuit.comps.filter(c => c.kind === 'lib' && !PLANO_ONLY.has(c.lib));
  const alive = new Set(wanted.map(c => c.id));

  let removed = 0;
  const keep = [];
  for (const c of lab.comps) {
    if (c.kind !== 'module' && c.kind !== 'display') { keep.push(c); continue; }
    /* Una pieza puesta a mano no tiene enlace y no se toca. */
    if (!c.link || alive.has(c.link)) { keep.push(c); continue; }
    removed++;
    lab.wires = lab.wires.filter(w => w.a.comp !== c.id && w.b.comp !== c.id);
  }
  lab.comps = keep;

  let added = 0;
  let col = 2;
  let band = 0;
  const used = lab.comps.filter(c => c.kind === 'chip' || c.kind === 'module');
  const widthOf = c => {
    if (c.kind === 'module') return Math.ceil(boardPins(c).length / 2);
    const def = chipDef(c.type);
    return def ? Math.ceil(def.pins / 2) : 2;
  };

  /* El display del plano (`segdisp`) no baja como módulo: en la placa es
     la pieza `display`, la que se cablea pata a pata. Si se tratara como
     un módulo más, el 7447 acababa con DOS displays —el suyo y una copia
     con forma de integrado— y la tabla leía el que no era. */
  const syncDisplay = src => {
    const ya = lab.comps.find(c => c.kind === 'display' && c.link === src.id);
    if (ya) { ya.activeLow = src.activeLow !== false; return; }
    const d = addDisplay(lab, null, src.activeLow !== false);
    d.link = src.id;
    added++;
  };

  for (const src of wanted) {
    if (src.lib === 'segdisp') { syncDisplay(src); continue; }
    const params = {};
    const def = LIB_DEFS[src.lib];
    for (const p of (def && def.params) || []) params[p.key] = src[p.key];

    let mod = lab.comps.find(c => c.kind === 'module' && c.link === src.id);
    if (!mod) {
      /* Busca hueco: no se monta un módulo encima de otro. */
      const width = Math.max(2, Math.ceil((libPins({ ...src, ...params }).length || 2) / 2));
      let tries = 0;
      while (tries++ < 400) {
        const clash = used.some(c => (c.band || 0) === band && col < (c.col || 1) + widthOf(c));
        if (!clash && col + width <= BOARD.cols - 1) break;
        col += 2;
        if (col + width > BOARD.cols - 1) { col = 2; band = Math.min(MAX_BANDS - 1, band + 1); }
      }
      mod = addModule(lab, src.lib, params, col, band, src.id);
      used.push(mod);
      added++;
      col += Math.ceil(boardPins(mod).length / 2) + 1;
    } else {
      const before = libPins(mod).length;
      Object.assign(mod, params);
      normalizeParams(mod);
      forgetShape(mod);
      const after = libPins(mod).length;
      if (after !== before) {
        lab.wires = lab.wires.filter(w => !((w.a.comp === mod.id && w.a.pin > after) || (w.b.comp === mod.id && w.b.pin > after)));
      }
    }
  }

  return { added, removed };
}

/* Primer hueco libre de la placa para una pieza de `width` columnas. */
function freeSlotFor(lab, width) {
  const half = Math.max(1, Math.ceil(width));
  for (let band = 0; band < MAX_BANDS + 2; band++) {
    let maxCol = 1;
    for (const c of lab.comps) {
      if ((c.kind !== 'chip' && c.kind !== 'module') || (c.band || 0) !== band) continue;
      const w = c.kind === 'module'
        ? Math.ceil(boardPins(c).length / 2)
        : Math.ceil((chipDef(c.type) || { pins: 14 }).pins / 2);
      maxCol = Math.max(maxCol, (c.col || 1) + w);
    }
    const next = maxCol <= 1 ? 2 : maxCol + 1;
    if (next + half - 1 <= BOARD.cols - 1) return { col: next, band };
  }
  return { col: 2, band: MAX_BANDS };
}

/* Pone en la placa los integrados que hay dibujados en el esquemático y
   quita los que ya no están. Es el camino de ida de los integrados: un
   74LS00 colocado en el plano (con su símbolo) aparece montado abajo con
   sus catorce patas, y cablearlo arriba o abajo es lo mismo.

   Sólo se ocupa de los integrados con `link`: los que salen de la
   traducción automática no los ha puesto el usuario y no se tocan. */
export function syncChips(lab, circuit) {
  if (!circuit || !Array.isArray(circuit.comps)) return { added: 0, removed: 0 };
  const wanted = circuit.comps.filter(c => c.kind === 'chip' && c.chip);
  const alive = new Set(wanted.map(c => c.id));

  let removed = 0;
  const keep = [];
  for (const c of lab.comps) {
    if (c.kind !== 'chip' || !c.link) { keep.push(c); continue; }
    if (alive.has(c.link)) { keep.push(c); continue; }
    removed++;
    lab.wires = lab.wires.filter(w => w.a.comp !== c.id && w.b.comp !== c.id);
  }
  lab.comps = keep;

  let added = 0;
  for (const src of wanted) {
    const ya = lab.comps.find(c => c.kind === 'chip' && c.link === src.id);
    if (ya) {
      /* Si el integrado del plano cambia de modelo (se borra y se pone
         otro encima), la placa se entera. */
      if (ya.type !== src.chip) {
        ya.type = src.chip;
        const def = chipDef(src.chip);
        ya.state = def && def.init ? def.init() : null;
      }
      continue;
    }
    const def = chipDef(src.chip);
    if (!def) continue;
    const slot = freeSlotFor(lab, Math.ceil(def.pins / 2));
    const chip = addChip(lab, src.chip, slot.col, true, slot.band);
    chip.link = src.id;
    added++;
  }
  return { added, removed };
}

/* Ancho de un integrado en columnas: la mitad de sus patas, redondeando
   hacia arriba. No todos son DIP-14: el 74181 es DIP-24 y ocupa 12. */
export function chipWidth(comp) {
  const def = chipDef(comp && comp.type);
  return def ? Math.ceil(def.pins / 2) : 7;
}

/* ¿Cabe un integrado en esa columna y esa banda sin pisar a otro? Hay que
   comprobarlo antes de insertar: dos DIP en las mismas columnas meten sus
   patas en los mismos agujeros, y el circuito empieza a conectar cosas que
   no están cableadas. */
export function chipFits(lab, id, col, band) {
  const me = lab.comps.find(c => c.id === id);
  if (!me) return false;
  const w = chipWidth(me);
  const b = Number.isFinite(band) ? band : (me.band || 0);
  if (col < 1 || col + w - 1 > 62) return false;
  for (const c of lab.comps) {
    if (c.id === id || c.kind !== 'chip' || (c.band || 0) !== b) continue;
    const cw = chipWidth(c);
    if (col <= c.col + cw - 1 && col + w - 1 >= c.col) return false;
  }
  return true;
}

export function addSwitch(lab, name) {  const comp = { id: nextId(lab, 'SW'), kind: 'switch', closed: false, name: name || null };
  lab.comps.push(comp);
  return comp;
}

export function addButton(lab, name) {
  const comp = { id: nextId(lab, 'BT'), kind: 'button', pressed: false, name: name || null };
  lab.comps.push(comp);
  return comp;
}

export function addLed(lab, name) {
  const comp = { id: nextId(lab, 'D'), kind: 'led', name: name || null };
  lab.comps.push(comp);
  return comp;
}

/* Sensor de ultrasonidos HC-SR04 (plan 06 · N-08). Cuatro patas —1 VCC,
   2 TRIG, 3 ECHO, 4 GND— y una distancia en centímetros que se mueve con un
   deslizador. El eco dura 58 µs por centímetro: eso es lo que devuelve
   `pulseIn()` cuando está cableado a su pata. */
export function addSonar(lab, name) {
  const comp = { id: nextId(lab, 'US'), kind: 'sonar', name: name || null, cm: 30 };
  lab.comps.push(comp);
  return comp;
}

/* LCD 16×2 por I²C (plan 06 · N-08). Cuatro patas —1 VCC, 2 GND, 3 SDA,
   4 SCL— y una pantalla de dos filas de 16 caracteres. Lo que el sketch
   escribe se guarda **en la pieza**, que es lo que la vista dibuja: la
   memoria del HD44780 tiene 40 caracteres por fila aunque sólo se vean 16,
   así que escribir en la columna 20 no se ve. Eso es lo que pasa en la placa
   de verdad, y aquí también. */
export const LCD_DDRAM = 40;

export function addLcd(lab, name) {
  const comp = {
    id: nextId(lab, 'LCD'), kind: 'lcd', name: name || null,
    addr: 0x27, cols: 16, rows: 2,
    lines: ['', ''], cx: 0, cy: 0,
    backlight: true, on: true, cursor: false, blink: false
  };
  lab.comps.push(comp);
  return comp;
}

/* Dónde empieza cada fila en la memoria del controlador: la 0 en 0x00 y la
   1 en 0x40. Con 40 columnas por fila, la segunda empieza en la 40. */
export function lcdRows(comp) {
  return Math.max(1, Math.min(4, (comp && comp.rows) || 2));
}

/* Tira de LED WS2812 (plan 06 · N-08, PLAN 2.1). Tres patas —1 VCC, 2 DIN,
   3 GND— y N píxeles con su color. El color se guarda como `[r, g, b]` en la
   **pieza**, que es lo que la vista dibuja; el sketch escribe en el búfer del
   mando y `show()` lo vuelca aquí. Hasta que no hay `show()`, la tira no se
   enciende: es lo que pasa en la placa y el error que más se comete. */
export function addStrip(lab, name, n = 8) {
  const total = Math.max(1, Math.min(60, n | 0 || 8));
  const comp = {
    id: nextId(lab, 'LEDS'), kind: 'strip', name: name || null,
    n: total, pixels: Array.from({ length: total }, () => [0, 0, 0]),
    brightness: 255
  };
  lab.comps.push(comp);
  return comp;
}

/* Potenciómetro y LDR (plan 06 · N-08). Los dos son módulos de tres patas
   —1 VCC, 2 AO, 3 GND— y los dos entregan en AO una tensión que el ADC
   convierte en un número. El motor es de 1 y 0 y no resuelve tensiones, así
   que la pieza dice **directamente** lo que leería el ADC, de 0 a 1: el
   cursor del potenciómetro y la luz que le llega a la LDR. `analogRead()` lo
   escala a la resolución de su placa (1023 o 4095). Es el mismo trato que el
   HC-SR04: el sensor contesta, no se simula el divisor. */
export function addPot(lab, name) {
  const comp = { id: nextId(lab, 'POT'), kind: 'pot', name: name || null, pos: 50 };
  lab.comps.push(comp);
  return comp;
}

export function addLdr(lab, name) {
  const comp = { id: nextId(lab, 'LDR'), kind: 'ldr', name: name || null, lux: 50 };
  lab.comps.push(comp);
  return comp;
}

/* DHT11 (plan 06 · N-08). Módulo de tres patas —1 VCC, 2 datos, 3 GND— que
   mide temperatura y humedad. Son dos valores, así que la pieza lleva los dos
   (`temp` y `hum`) y su panel tiene dos deslizadores. */
export function addDht(lab, name) {
  const comp = { id: nextId(lab, 'DHT'), kind: 'dht', name: name || null, temp: 24, hum: 50 };
  lab.comps.push(comp);
  return comp;
}

/* El valor que entrega un sensor analógico, de 0 a 1. Una sola función para
   las dos piezas: el potenciómetro guarda el cursor en `pos` y la LDR la luz
   en `lux`, los dos en tanto por ciento. */
export function analogValue(comp) {
  if (!comp) return null;
  if (comp.kind === 'pot') return Math.max(0, Math.min(100, comp.pos ?? 50)) / 100;
  if (comp.kind === 'ldr') return Math.max(0, Math.min(100, comp.lux ?? 50)) / 100;
  return null;
}

/* Servo SG90 (plan 06 · N-08). Tres patas —1 GND, 2 V+, 3 señal— y un
   cuerno que gira. El pulso no se simula: lo que se guarda es el ángulo que
   manda el `Servo` del sketch, que es lo que la vista necesita. */
export function addServo(lab, name) {
  const comp = { id: nextId(lab, 'SV'), kind: 'servo', name: name || null };
  lab.comps.push(comp);
  return comp;
}

export function addClock(lab, hz = 1) {
  const comp = { id: nextId(lab, 'CLK'), kind: 'clock', hz, value: 0 };
  lab.comps.push(comp);
  return comp;
}

export function addVcc(lab) {
  const comp = { id: nextId(lab, 'V'), kind: 'vcc' };
  lab.comps.push(comp);
  return comp;
}

export function addGnd(lab) {
  const comp = { id: nextId(lab, 'GND'), kind: 'gnd' };
  lab.comps.push(comp);
  return comp;
}

/* Visualizador de 7 segmentos. Es una pieza que sólo ESCUCHA: sus ocho
   patas son entradas (a b c d e f g y el punto). Por defecto enciende con
   0, que es lo que saca el 7447 (activo a nivel bajo); `activeLow` se puede
   poner a false para un display de cátodo común cableado a mano. */
export const SEG_PINS = { 1: 'a', 2: 'b', 3: 'c', 4: 'd', 5: 'e', 6: 'f', 7: 'g', 8: 'dp' };

export function addDisplay(lab, name, activeLow = true) {
  const comp = {
    id: nextId(lab, 'DS'), kind: 'display', name: name || null,
    activeLow: activeLow !== false
  };
  lab.comps.push(comp);
  return comp;
}

/* ---------- Arduino Uno ----------
   El micro es una pieza más de la placa: tiene sus 26 patas (D0–D13 son
   1–14, A0–A5 son 15–20; 21 = 5V, 22/23/26 = GND, 24 = 3V3, 25 = VIN) y
   su sketch viaja en `code`: el texto del programa va dentro de la pieza
   al guardar el montaje. Lo que se ejecuta —el micro con su reloj— vive
   en `_mcu` y no se guarda (el guion bajo lo deja fuera del archivo). */
export const MCU_PWR = { 21: 'VCC', 24: 'VCC', 22: 'GND', 23: 'GND', 26: 'GND' };

export function addMcu(lab, code = '', name = null) {
  const comp = { id: nextId(lab, 'ARD'), kind: 'mcu', board: 'uno', code, name: name || null };
  lab.comps.push(comp);
  return comp;
}

/* Patilla del núcleo de Arduino (0–19) ↔ pata del laboratorio (1–20). */
export const mcuLabPin = ioPin => ioPin + 1;

/* Nivel que LEE el micro en una pata de entrada: el de la red si alguien
   la mueve; al aire, 1 con INPUT_PULLUP y 0 con INPUT (una entrada CMOS
   al aire no vale nada fijo; 0 es lo que se lee, que es lo mismo que
   muestrear 0 V en un nodo sin fuente). */
export function mcuReadPin(lab, comp, ioPin) {
  const mcu = comp._mcu;
  const net = lab.netOf ? lab.netOf(comp.id, mcuLabPin(ioPin)) : null;
  if (net === 'VCC') return 1;
  if (net === 'GND') return 0;
  if (net && lab.values && lab.values.has(net)) {
    /* Si la red sólo la mueve ESTE micro como entrada, no hay valor ajeno. */
    const own = lab.drivers && lab.drivers.get(net) === comp.id + ':' + mcuLabPin(ioPin);
    if (!own) return lab.values.get(net) ? 1 : 0;
  }
  return mcu && mcu.mode[ioPin] === 2 ? 1 : 0;
}

export function removeComp(lab, id) {
  lab.comps = lab.comps.filter(c => c.id !== id);
  lab.wires = lab.wires.filter(w => w.a.comp !== id && w.b.comp !== id);
}

export function compById(lab, id) {
  return lab.comps.find(c => c.id === id) || null;
}

export function compByName(lab, name) {
  return lab.comps.find(c => c.name === name) || null;
}

/* Vacía el montaje dejando el laboratorio listo para otro circuito. */
export function clearLab(lab) {
  lab.comps = [];
  lab.wires = [];
  lab.lastPins = new Map();
  lab.errors = [];
  lab.tick = 0;
  return lab;
}

/* Un cable puede llevar puntos de paso (`via`): el hilo no va recto del
   primer agujero al último, sino que se dobla donde el que monta lo ha
   doblado.

   Son puntos de PLIEGUE, no conexiones: el cable pasa POR ENCIMA de la
   placa y sólo une sus dos extremos. Un cable que atraviesa un agujero
   sin terminar en él no toca nada, igual que en una protoboard de
   verdad — por eso no entran en la unión de redes de `settle()`.

   Se guardan en coordenadas de placa (las mismas de `holeXY`), que es
   lo único que entienden las dos vistas por igual. */
export function addWire(lab, a, b, via) {
  if (!a || !b) return null;
  /* Se compara por `endKey` y no por comp/pin: un extremo puede ser un
     agujero libre, que no tiene ni comp ni pin. */
  const ka = endKey(a), kb = endKey(b);
  if (ka === kb) return null;
  const dup = lab.wires.some(w => {
    const wa = endKey(w.a), wb = endKey(w.b);
    return (wa === ka && wb === kb) || (wa === kb && wb === ka);
  });
  if (dup) return null;
  const w = { id: nextId(lab, 'w'), a: snapEnd(a), b: snapEnd(b) };
  const pts = cleanVia(via);
  if (pts.length) w.via = pts;
  lab.wires.push(w);
  return w;
}

/* Un extremo saneado: sólo los campos que significan algo. Una pata es
   `{comp, pin}`; un agujero, `{col, row, band}`; un riel, además `rail`. */
function snapEnd(e) {
  if (e.comp != null) return { comp: e.comp, pin: e.pin };
  if (e.rail) {
    return { rail: e.rail, row: e.row === '+' ? '+' : '−', col: e.col, band: e.band || 0 };
  }
  return { col: e.col, row: e.row, band: e.band || 0 };
}

/* Puntos de paso saneados: sólo números finitos y sin repetir el
   anterior (dos pliegues en el mismo sitio no doblan nada y dejan un
   tramo de longitud cero, que revienta la curva de tres.js).

   Se guarda además de qué AGUJERO sale el pliegue cuando se sabe: eso es
   lo que lo hace eléctrico (`buildNets` cuelga la cadena del cable de
   cada uno). Un pliegue sin agujero es sólo un doblez en el aire. */
export function cleanVia(via) {
  const out = [];
  for (const p of (via || [])) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const last = out[out.length - 1];
    if (last && Math.abs(last.x - p.x) < 0.5 && Math.abs(last.y - p.y) < 0.5) continue;
    const q = { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 };
    if (Number.isFinite(p.col) && p.row) {
      q.col = p.col;
      q.row = p.row;
      q.band = p.band || 0;
      if (p.rail) q.rail = p.rail;
    }
    out.push(q);
  }
  return out;
}

export function removeWire(lab, id) {
  lab.wires = lab.wires.filter(w => w.id !== id);
  /* Un bus sin cables no es un bus: al quitar un cable se encoge, y si
     le quedan menos de dos se deshace solo. Si no, el dibujo enseñaría
     una línea con derivaciones que no van a ninguna parte. */
  if (!lab.buses) lab.buses = [];
  for (const b of lab.buses) b.wires = b.wires.filter(x => x !== id);
  lab.buses = lab.buses.filter(b => b.wires.length >= 2);
}

/* ---------- buses ---------- */
/* El bus al que pertenece un cable, o null. */
export function busOfWire(lab, wireId) {
  for (const b of (lab.buses || [])) {
    if (b.wires.includes(wireId)) return b;
  }
  return null;
}

/* Los cables que forman el bus de un cable, sin agrupar todavía.
   La regla es la de un puerto de verdad: cables entre **los mismos dos
   componentes** que se mueven en paralelo (el mismo desplazamiento de
   pata en los dos extremos) y que forman una racha contigua. Así, de un
   integrado a otro, las ocho patas 3..10 se agrupan y una pata suelta
   que va a otro sitio no entra en el bus por error. */
export function busRun(lab, wireId, maxBits = 8) {
  const start = lab.wires.find(w => w.id === wireId);
  if (!start) return [];
  const A = start.a.comp, B = start.b.comp;
  /* Un cable de un componente consigo mismo no es un bus paralelo. */
  if (A === B) return [start];

  const offsets = new Map([[0, start]]);
  for (const w of lab.wires) {
    if (w.id === start.id) continue;
    let oa, ob;
    if (w.a.comp === A && w.b.comp === B) { oa = w.a.pin; ob = w.b.pin; }
    else if (w.a.comp === B && w.b.comp === A) { oa = w.b.pin; ob = w.a.pin; }
    else continue;
    const d = oa - start.a.pin;
    if (ob - start.b.pin !== d) continue;
    if (!offsets.has(d)) offsets.set(d, w);
  }

  let lo = 0, hi = 0;
  while (offsets.has(lo - 1)) lo--;
  while (offsets.has(hi + 1)) hi++;
  /* Tope de anchura: se recorta el lado que más pase, para no perder el
     cable que el usuario acaba de pulsar. */
  while (hi - lo + 1 > maxBits) {
    if (-lo >= hi) lo++; else hi--;
  }

  const run = [];
  for (let d = lo; d <= hi; d++) run.push(offsets.get(d));
  return run;
}

/* Crea el bus. Devuelve null si los cables no lo permiten (menos de dos,
   de sitios distintos, o alguno ya metido en otro bus). */
export function addBus(lab, wireIds) {
  const ids = [...new Set(wireIds || [])];
  const ws = ids.map(id => lab.wires.find(w => w.id === id)).filter(Boolean);
  if (ws.length < 2) return null;
  if (ws.some(w => busOfWire(lab, w.id))) return null;

  const a0 = ws[0].a.comp, b0 = ws[0].b.comp;
  for (const w of ws) {
    const directo = w.a.comp === a0 && w.b.comp === b0;
    const cruzado = w.a.comp === b0 && w.b.comp === a0;
    if (!directo && !cruzado) return null;
  }
  if (a0 === b0) return null;

  if (!lab.buses) lab.buses = [];
  const bus = { id: nextId(lab, 'B'), wires: ws.map(w => w.id) };
  lab.buses.push(bus);
  return bus;
}

/* Deshace el grupo y deja los cables como estaban: sueltos. */
export function ungroupBus(lab, id) {
  const n = (lab.buses || []).length;
  lab.buses = (lab.buses || []).filter(b => b.id !== id);
  return lab.buses.length !== n;
}

/* Borra el bus **y sus cables**: es lo que hace Supr sobre un bus. */
export function removeBus(lab, id) {
  const bus = (lab.buses || []).find(b => b.id === id);
  if (!bus) return false;
  const ids = [...bus.wires];
  ungroupBus(lab, id);
  for (const w of ids) lab.wires = lab.wires.filter(x => x.id !== w);
  return true;
}

/* Patas de una pieza. Los integrados tienen las suyas; las piezas
   discretas usan una sola pata lógica (su terminal). */
export function pinsOf(comp) {
  if (comp.kind === 'chip') {
    const def = chipDef(comp.type);
    return def ? Array.from({ length: def.pins }, (_, i) => i + 1) : [];
  }
  if (comp.kind === 'module') return boardPins(comp).map((_, i) => i + 1);
  if (comp.kind === 'mcu') return Array.from({ length: UNO_PIN_COUNT }, (_, i) => i + 1);
  return [1];
}

/* ---------- nets ---------- */
function endpoint(comp, pin) {
  return comp + ':' + pin;
}

/* ---------- las tiras de la protoboard ----------
   Una protoboard no une PATAS: une AGUJEROS. Cada columna tiene dos
   tiras de cinco —filas a–e arriba, f–j abajo, separadas por el canal— y
   cada riel es una tira corrida de punta a punta.

   Hasta el 25 oct el motor unía sólo los dos extremos de cada cable, así
   que dos puentes metidos en la misma columna no se enteraban el uno del
   otro y una pata no veía el puente que entraba en su tira. Eso no es una
   protoboard: es un montaje con cables explícitos. */
export function holeKey(col, row, band = 0) {
  /* `BOARD.rows` va de la a a la j y el canal cae entre la e y la f, así
     que media tabla es la fila 5. */
  const ri = BOARD.rows.indexOf(row);
  return 'H:' + col + ':' + (ri >= 5 ? 'B' : 'T') + ':' + (band || 0);
}

export function railKey(side, sign, band = 0) {
  return 'R:' + side + ':' + (sign === '+' ? '+' : '−') + ':' + (band || 0);
}

/* Clave de un extremo de cable: una pata, un agujero libre o un agujero
   de riel. Es lo que permite que un cable termine en un agujero en vez
   de tener que ir de pata a pata. */
export function endKey(e) {
  if (!e) return '?';
  if (e.comp != null) return 'p:' + e.comp + ':' + e.pin;
  if (e.rail) return 'r:' + e.rail + ':' + (e.row === '+' ? '+' : '−') + ':' + (e.band || 0);
  return 'h:' + e.col + ':' + e.row + ':' + (e.band || 0);
}

/* Nodo eléctrico de un extremo de cable. */
function nodeOf(e) {
  if (!e) return null;
  if (e.comp != null) return endpoint(e.comp, e.pin);
  if (e.rail) return railKey(e.rail, e.row === '+' ? '+' : '−', e.band || 0);
  if (Number.isFinite(e.col) && e.row) return holeKey(e.col, e.row, e.band || 0);
  return null;
}

export function buildNets(lab) {
  const parent = new Map();
  const find = x => {
    if (!parent.has(x)) parent.set(x, x);
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r);
    while (parent.get(x) !== r) { const n = parent.get(x); parent.set(x, r); x = n; }
    return r;
  };
  const union = (a, b) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  for (const c of lab.comps) {
    for (const p of pinsOf(c)) find(endpoint(c.id, p));
  }

  /* Cada pata que cae en un agujero se cuelga de la tira de ese agujero.
     Un DIP va a caballo del canal, así que sus patas caen en columnas
     distintas y ninguna comparte tira con otra: no hay cortocircuitos
     nuevos. Lo que sí cambia —y es lo que faltaba— es que un puente
     metido en esa misma columna ahora sí cuenta.

     Sólo los integrados y los módulos de biblioteca se montan en
     agujeros. Interruptores, LED y displays viven en las tiras laterales
     y su pata es un terminal, no un agujero: ésos no se cuelgan de nada. */
  for (const c of lab.comps) {
    if (c.kind !== 'chip' && c.kind !== 'module') continue;
    const def = chipDef(c.type);
    if (!def) continue;
    /* `pinHole` busca la definición en `chip.chip`/`chip.def`, y una
       pieza del laboratorio la tiene en `type`: se le pasa ya resuelta o
       revienta leyendo `pins` de un nulo. */
    const geom = { col: c.col, band: c.band, rot: c.rot, def };
    for (const p of pinsOf(c)) {
      const h = pinHole(geom, p);
      if (h) union(endpoint(c.id, p), holeKey(h.col, h.row, h.band || 0));
    }
  }

  /* Cables: cada extremo puede ser una pata, un agujero libre o un
     agujero de riel, y los PLIEGUES también cuentan. Un puente que pasa
     por un agujero está enchufado en él —eso es lo que hace un jumper de
     verdad—, así que un cable es una cadena de nodos, no dos. */
  for (const w of lab.wires) {
    const chain = [nodeOf(w.a)];
    for (const v of (w.via || [])) {
      /* Un pliegue puede estar en un agujero de la matriz o en un riel, y
         son dos tiras distintas: el riel es corrido y el agujero sólo une
         su columna. Confundirlos metía el riel dentro de una columna. */
      if (v.rail) chain.push(railKey(v.rail, v.row === '+' ? '+' : '−', v.band || 0));
      else if (Number.isFinite(v.col) && v.row) chain.push(holeKey(v.col, v.row, v.band || 0));
    }
    chain.push(nodeOf(w.b));
    for (let i = 1; i < chain.length; i++) {
      if (chain[i - 1] && chain[i]) union(chain[i - 1], chain[i]);
    }
  }

  /* Los interruptores cerrados son un cable más. */
  for (const c of lab.comps) {
    if (c.kind === 'switch' && c.closed) union(endpoint(c.id, 1), endpoint(c.id, 2));
  }

  /* Alimentación: VCC y GND son nets fijos. */
  for (const c of lab.comps) {
    if (c.kind === 'chip') {
      const def = chipDef(c.type);
      if (def) {
        union(endpoint(c.id, def.vcc), 'VCC');
        union(endpoint(c.id, def.gnd), 'GND');
      }
    } else if (c.kind === 'mcu') {
      for (const [p, rail] of Object.entries(MCU_PWR)) union(endpoint(c.id, Number(p)), rail);
    } else if (c.kind === 'vcc') union(endpoint(c.id, 1), 'VCC');
    else if (c.kind === 'gnd') union(endpoint(c.id, 1), 'GND');
  }

  const netOfRoot = new Map();
  let n = 0;
  /* Nombre de red de un NODO cualquiera (pata, agujero o riel). `netOf`
     es el atajo de una pata, que es lo que preguntan casi todos. */
  const netOfNode = key => {
    const root = find(key);
    if (root === 'VCC' || root === 'GND') return root;
    if (!netOfRoot.has(root)) netOfRoot.set(root, 'N' + (++n));
    return netOfRoot.get(root);
  };
  const netOf = (comp, pin) => netOfNode(endpoint(comp, pin));
  /* Y el de un EXTREMO DE CABLE, que puede no ser una pata: desde las
     tiras un cable puede terminar en un agujero libre o en un riel. */
  const netOfEnd = e => {
    const k = nodeOf(e);
    return k ? netOfNode(k) : null;
  };

  const nets = new Map();
  for (const c of lab.comps) {
    for (const p of pinsOf(c)) {
      const net = netOf(c.id, p);
      if (!nets.has(net)) nets.set(net, []);
      nets.get(net).push({ comp: c.id, pin: p });
    }
  }
  return { netOf, netOfNode, netOfEnd, nets, find };
}

/* ---------- simulación ---------- */
/* Patas que el integrado usa como SALIDA. Se deduce una vez por modelo
   llamándolo con todas las entradas a 1: el juego de claves que devuelve
   es siempre el mismo, así que sirve para saber qué patas son salidas y
   cuáles entradas sin tener que declararlo a mano. */
function outPinsOf(def) {
  if (def._outPins) return def._outPins;
  const v = {};
  for (let p = 1; p <= def.pins; p++) v[p] = 1;
  const st = def.init ? def.init() : null;
  let out = {};
  try {
    out = (def.outputs ? def.outputs(v, st) : def.eval(v, st, { tick: 0, prev: {} })) || {};
  } catch (_) { out = {}; }
  def._outPins = new Set(Object.keys(out).map(Number));
  return def._outPins;
}

/* Una pata sin cablear no vale 0: en TTL un pin flotante se lee como 1.
   Es lo que hace que un 74LS00 sin cablear dé 0 en su salida y que un
   CLR activo a 0 no borre el flip-flop hasta que se lleve a GND. Una
   salida sin cablear, en cambio, se lee 0: nadie la está moviendo.
   La misma regla se usa para pintar, para que el dibujo y el simulador
   no digan cosas distintas.

   Hay controles que se dan por conectados a GND (los R0/R9 del 7490,
   el CLR del 74192, el CTEN del 74190…). Sin eso, el pin al
   aire se leería 1 y el integrado se quedaría clavado: el 7490 en 9 y
   el 74192 en 0. `def.pullDown` marca esas patas: al aire valen 0, y
   en cuanto se cablean a VCC mandan ellas. */
function pinValue(def, pin, net, values) {
  if (values.has(net)) return values.get(net) ? 1 : 0;
  if (def.pullDown && def.pullDown.indexOf(pin) !== -1) return 0;
  return outPinsOf(def).has(pin) ? 0 : 1;
}

function readInputs(comp, def, netOf, values) {
  const v = {};
  for (const p of pinsOf(comp)) {
    v[p] = pinValue(def, p, netOf(comp.id, p), values);
  }
  return v;
}

/* Escribe las salidas de un integrado.
   Un «conflicto» es que DOS piezas distintas manden sobre el mismo net
   (dos salidas cableadas juntas, o una salida contra un interruptor).
   Que el valor cambie de una pasada a otra es normal en el punto fijo y
   no es ningún conflicto: por eso se lleva `drivers` (net → quién lo
   manda) en vez de mirar si el net ya tenía valor. */
function writeOutputs(comp, out, netOf, values, errors, drivers) {
  let changed = false;
  for (const p of Object.keys(out)) {
    const net = netOf(comp.id, Number(p));
    if (net === 'VCC' || net === 'GND') continue;
    const val = out[p] ? 1 : 0;

    /* La clave es la PATA, no el integrado: dos salidas del mismo 7400
       cableadas juntas también se pelean. */
    const me = comp.id + ':' + p;
    const owner = drivers.get(net);
    if (owner === undefined) drivers.set(net, me);
    else if (owner !== me) {
      if (!errors.some(e => e.kind === 'conflict' && e.net === net)) {
        errors.push({ kind: 'conflict', net, pins: [owner, me] });
      }
      values.set(net, 1);
      continue;
    }

    if (values.get(net) !== val) { values.set(net, val); changed = true; }
  }
  return changed;
}

/* Valores de las patas de ESTE integrado en la pasada anterior.
   El catálogo los lee como `ctx.prev[pata]`, así que la clave tiene que
   ser el número de pata y no `'U1:3'`: si se colara el mapa entero,
   `!ctx.prev[3]` sería siempre cierto y los flip-flops se cargarían en
   cada settle en vez de sólo en el flanco. */
function prevOf(lab, comp) {
  const prev = {};
  if (!lab.lastPins) return prev;
  for (const p of pinsOf(comp)) {
    const val = lab.lastPins.get(comp.id + ':' + p);
    if (val !== undefined) prev[p] = val;
  }
  return prev;
}

/* Resuelve el circuito. Devuelve valores por net y por pata. */
export function settle(lab) {
  const { netOf, netOfEnd, nets } = buildNets(lab);
  const values = new Map([['VCC', 1], ['GND', 0]]);
  const errors = [];
  const drivers = new Map([['VCC', 'VCC'], ['GND', 'GND']]);

  /* Fuentes: el interruptor, el pulsador y el reloj mandan sobre su net.
     Si la pieza está cableada al riel, manda el riel y no se toca. */
  for (const c of lab.comps) {
    if (c.kind !== 'switch' && c.kind !== 'button' && c.kind !== 'clock') continue;
    const net = netOf(c.id, 1);
    if (net === 'VCC' || net === 'GND') continue;
    const val = c.kind === 'switch' ? (c.closed ? 1 : 0)
      : c.kind === 'button' ? (c.pressed ? 1 : 0)
        : (c.value ? 1 : 0);
    values.set(net, val);
    if (!drivers.has(net)) drivers.set(net, c.id);
  }

  /* Las patas de salida del micro mandan sobre su red como lo haría un
     integrado: con el mismo control de conflictos (una salida a 1 contra
     otra a 0 es un cortocircuito, y se dice). Van antes que los
     integrados porque no dependen de nada: el sketch ya las ha escrito. */
  for (const c of lab.comps) {
    if (c.kind !== 'mcu' || !c._mcu) continue;
    const m = c._mcu;
    const out = {};
    for (let p = 0; p < m.mode.length; p++) if (m.mode[p] === 1) out[p + 1] = m.out[p];
    writeOutputs(c, out, netOf, values, errors, drivers);
  }

  const tickNo = ++lab.tick;
  /* `tickHz` viaja en el contexto porque hay piezas que cuentan tiempo en
     ticks y necesitan saber a qué frecuencia van: el monoestable 74123
     calcula el ancho de su pulso así. */
  const ctxOf = c => ({ tick: tickNo, prev: prevOf(lab, c), tickHz: lab.tickHz || 1 });

  /* Itera hasta que ninguna salida cambie. El orden de `lab.comps` es el
     de construcción, no el topológico: si el usuario cablea «hacia
     atrás», hacen falta varias pasadas y eso es normal. */
  const runPasses = phase => {
    for (let pass = 0; pass < MAX_PASSES; pass++) {
      let changed = false;
      for (const c of lab.comps) {
        /* Un módulo de la biblioteca se evalúa con el mismo `evalLib`
           que usa el esquemático: una sola definición, dos montajes. */
        if (c.kind === 'module') {
          const out = moduleOutputs(c, evalLib(c, moduleInputs(c, netOf, values)));
          if (writeOutputs(c, out, netOf, values, errors, drivers)) changed = true;
          continue;
        }
        if (c.kind !== 'chip') continue;
        const def = chipDef(c.type);
        if (!def) continue;
        const v = readInputs(c, def, netOf, values);
        const out = def.outputs ? def.outputs(v, c.state) : def.eval(v, c.state, ctxOf(c));
        if (out && writeOutputs(c, out, netOf, values, errors, drivers)) changed = true;
      }
      if (!changed) return;
      if (pass === MAX_PASSES - 1) errors.push({ kind: 'oscillate', phase });
    }
  };

  /* 1 · punto fijo con el estado actual. */
  runPasses(1);

  /* 2 · flancos de los chips secuenciales, con las entradas ya asentadas. */
  let anyUpdate = false;
  for (const c of lab.comps) {
    if (c.kind === 'module') {
      if (!isSequential(c)) continue;
      const pins = libPins(c);
      const clkPin = pins.findIndex(p => p.dir === 'in' && p.name === 'CLK');
      if (clkPin < 0) continue;
      const net = netOf(c.id, clkPin + 1);
      const clk = values.get(net) ? 1 : 0;
      const st = libState(c);
      if (edgeOf(c, st.lastClk ? 1 : 0, clk)) {
        nextLib(c, moduleInputs(c, netOf, values));
        anyUpdate = true;
      }
      st.lastClk = clk;
      continue;
    }
    if (c.kind !== 'chip') continue;
    const def = chipDef(c.type);
    if (!def || !def.update) continue;
    const v = readInputs(c, def, netOf, values);
    def.update(v, c.state, ctxOf(c));
    anyUpdate = true;
  }

  /* 3 · volver a asentar con el estado nuevo. */
  if (anyUpdate) runPasses(3);

  /* Valores por pata (para pintar y para el panel). Se usa la misma
     regla que en la simulación: flotante = 1 salvo en las salidas. */
  const pinValues = new Map();
  for (const c of lab.comps) {
    if (c.kind === 'display') {
      /* Ocho patas: cada segmento lee su red. Sin cable, apagado (que es
         lo que se ve: un display al aire no enciende). */
      for (const p of [1, 2, 3, 4, 5, 6, 7, 8]) {
        const net = netOf(c.id, p);
        pinValues.set(c.id + ':' + p, net && values.has(net) ? (values.get(net) ? 1 : 0) : 0);
      }
      continue;
    }
    if (c.kind === 'module' || c.kind === 'mcu') {
      for (const p of pinsOf(c)) {
        const net = netOf(c.id, p);
        pinValues.set(c.id + ':' + p, net === 'VCC' ? 1 : net && values.has(net) ? (values.get(net) ? 1 : 0) : 0);
      }
      continue;
    }
    if (c.kind !== 'chip') {
      pinValues.set(c.id + ':1', values.get(netOf(c.id, 1)) ? 1 : 0);
      continue;
    }
    const def = chipDef(c.type);
    if (!def) continue;
    for (const p of pinsOf(c)) {
      pinValues.set(c.id + ':' + p, pinValue(def, p, netOf(c.id, p), values));
    }
  }

  lab.lastPins = pinValues;
  lab.errors = errors;
  lab.netOf = netOf;
  /* El de un extremo suelto: lo usa `labToBoard` para colorear un cable
     que termina en un agujero o en un riel, que no tiene pata. */
  lab.netOfEnd = netOfEnd;
  lab.values = values;
  lab.drivers = drivers;

  /* ---------- estado de cada red: 0, 1, E o Z ----------
     Un cable no siempre lleva un nivel. Si dos salidas lo empujan a la
     vez, el nivel es **E** (error, en rojo); si nadie lo
     empuja —un cable tendido entre dos entradas— es **Z** (alta
     impedancia, el azul). Antes las dos cosas se pintaban como un 1 y
     el circuito parecía funcionar. Ahora se guardan aparte y las vistas
     y la sonda pueden decirlo sin cambiar la aritmética del motor: un
     integrado sigue leyendo 0/1, como un TTL de verdad. */
  const conflicts = new Set();
  for (const e of errors) if (e.kind === 'conflict' && e.net) conflicts.add(e.net);
  const floats = new Set();
  for (const [net, list] of nets) {
    if (net === 'VCC' || net === 'GND') continue;
    if (list.length >= 2 && !drivers.has(net) && !conflicts.has(net)) floats.add(net);
  }
  lab.conflicts = conflicts;
  lab.floats = floats;

  return { ok: errors.length === 0, values, pinValues, errors, netOf, conflicts, floats };
}

/* Qué se ve en una red: 0, 1, 'E' (dos dueños) o 'Z' (nadie la mueve).
   La usan las vistas, la sonda y el registro; el motor sigue leyendo
   0/1 para no cambiar la semántica TTL de las patas. */
export function netState(lab, net) {
  if (net === 'VCC') return 1;
  if (net === 'GND') return 0;
  if (!lab || !net) return 'Z';
  if (lab.conflicts && lab.conflicts.has(net)) return 'E';
  if (lab.floats && lab.floats.has(net)) return 'Z';
  const v = lab.values && lab.values.get(net);
  return v ? 1 : 0;
}

/* Un paso de reloj: alterna los relojes y vuelve a resolver. */
export function tick(lab) {
  for (const c of lab.comps) {
    if (c.kind === 'clock') c.value = c.value ? 0 : 1;
    /* Un reloj de la biblioteca montado como módulo también late con
       «Paso»: si no, el botón no movería un circuito dibujado arriba. */
    else if (c.kind === 'module' && c.lib === 'clock') {
      const st = libState(c);
      st.v = st.v ? 0 : 1;
    }
    /* El 555 en astable late con el paso, como un reloj más. */
    else if (c.kind === 'module' && isAstable(c)) toggleTimer(c);
  }
  return settle(lab);
}

/* El «Temporizador» no es un reloj único: cada pieza tiene su periodo y
   varios conviven en la misma placa. `tickClocks` avanza el tiempo
   `dt` milisegundos y conmuta cada reloj cuando ha cumplido su mitad, así
   que un 1 Hz y un 10 Hz se ven a la vez sin que uno arrastre al otro.
   El botón «Paso» sigue usando `tick`, que conmuta todos una vez: es lo
   que se espera al avanzar a mano.

   Cada reloj lleva además **ciclo de
   trabajo** (qué parte del periodo está a 1) y **fase** (dónde empieza):
   las dos mitades no miden lo mismo, así que se pregunta a `clockTiming`
   cuánto dura la que toca en vez de dividir el periodo por la mitad. */
export function tickClocks(lab, dt = 0) {
  for (const c of lab.comps) {
    /* El 555 en astable corre con su propia frecuencia, igual que un reloj. */
    const esReloj = c.kind === 'clock';
    const esTimer = c.kind === 'module' && isAstable(c);
    if (!esReloj && !esTimer) continue;

    const t = clockTiming(c);
    /* La fase sólo se aplica al arrancar: después manda el tiempo corrido. */
    if (c.acc == null) {
      const s = clockPhaseStart(c);
      c.value = s.value ? 1 : 0;
      c.acc = s.acc;
    }

    c.acc = (Number(c.acc) || 0) + dt;
    /* Tope de seguridad: si la pestaña ha estado dormida, no se ponen al
       día cien flancos de golpe. Con 64 sobra para cualquier reloj que se
       pueda ver en pantalla (un paso de 1,2 s a 10 Hz son 24). */
    let guard = 64;
    while (guard-- > 0) {
      const need = c.value ? t.high : t.low;
      if (c.acc < need) break;
      c.acc -= need;
      if (esTimer) toggleTimer(c);
      else c.value = c.value ? 0 : 1;
    }
    if (guard < 0) c.acc = 0;
  }
  return settle(lab);
}

/* ---------- puente con el circuito de compuertas ---------- */

/* Convierte el montaje que calcula `buildBoard()` en un laboratorio
   editable: los mismos integrados, los mismos cables, pero a nivel de
   pata y con interruptores/LEDs que se pueden tocar. */
export function labFromBoard(board) {
  const lab = createLab();
  const chipMap = new Map();
  const swMap = new Map();
  const ledMap = new Map();

  for (const c of board.chips) {
    const chip = addChip(lab, c.chip, c.col, false, c.band || 0);
    chipMap.set(c.id, chip.id);
  }
  for (const s of board.switches) {
    const sw = addSwitch(lab, s.name);
    swMap.set(s.name, sw.id);
  }
  for (const l of board.leds) {
    const led = addLed(lab, l.name);
    ledMap.set(l.name, led.id);
  }

  const mapPoint = p => {
    if (p.kind === 'pin') {
      const id = chipMap.get(p.chip.id);
      return id ? { comp: id, pin: p.pin } : null;
    }
    if (p.kind === 'switch') {
      const id = swMap.get(p.sw.name);
      return id ? { comp: id, pin: 1 } : null;
    }
    if (p.kind === 'led') {
      const id = ledMap.get(p.led.name);
      return id ? { comp: id, pin: 1 } : null;
    }
    return null;
  };

  for (const w of board.wires) {
    const a = mapPoint(w.a);
    const b = mapPoint(w.b);
    if (a && b) addWire(lab, a, b);
  }

  /* Cada pata guarda de qué red del circuito viene y de qué lado está
     (salida o entrada). Es lo que permite que un cable tendido a mano en
     el 2D vuelva al esquemático: sin esto, la placa sería un dibujo
     mudo. Va en campos sin guion bajo para que viaje en el guardado,
     junto al circuito al que pertenece. */
  const anota = (comp, pin, net, side) => {
    if (!comp) return;
    comp.pinNet = comp.pinNet || {};
    comp.pinNet[pin] = net;
    comp.pinSide = comp.pinSide || {};
    comp.pinSide[pin] = side;
  };
  for (const [net, list] of board.points || []) {
    for (const p of list) {
      if (p.kind === 'pin') {
        anota(compById(lab, chipMap.get(p.chip.id)), p.pin, net, p.side);
      } else if (p.kind === 'switch') {
        anota(compById(lab, swMap.get(p.sw.name)), 1, net, 'out');
      } else if (p.kind === 'led') {
        anota(compById(lab, ledMap.get(p.led.name)), 1, net, 'in');
      }
    }
  }
  lab.netBack = board.netBack || {};
  return lab;
}

/* Vuelve a calcular el montaje del circuito de compuertas y lo pasa al
   laboratorio. Es el camino «tabla → esquemático → 2D». */
export function labFromNetlist(netlist) {
  return labFromBoard(buildBoard(netlist));
}

/* Dónde empieza la columna de piezas de fuera de la placa. Va por debajo de la
   chapa de estado del lienzo («Sin errores»): si empieza a ras de arriba, la
   tapa, y con la tira de LED —que es ancha— se comía media pieza. */
export const PIECES_TOP = 84;

/* ---------- adaptador para las vistas ---------- */
/* Devuelve un objeto con la misma forma que `buildBoard()` para que las
   vistas 2D y 3D lo dibujen sin cambios. */
export function labToBoard(lab, values) {
  const chips = [];
  const chipById = new Map();
  const switches = [];
  const leds = [];
  const displays = [];
  const servos = [];
  const sonars = [];
  const analogs = [];
  const lcds = [];
  const strips = [];
  const terms = new Map();
  const points = new Map();
  let swSlot = 0, ledSlot = 0, dsSlot = 0, svSlot = 0, soSlot = 0, anSlot = 0, lcSlot = 0, stSlot = 0;

  /* Reparto de las tiras antes de recorrer nada: hace falta saber cuántas
     piezas hay en total para que el paso y las columnas salgan bien. */
  const nSw = lab.comps.filter(c => STRIP_KINDS.has(c.kind)).length;
  const nLed = lab.comps.filter(c => c.kind === 'led').length;
  const alto = boardSize(Math.max(1, ...lab.comps
    .filter(c => c.kind === 'chip' || c.kind === 'module')
    .map(c => (c.band || 0) + 1))).h;
  const swSlots = stripSlots(nSw, alto);
  const ledSlots = stripSlots(nLed, alto);

  for (const c of lab.comps) {
    if (c.kind === 'chip') {
      const item = {
        id: c.id, chip: c.type, col: c.col, band: c.band || 0,
        row: 'e', extra: !!c.manual, rot: c.rot || 0
      };
      chips.push(item);
      chipById.set(c.id, item);
    } else if (c.kind === 'module') {
      /* Un módulo de biblioteca se dibuja con la misma forma que un
         integrado: la vista no necesita saber de qué tipo es. */
      const item = {
        id: c.id, chip: 'MOD', col: c.col, band: c.band || 0,
        row: 'e', extra: true, module: true, rot: c.rot || 0,
        def: moduleDef(c), lib: c.lib, link: c.link,
        title: moduleDef(c).name
      };
      chips.push(item);
      chipById.set(c.id, item);
    } else if (c.kind === 'switch' || c.kind === 'button' || c.kind === 'clock'
      || c.kind === 'vcc' || c.kind === 'gnd') {
      /* VCC y GND también son piezas de la tira: el usuario las pone y
         cablea su terminal a la pata que quiera. */
      const net = c.kind === 'vcc' ? 'VCC' : c.kind === 'gnd' ? 'GND'
        : (lab.netOf ? lab.netOf(c.id, 1) : 'N0');
      const slot = swSlots[swSlot] || { y: 46, h: 34 };
      const item = {
        name: c.name || c.id,
        net,
        col: 1,
        index: swSlot,
        y: slot.y,
        h: slot.h,
        kind: c.kind,
        comp: c.id,
        extra: true,
        on: c.kind === 'switch' ? !!c.closed
          : c.kind === 'button' ? !!c.pressed
            : c.kind === 'clock' ? !!c.value
              : c.kind === 'vcc'
      };
      switches.push(item);
      terms.set(c.id + ':1', { kind: 'part', part: c.kind, comp: c.id, item });
      swSlot++;
    } else if (c.kind === 'led') {
      const net = lab.netOf ? lab.netOf(c.id, 1) : 'N0';
      const slot = ledSlots[ledSlot] || { y: 46, h: 34 };
      const item = {
        name: c.name || c.id,
        net,
        col: 63,
        index: ledSlot,
        y: slot.y,
        h: slot.h,
        comp: c.id,
        extra: true
      };
      leds.push(item);
      terms.set(c.id + ':1', { kind: 'part', part: 'led', comp: c.id, item });
      ledSlot++;
    } else if (c.kind === 'sonar') {
      /* Cuatro patas: 1 VCC, 2 TRIG, 3 ECHO, 4 GND. La distancia la pone el
         alumno; el alto se reparte más abajo, debajo de los servos. */
      const item = { comp: c.id, name: c.name || c.id, index: soSlot, cm: c.cm || 30, trig: lab.netOf ? lab.netOf(c.id, 2) : null, echo: lab.netOf ? lab.netOf(c.id, 3) : null };
      sonars.push(item);
      for (const p of [1, 2, 3, 4]) {
        terms.set(c.id + ':' + p, { kind: 'part', part: 'sonar', comp: c.id, item, pin: p });
      }
      soSlot++;
    } else if (c.kind === 'pot' || c.kind === 'ldr' || c.kind === 'dht') {
      /* Tres patas: 1 VCC, 2 la señal (AO en el potenciómetro y la LDR,
         datos en el DHT), 3 GND. El valor sale de un deslizador y lo lee el
         micro: `analogRead()` en los dos primeros, `readTemperature()` y
         `readHumidity()` en el DHT. */
      const item = {
        comp: c.id, kind: c.kind, name: c.name || c.id, index: anSlot,
        pos: c.kind === 'pot' ? (c.pos ?? 50) : c.kind === 'ldr' ? (c.lux ?? 50) : 0,
        temp: c.kind === 'dht' ? (c.temp ?? 24) : null,
        hum: c.kind === 'dht' ? (c.hum ?? 50) : null,
        net: lab.netOf ? lab.netOf(c.id, 2) : null
      };
      analogs.push(item);
      for (const p of [1, 2, 3]) {
        terms.set(c.id + ':' + p, { kind: 'part', part: c.kind, comp: c.id, item, pin: p });
      }
      anSlot++;
    } else if (c.kind === 'lcd') {
      /* Cuatro patas —VCC, GND, SDA, SCL— y dos filas de memoria. La vista
         enseña los `cols` primeros caracteres de cada fila; el resto sigue
         en la memoria, como en la placa. */
      const item = {
        comp: c.id, name: c.name || c.id, index: lcSlot,
        addr: c.addr ?? 0x27, cols: Math.max(8, Math.min(20, c.cols || 16)),
        rows: lcdRows(c),
        lines: Array.from({ length: lcdRows(c) }, (_, i) => (c.lines && c.lines[i]) || ''),
        backlight: c.backlight !== false, on: c.on !== false,
        cursor: !!c.cursor, blink: !!c.blink,
        cx: c.cx || 0, cy: c.cy || 0
      };
      lcds.push(item);
      for (const p of [1, 2, 3, 4]) {
        terms.set(c.id + ':' + p, { kind: 'part', part: 'lcd', comp: c.id, item, pin: p });
      }
      lcSlot++;
    } else if (c.kind === 'strip') {
      /* Tres patas: 1 VCC, 2 DIN, 3 GND. Los píxeles se copian tal cual: la
         vista los pinta y no tiene que saber de búferes. */
      const item = {
        comp: c.id, name: c.name || c.id, index: stSlot,
        n: Math.max(1, Math.min(60, c.n | 0 || 8)),
        pixels: (c.pixels || []).map(p => [p[0] | 0, p[1] | 0, p[2] | 0]),
        brightness: c.brightness ?? 255
      };
      strips.push(item);
      for (const p of [1, 2, 3]) {
        terms.set(c.id + ':' + p, { kind: 'part', part: 'strip', comp: c.id, item, pin: p });
      }
      stSlot++;
    } else if (c.kind === 'servo') {
      /* Tres patas: 1 GND, 2 V+, 3 señal. El ángulo no sale de la red —el
         pulso no se simula— sino del `Servo` del sketch que esté atado a la
         pata donde va la señal; se rellena más abajo. */
      const sig = lab.netOf ? lab.netOf(c.id, 3) : null;
      /* El alto va aquí y no en la vista: el 3D puede dibujar el montaje sin
         que el 2D se haya abierto nunca. */
      const item = { comp: c.id, name: c.name || c.id, index: svSlot, net: sig, angle: 90, y: PIECES_TOP + svSlot * 62 };
      servos.push(item);
      for (const p of [1, 2, 3]) {
        terms.set(c.id + ':' + p, { kind: 'part', part: 'servo', comp: c.id, item, pin: p });
      }
      svSlot++;
    } else if (c.kind === 'display') {
      /* Ocho patas de entrada. `segs` sale ya resuelto a «encendido»:
         sin cable el segmento está apagado, y con `activeLow` (el 7447)
         se enciende con 0. */
      const item = {
        name: c.name || c.id, comp: c.id, index: dsSlot,
        y: 46 + dsSlot * 96, activeLow: c.activeLow !== false, segs: {}
      };
      for (const [p, seg] of Object.entries(SEG_PINS)) {
        const net = lab.netOf ? lab.netOf(c.id, Number(p)) : null;
        const wired = !!(net && values && values.has(net));
        const raw = wired ? (values.get(net) ? 1 : 0) : 0;
        item.segs[seg] = !wired ? 0 : (c.activeLow !== false ? (raw ? 0 : 1) : raw);
        terms.set(c.id + ':' + p, { kind: 'part', part: 'display', comp: c.id, item, pin: Number(p) });
      }
      displays.push(item);
      dsSlot++;
    }
  }

  /* Arduinos: debajo de la última banda, uno al lado del otro. */
  const mcus = [];
  const bandsNow = Math.max(1, ...lab.comps
    .filter(c => c.kind === 'chip' || c.kind === 'module')
    .map(c => (c.band || 0) + 1));
  for (const c of lab.comps) {
    if (c.kind !== 'mcu') continue;
    const o = mcuXY(mcus, mcus.length, bandsNow);
    const m = c._mcu || null;
    const level = {};
    for (let p = 1; p <= UNO_PIN_COUNT; p++) {
      const net = lab.netOf ? lab.netOf(c.id, p) : null;
      level[p] = net === 'VCC' ? 1 : net && values && values.has(net) ? (values.get(net) ? 1 : 0) : 0;
    }
    /* La placa que se dibuja. Va en la PIEZA (`comp.board`, como el sketch),
       así que viaja con el montaje y la vista sabe qué enseñar sin preguntar
       al IDE. Sin elegir, el Uno, que es lo que había antes. */
    const boardId = c.board || 'uno';
    /* LED de la placa: el que dice `LED_BUILTIN` en su núcleo, que es D13 en
       el Uno, GPIO 2 en el ESP32 y GPIO 25 en la Pico. Se busca su PATA
       (pin del núcleo + 1). Si cae fuera de las 20 que saca la pieza —la
       Pico—, no hay LED de placa que encender y no se inventa uno. */
    const ledPad = getBoard(boardId).constants.LED_BUILTIN + 1;
    const item = {
      comp: c.id, name: c.name || c.id, index: mcus.length, x: o.x, y: o.y,
      board: boardId,
      level,
      ledL: ledPad <= MCU_IO_PINS && !!level[ledPad],
      ledPad: ledPad <= MCU_IO_PINS ? ledPad : 0,
      ledTx: !!(m && m.txBlink > m.vt),
      ledOn: true,
      state: m ? m.state : 'stopped',
      pwm: m ? m.pwm.slice() : null
    };
    for (let p = 1; p <= UNO_PIN_COUNT; p++) {
      terms.set(c.id + ':' + p, { kind: 'part', part: 'mcu', comp: c.id, item, pin: p });
    }
    mcus.push(item);
  }

  /* Los sensores van debajo de los servos, en la misma columna: el alto se
     sabe aquí, cuando ya están contadas las tres listas. */
  sonars.forEach((sn, i) => { sn.y = PIECES_TOP + (servos.length + i) * 56; });
  analogs.forEach((an, i) => { an.y = PIECES_TOP + (servos.length + sonars.length + i) * 56; });
  /* El LCD es más alto que las otras piezas: va debajo y con su propio paso. */
  const lcdTop = PIECES_TOP + servos.length * 56 + (sonars.length + analogs.length) * 56;
  lcds.forEach((lc, i) => { lc.y = lcdTop + i * 54; });
  /* La tira, debajo del LCD: es una fila de cuadrados y necesita poco alto. */
  const stripTop = lcdTop + lcds.length * 54;
  strips.forEach((st, i) => { st.y = stripTop + i * 44; });

  /* El ángulo de cada servo lo manda el sketch: se busca el `Servo` de cada
     micro que esté atado a una pata cuya red sea la de la señal del servo.
     Sin `attach()` —o con el servo sin cablear— se queda en 90°, que es
     donde lo deja la librería al nacer. */
  for (const c of lab.comps) {
    if (c.kind !== 'mcu' || !c._mcu || !c._mcu.servos) continue;
    for (const h of c._mcu.servos) {
      if (h.pin == null || !servos.length) continue;
      const net = lab.netOf ? lab.netOf(c.id, h.pin + 1) : null;
      if (!net) continue;
      for (const sv of servos) if (sv.net === net) sv.angle = h.deg;
    }
  }

  const point = e => {
    if (!e) return null;
    /* Un extremo que no es una pata: agujero libre o agujero de riel.
       Desde las tiras (§4.42) un cable puede terminar ahí, así que la
       vista tiene que saber dibujarlo. */
    if (e.comp == null) {
      if (e.rail) {
        return { kind: 'rail', rail: e.rail, row: e.row === '+' ? '+' : '−', col: e.col, band: e.band || 0 };
      }
      if (Number.isFinite(e.col) && e.row) {
        return { kind: 'hole', col: e.col, row: e.row, band: e.band || 0 };
      }
      return null;
    }
    const comp = lab.comps.find(c => c.id === e.comp);
    if (!comp) return null;
    if (comp.kind === 'chip' || comp.kind === 'module') {
      const chip = chipById.get(comp.id);
      return chip ? { kind: 'pin', chip, pin: e.pin } : null;
    }
    const t = terms.get(e.comp + ':' + e.pin);
    if (!t) return null;
    return { kind: 'part', part: t.part, comp: comp.id, item: t.item, pin: t.pin || e.pin };
  };

  const wires = [];
  for (const w of lab.wires) {
    const a = point(w.a);
    const b = point(w.b);
    if (!a || !b) continue;
    /* La red del cable: si el extremo es una pata, la de la pata; si es
       un agujero o un riel, la de esa tira. */
    const net = !lab.netOf ? 'N0'
      : (w.a.comp != null ? lab.netOf(w.a.comp, w.a.pin)
        : (lab.netOfEnd ? lab.netOfEnd(w.a) : 'N0'));
    /* Los pliegues viajan a la vista tal cual: son coordenadas de placa,
       así que el 2D y el 3D dibujan el mismo recorrido sin traducir nada. */
    wires.push({ id: w.id, net, a, b, via: w.via || null });
    if (!points.has(net)) points.set(net, []);
    points.get(net).push(a, b);
  }

  /* Buses: se pasan con los puntos ya resueltos, que es lo que
     necesitan las vistas para dibujar la línea gruesa y sus
     derivaciones. Las redes van en el mismo orden que los bits. */
  const buses = [];
  for (const b of (lab.buses || [])) {
    const list = b.wires.map(id => wires.find(x => x.id === id)).filter(Boolean);
    if (list.length < 2) continue;
    buses.push({
      id: b.id,
      bits: list.length,
      nets: list.map(w => w.net),
      from: list.map(w => w.a),
      to: list.map(w => w.b),
      wires: list.map(w => w.id)
    });
  }

  const power = [];
  for (const c of chips) {
    const def = c.def || chipDef(c.chip);
    if (!def || def.module) continue;
    const vcc = pinHole(c, def.vcc);
    const gnd = pinHole(c, def.gnd);
    power.push({ net: 'VCC', kind: 'vcc', chip: c, from: vcc, rail: { side: 'bottom', sign: '+' } });
    power.push({ net: 'GND', kind: 'gnd', chip: c, from: gnd, rail: { side: 'top', sign: '−' } });
  }

  const bands = Math.max(1, ...chips.map(c => (c.band || 0) + 1));

  return {
    netlist: { vars: [], inputs: [], gates: [], outputs: [] },
    chips,
    switches,
    leds,
    displays,
    servos,
    sonars,
    analogs,
    lcds,
    strips,
    mcus,
    wires,
    buses,
    power,
    points,
    terms,
    /* Matrices apiladas que necesita el montaje (la 0 es la de siempre). */
    bands,
    overflow: bands > MAX_BANDS,
    errors: lab.errors || [],
    lab: true
  };
}
