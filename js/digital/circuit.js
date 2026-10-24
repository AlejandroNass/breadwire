/* ============================================================
   Electrónica digital · circuito esquemático
   ------------------------------------------------------------
   El circuito que el usuario DIBUJA: compuertas, entradas (A, B, C…),
   salidas (Y0, Y1…) y cables pin a pin. Este módulo no dibuja nada:
   sólo el modelo, la conectividad y la simulación.

   De aquí salen las tres cosas que necesitan las demás vistas:

     · `evaluate()`  → el valor de cada red con unas entradas dadas;
     · `toNetlist()` → el netlist que entiende `board.js` para montar
       los integrados en la protoboard;
     · `fromTable()` → un circuito ya colocado, generado a partir de la
       tabla de verdad (el usuario luego lo puede mover y cablear).

   Las redes se calculan con union-find sobre los pines, igual que en
   el simulador analógico: un cable une dos pines y nada más.
   ============================================================ */

import { GATES, gateEval } from './gates.js';
import { expressionOf, rowInputs, VAR_NAMES, OUT_NAMES } from './table.js';
import { determination, toTwoInputs, toNands, repair, inputsOf } from './build.js';
import {
  LIB_DEFS, defaultParams, libPins, libInputs, libOutputs, libState, resetLibState,
  evalLib, nextLib, isSequential, ticksAlways, libGlyph, edgeOf, isAstable, toggleTimer,
  maskOf, clampBits, matrixBand
} from './lib.js';
import { chipMeta, chipOutIndex, chipOutPins, chipConnectable } from './chip-symbols.js';

/* ---------- geometría ---------- */
export const GATE_W = 64;
export const PIN_STEP = 18;
const MIN_GATE_H = 30;
const BOX_W = 56;
const BOX_H = 30;

/* Caja de los componentes de biblioteca. Las patas se reparten en filas
   iguales a izquierda (entradas) y derecha (salidas), como las cajas de
   Logisim: 20 px de cabecera y 16 px por pata. */
export const LIB_HEAD = 20;
export const LIB_STEP = 16;

/* Alto de la banda donde va el símbolo de una pieza de cableado (la
   resistencia, el transistor, la tierra…), debajo de sus patas. */
export const GLYPH_BAND = 26;

/* Las tres piezas de la paleta que antes eran una caja con patas y nada
   dentro —el zumbador, la matriz de puntos y el LED de dos patas— piden
   el mismo hueco para enseñar lo suyo. */
export const VIS_BAND = 26;
const HAS_VISUAL = { twopinled: 1, buzzer: 1 };

/* Los visualizadores de siete segmentos piden más alto que la banda
   normal: dentro va el display entero, con sus siete segmentos y el
   punto, como el de la placa. */
export const SEG_BAND = 84;
export const SEG_PARTS = { segdisp: 1, sevenseg: 1, hexdigit: 1 };

/* Nombre que lleva la cabecera de una pieza de biblioteca. Se usa para
   dimensionar la caja: si el rótulo no cabe, la caja crece (hasta el
   tope) en vez de dejar que el texto se salga por el borde derecho. */
export function libTitle(comp) {
  if (comp.lib === 'sub') return comp.subName || (LIB_DEFS.sub ? LIB_DEFS.sub.label : 'sub');
  const def = LIB_DEFS[comp.lib];
  return def ? def.label : String(comp.lib);
}

/* Reparto de patas de una pieza de biblioteca: en qué lado cae cada una y
   en qué fila. Por defecto, las entradas a la izquierda y las salidas a
   la derecha, cada grupo en su orden —que es lo que hacía antes de que
   existiera esto—.

   Un subcircuito puede cambiarlo con
   `comp.pinLayout = { left: [nombres], right: [nombres] }`, que es lo que
   produce «Proyecto → Editar la disposición» (el editor de disposición de
   Logisim): las patas van donde el símbolo las necesita y no donde
   caigan. Los nombres que no estén en las listas se colocan al final de
   su lado de siempre, así que una lista a medias no pierde patas.

   El índice de la pata NO cambia: los cables guardan el índice, no el
   sitio, de modo que mover una pata mueve el cable con ella y no rompe
   ninguna red. */
export function libPinSlots(comp) {
  const pins = libPins(comp);
  const names = pins.map(p => String(p.name));
  const lay = comp && comp.pinLayout &&
    (Array.isArray(comp.pinLayout.left) || Array.isArray(comp.pinLayout.right))
    ? comp.pinLayout : null;
  const left = [];
  const right = [];
  const taken = new Set();
  const take = (list, name) => {
    const n = String(name);
    for (let i = 0; i < names.length; i++) {
      if (names[i] === n && !taken.has(i)) { taken.add(i); list.push(i); return; }
    }
  };
  if (lay) {
    for (const n of lay.left || []) take(left, n);
    for (const n of lay.right || []) take(right, n);
  }
  pins.forEach((p, i) => {
    if (taken.has(i)) return;
    taken.add(i);
    (p.dir === 'in' ? left : right).push(i);
  });
  const slot = new Array(pins.length);
  left.forEach((i, r) => { slot[i] = { side: 'L', row: r }; });
  right.forEach((i, r) => { slot[i] = { side: 'R', row: r }; });
  return {
    left: left.map(i => names[i]),
    right: right.map(i => names[i]),
    slot,
    rows: Math.max(1, left.length, right.length)
  };
}

export function libBoxSize(comp) {
  /* Una nota no es una caja: es una línea de texto. Su tamaño sale del
     texto y del cuerpo de letra, o la selección y el arrastre cogerían
     un rectángulo que no tiene nada que ver con lo que se ve. */
  if (comp.lib === 'note') {
    const size = Math.max(8, Math.min(28, Math.round(Number(comp.size) || 14)));
    const lines = String(comp.text == null ? '' : comp.text).split('\n');
    const widest = Math.max(1, ...lines.map(l => l.length));
    return {
      w: Math.max(28, Math.round(widest * size * 0.58) + 10),
      h: Math.max(size + 8, lines.length * (size + 4) + 6)
    };
  }
  const ins = libInputs(comp).length;
  const outs = libOutputs(comp).length;
  /* Las filas salen del reparto de patas, no de contar entradas y
     salidas: con la disposición cambiada puede haber cuatro a un lado y
     una al otro, y la caja tiene que medir lo que de verdad ocupa. */
  const rows = libPinSlots(comp).rows || Math.max(1, ins, outs);
  const labels = libPins(comp).map(p => String(p.name).length);
  const longest = labels.length ? Math.max(...labels) : 1;
  /* El ancho se limita: una etiqueta larga se recorta en el dibujo antes
     que estirar la caja y comerse el lienzo. El rótulo de la cabecera
     también cuenta: «Puerta de transmisión» no cabe en 92 px. */
  const title = libTitle(comp).length;
  /* La insignia «4b» de la cabecera se lleva su trozo a la derecha. Sin
     contarla, el rótulo del divisor de bus acababa justo debajo de ella:
     la caja medía 108 px y el nombre más la insignia pedían 116. */
  const widestPin = Math.max(1, ...libPins(comp).map(p => Math.max(1, p.w || 1)));
  const badge = widestPin > 1 ? String(widestPin).length + 1 : 0;
  const w = Math.max(92, Math.min(158, Math.max(58 + longest * 7, 16 + title * 6.6 + badge * 6.6)));
  /* El osciloscopio necesita sitio para la onda: sin este hueco, la
     traza se dibujaría encima de las filas de sus canales. Las piezas de
     cableado piden lo mismo para su símbolo: una banda debajo de las
     patas donde dibujar la resistencia, el transistor o la tierra. */
  const extra = comp.lib === 'oscilloscope' ? SCOPE_H
    : comp.lib === 'matrix' ? matrixBand(comp)
    : SEG_PARTS[comp.lib] ? SEG_BAND
    : libGlyph(comp.lib) ? GLYPH_BAND
    : HAS_VISUAL[comp.lib] ? VIS_BAND : 0;
  /* Un display se lee mejor cuadrado: con 92 px de ancho y 68 de banda,
     los segmentos quedan finos como un alambre. */
  const ww = SEG_PARTS[comp.lib] ? Math.max(w, 96) : comp.lib === 'oscilloscope' ? Math.max(w, 148) : w;
  return { w: ww, h: LIB_HEAD + rows * LIB_STEP + extra };
}

