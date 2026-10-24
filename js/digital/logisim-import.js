/* Importar un esquemático de Logisim (`.circ`).

   El formato es XML y está documentado por el propio Logisim: aquí se lee
   el de la **2.7.2**, que es el que escriben los ejercicios que hay por
   ahí (y el que produce el 097). Las versiones 3.x y 4.x cambian nombres
   de atributos, así que se leen los dos juegos y lo que no se entiende se
   avisa en vez de inventarse.

   El trabajo de verdad no es leer el XML: es **saber dónde está cada
   pata**. Un `.circ` no guarda los pines, sólo la colocación de la pieza
   (`loc`) y cuatro atributos; las patas se calculan con la geometría del
   programa (`AbstractGate.getInputOffset`, `SplitterParameters`,
   `Pin`…). Si esa geometría se equivoca aunque sea 10 unidades, todos los
   cables se quedan sin tocar su pata y el circuito importado sale con
   todo suelto **sin dar ningún error**.

   Por eso la geometría de aquí no es una aproximación: está copiada de
   `SimuladorDigital_097/LogisimApp_desencriptado/codigo/fuente/com/cburch/
   logisim/` (el árbol 2.7.2 completo que hay en el repo) y se comprueba
   contra los tres `.circ` reales de `…/recursos/sitio/examples/` en
   `tests/circ-import.test.js`: las patas de esos ficheros tienen que caer
   sobre un cable. Ese número es el que dice si la geometría es la buena o
   no.

   Otra decisión que importa: el modelo de breadwire guarda los cables
   **de pata a pata**, no como segmentos. Así que el importador primero
   reconstruye las redes de Logisim (uniendo segmentos que se tocan, con
   sus uniones en T) y después tiende un cable de la salida a cada entrada
   de la misma red. De ahí sale un dibujo distinto —más limpio, sin
   codos— pero con **la misma tabla de verdad**, que es lo que se viene a
   buscar. */

import {
  newCircuit, addInput, addOutput, addGate, addLib, addSub, addWire,
  pinKind, libBoxSize, GATE_W
} from './circuit.js';
import { libPins } from './lib.js';

/* Logisim mide en píxeles de una rejilla de 10; aquí la rejilla de patas
   es de 18 (`PIN_STEP`), así que 20 px de separación entre dos entradas
   son 18 unidades. Con este factor las compuertas de 2 entradas caen
   exactamente donde caen las nuestras y ningún cable cruza la pieza. */
export const ESCALA = 0.9;

const PIN_STEP = 18;
const MIN_GATE_H = 30;
const BOX_W = 56, BOX_H = 30;
const LIB_PIN0_Y = 28;          /* LIB_HEAD + LIB_STEP/2 */

const GATE_NAMES = {
  'NOT Gate': 'not',
  'AND Gate': 'and',
  'OR Gate': 'or',
  'NAND Gate': 'nand',
  'NOR Gate': 'nor',
  'XOR Gate': 'xor',
  'XNOR Gate': 'xnor'
};

/* Piezas de Logisim que no son compuertas y sí se saben colocar. */
const LIB_NAMES = {
  Constant: 'const',
  Clock: 'clock',
  Tunnel: 'tunnel',
  Probe: 'probe',
  Buffer: 'buf',
  'Controlled Buffer': 'controlled',
  'Transmission Gate': 'transmission',
  Transistor: 'transistor',
  'Pull Resistor': 'pullresistor',
  'Power On Reset': 'por',
  Ground: 'ground',
  VDD: 'power'
};

/* Piezas de biblioteca cuya única pata es una salida: la caja se coloca
   por la derecha, no por la izquierda. */
const SOLO_SALIDA = new Set(['const', 'clock', 'power', 'por', 'ground']);

/* ---------- lectura del XML ---------- */
/* Un lector de etiquetas, no un parser de XML completo: un `.circ` lo
   genera una máquina, siempre con la misma forma, y así el módulo
   funciona igual en el navegador y en `node`, sin `DOMParser`. */
