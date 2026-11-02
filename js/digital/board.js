/* ============================================================
   Electrónica digital · montaje en la protoboard
   ------------------------------------------------------------
   Convierte el netlist de compuertas en un MONTAJE FÍSICO:

     1. normaliza el circuito a compuertas que existan en un 74LS
        (una AND de 4 entradas se hace con dos 7408, no con magia);
     2. reparte esas compuertas en integrados (7400, 7404, 7408…);
     3. coloca los integrados sobre la placa;
     4. calcula de qué agujero a qué agujero va cada cable.

   La placa es una de 63 columnas (la de 830 puntos, la de siempre):
   cada DIP-14 ocupa 7 columnas y va a caballo del canal, con los
   pines 1-7 en la fila e y los 8-14 en la f.

   Este módulo no dibuja nada: sólo geometría y datos. Lo usan igual
   la vista 2D y la 3D, así que las dos enseñan el MISMO montaje.
   ============================================================ */

import { CHIPS, chipForGate } from './gates.js';
import { LAB_CHIPS } from './lab/catalog.js';

/* Un integrado puede venir del catálogo del laboratorio (contadores,
   sumadores, decodificadores…) o del de compuertas (el que usa la
   traducción automática). La geometría pregunta siempre por aquí: una
   pata es una pata venga de donde venga. */
const defOf = id => LAB_CHIPS[id] || CHIPS[id] || null;

/* ---------- geometría de la placa ---------- */
export const BOARD = {
  pitch: 15,          /* separación entre agujeros, en unidades de dibujo */
  cols: 63,
  rows: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'],
  /* Hueco del canal, que se suma al paso entre `e` y `f`: los dos bloques
     de cinco filas quedan a TRES pasos, 7,62 mm. No es un número de
     gusto: un DIP de 0,3 in tiene sus filas de patas a 7,62 mm y se monta
     a caballo del canal, con una fila en `e` y otra en `f`. Con el canal a
     14 unidades (dos pasos escasos, 4,91 mm) el cuerpo del integrado
     —6,35 mm— era más ancho que sus propias filas de patas y tapaba los
     agujeros. Lo mide `tests/board-geometry.test.js`. */
  channel: 30,
  marginX: 34,
  marginY: 26,
  /* Los rieles también están en la rejilla: una placa tiene UNA rejilla de
     2,54 mm, no dos. Con 12 unidades los rieles caían a 1,70 pasos de la
     fila `a` y a 1,19 entre ellos, que no es ninguna medida de nada. */
  railGap: 15         /* un paso entre riel y riel, y entre riel y matriz */
};

function rowIndex(row) {
  return BOARD.rows.indexOf(row);
}

/* Franjas verticales de la placa, de arriba abajo:
   margen · riel + · riel − · matriz (10 filas + canal) · riel + · riel − · margen */
export const BANDS = {
  topPlus: 0,
  topMinus: 1,
  matrix: 2,
  botPlus: 3,
  botMinus: 4
};

function bandTop(band) {
  const y0 = BOARD.marginY;
  const g = BOARD.railGap;
  switch (band) {
    case 0: return y0;
    case 1: return y0 + g;
    case 2: return y0 + g * 2;
    case 3: return y0 + g * 2 + 10 * BOARD.pitch + BOARD.channel + g;
    default: return y0 + g * 2 + 10 * BOARD.pitch + BOARD.channel + g * 2;
  }
}

/* Tamaño total del lienzo de la placa. `bands` = cuántas matrices
   apiladas tiene (1 por defecto; se añaden cuando no caben los
   integrados). */
export function boardSize(bands = 1) {
  const n = Math.max(1, Math.round(bands) || 1);
  const w = BOARD.cols * BOARD.pitch + BOARD.marginX * 2;
  const h = bandTop(4) + BOARD.railGap + BOARD.marginY + (n - 1) * bandOffset();
  return { w, h };
}

/* Alto de una banda completa (rieles + matriz + canal + rieles). */
export function bandOffset() {
  return 10 * BOARD.pitch + BOARD.channel + BOARD.railGap * 4;
}

/* ---------- tiras de piezas (interruptores y LED) ----------
   Van fuera de la placa: los interruptores a la izquierda y los LED a la
   derecha, en una columna de arriba abajo. Con pocas piezas el paso es el
   de siempre (44) y la caja de 34. Con muchas el paso se aprieta hasta 28
   para que la tira no se salga del lienzo. Antes se apilaban a 44 fijo: a
   partir de la sexta pieza se salían por abajo y no se veían ni se podían
   pulsar — justo lo que pasa al montar un contador de 4 bits con sus ocho
   interruptores. Si aun apretando no caben, el lienzo crece de alto (lo
   hace `stripBottom`): la tira sigue colgando de la placa, como debe. */