/* Alto de la ventana de traza del osciloscopio, dentro de su caja. */
export const SCOPE_H = 56;

/* Un integrado del catálogo ocupa lo que diga su símbolo: la caja se
   dimensiona con las patas que tiene y con lo que hay que dibujar dentro
   (cuatro NAND, un trapecio de multiplexor, la Σ del sumador…). */
export function chipBoxSize(comp) {
  const meta = chipMeta(comp.chip);
  return meta ? { w: meta.w, h: meta.h } : { w: 176, h: 120 };
}

export function gateSize(comp) {
  if (comp.kind === 'gate') {
    const n = comp.nIns;
    return { w: GATE_W, h: Math.max(MIN_GATE_H, (n - 1) * PIN_STEP + 22) };
  }
  if (comp.kind === 'chip') return chipBoxSize(comp);
  if (comp.kind === 'lib') return libBoxSize(comp);
  return { w: BOX_W, h: BOX_H };
}

/* ---------- giro y espejo ----------
   Una pieza se puede girar en cuartos de vuelta y espejar, como en
   Logisim. El modelo guarda dos cosas y nada más:

     · `comp.rot`    — 0, 90, 180 o 270 grados;
     · `comp.mirror` — null, 'h' o 'v'.

   Todo lo demás sale de aquí: `pinPoint` gira el punto, `compBox` cambia
   ancho por alto, y las vistas dibujan la pieza sin girar dentro de un
   `transform`. Así ni la simulación ni el netlist saben que existe el
   giro: siguen preguntando por el punto de la pata y reciben el bueno.

   `comp.x`/`comp.y` es SIEMPRE la esquina de la caja YA girada, de modo
   que el resto del editor (arrastrar, seleccionar, encuadrar) no cambia. */
export function compRot(comp) {
  const r = Number(comp && comp.rot) || 0;
  return ((Math.round(r / 90) * 90) % 360 + 360) % 360;
}

/* Espejo. Se guarda qué ejes están espejados: `null`, 'h', 'v' o 'hv'.
   Los dos a la vez equivalen a media vuelta, y se dejan así a propósito
   para que pulsar H y V dos veces vuelva exactamente a donde estaba. */
export function compMirror(comp) {
  const m = comp && comp.mirror;
  if (m === 'h' || m === 'v') return m;
  if (m === 'hv' || m === 'vh') return 'hv';
  return null;
}

export function isQuarterTurn(comp) {
  const r = compRot(comp);
  return r === 90 || r === 270;
}

/* Caja visible: con un cuarto de vuelta, el ancho y el alto se cambian. */
export function compBox(comp) {
  const { w, h } = gateSize(comp);
  const q = isQuarterTurn(comp);
  return { x: comp.x, y: comp.y, w: q ? h : w, h: q ? w : h };
}

/* Punto de un pin EN COORDENADAS DE LA PIEZA SIN GIRAR (0,0 = esquina).
   Para las compuertas el índice 0..nIns-1 son las entradas y `nIns` es la
   salida. En un componente de biblioteca van primero TODAS las entradas y
   luego TODAS las salidas. En un integrado el índice ES el número de pata
   menos uno (0 → pata 1), y su sitio sale del símbolo. */
export function pinLocal(comp, i) {
  if (comp.kind === 'in') return { x: BOX_W, y: BOX_H / 2 };
  if (comp.kind === 'out') return { x: 0, y: BOX_H / 2 };
  if (comp.kind === 'chip') {
    const meta = chipMeta(comp.chip);
    const c = meta && meta.conn[i + 1];
    if (!c) return null;
    return { x: c.x, y: c.y };
  }
  const { w, h } = gateSize(comp);
  if (comp.kind === 'gate') {
    if (i < comp.nIns) return { x: 0, y: h / 2 + (i - (comp.nIns - 1) / 2) * PIN_STEP };
    return { x: w, y: h / 2 };
  }
  const slot = libPinSlots(comp).slot;
  const s = slot[i] || { side: 'R', row: 0 };
  return { x: s.side === 'L' ? 0 : w, y: LIB_HEAD + LIB_STEP / 2 + s.row * LIB_STEP };
}

/* Lleva un punto local a coordenadas del mundo: primero el espejo, luego
   el giro alrededor del centro de la caja, y por último la colocación.
   El orden (espejo → giro) es el mismo que usa el `transform` del dibujo:
   si se cambiara en un sitio y no en el otro, los cables se separarían de
   las patas en cuanto hubiera un espejo. */
export function placePoint(comp, p) {
  if (!p) return null;
  const { w, h } = gateSize(comp);
  const r = compRot(comp);
  const m = compMirror(comp) || '';
  const x = m.includes('h') ? w - p.x : p.x;
  const y = m.includes('v') ? h - p.y : p.y;
  const dx = x - w / 2;
  const dy = y - h / 2;
  let rx = dx, ry = dy;
  if (r === 90) { rx = -dy; ry = dx; }
  else if (r === 180) { rx = -dx; ry = -dy; }
  else if (r === 270) { rx = dy; ry = -dx; }
  const q = r === 90 || r === 270;
  return { x: comp.x + (q ? h : w) / 2 + rx, y: comp.y + (q ? w : h) / 2 + ry };
}

export function pinPoint(comp, i) {
  return placePoint(comp, pinLocal(comp, i));
}

/* Gira 90° sin mover la pieza de sitio: se conserva el centro de la caja
   y se recoloca la esquina, porque al cambiar el ancho por el alto la
   esquina de antes ya no vale. */