const TAG_RE = /<\s*(\/?)\s*([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*"[^"]*")*)\s*(\/?)\s*>/g;
const ATTR_RE = /([\w.:-]+)\s*=\s*"([^"]*)"/g;

function decode(s) {
  return String(s)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&');
}

function attrsOf(raw) {
  const out = {};
  if (!raw) return out;
  ATTR_RE.lastIndex = 0;
  let m;
  while ((m = ATTR_RE.exec(raw))) out[m[1]] = decode(m[2]);
  return out;
}

/* "(180,180)" → { x: 180, y: 180 }. Logisim nunca escribe otra cosa. */
export function parsePoint(s) {
  const m = /\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/.exec(String(s || ''));
  return m ? { x: Number(m[1]), y: Number(m[2]) } : null;
}

/* Devuelve { source, main, circuits, tools }. `circuits` viene en el orden
   del fichero y cada uno con sus comps y sus cables, tal cual. */
export function parseCirc(text) {
  const circuits = [];
  const tools = {};
  let source = '';
  let main = 'main';
  let cur = null;
  const stack = [];

  TAG_RE.lastIndex = 0;
  let m;
  while ((m = TAG_RE.exec(String(text || '')))) {
    const closing = m[1] === '/';
    const tag = m[2];
    const selfClose = m[4] === '/';
    const attrs = attrsOf(m[3]);

    if (closing) { stack.pop(); continue; }

    const parent = stack.length ? stack[stack.length - 1] : null;

    if (tag === 'project') {
      source = attrs.source || '';
    } else if (tag === 'lib') {
      if (attrs.name != null) tools[attrs.name] = attrs.desc || '';
    } else if (tag === 'main') {
      main = attrs.name || 'main';
    } else if (tag === 'circuit') {
      cur = { name: attrs.name || 'main', attrs: {}, comps: [], wires: [] };
      circuits.push(cur);
    } else if (tag === 'wire' && cur) {
      const from = parsePoint(attrs.from);
      const to = parsePoint(attrs.to);
      if (from && to) cur.wires.push({ from, to });
    } else if (tag === 'comp' && cur) {
      const comp = {
        lib: attrs.lib == null ? null : String(attrs.lib),
        name: attrs.name || '',
        loc: parsePoint(attrs.loc) || { x: 0, y: 0 },
        attrs: {}
      };
      cur.comps.push(comp);
      if (!selfClose) stack.push({ tag, comp });
      continue;
    } else if (tag === 'a') {
      if (parent && parent.tag === 'comp') parent.comp.attrs[attrs.name] = attrs.val;
      else if (cur) cur.attrs[attrs.name] = attrs.val;
    }

    if (!selfClose) stack.push({ tag });
  }

  return { source, main, circuits, tools };
}

/* ---------- geometría de las patas (Logisim 2.7.2) ---------- */

/* `AbstractGate.getInputOffset`. El `size` por defecto es 50 (normal); las
   compuertas de estos ficheros casi nunca lo dicen, y el que lo dice
   suele ser 30 (estrecha) o 70 (ancha). */
export function gateInputOffset(attrs, index) {
  const size = Number(attrs.size) || 50;
  const inputs = Number(attrs.inputs) || 2;
  const negated = Number(attrs.negated) || 0;

  let skipStart, skipDist, skipEven = 10;
  if (inputs <= 3) {
    if (size < 40) { skipStart = -5; skipDist = 10; skipEven = 10; }
    else if (size < 60 || inputs <= 2) { skipStart = -10; skipDist = 20; skipEven = 20; }
    else { skipStart = -15; skipDist = 30; skipEven = 30; }
  } else if (inputs === 4 && size >= 60) {
    skipStart = -5; skipDist = 20; skipEven = 0;
  } else {
    skipStart = -5; skipDist = 10; skipEven = 10;
  }

  let dy;
  if (inputs % 2 === 1) {
    dy = skipStart * (inputs - 1) + skipDist * index;
  } else {
    dy = skipStart * inputs + skipDist * index;
    if (index >= inputs / 2) dy += skipEven;
  }
  return { dy, negated: (negated >> index) & 1 };
}