export const STRIP = {
  top: 46,      /* altura de la primera pieza */
  step: 44,     /* paso cómodo entre piezas */
  minStep: 28,  /* paso mínimo: por debajo, la caja no se lee */
  box: 34,      /* alto de la caja del interruptor */
  gap: 12       /* aire que se deja por debajo */
};

export function stripSlots(count, boardH) {
  const n = Math.max(0, Math.round(count) || 0);
  if (!n) return [];
  const avail = Math.max(60, (boardH || 276) - STRIP.top - STRIP.gap);
  /* El paso y el alto de la caja se condicionan: cuanto más apretado el
     paso, más baja la caja, y con la caja más baja cabe un paso algo
     mayor. Tres pasadas bastan para que el último centro quede dentro. */
  let step = n > 1 ? Math.min(STRIP.step, avail / (n - 1)) : STRIP.step;
  let box = STRIP.box;
  for (let k = 0; k < 3; k++) {
    box = Math.min(STRIP.box, Math.max(18, step - 4));
    if (n === 1) break;
    step = Math.min(STRIP.step, Math.max(STRIP.minStep, (avail - box / 2) / (n - 1)));
  }
  box = Math.min(STRIP.box, Math.max(18, step - 4));
  const out = [];
  for (let i = 0; i < n; i++) out.push({ row: i, y: STRIP.top + i * step, h: box, step });
  return out;
}

/* Último píxel que ocupa una tira de `count` piezas. La vista 2D lo usa
   para dar alto al lienzo y el 3D para encuadrar. */
export function stripBottom(count, boardH) {
  const slots = stripSlots(count, boardH);
  if (!slots.length) return 0;
  const last = slots[slots.length - 1];
  /* Con la caja holgada el LED lleva su nombre debajo (30 por debajo del
     centro); apretada lo lleva al lado y basta con media caja. */
  const bajo = last.h >= 30 ? 30 : last.h / 2;
  return last.y + bajo + STRIP.gap;
}

/* Coordenada de un agujero de la matriz. `band` apila matrices hacia
   abajo; la 0 es la de siempre. */
export function holeXY(col, row, band = 0) {
  const ri = rowIndex(row);
  const x = BOARD.marginX + (col - 1) * BOARD.pitch + BOARD.pitch / 2;
  const y = BOARD.marginY + BOARD.railGap * 2 + ri * BOARD.pitch
    + (ri >= 5 ? BOARD.channel : 0) + BOARD.pitch / 2
    + (band || 0) * bandOffset();
  return { x, y };
}

/* Coordenada de un agujero de riel. `side` = 'top' | 'bottom',
   `sign` = '+' | '−'. */
export function railXY(side, sign, col, band = 0) {
  const x = BOARD.marginX + (col - 1) * BOARD.pitch + BOARD.pitch / 2;
  const b = side === 'top'
    ? (sign === '+' ? BANDS.topPlus : BANDS.topMinus)
    : (sign === '+' ? BANDS.botPlus : BANDS.botMinus);
  return { x, y: bandTop(b) + BOARD.railGap / 2 + (band || 0) * bandOffset() };
}

/* ---------- 1. normalización a compuertas «de catálogo» ----------
   Deja sólo: not, and2, or2, nand2, nand3, nand4, nor2, xor2.
   Las de más entradas se hacen con un árbol de 2 entradas (que es lo
   que haría cualquiera con las puertas que hay en el cajón). */