export function rotateComp(comp, dir = 1) {
  const b = compBox(comp);
  const cx = comp.x + b.w / 2;
  const cy = comp.y + b.h / 2;
  comp.rot = (compRot(comp) + (dir > 0 ? 90 : 270)) % 360;
  const nb = compBox(comp);
  comp.x = Math.round(cx - nb.w / 2);
  comp.y = Math.round(cy - nb.h / 2);
  return comp;
}

/* Espejo en un eje: enciende o apaga ese eje y deja los demás como
   estaban. H seguido de H vuelve al original, y H seguido de V es media
   vuelta (que es lo mismo que dos R), como en Logisim. */
export function flipComp(comp, axis = 'h') {
  const m = compMirror(comp) || '';
  const next = m.includes(axis) ? m.replace(axis, '') : m + axis;
  comp.mirror = next === '' ? null : (next === 'vh' ? 'hv' : next);
  return comp;
}

export function inputCount(comp) {
  if (comp.kind === 'gate') return comp.nIns;
  if (comp.kind === 'chip') {
    const meta = chipMeta(comp.chip);
    if (!meta) return 0;
    let n = 0;
    for (let p = 1; p <= meta.pins; p++) if (meta.dirs[p] === 'in') n++;
    return n;
  }
  if (comp.kind === 'lib') return libInputs(comp).length;
  return comp.kind === 'out' ? 1 : 0;
}

export function outputCount(comp) {
  if (comp.kind === 'gate') return 1;
  if (comp.kind === 'chip') return chipOutPins(chipMeta(comp.chip)).length;
  if (comp.kind === 'lib') return libOutputs(comp).length;
  return comp.kind === 'in' ? 1 : 0;
}

export function pinCount(comp) {
  if (comp.kind === 'gate') return comp.nIns + 1;
  if (comp.kind === 'chip') {
    const meta = chipMeta(comp.chip);
    return meta ? meta.pins : 0;
  }
  if (comp.kind === 'lib') return libPins(comp).length;
  return 1;
}

export function pinKind(comp, i) {
  if (comp.kind === 'in') return 'out';
  if (comp.kind === 'out') return 'in';
  if (comp.kind === 'chip') {
    const meta = chipMeta(comp.chip);
    if (!meta) return 'none';
    const d = meta.dirs[i + 1];
    return d === 'out' ? 'out' : d === 'in' ? 'in' : 'none';
  }
  if (comp.kind === 'lib') {
    const p = libPins(comp)[i];
    return p && p.dir === 'out' ? 'out' : 'in';
  }
  return i < comp.nIns ? 'in' : 'out';
}

export function pinWidth(comp, i) {
  if (comp.kind === 'lib') {
    const p = libPins(comp)[i];
    return p ? p.w : 1;
  }
  if (comp.kind === 'chip') return 1;
  return clampBits(comp.bits || 1);
}

export function pinLabel(comp, i) {
  if (comp.kind === 'gate') return i < comp.nIns ? String(i + 1) : 'Y';
  if (comp.kind === 'chip') {
    const meta = chipMeta(comp.chip);
    return (meta && meta.def.pinNames && meta.def.pinNames[i + 1]) || String(i + 1);
  }
  if (comp.kind === 'lib') {
    const p = libPins(comp)[i];
    return p ? p.name : '';
  }
  return comp.kind === 'in' ? 'Y' : 'A';
}

/* Nombre de red de una salida. La primera salida usa el id de la pieza
   (compatible con todo lo anterior) y las demás llevan `#n`, porque un
   biestable o un sumador tienen varias salidas a la vez. */
export function netNameForOut(comp, outIndex) {
  if (comp.kind === 'in') return comp.name;
  if (outIndex <= 0) return comp.id;
  return comp.id + '#' + outIndex;
}

export function outIndexOfPin(comp, pin) {
  if (comp.kind === 'chip') return chipOutIndex(chipMeta(comp.chip), pin + 1);
  return pin - inputCount(comp);
}

/* ---------- modelo ---------- */
export function newCircuit() {
  /* `tickNo` cuenta los pasos de simulación y `tickHz` es la frecuencia
     del reloj: las dos cosas viajan en el circuito porque hay piezas que
     cuentan tiempo en ticks (el monoestable 74123 calcula así el ancho de
     su pulso, igual que Logisim). Sin el contador, `tick` valía siempre 0
     y un pulso disparado no se apagaba nunca. */
  return { comps: [], wires: [], seq: 0, tickNo: 0, tickHz: 1 };
}

function nextId(c, prefix) {
  c.seq = (c.seq || 0) + 1;
  return prefix + c.seq;
}

export function addInput(c, name, x, y, bits = 1) {
  const comp = { id: nextId(c, 'i'), kind: 'in', name, x, y, bits: clampBits(bits) };
  c.comps.push(comp);
  return comp;
}

export function addOutput(c, name, x, y, bits = 1) {
  const comp = { id: nextId(c, 'o'), kind: 'out', name, x, y, bits: clampBits(bits) };
  c.comps.push(comp);
  return comp;
}

export function addLib(c, key, x, y, params = {}) {
  const def = LIB_DEFS[key];
  if (!def) return null;
  const comp = {
    id: nextId(c, 'l'),
    kind: 'lib',
    lib: key,
    x: Math.round(x),
    y: Math.round(y),
    ...defaultParams(key),
    ...params,
    state: null
  };
  /* Los parámetros numéricos se normalizan ANTES de calcular las patas:
     un ancho de 0 dejaría el componente con una pata de ancho cero. */
  for (const p of def.params || []) {
    if (p.type === 'int') comp[p.key] = Math.max(p.min, Math.min(p.max, Math.round(Number(comp[p.key])) || p.def));
    if (p.type === 'bool') comp[p.key] = !!comp[p.key];
  }
  resetLibState(comp);
  c.comps.push(comp);
  return comp;
}

/* Instancia un subcircuito guardado. La definición se COPIA: cada
   instancia tiene su propia memoria y sus propios biestables, como una
   hoja de Logisim colocada dos veces. */
export function addSub(c, def, x, y) {
  if (!def || !Array.isArray(def.inputs) || !Array.isArray(def.outputs)) return null;
  const pins = [
    ...def.inputs.map(i => ({ name: i.name, dir: 'in', w: clampBits(i.bits) })),
    ...def.outputs.map(o => ({ name: o.name, dir: 'out', w: clampBits(o.bits) }))
  ];
  const comp = {
    id: nextId(c, 's'),
    kind: 'lib',
    lib: 'sub',
    subName: def.name || 'SUB',
    x: Math.round(x),
    y: Math.round(y),
    pins,
    /* La apariencia viaja con la instancia: es el dibujo con el que la
       hoja se representa como pieza. Sin ella se dibuja la caja con sus
       patas, que es la apariencia por defecto de Logisim. */
    art: def.art ? String(def.art) : '',
    /* Y la disposición también: qué pata va en cada lado. */
    pinLayout: def.pinLayout && typeof def.pinLayout === 'object'
      ? JSON.parse(JSON.stringify(def.pinLayout)) : null,
    sub: JSON.parse(JSON.stringify(def.circuit)),
    state: {}
  };
  c.comps.push(comp);
  return comp;
}