/* Desplazamiento de una pata respecto de `loc`, ya con el giro aplicado.
   La salida de una compuerta está SIEMPRE en `loc`: se ve en los `.circ`
   (el primer cable sale justo de ahí). */
export function gatePin(spec, index) {
  const attrs = spec.attrs;
  const facing = attrs.facing || 'east';
  const size = Number(attrs.size) || 50;
  const name = spec.name;

  if (name === 'NOT Gate') {
    /* `NotGate` no usa la fórmula: su pata está a 30 (o 20 si es
       estrecha) y no lleva el +10 del inversor de salida, porque el
       círculo se dibuja aparte. */
    const d = size === 30 ? 20 : 30;
    if (facing === 'north') return { x: 0, y: d };
    if (facing === 'south') return { x: 0, y: -d };
    if (facing === 'west') return { x: d, y: 0 };
    return { x: -d, y: 0 };
  }

  const bonus = /XOR/.test(name) ? 10 : 0;
  const negOut = /^(NAND|NOR|XNOR)/.test(name) ? 10 : 0;
  const axis = size + bonus + negOut;
  const { dy, negated } = gateInputOffset(attrs, index);
  const dx = axis + (negated ? 10 : 0);

  if (facing === 'north') return { x: dy, y: dx };
  if (facing === 'south') return { x: dy, y: -dx };
  if (facing === 'west') return { x: dx, y: dy };
  return { x: -dx, y: dy };
}

/* `SplitterParameters`: el extremo combinado está en `loc` y el abanico
   arranca a 20 de distancia, con una pata cada 10. Dónde empieza el
   abanico depende de `appear`, que por defecto es «izquierda». */
export function splitterFan(spec) {
  const attrs = spec.attrs;
  const facing = attrs.facing || 'east';
  const fanout = Math.max(1, Number(attrs.fanout) || 2);
  const appear = attrs.appear || 'left';
  const justify = (appear === 'center' || appear === 'legacy') ? 0 : (appear === 'right' ? 1 : -1);
  const W = 20;
  const out = [];

  if (facing === 'east' || facing === 'west') {
    const m = facing === 'west' ? -1 : 1;
    const dx = m * W;
    let dy;
    if (justify === 0) dy = -10 * Math.floor(fanout / 2);
    else if (m * justify > 0) dy = 10;
    else dy = -10 * fanout;
    for (let i = 0; i < fanout; i++) out.push({ x: spec.loc.x + dx, y: spec.loc.y + dy + 10 * i });
  } else {
    const m = facing === 'north' ? 1 : -1;
    let dx;
    if (justify === 0) dx = 10 * (Math.floor((fanout + 1) / 2) - 1);
    else if (m * justify < 0) dx = -10;
    else dx = 10 * fanout;
    const dy = -m * W;
    for (let i = 0; i < fanout; i++) out.push({ x: spec.loc.x + dx - 10 * i, y: spec.loc.y + dy });
  }
  return out;
}

/* Reparto de bits de un divisor: el atributo `bit N` dice a qué rama va
   el bit N. Cuando no hay atributos (el caso normal) Logisim reparte con
   `computeDistribution`: si hay más ramas que bits, un bit por rama; si
   no, bloques seguidos y los bits que sobran para las primeras ramas. */
export function defaultDistribution(fanout, bits) {
  const ret = new Array(bits).fill(1);
  if (fanout >= bits) {
    for (let i = 0; i < bits; i++) ret[i] = i + 1;
    return ret;
  }
  const perEnd = Math.floor(bits / fanout);
  let extra = bits % fanout;
  let cur = 0;
  let left = 0;
  for (let i = 0; i < bits; i++) {
    if (left === 0) {
      cur++;
      left = perEnd;
      if (extra > 0) { left++; extra--; }
    }
    ret[i] = cur;
    left--;
  }
  return ret;
}