export function normalizeForBoard(nl) {
  const out = { vars: nl.vars.slice(), inputs: nl.inputs.map(i => ({ ...i })), gates: [], outputs: [] };
  const byNet = new Map();
  let seq = 0;
  const id = () => 'n' + (++seq);

  const emit = (type, ins) => {
    const g = { id: id(), type, ins: ins.slice() };
    g.out = g.id;
    out.gates.push(g);
    return g.out;
  };

  /* Árbol de 2 entradas. */
  const tree = (type, nets) => {
    let level = nets.slice();
    while (level.length > 2) {
      const next = [];
      for (let i = 0; i < level.length; i += 2) {
        next.push(i + 1 < level.length ? emit(type, [level[i], level[i + 1]]) : level[i]);
      }
      level = next;
    }
    return level.length === 1 ? level[0] : emit(type, level);
  };

  for (const g of nl.gates) {
    /* Las entradas se resuelven contra el netlist COMPLETO, no sólo
       contra lo ya emitido: el orden de la lista no tiene por qué ser
       el topológico (una compuerta puede aparecer antes que sus
       entradas, y entonces su red se quedaba con el nombre viejo). */
    const ins = g.ins.map(n => (byNet.has(n) ? byNet.get(n) : n));
    let net;
    switch (g.type) {
      case 'not': net = emit('not', ins); break;
      case 'and': net = tree('and', ins); break;
      case 'or': net = tree('or', ins); break;
      case 'xor': net = tree('xor', ins); break;
      case 'nand': {
        /* Un NAND de N entradas NO se puede partir en árbol de NANDs
           (NAND no es asociativo). La forma correcta es AND en árbol de
           las N−1 primeras y un NAND final:
             NAND(AND(a,b,c,d), e) = NAND(a,b,c,d,e). */
        if (ins.length <= 2) net = emit('nand', ins);
        else if (ins.length === 3) net = emit('nand3', ins);
        else if (ins.length === 4) net = emit('nand4', ins);
        else net = emit('nand', [tree('and', ins.slice(0, -1)), ins[ins.length - 1]]);
        break;
      }
      case 'nor': {
        /* No hay NOR de 3 en la serie LS: OR en árbol + inversora. */
        if (ins.length <= 2) net = emit('nor', ins);
        else net = emit('not', [tree('or', ins)]);
        break;
      }
      case 'xnor': {
        const x = emit('xor', ins);
        net = emit('not', [x]);
        break;
      }
      default:
        net = emit('and', ins);
    }
    byNet.set(g.out, net);
  }

  /* Segunda pasada: si alguna compuerta se emitió antes que su fuente,
     su entrada quedó con el nombre original. Se reescribe ahora que
     todas las redes ya tienen su nombre definitivo. */
  for (const g of out.gates) {
    g.ins = g.ins.map(n => (byNet.has(n) ? byNet.get(n) : n));
  }

  out.outputs = nl.outputs.map(o => ({ name: o.name, net: byNet.get(o.net) || o.net }));

  /* Vuelta atrás: de la red normalizada a la red que tenía el circuito.
     Las compuertas se renombran (n1, n2…) al partirlas, así que sin este
     mapa una pata de la placa no sabría de qué red del esquemático
     viene, y un cable tendido en el 2D no podría volver al plano. */
  out.back = {};
  for (const [orig, norm] of byNet) if (!(norm in out.back)) out.back[norm] = orig;
  return out;
}

/* ---------- 2. reparto en integrados ---------- */
export function assignChips(nl) {
  const byChip = new Map();
  for (const g of nl.gates) {
    const chipId = chipForGate(g.type, g.ins.length);
    if (!byChip.has(chipId)) byChip.set(chipId, []);
    byChip.get(chipId).push(g);
  }

  const chips = [];
  for (const [chipId, list] of byChip) {
    const cap = CHIPS[chipId].units.length;
    for (let i = 0; i < list.length; i += cap) {
      chips.push({
        id: 'U' + (chips.length + 1),
        chip: chipId,
        gates: list.slice(i, i + cap)
      });
    }
  }

  /* Orden estable: primero los que tienen más compuertas (los que más
     cablean) y luego por tipo, para que el dibujo no cambie de una
     pasada a otra. */
  chips.sort((a, b) => (b.gates.length - a.gates.length) || a.chip.localeCompare(b.chip));
  orderByNets(chips);

  /* Asignación de unidad dentro del chip. */
  for (const c of chips) {
    const def = defOf(c.chip);
    c.units = c.gates.map((g, i) => ({
      gate: g,
      unit: i,
      pins: def.units[i],
      ins: def.units[i].ins,
      out: def.units[i].out
    }));
  }
  return chips;
}

/* Orden de los integrados en la placa: los que comparten redes, juntos.
   Es la idea de «proximidad» del traductor de esquemático: el coste es la
   suma, red a red, de lo que separa al primer y al último integrado que la
   tocan; se mejora intercambiando parejas mientras baje. Solo cambia el
   orden en la fila —ni las compuertas de cada integrado ni sus nombres—
   y se queda con el de siempre si no gana nada. Determinista. */
function orderByNets(chips) {
  if (chips.length < 3) return;
  const nets = new Map();
  chips.forEach((c, i) => {
    for (const g of c.gates) for (const n of [...g.ins, g.out]) {
      if (!nets.has(n)) nets.set(n, new Set());
      nets.get(n).add(c);
    }
  });
  const shared = [...nets.values()].filter(s => s.size > 1).map(s => [...s]);
  if (!shared.length) return;
  const cost = order => {
    const at = new Map(order.map((c, i) => [c, i]));
    let sum = 0;
    for (const list of shared) {
      let lo = Infinity, hi = -Infinity;
      for (const c of list) { const i = at.get(c); if (i < lo) lo = i; if (i > hi) hi = i; }
      sum += hi - lo;
    }
    return sum;
  };
  const order = chips.slice();
  let best = cost(order);
  const start = best;
  for (let pass = 0, better = true; better && pass < 50; pass++) {
    better = false;
    for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) {
      [order[i], order[j]] = [order[j], order[i]];
      const c = cost(order);
      if (c < best) { best = c; better = true; } else [order[i], order[j]] = [order[j], order[i]];
    }
  }
  if (best < start) order.forEach((c, i) => { chips[i] = c; });
}