/* Copia una pieza con un id nuevo. Es lo que hay detrás de «Duplicar»
   (Ctrl+D) y de «Pegar»: la copia es independiente —mismos parámetros,
   mismo estado inicial, ninguna atadura con el original—, porque dos
   contadores iguales no pueden compartir la cuenta. */
export function cloneComp(c, comp, opts = {}) {
  const dx = Number.isFinite(opts.dx) ? opts.dx : 20;
  const dy = Number.isFinite(opts.dy) ? opts.dy : 20;
  const copy = JSON.parse(JSON.stringify(comp));
  const prefix = { gate: 'g', lib: 'l', chip: 'u', in: 'i', out: 'o' }[comp.kind] || 'x';
  copy.id = nextId(c, prefix);
  copy.x = Math.round((Number.isFinite(opts.x) ? opts.x : comp.x + dx));
  copy.y = Math.round((Number.isFinite(opts.y) ? opts.y : comp.y + dy));
  /* El estado no se hereda: un biestable copiado nace en su valor
     inicial, no con lo que tuviera el original. */
  copy.state = null;
  copy.prevPins = null;
  if (comp.kind === 'in' || comp.kind === 'out') copy.name = opts.name || comp.name;
  c.comps.push(copy);
  return copy;
}

export function addGate(c, type, nIns, x, y) {
  const def = GATES[type] || GATES.and;
  /* Una compuerta puede tener tantas entradas como pida la función. El
     límite de 4 que había aquí recortaba en silencio las OR/AND/NAND
     anchas que genera `fromTable()` y dejaba la salida sin conectar.
     El reparto en integrados se encarga después de partir las anchas en
     árboles de compuertas de 2 entradas (`normalizeForBoard`). */
  const n = Math.max(1, Math.min(64, nIns || def.ins));
  const comp = { id: nextId(c, 'g'), kind: 'gate', type, nIns: n, x, y };
  c.comps.push(comp);
  return comp;
}

/* Cambiar el número de entradas de una compuerta ya colocada (el panel
   del esquemático lo ofrece con un selector). Al hacerlo desaparecen o
   nacen patas: los cables que iban a las que ya no existen se podan,
   porque un cable colgando de una pata inexistente rompe el union-find
   y el dibujo de los pines. */
export function setGateInputs(c, id, nIns) {
  const comp = compById(c, id);
  if (!comp || comp.kind !== 'gate') return false;
  const n = Math.max(1, Math.min(8, nIns | 0));
  if (n === comp.nIns) return false;
  comp.nIns = n;
  const max = pinCount(comp);
  c.wires = c.wires.filter(w =>
    (w.a.comp !== id || w.a.pin < max) && (w.b.comp !== id || w.b.pin < max));
  return true;
}

/* Un integrado del catálogo DENTRO del plano: no es una caja con
   nombres, es su símbolo, con sus patas numeradas y su función dentro.
   La pata `i` del circuito es la pata `i+1` del DIP, así que cablear en
   el plano y cablear en la placa hablan del mismo número.

   `link` es el id del integrado del laboratorio que lo monta en la
   placa. Un integrado dibujado aquí y otro montado allí son la misma
   pieza vista dos veces, igual que pasa con los módulos. */
export function addChipComp(c, chipId, x, y, link = null) {
  const meta = chipMeta(chipId);
  if (!meta) return null;
  const comp = {
    id: nextId(c, 'u'),
    kind: 'chip',
    chip: chipId,
    x: Math.round(x),
    y: Math.round(y),
    link,
    state: null
  };
  c.comps.push(comp);
  return comp;
}

/* Estado propio del integrado (los flip-flops, el contador…). Se crea
   al vuelo y no se pisa al recolocar la pieza. */
export function chipState(comp) {
  if (!comp.state) {
    const meta = chipMeta(comp.chip);
    comp.state = meta && meta.def.init ? meta.def.init() : {};
  }
  return comp.state;
}

export function compById(c, id) {
  return c.comps.find(x => x.id === id) || null;
}

export function removeComp(c, id) {
  c.comps = c.comps.filter(x => x.id !== id);
  c.wires = c.wires.filter(w => w.a.comp !== id && w.b.comp !== id);
}

export function moveComp(c, id, x, y) {
  const comp = compById(c, id);
  if (!comp) return;
  comp.x = Math.round(x);
  comp.y = Math.round(y);
}

const key = (comp, pin) => comp + ':' + pin;

export function addWire(c, a, b) {
  if (!a || !b) return null;
  if (a.comp === b.comp && a.pin === b.pin) return null;
  const compA = compById(c, a.comp);
  const compB = compById(c, b.comp);
  if (!compA || !compB) return null;
  /* Sólo se une una salida con una entrada: dos salidas juntas sería un
     cortocircuito y dos entradas juntas no hacen nada útil. */
  const ka = pinKind(compA, a.pin);
  const kb = pinKind(compB, b.pin);
  if (ka === kb) return null;
  /* Ni la alimentación ni las patas libres de un integrado se cablean. */
  if (ka === 'none' || kb === 'none') return null;
  const dup = c.wires.some(w =>
    (w.a.comp === a.comp && w.a.pin === a.pin && w.b.comp === b.comp && w.b.pin === b.pin) ||
    (w.b.comp === a.comp && w.b.pin === a.pin && w.a.comp === b.comp && w.a.pin === b.pin));
  if (dup) return null;
  const wire = {
    id: nextId(c, 'w'),
    a: { comp: a.comp, pin: a.pin },
    b: { comp: b.comp, pin: b.pin }
  };
  c.wires.push(wire);
  return wire;
}

export function removeWire(c, id) {
  c.wires = c.wires.filter(w => w.id !== id);
}

/* ---------- conectividad ---------- */
/* Union-find sobre pines. Devuelve el nombre de red de cada pin y los
   errores del dibujo (pines sin conectar, salidas enfrentadas…). */