export function splitterGroupsOf(spec) {
  const attrs = spec.attrs;
  const width = Number(attrs.incoming) || 0;
  const fanout = Math.max(1, Number(attrs.fanout) || 2);
  const dflt = defaultDistribution(fanout, width);
  const map = [];
  for (let b = 0; b < width; b++) {
    const raw = attrs['bit ' + b];
    map.push(raw == null ? dflt[b] : Number(raw));
  }
  const groups = [];
  for (let f = 1; f <= fanout; f++) {
    const bits = [];
    for (let b = 0; b < map.length; b++) if (map[b] === f) bits.push(b);
    bits.sort((a, b) => a - b);
    let i = 0;
    while (i < bits.length) {
      let j = i;
      while (j + 1 < bits.length && bits[j + 1] === bits[j] + 1) j++;
      groups.push({ lo: bits[i], w: bits[j] - bits[i] + 1, fan: f });
      i = j + 1;
    }
  }
  return groups;
}

/* Patas de una pieza en coordenadas de Logisim. Cada una lleva el índice
   que tendrá en NUESTRO modelo y el sentido que tiene allí (`in`, `out` o
   `io` cuando lo decide la red: divisores, túneles, sondas). */
export function logisimPins(spec) {
  const name = spec.name;
  const loc = spec.loc;
  const attrs = spec.attrs;

  if (spec.lib == null) return [];   /* instancia de hoja: se resuelve fuera */

  if (spec.lib === '0' && name === 'Pin') {
    return [{ i: 0, x: loc.x, y: loc.y, dir: attrs.output === 'true' ? 'out' : 'in' }];
  }

  if (spec.lib === '0' && name === 'Splitter') {
    const fan = splitterFan(spec);
    const pins = [{ i: 0, x: loc.x, y: loc.y, dir: 'io' }];
    fan.forEach((p, k) => pins.push({ i: k + 1, x: p.x, y: p.y, dir: 'io' }));
    return pins;
  }

  if (spec.lib === '0' && (name === 'Tunnel' || name === 'Probe' || name === 'Clock'
      || name === 'Constant' || name === 'Power On Reset' || name === 'Ground'
      || name === 'VDD' || name === 'Pull Resistor')) {
    return [{ i: 0, x: loc.x, y: loc.y, dir: 'io' }];
  }

  if (spec.lib === '0' && (name === 'Transistor' || name === 'Transmission Gate')) {
    /* Tres patas. La geometría fina no cambia la tabla y estos dos no
       aparecen en los ficheros de ejemplo. */
    return [
      { i: 0, x: loc.x - 20, y: loc.y - 20, dir: 'io' },
      { i: 1, x: loc.x - 20, y: loc.y + 20, dir: 'io' },
      { i: 2, x: loc.x + 20, y: loc.y, dir: 'io' }
    ];
  }

  if (spec.lib === '6' && name === 'Text') return [];

  if (GATE_NAMES[name] || name === 'Buffer' || name === 'Controlled Buffer') {
    const isNot = name === 'NOT Gate';
    const inputs = isNot ? 1 : Math.max(1, Number(attrs.inputs) || 2);
    const pins = [];
    for (let i = 0; i < inputs; i++) {
      const d = gatePin(spec, i);
      pins.push({ i, x: loc.x + d.x, y: loc.y + d.y, dir: 'in' });
    }
    pins.push({ i: inputs, x: loc.x, y: loc.y, dir: 'out' });
    return pins;
  }

  return null;   /* no se sabe colocar: se avisa */
}

/* ---------- redes geométricas ---------- */
const key = p => p.x + ',' + p.y;

function onSegment(p, a, b) {
  if (a.x === b.x && p.x === a.x) return p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y);
  if (a.y === b.y && p.y === a.y) return p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x);
  return false;
}

/* Union-find sobre puntos. Dos cables se tocan si comparten un extremo o
   si el extremo de uno cae sobre el otro (unión en T). Dos cables que se
   cruzan en aspa NO se tocan, igual que en Logisim. */
export function geometricNets(sheet, pinsByComp) {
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

  const points = new Map();
  const addPoint = p => { const k = key(p); if (!points.has(k)) points.set(k, p); return k; };

  for (const w of sheet.wires) { addPoint(w.from); addPoint(w.to); union(key(w.from), key(w.to)); }
  for (const pins of pinsByComp) {
    if (!pins) continue;
    for (const p of pins) addPoint({ x: p.x, y: p.y });
  }

  /* Uniones en T, y patas que caen en mitad de un cable. */
  for (const [k, p] of points) {
    for (const w of sheet.wires) {
      if (onSegment(p, w.from, w.to)) union(k, key(w.from));
    }
  }

  return { rootOf: p => find(key(p)) };
}