/* ---------- 3. colocación ---------- */
const CHIP_COLS = 7;          /* un DIP-14 ocupa 7 columnas */
const CHIP_GAP = 1;           /* una columna libre entre integrados */
/* Integrados que caben en una banda (una matriz de 10 filas). Es la
   cuenta nominal, la de un DIP-14; el reparto real mira el ancho de
   cada pieza, porque un DIP-24 ocupa 12 columnas y no 7. */
export const PER_BAND = Math.max(1, Math.floor((BOARD.cols - 2) / (CHIP_COLS + CHIP_GAP)));
export const MAX_CHIPS = PER_BAND;
/* A partir de aquí la placa sigue creciendo, pero es tan alta que el
   montaje deja de leerse de un vistazo: se avisa. No se recorta nunca,
   porque un integrado que no se dibuja es un cable que falta. */
export const MAX_BANDS = 6;

/* Ancho de un integrado en columnas: media pata por columna. Un DIP-14
   mide 7 y un DIP-24 mide 12. Sin esto, dos integrados anchos seguidos
   se solapan y sus patas caen en el mismo agujero, que en la placa es
   un cortocircuito. */
export function chipCols(chip) {
  const def = chip && chip.pins ? chip : (chip && (chip.def || defOf(chip.chip)));
  const pins = def && def.pins ? def.pins : 14;
  return Math.max(1, Math.ceil(pins / 2));
}

export function bandsFor(count) {
  return Math.max(1, Math.ceil((count || 0) / PER_BAND));
}

/* Bandas que pide un montaje ya colocado. `bandsFor` cuenta piezas y
   supone DIP-14; esto mira dónde cayó cada una. */
export function bandsOf(chips) {
  let max = 0;
  for (const c of chips || []) max = Math.max(max, (c.band || 0) + 1);
  return Math.max(1, max);
}

export function placeChips(chips, cols = {}) {
  /* La columna se puede fijar a mano (el usuario arrastra el integrado
     en la vista 2D). Si no, se reparten en fila reservando el ancho de
     cada uno y, cuando no cabe, se pasa a la banda de abajo. */
  let band = 0;
  let cursor = 2;
  chips.forEach((c) => {
    const manual = cols[c.id];
    const w = chipCols(c);
    if (Number.isFinite(manual)) {
      c.col = manual;
    } else {
      if (cursor + w - 1 > BOARD.cols - 1) { band++; cursor = 2; }
      c.col = cursor;
      cursor += w + CHIP_GAP;
    }
    if (!Number.isFinite(c.band)) c.band = band;
    c.row = 'e';              /* fila donde cae el pin 1 */
  });
  return chips;
}

/* Agujero de un pin del integrado.
   Un DIP va SIEMPRE a caballo del canal: sus dos filas de patas tienen
   que caer a un lado y otro de la ranura, o la tira las cortocircuita.
   Por eso girarlo 90° no es una opción física; lo que sí se puede —y es
   lo que hace `rot`— es girarlo 180°, que cambia de extremo la muesca y
   el pin 1 sin mover una sola pata de sitio. */
export function pinHole(chip, pin) {
  /* Un módulo de biblioteca trae su propia definición (nombre y patas):
     así comparte agujeros, cables y dibujo con los integrados. */
  const def = chip.def || defOf(chip.chip);
  const half = def.pins / 2;
  const band = chip.band || 0;
  const flip = (chip.rot || 0) === 180;
  /* Columna dentro del cuerpo (0 = extremo del pin 1). */
  const off = pin <= half ? pin - 1 : def.pins - pin;
  const col = chip.col + (flip ? half - 1 - off : off);
  if (pin <= half) return { col, row: flip ? 'f' : 'e', band };
  return { col, row: flip ? 'e' : 'f', band };
}

/* ---------- piezas sobre la placa ---------- */
/* Visualizador de 7 segmentos. La geometría vive aquí —y no en la vista
   que lo dibuja— para que el 2D y el 3D enseñen la MISMA pieza en el
   mismo sitio y con las patas en el mismo agujero. Las coordenadas que
   salen de aquí son de placa; cada vista les suma su propio margen. */
export const DISPLAY = { w: 46, h: 68, firstCol: 46, stepCols: 10 };

/* Esquina superior izquierda del visualizador `index` (0, 1, 2…). */
export function displayXY(index = 0) {
  const col = DISPLAY.firstCol + Math.max(0, index | 0) * DISPLAY.stepCols;
  return {
    x: BOARD.marginX + (col - 1) * BOARD.pitch + BOARD.pitch / 2,
    y: holeXY(1, 'b').y - 18
  };
}