export function buildNets(c) {
  const parent = new Map();
  const find = k => {
    if (!parent.has(k)) parent.set(k, k);
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r);
    while (parent.get(k) !== r) { const n = parent.get(k); parent.set(k, r); k = n; }
    return r;
  };
  const union = (a, b) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  for (const comp of c.comps) {
    for (let i = 0; i < pinCount(comp); i++) find(key(comp.id, i));
  }
  for (const w of c.wires) union(key(w.a.comp, w.a.pin), key(w.b.comp, w.b.pin));

  /* Los TÚNELES son etiquetas: todas las piezas que se llaman igual son
     la misma red, aunque no haya un cable entre ellas. Es el mecanismo
     de Logisim para no cruzar el dibujo con cables largos. */
  for (const comp of c.comps) {
    if (comp.kind === 'lib' && comp.lib === 'tunnel') {
      union(key(comp.id, 0), 'T:' + (comp.name || ''));
    }
  }

  const groups = new Map();
  for (const comp of c.comps) {
    for (let i = 0; i < pinCount(comp); i++) {
      const root = find(key(comp.id, i));
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push({ comp, pin: i });
    }
  }

  const netOf = new Map();
  const netList = [];
  const errors = [];

  for (const [, pins] of groups) {
    /* Un túnel de salida no es un generador: sólo es una etiqueta que
       se une a la red de su mismo nombre. Si contara como driver, la
       red tendría dos y el diagnóstico diría «cortocircuito». */
    const drivers = pins.filter(p => pinKind(p.comp, p.pin) === 'out' &&
      !(p.comp.kind === 'lib' && p.comp.lib === 'tunnel'));
    if (drivers.length > 1) {
      errors.push({
        code: 'short',
        /* La red, por el nombre de la primera salida: así el dibujo puede
           pintar de rojo el cable concreto que está en cortocircuito en
           vez de avisar «en algún sitio del circuito». */
        net: drivers.length ? netNameForOut(drivers[0].comp, outIndexOfPin(drivers[0].comp, drivers[0].pin)) : null,
        comps: drivers.map(d => d.comp.id),
        message: 'Dos salidas están unidas en la misma red.'
      });
    }
    const driver = drivers[0] || null;
    const name = driver ? netNameForOut(driver.comp, outIndexOfPin(driver.comp, driver.pin)) : null;

    for (const p of pins) netOf.set(key(p.comp.id, p.pin), name);
    if (name) netList.push({ name, pins });
  }

  return { netOf, netList, errors };
}

export function netAt(c, nets, comp, pin) {
  return nets.netOf.get(key(comp.id, pin)) || null;
}

/* ---------- simulación ---------- */
/* Punto fijo: se evalúan compuertas y componentes de biblioteca hasta
   que nada cambia. Cada red lleva un ENTERO (no un 0/1): un bus de 8
   bits transporta 0..255 y una compuerta de 1 bit sigue valiendo 0 o 1.
   Con realimentación se corta a las 250 pasadas y se avisa. */
const MAX_PASSES = 250;

function netValue(values, net) {
  return net ? (Number(values.get(net)) || 0) : 0;
}

/* Entradas de una pieza. Además del valor, se apunta en `ins.float` qué
   patas están AL AIRE (sin red, o con una red que no tiene dueño): una
   resistencia de pull-up sólo tiene que subir esas, no un cero que
   alguien está sujetando. Es la información que en Logisim distingue el
   valor «flotante» del 0. */
function inputValuesOf(c, n, comp, values) {
  const ins = [];
  const alAire = [];
  const count = inputCount(comp);
  for (let i = 0; i < count; i++) {
    const net = netAt(c, n, comp, i);
    ins.push(netValue(values, net));
    alAire.push(!net || !values.has(net));
  }
  ins.float = alAire;
  return ins;
}

/* Evaluación de una instancia de subcircuito: se resuelve la hoja con
   sus entradas y se devuelven sus salidas en orden de pata.

   Una hoja puede contener otra hoja, y nada impide —el usuario es
   libre— que una hoja acabe conteniéndose a sí misma. Sin este tope,
   un subcircuito mal guardado colgaría la pestaña en el primer
   `recalc()`; con él, la instancia devuelve 0 y se sigue. */
const MAX_SUB_DEPTH = 6;
let subDepth = 0;

function evalSubComp(comp, ins) {
  const pins = libPins(comp);
  const outs = pins.filter(p => p.dir === 'out');
  if (subDepth >= MAX_SUB_DEPTH) return outs.map(() => 0);
  const inPins = pins.filter(p => p.dir === 'in');
  const inner = {};
  inPins.forEach((p, i) => { inner[p.name] = ins[i] || 0; });
  subDepth++;
  let res;
  try { res = evaluate(comp.sub, inner); } finally { subDepth--; }
  /* La salida de una hoja no vale por su nombre: vale por la RED que
     llega a su pata, igual que en el nivel de arriba. Buscarla por
     nombre devolvía siempre 0 —y con eso, un subcircuito que no hacía
     nada— porque los valores del motor están indexados por red. */
  return outs.map(p => {
    const oc = (comp.sub.comps || []).find(x => x.kind === 'out' && x.name === p.name);
    if (!oc) return 0;
    const net = netAt(comp.sub, res.nets, oc, 0);
    return net ? (Number(res.values.get(net)) || 0) : 0;
  });
}

function evalLibComponent(comp, ins) {
  return comp.lib === 'sub' ? evalSubComp(comp, ins) : evalLib(comp, ins);
}

/* Valores de las patas de un integrado, con la misma regla que la placa:
   una entrada al aire vale 1 (TTL de verdad), una salida al aire vale 0 y
   las patas que el catálogo marca `pullDown` valen 0 al aire. Así el
   plano y el montaje no dicen cosas distintas del mismo integrado. */
function chipPinValues(c, n, comp, meta, values) {
  const def = meta.def;
  const v = {};
  for (let p = 1; p <= meta.pins; p++) {
    const net = netAt(c, n, comp, p - 1);
    if (net && values.has(net)) v[p] = values.get(net) ? 1 : 0;
    else if (def.pullDown && def.pullDown.indexOf(p) !== -1) v[p] = 0;
    else v[p] = meta.dirs[p] === 'out' ? 0 : 1;
  }
  return v;
}

/* Salidas de un integrado con las entradas dadas. `outputs` es puro
   (así lo usa también el motor de la placa); `eval` se usa en los
   combinacionales, que tampoco tocan el estado. */
function chipOutputs(comp, meta, v) {
  const def = meta.def;
  let out = {};
  try {
    out = def.outputs
      ? def.outputs(v, chipState(comp))
      : def.eval(v, chipState(comp), { tick: 0, prev: comp.prevPins || {} });
  } catch (_) { out = {}; }
  return out || {};
}

export function evaluate(c, inputs = {}, nets = null) {
  const n = nets || buildNets(c);
  const values = new Map();

  for (const comp of c.comps) {
    if (comp.kind === 'in') {
      values.set(comp.name, (Number(inputs[comp.name]) || 0) & maskOf(comp.bits || 1));
    }
  }

  const active = c.comps.filter(x => x.kind === 'gate' || x.kind === 'lib' || x.kind === 'chip');
  let passes = 0;
  for (; passes < MAX_PASSES; passes++) {
    let changed = false;
    for (const comp of active) {
      if (comp.kind === 'chip') {
        const meta = chipMeta(comp.chip);
        if (!meta) continue;
        const v = chipPinValues(c, n, comp, meta, values);
        const out = chipOutputs(comp, meta, v);
        for (const p of chipOutPins(meta)) {
          const name = netNameForOut(comp, chipOutIndex(meta, p));
          const val = out[p] ? 1 : 0;
          if (values.get(name) !== val) { values.set(name, val); changed = true; }
        }
        continue;
      }
      const ins = inputValuesOf(c, n, comp, values);
      const outs = comp.kind === 'gate'
        ? [gateEval(comp.type, ins.map(v => (v ? 1 : 0)))]
        : evalLibComponent(comp, ins);

      for (let k = 0; k < outs.length; k++) {
        const name = netNameForOut(comp, k);
        const v = (Number(outs[k]) || 0) & maskOf(pinWidth(comp, inputCount(comp) + k));
        if (values.get(name) !== v) { values.set(name, v); changed = true; }
      }
    }
    if (!changed) break;
  }

  return { values, nets: n, passes, stable: passes < MAX_PASSES };
}