/* ---------- dónde pone Logisim las patas de una hoja usada como pieza ---------- */
/* Una instancia de subcircuito NO se dibuja con el contenido de la hoja:
   se dibuja como un rectángulo con las patas repartidas por los cuatro
   lados, y esa colocación la calcula `DefaultAppearance` a partir del
   `facing` de cada `Pin` de la hoja. Como el `.circ` no guarda el
   resultado, hay que recalcularlo; si no, todas las instancias salen
   desconectadas (y el dibujo no se queja: sólo dice «no está
   conectada»).

   Copiado de `circuit/appear/DefaultAppearance.java` del árbol 2.7.2. */
function computeOffset(numFacing, numOpposite, maxOthers) {
  const maxThis = Math.max(numFacing, numOpposite);
  let maxOffs;
  if (maxThis <= 1) maxOffs = maxOthers === 0 ? 15 : 10;
  else if (maxThis === 2) maxOffs = 10;
  else maxOffs = maxOthers === 0 ? 5 : 10;
  return maxOffs + 10 * Math.floor((maxThis - numFacing) / 2);
}

function computeDimension(maxThis, maxOthers) {
  if (maxThis < 3) return 30;
  return maxOthers === 0 ? 10 * maxThis : 10 * maxThis + 10;
}

export function subcircuitPorts(sheetComps, loc) {
  const edges = { north: [], south: [], east: [], west: [] };
  const reverse = { east: 'west', west: 'east', north: 'south', south: 'north' };

  for (const spec of sheetComps) {
    if (!(spec.lib === '0' && spec.name === 'Pin')) continue;
    const facing = spec.attrs.facing || 'east';
    edges[reverse[facing] || 'west'].push({ spec, out: spec.attrs.output === 'true' });
  }

  const byVert = (a, b) => (a.spec.loc.y - b.spec.loc.y) || (a.spec.loc.x - b.spec.loc.x);
  const byHorz = (a, b) => (a.spec.loc.x - b.spec.loc.x) || (a.spec.loc.y - b.spec.loc.y);
  edges.west.sort(byVert); edges.east.sort(byVert);
  edges.north.sort(byHorz); edges.south.sort(byHorz);

  const numN = edges.north.length, numS = edges.south.length;
  const numE = edges.east.length, numW = edges.west.length;
  const maxVert = Math.max(numN, numS);
  const maxHorz = Math.max(numE, numW);

  const offsN = computeOffset(numN, numS, maxHorz);
  const offsS = computeOffset(numS, numN, maxHorz);
  const offsE = computeOffset(numE, numW, maxVert);
  const offsW = computeOffset(numW, numE, maxVert);

  const width = computeDimension(maxVert, maxHorz);
  const height = computeDimension(maxHorz, maxVert);

  /* El anclaje (lo que el `.circ` llama `loc`) cae en el primer lado que
     tenga patas, por este orden. */
  let ax, ay;
  if (numE > 0) { ax = width; ay = offsE; }
  else if (numN > 0) { ax = offsN; ay = 0; }
  else if (numW > 0) { ax = 0; ay = offsW; }
  else if (numS > 0) { ax = offsS; ay = height; }
  else { ax = 0; ay = 0; }

  const OFFS = 50;
  const rx = OFFS + (9 - (ax + 9) % 10);
  const ry = OFFS + (9 - (ay + 9) % 10);
  const at = (x, y) => ({ x: loc.x + x - (rx + ax), y: loc.y + y - (ry + ay) });

  const out = [];
  edges.west.forEach((p, i) => out.push({ spec: p.spec, out: p.out, pos: at(rx, ry + offsW + 10 * i) }));
  edges.east.forEach((p, i) => out.push({ spec: p.spec, out: p.out, pos: at(rx + width, ry + offsE + 10 * i) }));
  edges.north.forEach((p, i) => out.push({ spec: p.spec, out: p.out, pos: at(rx + offsN + 10 * i, ry) }));
  edges.south.forEach((p, i) => out.push({ spec: p.spec, out: p.out, pos: at(rx + offsS + 10 * i, ry + height) }));
  return out;
}