/* Las ocho patas salen por el borde derecho, repartidas. */
export function displayPinXY(index, pin) {
  const o = displayXY(index);
  const step = (DISPLAY.h - 18) / 7;
  return { x: o.x + DISPLAY.w, y: o.y + 9 + (pin - 1) * step };
}

/* Trazo de cada segmento, relativo a la esquina del visualizador. Es una
   línea gruesa con las puntas redondeadas: la forma que se reconoce de un
   vistazo y que no necesita polígonos. */
export const SEG_LINES = {
  a: [9, 8, 31, 8], b: [34, 11, 34, 28], c: [34, 34, 34, 51],
  d: [9, 54, 31, 54], e: [6, 34, 6, 51], f: [6, 11, 6, 28], g: [9, 31, 31, 31]
};

/* ---------- Arduino Uno ----------
   La placa del micro va DEBAJO de la protoboard, con la cabecera digital
   mirando a la protoboard: es como se monta en la mesa y deja los cables
   cortos. Las cotas son las del Uno R3 (2,7″ × 2,1″) en milésimas de
   pulgada, con el origen arriba a la izquierda y el USB a la izquierda;
   una milésima son 0,15 unidades de placa (15 unidades = 0,1″). Ojo con
   el hueco de 160 mil entre D7 y D8 —y entre VIN y A0—: es el desfase
   famoso del Uno y hay que respetarlo para que se parezca al de verdad.

   `pins` lleva el número de pata del laboratorio (1–26). Las patas sin
   número (`deco`) se dibujan pero no se cablean: IOREF, RESET, AREF,
   SDA/SCL y la que no se usa. */
const MIL = 0.15;
export const UNO = {
  id: 'uno',
  title: 'UNO',
  mcuLabel: 'ATMEGA328P',
  outline: 'uno',
  w: 2700 * MIL,
  h: 2100 * MIL,
  pins: [
    /* cabecera digital, arriba: D0 en el extremo derecho */
    ...Array.from({ length: 8 }, (_, k) => ({ pin: k + 1, name: 'D' + k, x: 2600 - 100 * k, y: 100, top: true })),
    ...Array.from({ length: 6 }, (_, k) => ({ pin: k + 9, name: 'D' + (k + 8), x: 1740 - 100 * k, y: 100, top: true })),
    { pin: 26, name: 'GND', x: 1140, y: 100, top: true },
    { deco: true, name: 'AREF', x: 1040, y: 100, top: true },
    { deco: true, name: 'SDA', x: 940, y: 100, top: true },
    { deco: true, name: 'SCL', x: 840, y: 100, top: true },
    /* alimentación y analógicas, abajo */
    { deco: true, name: '', x: 1040, y: 2000 },
    { deco: true, name: 'IOREF', x: 1140, y: 2000 },
    { deco: true, name: 'RESET', x: 1240, y: 2000 },
    { pin: 24, name: '3V3', x: 1340, y: 2000 },
    { pin: 21, name: '5V', x: 1440, y: 2000 },
    { pin: 22, name: 'GND', x: 1540, y: 2000 },
    { pin: 23, name: 'GND', x: 1640, y: 2000 },
    { pin: 25, name: 'VIN', x: 1740, y: 2000 },
    ...Array.from({ length: 6 }, (_, k) => ({ pin: k + 15, name: 'A' + k, x: 1900 + 100 * k, y: 2000 }))
  ].map(p => ({ ...p, x: p.x * MIL, y: p.y * MIL, label: p.name.replace(/^D/, '') })),
  /* piezas de la placa, para dibujar (mismas cotas) */
  usb: { x: -250 * MIL, y: 1250 * MIL, w: 650 * MIL, h: 470 * MIL },
  jack: { x: -80 * MIL, y: 150 * MIL, w: 560 * MIL, h: 360 * MIL },
  mcu: { x: 1350 * MIL, y: 1150 * MIL, w: 1400 * MIL, h: 300 * MIL },
  /* LED de la placa: L (D13), TX, RX y ON */
  leds: { L: { x: 1240 * MIL, y: 330 * MIL }, TX: { x: 1240 * MIL, y: 520 * MIL }, RX: { x: 1240 * MIL, y: 610 * MIL }, ON: { x: 2350 * MIL, y: 520 * MIL } }
};
export const UNO_PIN_COUNT = 26;
/* La pieza dibujada saca **20 patas de propósito general** (1–20, que son
   los pines 0–19 del núcleo) y seis de alimentación (21–26). Un ESP32
   tiene 40 GPIO y una Pico 30, pero la pieza que se ve en la protoboard
   es la misma para todas: las que no caben no se pueden cablear, y el
   motor lo dice en vez de mover una pata de GND por accidente. */