/* Lectura de una pata desde los valores ya resueltos. */
export function valueAtPin(c, nets, values, comp, pin) {
  return netValue(values, netAt(c, nets, comp, pin));
}

/* Un "paso de reloj" de verdad: primero se asienta la lógica, después
   se aplican los flancos de subida de TODOS los biestables (con los
   valores ya asentados) y por último se vuelve a asentar. Así un
   registro y el contador que lo alimenta cambian a la vez, como en un
   circuito síncrono.

   `opts.step` separa el paso que pide el usuario del simple repintado:
   el lienzo resuelve el circuito cada vez que algo cambia, y eso no es
   un paso. El POR se gasta con el primero y no con el segundo, o la
   señal desaparecería antes de que nadie llegara a verla. */
export function advance(c, inputs = {}, nets = null, opts = {}) {
  const n = nets || buildNets(c);
  const before = evaluate(c, inputs, n);

  /* El tiempo del plano avanza con los pasos que pide el usuario, no con
     los repintados: cada `advance(step)` es un tick, que es la misma
     unidad que usa el motor de la placa (`lab.tick`). El monoestable
     necesita ese contador para saber cuándo se acaba su pulso. */
  const tick = opts.step ? (c.tickNo = (c.tickNo || 0) + 1) : (c.tickNo || 0);
  const hz = Number(opts.tickHz) > 0 ? Number(opts.tickHz)
    : Number(c.tickHz) > 0 ? Number(c.tickHz) : 1;

  for (const comp of c.comps) {
    /* Un integrado secuencial se actualiza con las entradas YA asentadas
       y con las de la pasada anterior en `prev`: el flanco lo detecta el
       propio catálogo (`ctx.prev[pata] === 0 && v[pata] === 1`). Es la
       misma cuenta que hace el motor de la placa, así que el plano y el
       montaje envejecen igual. */
    if (comp.kind === 'chip') {
      const meta = chipMeta(comp.chip);
      if (!meta || !meta.def.update) continue;
      const v = chipPinValues(c, n, comp, meta, before.values);
      try { meta.def.update(v, chipState(comp), { tick, prev: comp.prevPins || {}, tickHz: hz }); } catch (_) { /* pata rara */ }
      comp.prevPins = v;
      continue;
    }
    /* Una hoja dentro de otra: se avanza su reloj con las entradas que
       le llegan desde este nivel. */
    if (comp.kind === 'lib' && comp.lib === 'sub') {
      const inner = {};
      libInputs(comp).forEach((p, i) => {
        inner[p.name] = valueAtPin(c, n, before.values, comp, i);
      });
      advance(comp.sub, inner, null, opts);
      continue;
    }
    if (!isSequential(comp)) continue;
    const st = libState(comp);
    const clkPin = libInputs(comp).findIndex(p => p.name === 'CLK');
    /* El POR no tiene reloj: se borra en el primer paso del usuario. */
    if (clkPin < 0) {
      if (opts.step && ticksAlways(comp)) nextLib(comp, inputValuesOf(c, n, comp, before.values));
      continue;
    }
    const clk = valueAtPin(c, n, before.values, comp, clkPin) & 1;
    const prev = st.lastClk ? 1 : 0;
    /* Subida o bajada, según el «Disparo» de la pieza (como Logisim). */
    if (edgeOf(comp, prev, clk)) {
      nextLib(comp, inputValuesOf(c, n, comp, before.values));
    }
    st.lastClk = clk;
  }

  return evaluate(c, inputs, n);
}

/* Un ciclo completo del reloj: subida (captura) y bajada. Devuelve el
   estado final, que es el que se pinta. */
export function pulseClock(c, inputs = {}) {
  const clocks = [];
  const collect = (cir, seen) => {
    if (!cir || seen.has(cir)) return;
    seen.add(cir);
    for (const comp of cir.comps) {
      if (comp.kind === 'lib' && comp.lib === 'clock') clocks.push(comp);
      if (comp.kind === 'lib' && comp.lib === 'sub') collect(comp.sub, seen);
    }
  };
  /* El 555 en astable avanza un medio periodo por paso (no tiene CLK). */
  for (const comp of c.comps) {
    if ((comp.kind === 'lib' || comp.kind === 'module') && isAstable(comp)) toggleTimer(comp);
  }
  collect(c, new Set());
  for (const clk of clocks) libState(clk).v = 1;
  advance(c, inputs, null, { step: true });
  for (const clk of clocks) libState(clk).v = 0;
  return advance(c, inputs, null, { step: true });
}

/* Borra memorias y biestables (el botón «Reiniciar»). */
export function resetStates(c, seen = new Set()) {
  if (!c || seen.has(c)) return;
  seen.add(c);
  /* El reloj del circuito vuelve a cero con los biestables: si no, un
     pulso del 74123 que estaba corriendo seguiría contando desde un
     instante que ya no existe. */
  c.tickNo = 0;
  for (const comp of c.comps) {
    if (comp.kind === 'chip') {
      const meta = chipMeta(comp.chip);
      comp.state = meta && meta.def.init ? meta.def.init() : null;
      comp.prevPins = {};
      continue;
    }
    if (comp.kind !== 'lib') continue;
    resetLibState(comp);
    if (comp.state) comp.state.lastClk = 0;
    if (comp.lib === 'sub') resetStates(comp.sub, seen);
  }
}

/* ¿Esta pieza guarda estado? Un biestable o un contador no caben en una
   tabla de verdad, así que la tabla no se reconstruye a partir de un
   circuito que los tenga. Vale para la biblioteca y para los integrados. */
export function compSequential(comp) {
  if (!comp) return false;
  if (comp.kind === 'chip') {
    const meta = chipMeta(comp.chip);
    return !!(meta && meta.def.update);
  }
  return isSequential(comp);
}

/* Salidas del circuito con las entradas dadas. */
export function outputsOf(c, inputs) {
  const nets = buildNets(c);
  const { values } = evaluate(c, inputs, nets);
  const out = {};
  for (const comp of c.comps) {
    if (comp.kind !== 'out') continue;
    const net = netAt(c, nets, comp, 0);
    out[comp.name] = net ? (Number(values.get(net)) || 0) : 0;
  }
  return { outputs: out, nets, values };
}