/* ---------- conversión ---------- */
function rotOf(facing) {
  return { east: 0, south: 90, west: 180, north: 270 }[facing] || 0;
}

/* Nuestras cajas se colocan por su esquina y Logisim da el anclaje, que
   en una compuerta es la salida. Para cada giro, la esquina sale de ahí. */
function gateCorner(loc, nIns, rot) {
  const w = GATE_W;
  const h = Math.max(MIN_GATE_H, (nIns - 1) * PIN_STEP + 22);
  const x = loc.x * ESCALA, y = loc.y * ESCALA;
  if (rot === 90) return { x: Math.round(x - h / 2), y: Math.round(y - w) };
  if (rot === 180) return { x: Math.round(x), y: Math.round(y - h / 2) };
  if (rot === 270) return { x: Math.round(x - h / 2), y: Math.round(y) };
  return { x: Math.round(x - w), y: Math.round(y - h / 2) };
}

function num(v, def) {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

/* Convierte una hoja a nuestro modelo. `subs` son las hojas ya conocidas
   por nombre, para poder colocar una instancia de otro circuito del mismo
   fichero. */
export function sheetToCircuit(sheet, subs = {}, pinSpecs = {}) {
  const c = newCircuit();
  const warnings = [];
  const skipped = {};
  const made = [];      /* { comp, spec, pins } en orden de aparición */

  const warn = msg => { if (!warnings.includes(msg)) warnings.push(msg); };
  const skip = name => { skipped[name] = (skipped[name] || 0) + 1; };

  /* Primero las piezas: sin ellas no se sabe dónde acaba ningún cable. */
  for (const spec of sheet.comps) {
    const name = spec.name;
    const attrs = spec.attrs;
    const bits = Math.max(1, num(attrs.width, 1));

    /* Nuestras compuertas son de un bit. La de 32 bits del ALU de ejemplo
       no se puede dibujar sin mentir: se avisa y se deja fuera. */
    if (bits > 1 && (GATE_NAMES[name] || name === 'Buffer' || name === 'Controlled Buffer')) {
      skip(name + ' de ' + bits + ' bits');
      continue;
    }

    if (spec.lib === '0' && name === 'Pin') {
      const isOut = attrs.output === 'true';
      const x = isOut ? spec.loc.x * ESCALA : spec.loc.x * ESCALA - BOX_W;
      const y = spec.loc.y * ESCALA - BOX_H / 2;
      const label = String(attrs.label || (isOut ? 'Y' : 'A')).trim() || (isOut ? 'Y' : 'A');
      const comp = isOut
        ? addOutput(c, label, Math.round(x), Math.round(y), bits)
        : addInput(c, label, Math.round(x), Math.round(y), bits);
      made.push({ comp, pins: logisimPins(spec) });
      continue;
    }

    if (GATE_NAMES[name]) {
      const type = GATE_NAMES[name];
      const nIns = type === 'not' ? 1 : Math.max(1, num(attrs.inputs, 2));
      const rot = rotOf(attrs.facing || 'east');
      const corner = gateCorner(spec.loc, nIns, rot);
      const comp = addGate(c, type, nIns, corner.x, corner.y);
      if (rot) comp.rot = rot;
      made.push({ comp, pins: logisimPins(spec) });
      continue;
    }

    if (spec.lib === '0' && name === 'Splitter') {
      const groups = splitterGroupsOf(spec);
      const fanout = Math.max(1, num(attrs.fanout, 2));
      if (!groups.length) { skip('Splitter sin bits'); continue; }
      if (groups.length !== fanout) {
        /* Una rama con bits sueltos no cabe en nuestro modelo, que da una
           pata por grupo contiguo. Se avisa en vez de dibujar otra cosa. */
        warn('Un divisor de ' + fanout + ' ramas con los bits entreverados se ha dejado fuera: ' +
             'nuestro divisor da una pata por grupo de bits seguidos.');
        skip('Splitter con bits entreverados');
        continue;
      }
      const bitsTxt = groups.map(g => (g.w > 1 ? g.lo + '-' + (g.lo + g.w - 1) : String(g.lo))).join(';');
      const comp = addLib(c, 'splitter', 0, 0, { bits: bitsTxt, fan: groups.map(g => g.w).join(',') });
      if (!comp) { skip(name); continue; }
      comp.x = Math.round(spec.loc.x * ESCALA);
      comp.y = Math.round(spec.loc.y * ESCALA - LIB_PIN0_Y);
      made.push({ comp, pins: logisimPins(spec) });
      continue;
    }

    if ((spec.lib === '0' && LIB_NAMES[name]) || (spec.lib === '6' && name === 'Text')) {
      const isText = name === 'Text';
      const libKey = isText ? 'note' : LIB_NAMES[name];
      const params = {};
      if (libKey === 'const') params.value = Math.max(0, num(attrs.value, 0));
      if (libKey === 'clock') params.hz = Math.max(1, Math.round(num(attrs.freq, 1)));
      if (libKey === 'tunnel') params.name = String(attrs.label || 'T1');
      if (libKey === 'note') {
        params.text = String(attrs.text || 'Nota');
        const m = /(\d+)\s*$/.exec(String(attrs.font || ''));
        if (m) params.size = Math.max(8, Math.min(28, Number(m[1])));
      }
      const comp = addLib(c, libKey, 0, 0, params);
      if (!comp) { skip(name); continue; }
      /* La caja se coloca cuando ya se sabe cuánto mide y de qué lado
         tiene la pata. */
      const w = libBoxSize(comp).w;
      comp.x = Math.round(spec.loc.x * ESCALA - (SOLO_SALIDA.has(libKey) ? w : 0));
      comp.y = Math.round(spec.loc.y * ESCALA - LIB_PIN0_Y);
      made.push({ comp, pins: logisimPins(spec) });
      continue;
    }

    if (spec.lib == null) {
      const def = subs[name];
      if (!def) { skip(name + ' (hoja que no está)'); continue; }
      const comp = addSub(c, def, Math.round(spec.loc.x * ESCALA), Math.round(spec.loc.y * ESCALA));
      if (!comp) { skip(name); continue; }
      /* Las patas de una instancia no son las de la hoja: Logisim las
         reparte por el rectángulo de la apariencia por defecto. Se
         recalculan aquí; si no, la instancia sale con todo suelto. */
      const hoja = pinSpecs[name] || [];
      const ports = subcircuitPorts(hoja, spec.loc);
      const insOrder = hoja.filter(x => x.lib === '0' && x.name === 'Pin' && x.attrs.output !== 'true');
      const outsOrder = hoja.filter(x => x.lib === '0' && x.name === 'Pin' && x.attrs.output === 'true');
      const nIns = def.inputs.length;
      const pins = [];
      for (const port of ports) {
        const idx = port.out ? outsOrder.indexOf(port.spec) : insOrder.indexOf(port.spec);
        if (idx < 0) continue;
        if (port.out && idx >= def.outputs.length) continue;
        if (!port.out && idx >= nIns) continue;
        pins.push({ i: port.out ? nIns + idx : idx, x: port.pos.x, y: port.pos.y, dir: port.out ? 'out' : 'in' });
      }
      made.push({ comp, pins });
      continue;
    }

    skip(name);
  }

  /* Las redes, una sola vez, para las dos cosas: decidir el sentido de los
     divisores y tender los cables. */
  const geom = geometricNets(sheet, made.map(m => m.pins));
  const nets = new Map();
  made.forEach((m, idx) => {
    (m.pins || []).forEach(p => {
      const root = geom.rootOf(p);
      if (!nets.has(root)) nets.set(root, []);
      nets.get(root).push({ idx, pin: p.i, dir: p.dir });
    });
  });

  /* Un divisor tiene los dos extremos bidireccionales: si su bus no lo
     empuja nadie pero alguna rama sí, el divisor está juntando, no
     repartiendo. Se mira antes de cablear porque `dir` cambia el sentido
     de las patas. */
  made.forEach((m, idx) => {
    if (!(m.comp.kind === 'lib' && m.comp.lib === 'splitter')) return;
    const bus = m.pins[0];
    const busNet = nets.get(geom.rootOf(bus)) || [];
    const busDriven = busNet.some(p => p.idx !== idx && p.dir === 'out');
    if (busDriven) return;
    const fanDriven = m.pins.slice(1).some(p =>
      (nets.get(geom.rootOf(p)) || []).some(q => q.idx !== idx && q.dir === 'out'));
    if (fanDriven) m.comp.dir = 'entrada';
  });

  let wires = 0, floating = 0, shorted = 0;
  for (const [, group] of nets) {
    if (group.length < 2) { floating++; continue; }
    const outs = group.filter(g => pinKind(made[g.idx].comp, g.pin) === 'out');
    const ins = group.filter(g => pinKind(made[g.idx].comp, g.pin) === 'in');
    if (!outs.length) { floating++; continue; }
    if (outs.length > 1) { shorted++; continue; }
    const from = { comp: made[outs[0].idx].comp.id, pin: outs[0].pin };
    for (const g of ins) {
      if (addWire(c, from, { comp: made[g.idx].comp.id, pin: g.pin })) wires++;
    }
  }

  return {
    circuit: c,
    warnings,
    skipped,
    stats: { comps: c.comps.length, wires, floating, shorted }
  };
}

/* Un fichero entero: cada `<circuit>` es una hoja. Las hojas que se usan
   como pieza se convierten primero, para que al colocar la instancia ya
   exista su definición. Se resuelve por profundidad (una hoja puede usar
   otra), con un tope por si el fichero se llama a sí mismo. */
export function importCirc(text) {
  const parsed = parseCirc(text);
  if (!parsed.circuits.length) {
    return { sheets: [], main: 'main', warnings: ['El fichero no tiene ningún circuito.'], skipped: {}, source: parsed.source };
  }

  const subs = {};
  const pinSpecs = {};     /* las patas de cada hoja, para colocar sus instancias */
  const sheets = [];
  const warnings = [];
  const skipped = {};
  const done = new Set();
  const visiting = new Set();

  const build = (sheet, depth) => {
    if (done.has(sheet.name)) return subs[sheet.name];
    if (visiting.has(sheet.name) || depth > 8) return null;
    visiting.add(sheet.name);
    /* Antes de convertirla, las hojas que usa. */
    for (const spec of sheet.comps) {
      if (spec.lib != null) continue;
      const dep = parsed.circuits.find(x => x.name === spec.name);
      if (dep) build(dep, depth + 1);
    }
    pinSpecs[sheet.name] = sheet.comps;
    const out = sheetToCircuit(sheet, subs, pinSpecs);
    visiting.delete(sheet.name);
    done.add(sheet.name);
    for (const w of out.warnings) if (!warnings.includes(w)) warnings.push(w);
    for (const [k, n] of Object.entries(out.skipped)) skipped[k] = (skipped[k] || 0) + n;

    const ins = out.circuit.comps.filter(x => x.kind === 'in');
    const outs = out.circuit.comps.filter(x => x.kind === 'out');
    const entry = {
      name: sheet.name,
      circuit: out.circuit,
      inputs: ins.map(i => ({ name: i.name, bits: i.bits || 1 })),
      outputs: outs.map(o => ({ name: o.name, bits: o.bits || 1 })),
      stats: out.stats
    };
    sheets.push(entry);
    subs[sheet.name] = {
      name: sheet.name,
      inputs: entry.inputs,
      outputs: entry.outputs,
      circuit: JSON.parse(JSON.stringify(out.circuit))
    };
    return subs[sheet.name];
  };

  for (const sheet of parsed.circuits) build(sheet, 0);

  return {
    sheets,
    main: parsed.main,
    warnings,
    skipped,
    source: parsed.source
  };
}