export const MCU_IO_PINS = 20;
const UNO_BY_PIN = new Map(UNO.pins.filter(p => !p.deco).map(p => [p.pin, p]));

export function unoPin(pin) {
  return UNO_BY_PIN.get(pin) || null;
}

/* Esquina superior izquierda del Uno número `index`, en coordenadas de
   placa. Va debajo de la última banda, dejando sitio a los cables. */
export function unoXY(index = 0, bands = 1) {
  return {
    x: BOARD.marginX + 160 + (index | 0) * (UNO.w + 60),
    y: boardSize(bands).h + 46
  };
}

/* Pata de la placa que se está dibujando: el Uno lee su tabla de siempre y
   el ESP32 y la Pico la suya. */
export function unoPinXY(item, pin) {
  const p = mcuPin(pin, (item && item.board) || 'uno');
  if (!p) return { x: item.x, y: item.y };
  return { x: item.x + p.x, y: item.y + p.y };
}

/* Lo que ocupa el Uno por debajo de la placa (para dar alto al lienzo). */
export function unoBottom(count, bands = 1) {
  return count ? unoXY(0, bands).y + UNO.h + 20 : 0;
}

/* ---------- las otras placas: ESP32 y Pico ----------
   La PIEZA es la misma en las tres: 26 patas, las 20 primeras de propósito
   general —que son los pines 0–19 del núcleo, el corte de `MCU_IO_PINS`— y
   las seis últimas de alimentación. Lo que cambia es el DIBUJO: el Uno va
   tumbado y ancho, con las cabeceras arriba y abajo; el ESP32 y la Pico van
   de pie y estrechos, con una columna de patas a cada lado, que es como
   están en la placa de verdad.

   El reparto es el de un DIP: se baja por la izquierda (1–13) y se sube por
   la derecha (14–26, de arriba abajo). El motor y el compilador sólo usan el
   NÚMERO de pata, así que esto no cambia nada eléctrico: cambia dónde se
   pincha y qué pone la serigrafía. */

/* Nombre de la pata 1–20 en el dibujo: el pin del núcleo. En el Uno se llama
   D0…D13 y A0…A5; en el ESP32 y la Pico, GPIO 0…19. */
const ioLabel = pin => String(pin - 1);

const POWER_5V = { 21: '5V', 22: 'GND', 23: 'GND', 24: '3V3', 25: 'VIN', 26: 'GND' };
const POWER_PICO = { 21: 'VBUS', 22: 'GND', 23: 'GND', 24: '3V3', 25: 'VSYS', 26: 'GND' };

/* Placa de pie: dos columnas de 13 patas a 100 mil. El resto del alto queda
   para las piezas (el módulo arriba en el ESP32, el USB abajo). */
function tallPins(w, power) {
  const out = [];
  const y0 = 300, step = 100;
  for (let k = 0; k < 13; k++) out.push({ pin: k + 1, name: ioLabel(k + 1), x: 60, y: y0 + step * k });
  for (let k = 0; k < 13; k++) {
    const pin = 14 + k;
    out.push({ pin, name: pin <= 20 ? ioLabel(pin) : power[pin], x: w - 60, y: y0 + step * k });
  }
  /* `label` es lo que se imprime y `name` lo que sale en el título del
     ratón: aquí son lo mismo. */
  return out.map(p => ({ ...p, x: p.x * MIL, y: p.y * MIL, label: p.name }));
}

/* Las piezas de la placa se dan en mil y se convierten una vez, para que las
   dos vistas (2D y 3D) lean las mismas cotas sin acordarse de multiplicar. */
const inBoard = o => ({ ...o, x: o.x * MIL, y: o.y * MIL, w: o.w * MIL, h: o.h * MIL });
const at = (x, y) => ({ x: x * MIL, y: y * MIL });

export const ESP32 = {
  id: 'esp32',
  title: 'ESP32',
  mcuLabel: 'ESP32-WROOM-32',
  outline: 'tall',
  w: 1000 * MIL,
  h: 1950 * MIL,
  pins: tallPins(1000, POWER_5V),
  parts: [
    { kind: 'module', x: 120, y: 120, w: 760, h: 700 },
    { kind: 'usb', x: 380, y: 1810, w: 240, h: 110 },
    { kind: 'button', x: 150, y: 1560, w: 130, h: 120, label: 'EN' },
    { kind: 'button', x: 720, y: 1560, w: 130, h: 120, label: 'BOOT' },
    { kind: 'reg', x: 160, y: 1720, w: 140, h: 90 }
  ].map(inBoard),
  leds: { L: at(640, 1700), ON: at(770, 1700) },
  silk: { title: at(500, 980), sub: at(500, 1040), mcu: at(500, 1110) }
};