/* Profundidad del circuito: cuántas piezas hay que atravesar desde una
   entrada hasta la salida más lejana. Es la «estadística» que de verdad
   se mira en un circuito combinacional (retardo en número de niveles), y
   la que dice si una minimización ha aplanado el dibujo o lo ha dejado
   en cadena. La realimentación no cuenta: al volver a una pieza ya
   visitada se corta, que si no un biestable sería infinito. */
export function circuitDepth(c) {
  const nets = buildNets(c);
  const driverOf = new Map();
  for (const comp of c.comps) {
    if (comp.kind === 'in') continue;
    if (comp.kind === 'out') continue;
    const outs = outputCount(comp);
    for (let k = 0; k < outs; k++) {
      const net = netNameForOut(comp, k);
      if (net) driverOf.set(net, comp);
    }
  }

  const memo = new Map();
  const inStack = new Set();
  const depthOf = comp => {
    if (!comp || comp.kind === 'in') return 0;
    if (memo.has(comp.id)) return memo.get(comp.id);
    if (inStack.has(comp.id)) return 0;
    inStack.add(comp.id);
    let d = 0;
    for (let i = 0; i < pinCount(comp); i++) {
      if (pinKind(comp, i) !== 'in') continue;
      const net = netAt(c, nets, comp, i);
      const src = net ? driverOf.get(net) : null;
      if (src) d = Math.max(d, depthOf(src));
    }
    inStack.delete(comp.id);
    memo.set(comp.id, d + 1);
    return d + 1;
  };

  let max = 0;
  for (const comp of c.comps) {
    if (comp.kind !== 'out') continue;
    const net = netAt(c, nets, comp, 0);
    const src = net ? driverOf.get(net) : null;
    if (src) max = Math.max(max, depthOf(src));
  }
  return max;
}

/* ---------- diagnóstico ---------- */
export function analyze(c) {
  const nets = buildNets(c);
  const problems = [...nets.errors];

  const hasOut = c.comps.some(x => x.kind === 'out');
  if (!hasOut) problems.push({ code: 'noOut', message: 'El circuito no tiene ninguna salida.' });

  for (const comp of c.comps) {
    if (comp.kind === 'out') {
      const net = netAt(c, nets, comp, 0);
      if (!net) problems.push({ code: 'outOpen', comp: comp.id, name: comp.name, message: 'La salida ' + comp.name + ' no está conectada.' });
    }
    if (comp.kind === 'gate') {
      for (let i = 0; i < comp.nIns; i++) {
        const net = netAt(c, nets, comp, i);
        if (!net) problems.push({ code: 'pinOpen', comp: comp.id, pin: i, message: 'Una entrada de la compuerta no está conectada.' });
      }
    }
  }

  return { ok: problems.length === 0, problems, nets };
}

/* ---------- netlist para la protoboard ---------- */
export function toNetlist(c) {
  const nets = buildNets(c);
  const vars = c.comps.filter(x => x.kind === 'in').map(x => x.name);
  const gates = c.comps.filter(x => x.kind === 'gate').map(g => ({
    id: g.id,
    type: g.type,
    ins: Array.from({ length: g.nIns }, (_, i) => netAt(c, nets, g, i) || 'NC'),
    out: g.id
  }));
  const outputs = c.comps.filter(x => x.kind === 'out').map(o => ({
    name: o.name,
    net: netAt(c, nets, o, 0) || 'NC'
  }));
  return {
    vars,
    inputs: vars.map(name => ({ name, net: name })),
    gates,
    outputs
  };
}

/* ---------- generación desde la tabla ---------- */
/* Construye un circuito ya colocado a partir de la tabla. El camino es
   el de Logisim: tabla → expresión mínima → árbol de compuertas →
   transformaciones (dos entradas, sólo NAND) → colocación.

       entradas │ NOT │        árbol de compuertas        │ salida

   La colocación es un árbol que crece hacia la izquierda desde cada
   salida, como en `CircuitBuilder.java`: cada compuerta se alinea por
   su borde derecho y sus entradas se reparten en bandas verticales.
   Las inversoras de las variables negadas son UNA por variable, no una
   por aparición, y las compuertas iguales se funden (`A·B·C` es una AND
   de tres, no dos AND).

   `mode`:
     'sop'  — suma de productos (AND/OR/NOT)
     'pos'  — producto de sumas (OR/AND/NOT)
     'nand' — todo con NAND
     'two'  — todo a dos entradas, como los integrados 74LS */

const X_IN = 40;
const X_NOT = 156;
const X_GATE = 286;
const X_OUT_GAP = 66;
const GAP_X = 18;          /* hueco entre el subárbol y su compuerta */
const GAP_Y = 26;          /* hueco vertical entre dos entradas */
const ROW_GAP = 46;        /* hueco entre dos salidas */

function bodyH(type, n) {
  return Math.max(MIN_GATE_H, (n - 1) * PIN_STEP + 22);
}

const ZERO_BOX = { w: 0, h: 0, stackH: 0 };

/* Caja que necesita un subárbol: ancho, alto y alto de la pila de
   entradas. Se mide igual antes y después de colocar, así que la
   geometría no puede descuadrarse.

   Un nodo COMPARTIDO (la NAND que hace de inversor, con la misma
   compuerta en las dos patas) se mide una sola vez: la segunda
   aparición ocupa cero, porque se dibuja donde ya está. Si se contara
   dos veces, el árbol se estiraba y las compuertas se solapaban. */
function measureTree(det, sizes = new Map(), seen = new Set()) {
  if (!det || det.k !== 'gate') return ZERO_BOX;
  if (seen.has(det)) return ZERO_BOX;
  seen.add(det);

  const n = det.ins.length;
  let subW = 0;
  let stackH = 0;
  det.ins.forEach((sub, i) => {
    const box = measureTree(sub, sizes, seen);
    subW = Math.max(subW, box.w);
    stackH += box.h;
    if (i > 0) stackH += GAP_Y;
  });

  const h = Math.max(bodyH(det.type, n), stackH, 34);
  const box = { w: GATE_W + (subW > 0 ? GAP_X + subW : 0), h, stackH };
  sizes.set(det, box);
  return box;
}

/* Constantes: no hay pieza de «constante» en el circuito, así que un 1
   se fabrica con A + A' y un 0 con A·A'. Es lo que haría cualquiera con
   las compuertas del cajón. */
function constsToGates(det, name) {
  if (!det) return det;
  if (det.k === 'const') {
    return {
      k: 'gate',
      type: det.value ? 'or' : 'and',
      ins: [
        { k: 'input', name, neg: false },
        { k: 'input', name, neg: true }
      ]
    };
  }
  if (det.k === 'gate') return { ...det, ins: det.ins.map(s => constsToGates(s, name)) };
  return det;
}