export const PICO = {
  id: 'pico',
  title: 'PICO',
  mcuLabel: 'RP2040',
  outline: 'tall',
  w: 850 * MIL,
  h: 2000 * MIL,
  pins: tallPins(850, POWER_PICO),
  parts: [
    { kind: 'chip', x: 250, y: 760, w: 350, h: 350, label: 'RP2040' },
    { kind: 'chip', x: 285, y: 1220, w: 280, h: 200, label: 'FLASH' },
    { kind: 'usb', x: 300, y: 40, w: 250, h: 150 },
    { kind: 'button', x: 330, y: 1500, w: 190, h: 100, label: 'BOOTSEL' }
  ].map(inBoard),
  leds: { L: at(640, 1450), ON: at(120, 1450) },
  silk: { title: at(425, 540), sub: at(425, 600), mcu: at(425, 690) }
};

export const MCU_PIECES = { uno: UNO, esp32: ESP32, pico: PICO };

/* La pieza que se dibuja para una placa. Cualquier cosa rara cae en el Uno,
   que es lo que había antes de que hubiera más placas. */
export function mcuPiece(board) {
  return MCU_PIECES[board] || UNO;
}

/* Índice de patas por pieza, hecho una vez: `mcuPin` se llama una vez por
   pata y por repintado, y buscar en un array de 26 cada vez se nota. */
const PIN_INDEX = new WeakMap();
export function mcuPin(pin, board = 'uno') {
  const pc = mcuPiece(board);
  let m = PIN_INDEX.get(pc);
  if (!m) {
    m = new Map(pc.pins.filter(p => !p.deco).map(p => [p.pin, p]));
    PIN_INDEX.set(pc, m);
  }
  return m.get(pin) || null;
}

/* Esquina de cada placa, debajo de la última banda. Se suman los anchos de
   las que van delante: el ESP32 y la Pico son la mitad de anchos que el Uno,
   así que caben más en la misma fila. */
export function mcuXY(items, index, bands = 1) {
  let x = BOARD.marginX + 160;
  for (let k = 0; k < index; k++) x += mcuPiece(items[k] && items[k].board).w + 60;
  return { x, y: boardSize(bands).h + 46 };
}

/* Lo que ocupan las placas por debajo del tablero (para dar alto al lienzo).
   Se mide la más alta, no la primera: una Pico y un Uno juntos ocupan lo del
   Uno. */
export function mcuBottom(items, bands = 1) {
  let y = 0;
  (items || []).forEach((m, i) => {
    y = Math.max(y, mcuXY(items, i, bands).y + mcuPiece(m && m.board).h + 20);
  });
  return y;
}


/* ---------- 4. cableado ---------- */
/* Devuelve la lista de cables con sus dos extremos ya resueltos a
   coordenadas, y el nombre de la red que llevan. */
export function buildBoard(netlist, opts = {}) {
  const nl = normalizeForBoard(netlist);
  const chips = placeChips(assignChips(nl), opts.chipCols || {});

  /* Integrados añadidos a mano: no implementan compuertas del circuito,
     pero se colocan, se cablean y se ven como cualquier otro. Es lo que
     permite usar la placa como espacio de construcción. */
  let freeBand = bandsOf(chips);
  for (const extra of opts.extraChips || []) {
    const manualBand = Number.isFinite(extra.band);
    chips.push({
      id: extra.id,
      chip: extra.chip,
      col: Number.isFinite(extra.col) ? extra.col : 2,
      /* Sin banda dicha, va a una libre: una pieza añadida nunca debe
         caer encima de las que ya estaban. */
      band: manualBand ? extra.band : freeBand,
      row: 'e',
      units: [],
      extra: true
    });
    if (!manualBand) freeBand++;
  }

  /* Red → lista de puntos (agujeros o terminales externos). */
  const points = new Map();
  const addPoint = (net, p) => {
    if (!points.has(net)) points.set(net, []);
    points.get(net).push(p);
  };

  const chipOfGate = new Map();
  for (const c of chips) {
    for (const u of c.units) chipOfGate.set(u.gate.id, { chip: c, unit: u });
  }

  /* Pines de cada compuerta. */
  for (const g of nl.gates) {
    const owner = chipOfGate.get(g.id);
    if (!owner) continue;
    g.ins.forEach((net, i) => {
      const pin = owner.unit.ins[i];
      addPoint(net, { kind: 'pin', chip: owner.chip, pin, gate: g.id, side: 'in' });
    });
    addPoint(g.out, { kind: 'pin', chip: owner.chip, pin: owner.unit.out, gate: g.id, side: 'out' });
  }

  /* Entradas primarias: un interruptor por variable. */
  const switches = nl.inputs.map((inp, i) => {
    const firstPin = (points.get(inp.net) || []).find(p => p.kind === 'pin');
    const col = firstPin ? firstPin.chip.col : 2 + i * 3;
    return {
      name: inp.name,
      net: inp.net,
      col: Math.min(BOARD.cols - 1, Math.max(1, col)),
      index: i
    };
  });
  for (const sw of switches) {
    addPoint(sw.net, { kind: 'switch', sw });
  }

  /* Interruptores añadidos a mano (no pertenecen a ninguna variable del
     circuito; sirven para montar y practicar el cableado). */
  for (const extra of opts.extraSwitches || []) {
    const sw = {
      name: extra.name,
      net: extra.net,
      col: Math.min(BOARD.cols - 1, Math.max(1, extra.col || 1)),
      index: switches.length,
      extra: true
    };
    switches.push(sw);
    addPoint(sw.net, { kind: 'switch', sw });
  }

  /* Salidas: un LED por salida. */
  const leds = nl.outputs.map((o, i) => {
    const last = (points.get(o.net) || []).find(p => p.kind === 'pin');
    return {
      name: o.name,
      net: o.net,
      col: last ? Math.min(BOARD.cols - 1, last.chip.col + chipCols(last.chip) - 1) : BOARD.cols - 2,
      index: i
    };
  });
  for (const led of leds) {
    addPoint(led.net, { kind: 'led', led });
  }

  /* LED añadidos a mano. */
  for (const extra of opts.extraLeds || []) {
    const led = {
      name: extra.name,
      net: extra.net,
      col: Math.min(BOARD.cols - 1, Math.max(1, extra.col || 1)),
      index: leds.length,
      extra: true
    };
    leds.push(led);
    addPoint(led.net, { kind: 'led', led });
  }

  /* Altura de cada interruptor y de cada LED en su tira. Se calcula
     aquí —y no en la vista 2D— para que el 3D pueda dibujar el montaje
     aunque la vista 2D no se haya abierto todavía. El reparto lo hace
     `stripSlots`: aprieta el paso y abre columnas para que la tira quepa
     entera en el alto de la placa. */
  const alto = boardSize(bandsOf(chips)).h;
  const swSlots = stripSlots(switches.length, alto);
  const ledSlots = stripSlots(leds.length, alto);
  switches.forEach((s, i) => { Object.assign(s, swSlots[i] || {}); });
  leds.forEach((l, i) => { Object.assign(l, ledSlots[i] || {}); });

  /* Cables: un extremo es el que «manda» (salida de compuerta, switch)
     y los demás son consumidores. Se tiende un cable por consumidor. */
  const wires = [];
  for (const [net, list] of points) {
    const src = list.find(p => p.kind === 'switch') ||
      list.find(p => p.kind === 'pin' && p.side === 'out') ||
      list[0];
    for (const p of list) {
      if (p === src) continue;
      if (src.kind === 'pin' && p.kind === 'pin' && src.chip === p.chip && src.pin === p.pin) continue;
      wires.push({ net, a: src, b: p });
    }
  }

  /* Alimentación: VCC de cada integrado al riel +, GND al riel −.
     Se usan los rieles de arriba y de abajo respectivamente, que son
     los que quedan al lado del pin. */
  const power = [];
  for (const c of chips) {
    const def = defOf(c.chip);
    const vcc = pinHole(c, def.vcc);
    const gnd = pinHole(c, def.gnd);
    power.push({ net: 'VCC', kind: 'vcc', chip: c, from: vcc, rail: { side: 'bottom', sign: '+' } });
    power.push({ net: 'GND', kind: 'gnd', chip: c, from: gnd, rail: { side: 'top', sign: '−' } });
  }

  return {
    netlist: nl,
    chips,
    switches,
    leds,
    wires,
    power,
    points,
    /* Red normalizada → red del circuito, para poder deshacer el camino. */
    netBack: nl.back || {},
    /* Cuántas matrices apiladas pide el montaje y si, aun así, es tan
       alto que conviene avisar. Se cuenta por dónde cayó cada pieza,
       no por cuántas hay: un DIP-24 ocupa casi dos DIP-14. */
    bands: bandsOf(chips),
    overflow: bandsOf(chips) > MAX_BANDS
  };
}

/* Color de cada red: reutiliza la paleta del esquemático. */
export function netColor(index) {
  const hues = [190, 275, 145, 32, 330, 210, 95, 0, 255, 60];
  return `hsl(${hues[index % hues.length]} 62% 58%)`;
}

/* Asigna un color estable a cada red del montaje. */
export function netPalette(board) {
  const map = new Map();
  let i = 0;
  for (const net of board.points.keys()) {
    if (net === 'VCC' || net === 'GND') continue;
    map.set(net, netColor(i++));
  }
  return map;
}