/* Coloca un subárbol y devuelve el pin de salida. */
function placeTree(c, det, xRight, yTop, ctx) {
  if (det.k === 'input') {
    const src = det.neg ? ctx.nots.get(det.name) : ctx.ins.get(det.name);
    if (!src) return null;
    return { comp: src.id, pin: det.neg ? 1 : 0 };
  }

  /* Un nodo compartido (la NAND que hace de inversor) se coloca una vez
     y su salida va a las dos patas. */
  if (ctx.placed.has(det)) return ctx.placed.get(det);

  const n = det.ins.length;
  const m = ctx.sizes.get(det) || ZERO_BOX;
  const bh = bodyH(det.type, n);
  const gy = yTop + m.h / 2;
  const gx = xRight - GATE_W;

  /* Las entradas se colocan ANTES que la compuerta. Así el circuito
     queda en orden topológico (de la entrada a la salida) y el netlist
     se puede leer de una pasada. */
  const pins = [];
  let cur = yTop + (m.h - m.stackH) / 2;
  det.ins.forEach(sub => {
    const dup = ctx.placed.has(sub);
    pins.push(placeTree(c, sub, gx - GAP_X, cur, ctx));
    if (!dup) cur += (ctx.sizes.get(sub) || ZERO_BOX).h + GAP_Y;
  });

  const comp = addGate(c, det.type, n, gx, gy - bh / 2);
  const outPin = { comp: comp.id, pin: n };
  ctx.placed.set(det, outPin);

  pins.forEach((pin, i) => {
    if (pin) addWire(c, pin, { comp: comp.id, pin: i });
  });

  return outPin;
}

/* `notes` (opcional) es un array donde se apunta lo que el usuario tiene
   derecho a saber del circuito que se acaba de generar: hoy, qué salidas
   no pudieron minimizarse de forma exacta (ver `qm.js`, CHART_BUDGET). El
   circuito es correcto —cubre la tabla entera— pero no está garantizado
   que sea el más pequeño, y eso se dice. */
export function fromTable(cells, nVars, nOuts, mode = 'sop', notes = null) {
  const format = mode === 'pos' ? 'pos' : 'sop';
  const c = newCircuit();
  const firstVar = VAR_NAMES[0];

  /* --- 1. una expresión y un árbol por salida --- */
  const trees = [];
  for (let o = 0; o < nOuts; o++) {
    const res = expressionOf(cells, o, nVars, format);
    if (notes && res.exact === false) notes.push({ out: o, nVars });
    let det = determination(res.ast);
    det = constsToGates(det, firstVar);
    if (mode === 'nand') det = toNands(det);
    if (mode === 'two') det = toTwoInputs(det);
    det = repair(det);
    trees.push(det);
  }

  /* --- 2. entradas y una inversora por variable negada --- */
  const needNeg = new Set();
  for (const t of trees) {
    for (const [name, info] of inputsOf(t)) if (info.neg) needNeg.add(name);
  }

  const inComps = new Map();
  VAR_NAMES.slice(0, nVars).forEach((name, i) => {
    inComps.set(name, addInput(c, name, X_IN, 80 + i * 78));
  });

  const nots = new Map();
  let ny = 80;
  for (const name of VAR_NAMES.slice(0, nVars)) {
    if (!needNeg.has(name)) continue;
    const g = addGate(c, 'not', 1, X_NOT, ny);
    addWire(c, { comp: inComps.get(name).id, pin: 0 }, { comp: g.id, pin: 0 });
    nots.set(name, g);
    ny += 64;
  }

  /* --- 3. colocación, alineada por la derecha --- */
  /* Cada salida se mide con su propio mapa: un nodo compartido sólo
     ocupa sitio la primera vez que aparece. */
  const sizesAll = trees.map(t => {
    const sizes = new Map();
    measureTree(t, sizes, new Set());
    return sizes;
  });
  const maxW = trees.reduce((a, t, i) => Math.max(a, (sizesAll[i].get(t) || ZERO_BOX).w), 0);
  const xRight = X_GATE + maxW;

  let y = 80;
  trees.forEach((det, o) => {
    const m = sizesAll[o].get(det) || ZERO_BOX;
    const ctx = { ins: inComps, nots, placed: new Map(), sizes: sizesAll[o] };
    const pin = placeTree(c, det, xRight, y, ctx);
    if (pin) {
      const out = addOutput(c, OUT_NAMES[o], xRight + X_OUT_GAP, y + m.h / 2 - BOX_H / 2);
      addWire(c, pin, { comp: out.id, pin: 0 });
    }
    y += m.h + ROW_GAP;
  });

  return c;
}

/* ---------- tabla desde el circuito ---------- */
/* Rellena la tabla evaluando el circuito dibujado: es el camino
   inverso al de `fromTable`, y el que permite comprobar que el
   esquemático hace lo que dice la tabla. */
export function tableFromCircuit(c, nVars, nOuts, outNames = OUT_NAMES, inNames = VAR_NAMES) {
  const cells = [];
  const rows = 1 << nVars;
  for (let r = 0; r < rows; r++) {
    const env = {};
    for (let i = 0; i < nVars; i++) env[inNames[i]] = (r >> (nVars - 1 - i)) & 1;
    const { outputs } = outputsOf(c, env);
    const row = [];
    for (let o = 0; o < nOuts; o++) row.push(outputs[outNames[o]] === 1 ? 1 : 0);
    cells.push(row);
  }
  return cells;
}

/* ¿Coincide el circuito con la tabla? Devuelve las filas distintas. */
export function compareWithTable(c, cells, nVars, nOuts, outNames = OUT_NAMES) {
  const got = tableFromCircuit(c, nVars, nOuts, outNames);
  const bad = [];
  for (let r = 0; r < cells.length; r++) {
    for (let o = 0; o < nOuts; o++) {
      if (cells[r][o] === 'x') continue;
      if (got[r][o] !== cells[r][o]) bad.push({ row: r, out: o, want: cells[r][o], got: got[r][o] });
    }
  }
  return { ok: bad.length === 0, bad, got };
}

/* ---------- consultas para la interfaz ---------- */
export function countByType(c) {
  const counts = {};
  for (const comp of c.comps) {
    if (comp.kind !== 'gate') continue;
    counts[comp.type] = (counts[comp.type] || 0) + 1;
  }
  return counts;
}

export function gateCount(c) {
  return c.comps.filter(x => x.kind === 'gate').length;
}

/* Caja que ocupa todo el circuito (para encuadrar la vista). */
export function circuitBounds(c) {
  if (!c.comps.length) return { x: 0, y: 0, w: 640, h: 400 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const comp of c.comps) {
    const b = compBox(comp);
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/* Pieza que hay en un punto (para seleccionar con el ratón). */
export function compAt(c, x, y) {
  for (let i = c.comps.length - 1; i >= 0; i--) {
    const b = compBox(c.comps[i]);
    if (x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6) return c.comps[i];
  }
  return null;
}

/* Pin más cercano a un punto, dentro de un radio. */
export function pinAt(c, x, y, radius = 12) {
  let best = null;
  let bestD = radius;
  for (const comp of c.comps) {
    for (let i = 0; i < pinCount(comp); i++) {
      const p = pinPoint(comp, i);
      if (!p) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d <= bestD) { bestD = d; best = { comp, pin: i, point: p }; }
    }
  }
  return best;
}
