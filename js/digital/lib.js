/* ============================================================
   Electrónica digital · biblioteca de componentes
   ------------------------------------------------------------
   El catálogo del ESQUEMÁTICO, con la misma idea que la biblioteca
   La biblioteca base: piezas que se colocan, se cablean
   y se simulan con buses de varios bits.

   Cinco familias:

     Cableado     resistencia de pull, constante, túnel, divisor,
                  extensor, sonda, reloj, VCC, GND, transistor, puerta
                  de transmisión, no conectar, POR Reset
     Compuertas   AND, OR, NOT, NAND, NOR, XOR, XNOR, buffer,
                  paridad, buffer controlado
     Plexores     multiplexor, demultiplexor, decodificador,
                  codificador de prioridad, selector de bit,
                  contador de unos (bit adder)
     Aritmética   sumador, restador, multiplicador, divisor,
                  comparador, negador, desplazador, mín/máx,
                  valor absoluto, exponente, raíz, buscador de bit
     Memoria      biestables D/JK/T/SR, registro, contador,
                  registro de desplazamiento, RAM, ROM, aleatorio
     Entrada/Salida  botón, interruptor DIP, LED, barra de LED,
                  7 segmentos, dígito hexadecimal, LED RGB

   Cada definición dice:
     · `pins(comp)`  → patas en orden (primero entradas, luego salidas),
                       cada una con nombre, dirección y ancho en bits;
     · `eval(comp, ins)` → salidas combinacionales;
     · `init(comp)`  → estado inicial (memorias, biestables…);
     · `next(comp, ins)` → estado siguiente en el flanco de reloj;
     · `params`      → lo que se puede editar en el panel lateral.

   Los anchos llegan hasta 32 bits y todos los valores son enteros sin
   signo (el complemento a dos se usa donde toca: restador, comparador,
   negador, desplazamiento aritmético y valor absoluto).

   Esto no dibuja nada: el editor y las vistas leen estas definiciones.
   ============================================================ */

/* Los integrados 74LS son piezas de pleno derecho del esquemático: la
   definición del chip se reutiliza tal cual, así que una caja «7400» del
   dibujo y el DIP que se monta en la placa ejecutan la MISMA función. */
import { LAB_CHIPS } from './lab/catalog.js';

export const BITS_MAX = 32;

export const maskOf = bits => (bits >= 32 ? 0xFFFFFFFF : (2 ** bits) - 1);

export function clampBits(bits) {
  const n = Math.round(Number(bits));
  return Math.max(1, Math.min(BITS_MAX, Number.isFinite(n) ? n : 1));
}

/* Entero sin signo → entero con signo de `bits` bits. */
export function toSigned(v, bits) {
  const m = maskOf(bits);
  v &= m;
  const half = 2 ** (bits - 1);
  return v >= half ? v - 2 ** bits : v;
}

/* Etiqueta corta del valor, como se pinta en los cables. */
export function valueLabel(v, bits) {
  const m = maskOf(bits);
  /* Los operadores de bits de JavaScript trabajan con 32 bits con signo:
     al pintar hay que volver a interpretarlos como enteros sin signo. */
  const n = bits >= 32 ? ((v || 0) >>> 0) : ((v || 0) & m);
  if (bits <= 1) return String(n & 1);
  if (bits <= 4) return '0x' + n.toString(16).toUpperCase();
  return '0x' + n.toString(16).toUpperCase().padStart(Math.ceil(bits / 4), '0');
}

const pin = (name, dir, w = 1, extra = {}) => ({ name, dir, w: clampBits(w), ...extra });
const IN = (name, w = 1, extra = {}) => pin(name, 'in', w, extra);
const OUT = (name, w = 1, extra = {}) => pin(name, 'out', w, extra);

function pinsOfWidth(prefix, count, w) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(IN(prefix + i, w));
  return out;
}

function popcount(v) {
  let n = 0;
  v = v >>> 0;
  while (v) { n += v & 1; v >>>= 1; }
  return n;
}

/* Índice de la pata de entrada con un nombre dado. */
export function inputIndex(comp, name) {
  const pins = libPins(comp).filter(p => p.dir === 'in');
  return pins.findIndex(p => p.name === name);
}

export function libPins(comp) {
  const def = LIB_DEFS[comp.lib];
  if (!def) return [];
  return def.pins(comp);
}

export function libInputs(comp) {
  return libPins(comp).filter(p => p.dir === 'in');
}

export function libOutputs(comp) {
  return libPins(comp).filter(p => p.dir === 'out');
}

/* Valor de una entrada por nombre (0 si no está cableada). */
function inputByName(comp, ins, name) {
  const i = inputIndex(comp, name);
  return i >= 0 ? (ins[i] || 0) : 0;
}

/* ---------- evaluación ---------- */
export function evalLib(comp, ins) {
  const def = LIB_DEFS[comp.lib];
  if (!def || !def.eval) return [];
  const out = def.eval(comp, ins || []);
  return Array.isArray(out) ? out : [];
}

export function nextLib(comp, ins) {
  const def = LIB_DEFS[comp.lib];
  if (!def || !def.next) return false;
  return !!def.next(comp, ins || []);
}

/* Componentes que guardan estado y sólo cambian con el flanco de reloj
   (RAM incluida; la ROM es combinacional). */
export const SEQUENTIAL = new Set([
  'dff', 'jkff', 'tff', 'srff', 'register', 'counter', 'shiftreg', 'ram', 'eeprom', 'random',
  'matrix', 'keyboard', 'keypad', 'tty', 'terminal', 'rtc', 'ne555', 'programgen', 'ttl',
  'por'
]);

/* Piezas que avanzan con cada paso y no con un flanco. El POR no tiene
   pata de reloj: se borra en el primer paso y ya está. Sin esta lista se
   quedaría en 1 para siempre, porque `advance()` sólo actualiza a quien
   tenga una pata llamada CLK. */
export const TICKED = new Set(['por']);

export function ticksAlways(comp) {
  return !!comp && (comp.kind === 'lib' || comp.kind === 'module') && TICKED.has(comp.lib);
}

/* Vale para la pieza del esquemático (`kind:'lib'`) y para el módulo que
   la representa en la placa (`kind:'module'`): es la misma definición y
   tiene que contestar lo mismo en los dos sitios. */
export function isSequential(comp) {
  return !!comp && (comp.kind === 'lib' || comp.kind === 'module') && SEQUENTIAL.has(comp.lib);
}

/* ---------- estado ---------- */
export function libState(comp) {
  const def = LIB_DEFS[comp.lib];
  if (!comp.state || typeof comp.state !== 'object') comp.state = def && def.init ? def.init(comp) : {};
  return comp.state;
}

export function resetLibState(comp) {
  const def = LIB_DEFS[comp.lib];
  /* No volátil (p.ej. EEPROM): se conserva la memoria programada al
     reiniciar; sólo se resetea si no había nada que conservar. */
  if (def && def.nonVolatile && comp.state && typeof comp.state === 'object' && comp.state.mem) {
    return;
  }
  comp.state = def && def.init ? def.init(comp) : {};
}

/* ---------- flanco de reloj ---------- */
/* Cada pieza secuencial elige si dispara con el flanco de
   subida o el de bajada («Trigger»). El motor pregunta aquí, así que las
   siete piezas con reloj lo heredan sin repetir la cuenta. */
export function edgeOf(comp, prev, clk) {
  const sube = !prev && clk;
  const baja = prev && !clk;
  return comp && comp.trigger === 'bajada' ? !!baja : !!sube;
}

/* El 555 en astable es un reloj: no tiene pata CLK, así que el motor no lo
   tocaría nunca y la pieza sería muda. Se marca aquí y cada motor decide
   cuándo darle su medio periodo (un paso a mano, o el tiempo que corra). */
export function isAstable(comp) {
  if (!comp || comp.lib !== 'ne555') return false;
  return (comp.mode || 'astable') === 'astable';
}

/* Medio periodo del temporizador: alterna la salida. */
export function toggleTimer(comp) {
  const st = libState(comp);
  st.q = st.q ? 0 : 1;
  return true;
}

/* ---------- tiempos del reloj ---------- */
/* El reloj deja elegir frecuencia, **ciclo de trabajo** (qué porcentaje
   del periodo está a 1) y **fase** (dónde empieza dentro del periodo).
   Aquí se devuelven los milisegundos de cada mitad, que es lo que
   necesitan los dos motores: el de la placa (tiempo real) y el paso a
   mano (un paso = medio periodo). */
export function clockTiming(comp) {
  const hz = Number(comp && comp.hz) > 0 ? Number(comp.hz) : 1;
  const duty = Math.max(1, Math.min(99, Math.round(Number(comp && comp.duty) || 50)));
  const period = 1000 / hz;
  const high = period * duty / 100;
  return { hz, duty, period, high, low: period - high };
}

/* Estado inicial de un reloj con fase: en qué mitad está y cuánto lleva
   gastado de ella. La fase se cuenta desde el principio del nivel bajo,
   que es como arranca un reloj sin fase (0 → 1 a medio periodo). */
export function clockPhaseStart(comp) {
  const t = clockTiming(comp);
  const p = Math.max(0, Math.min(99, Math.round(Number(comp && comp.phase) || 0)));
  const elapsed = t.period * p / 100;
  return elapsed < t.low
    ? { value: 0, acc: elapsed }
    : { value: 1, acc: elapsed - t.low };
}

export const TRIGGER_PARAM = {
  key: 'trigger', label: 'Disparo', type: 'select', options: ['subida', 'bajada'], def: 'subida'
};

/* ---------- definiciones ---------- */
const GATE_KEYS = ['not', 'and', 'or', 'nand', 'nor', 'xor', 'xnor'];

function bitCountFor(n) {
  return clampBits(Math.max(1, Math.ceil(Math.log2(n + 1))));
}

/* Tope de la cuenta. `max` vale −1 (o falta) cuando el contador llega a
   todos los bits, que es el valor por defecto; si se escribe
   un número menor, el contador se da la vuelta ahí: con 4 bits y 9 sale
   un contador de décadas sin una sola compuerta de más. */
export function counterMax(comp) {
  const m = maskOf(comp.bits);
  const v = Number(comp.max);
  if (!Number.isFinite(v) || v < 0) return m;
  return Math.min(Math.floor(v), m);
}

/* ---------- Conversión BCD: de binario a BCD y de BCD a segmentos ---------- */
export const SEG_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

/* Segmentos que enciende cada dígito, en el orden a…g. Es la tabla del
   7447 y la de cualquier libro de electrónica digital: los seis segmentos
   del 0, el 1 con b y c, y así hasta el 9 con d apagado. */
export const BCD_SEGMENTS = [
  [1, 1, 1, 1, 1, 1, 0], [0, 1, 1, 0, 0, 0, 0], [1, 1, 0, 1, 1, 0, 1],
  [1, 1, 1, 1, 0, 0, 1], [0, 1, 1, 0, 0, 1, 1], [1, 0, 1, 1, 0, 1, 1],
  [1, 0, 1, 1, 1, 1, 1], [1, 1, 1, 0, 0, 0, 0], [1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 0, 1, 1]
];

/* Los diez dígitos y las seis letras, que es lo que enseña un
   visualizador hexadecimal: la tabla del 7447 más lo que se enciende
   para A, b, C, d, E y F (las minúsculas son las que caben en siete
   segmentos; la B y la D mayúsculas no se pueden dibujar). */
export const HEX_SEGMENTS = [
  ...BCD_SEGMENTS,
  [1, 1, 1, 0, 1, 1, 1],   /* A */
  [0, 0, 1, 1, 1, 1, 1],   /* b */
  [1, 0, 0, 1, 1, 1, 0],   /* C */
  [0, 1, 1, 1, 1, 0, 1],   /* d */
  [1, 0, 0, 1, 1, 1, 1],   /* E */
  [1, 0, 0, 0, 1, 1, 1]    /* F */
];

/* Segmentos encendidos de un valor, para dibujar un display de verdad.
   Devuelve `null` cuando el valor no es un dígito hexadecimal (un bus de
   8 bits con 200 dentro): ahí no hay nada que enseñar y el dibujo lo dice
   en vez de inventarse una letra. */
export function segmentsOf(value) {
  /* Un valor negativo no es un dígito hexadecimal. Antes se recortaba a 0
     con `Math.max(0, …)` y un −1 se pintaba como un «0» en el visor de
     siete segmentos: el número desaparecía. El que llama ya sabe qué
     hacer con un `null` (enseñar el número tal cual), así que aquí se
     dice la verdad y no se inventa un cero. */
  const n = Number(value);
  const v = Math.round(Number.isFinite(n) ? n : 0);
  if (v < 0) return null;
  return v < HEX_SEGMENTS.length ? HEX_SEGMENTS[v] : null;
}

/* Dígitos BCD que hacen falta para representar todos los valores de
   `bits` bits: log10(2^n) redondeado hacia arriba (8 bits → 3, 16 → 5). */
export function bcdDigitsFor(bits) {
  return Math.max(1, Math.ceil(clampBits(bits) * Math.log10(2)));
}

/* ROM: el contenido se escribe en hexadecimal, una entrada por línea
   (o seguido). Se completa con ceros hasta la última dirección. */
/* ---------- coma flotante de 32 bits ---------- */
/* IEEE 754 de simple precisión sobre el bus de 32 bits. El ancho de bus
   de breadwire llega a 32, así que la doble precisión (64) no cabe en un
   cable; las piezas de coma flotante trabajan con float32, que es lo que
   usa un FPGA real en la mayoría de ejercicios. */
const F32BUF = new ArrayBuffer(4);
const F32VIEW = new DataView(F32BUF);

export function bitsToFloat(v) {
  F32VIEW.setUint32(0, (v || 0) >>> 0);
  return F32VIEW.getFloat32(0);
}

export function floatToBits(x) {
  /* `Number(x) || 0` convertía un NaN en 0, porque NaN es falsy: 0/0,
     √−1, log(−1) e ∞−∞ daban 0,0 y el clasificador de flotante las
     contaba como cero. Lo que se quiere es «sin valor ⇒ 0» para
     `undefined`/`null`/`''`, y que un NaN de verdad viaje como NaN. */
  const n = (x === undefined || x === null || x === '') ? 0 : Number(x);
  F32VIEW.setFloat32(0, n);
  return F32VIEW.getUint32(0);
}

/* Redondeo al entero más cercano. */
function roundToInt(x) {
  return Math.sign(x) * Math.floor(Math.abs(x) + 0.5);
}

/* Signos de comparación de coma flotante: cualquier comparación con NaN
   es falsa, que es lo que hace IEEE 754. */
function fpCompare(a, b) {
  const nan = Number.isNaN(a) || Number.isNaN(b);
  return [
    !nan && a > b ? 1 : 0,
    !nan && a === b ? 1 : 0,
    !nan && a < b ? 1 : 0
  ];
}

export function parseRomText(text, dataBits) {
  const digits = Math.max(1, Math.ceil(dataBits / 4));
  const clean = String(text || '').replace(/[^0-9a-fA-F]/g, '');
  const out = [];
  for (let i = 0; i + digits <= clean.length; i += digits) {
    out.push(parseInt(clean.slice(i, i + digits), 16) & maskOf(dataBits));
  }
  return out;
}

/* ---------- PLA: lectura de términos ---------- */
/* Cada término se escribe en una línea: `1-0=1010`. A la izquierda van
   los valores de las entradas (1, 0 o -), a la derecha las salidas que
   enciende ese término. Los espacios y las líneas vacías se ignoran; lo
   que no se entiende se descarta en vez de romper la simulación. */
export function parsePlaTerms(text, inBits, outBits) {
  const out = [];
  for (const raw of String(text || '').split(/[\n;]+/)) {
    const line = raw.trim();
    if (!line) continue;
    const [leftRaw, rightRaw] = line.split('=');
    if (leftRaw == null) continue;
    const left = leftRaw.replace(/\s+/g, '');
    const right = (rightRaw || '').replace(/\s+/g, '');
    if (left.length < inBits) continue;
    const p = [];
    for (let i = 0; i < inBits; i++) {
      const ch = left[i];
      p.push(ch === '1' ? 1 : ch === '0' ? 0 : ch === '-' || ch === 'x' || ch === 'X' ? -1 : -2);
    }
    if (p.some(v => v === -2)) continue;
    let o = 0;
    for (let j = 0; j < outBits && j < right.length; j++) {
      if (right[j] === '1') o |= (1 << j);
    }
    out.push({ p, o });
  }
  return out;
}

/* ---------- integrados TTL como caja del esquemático ---------- */
/* Se analiza el chip una sola vez: qué patas son de señal, cuáles son
   salidas y en qué orden se dibujan. La alimentación no se dibuja (en
   la placa va a los rieles; en el esquemático es implícita). */
const TTL_CACHE = new Map();

export function ttlSignals(type) {
  if (TTL_CACHE.has(type)) return TTL_CACHE.get(type);
  const def = LAB_CHIPS[type];
  if (!def) { TTL_CACHE.set(type, null); return null; }

  const sig = [];
  for (let n = 1; n <= def.pins; n++) {
    if (n === def.vcc || n === def.gnd) continue;
    sig.push(n);
  }

  /* Las salidas se descubren ejecutando el chip con todo a 1, igual que
     hace el motor de la placa: así no hay que mantener otra lista. */
  let outSet = new Set();
  try {
    const v = {};
    for (let p = 1; p <= def.pins; p++) v[p] = 1;
    const st = def.init ? def.init() : null;
    const o = def.outputs ? def.outputs(v, st) : def.eval(v, st, { tick: 0, prev: {} });
    outSet = new Set(Object.keys(o || {}).map(Number));
  } catch (_) { outSet = new Set(); }

  const pins = sig.map(n => ({
    name: (def.pinNames && def.pinNames[n]) || ('P' + n),
    dir: outSet.has(n) ? 'out' : 'in',
    w: 1,
    pin: n
  }));
  const outPins = pins.filter(p => p.dir === 'out').map(p => p.pin);
  const res = { def, pins, outs: outPins };
  TTL_CACHE.set(type, res);
  return res;
}

/* Valores de todas las patas para el chip, a partir de las entradas de
   la caja (en el orden en que las devuelve `ttlSignals`). */
function ttlInputs(sig, ins) {
  const v = {};
  for (let p = 1; p <= sig.def.pins; p++) v[p] = 0;
  if (sig.def.vcc) v[sig.def.vcc] = 1;
  if (sig.def.gnd) v[sig.def.gnd] = 0;
  let k = 0;
  for (const p of sig.pins) {
    if (p.dir === 'in') v[p.pin] = (ins[k++] || 0) & 1;
  }
  return v;
}


/* Índice de palabra de una RAM.
   La dirección cuenta BYTES y cada palabra ocupa `lineSize` bytes, así
   que una dirección que no sea múltiplo de `lineSize` está desalineada y
   no direcciona ninguna palabra. Es lo que hace «Bits por línea»:
   con `lineSize = 2` y 8 bits de datos, las palabras viven
   en las direcciones pares y las impares no hacen nada. */
function ramIndex(c, a) {
  const ls = Math.max(1, Math.min(4, Math.round(Number(c.lineSize) || 1)));
  const dir = Math.max(0, Math.round(Number(a) || 0));
  if (dir % ls !== 0) return -1;
  /* La dirección tiene `addrBits` bits de ancho, así que no puede pasar de
     `2^addrBits − 1`. Sin esta comprobación, una dirección de 9 en una RAM
     de 2 bits escribía en `mem[9]`: nueve huecos vacíos y un byte fuera de
     la memoria de verdad. La pata ya recorta el valor, pero `eval` también
     se llama con valores de la tabla de verdad y del banco de pruebas. */
  const bits = clampBits(c.addrBits == null ? 4 : c.addrBits);
  if (dir > maskOf(bits)) return -1;
  return dir / ls;
}

/* Los parámetros de memoria que comparten la RAM y la RAM de dos
   puertos. `transparente` decide qué enseña la salida EN EL MISMO
   flanco en que se escribe: el valor nuevo (transparente) o el que
   había (lectura antes de escribir). */
const RAM_PARAMS = [
  { key: 'addrBits', label: 'Bits de dirección', type: 'int', min: 1, max: 10, def: 4 },
  { key: 'dataBits', label: 'Bits de datos', type: 'int', min: 1, max: 31, def: 8 },
  { key: 'lineSize', label: 'Bits por línea', type: 'int', min: 1, max: 4, def: 1,
    hint: 'La dirección cuenta bytes y cada palabra ocupa esta cantidad. Una dirección que no sea múltiplo queda desalineada y no lee ni escribe.' },
  { key: 'transparente', label: 'Transparente', type: 'bool', def: true,
    hint: 'Encendido, la salida enseña el valor recién escrito en el mismo flanco. Apagado, enseña el anterior.' }
];

export const LIB_DEFS = {
  /* ======================= CABLEADO ======================= */
  const: {
    key: 'const',
    label: 'Constante',
    cat: 'Cableado',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 },
      { key: 'value', label: 'Valor', type: 'int', min: 0, max: 0xFFFFFFFF, def: 0 }
    ],
    pins: c => [OUT('Y', c.bits)],
    eval: c => [(c.value || 0) & maskOf(c.bits)]
  },

  tunnel: {
    key: 'tunnel',
    label: 'Túnel',
    cat: 'Cableado',
    params: [
      { key: 'name', label: 'Etiqueta', type: 'text', def: 'T1' },
      { key: 'dir', label: 'Sentido', type: 'select', options: ['entrada', 'salida'], def: 'entrada' },
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }
    ],
    /* Una sola pata: el túnel no dibuja cable, une por nombre. El
       sentido sólo decide de qué lado tiene la pata (recibe o emite). */
    pins: c => [c.dir === 'salida' ? OUT('S', c.bits) : IN('E', c.bits)]
  },

  splitter: {
    key: 'splitter',
    label: 'Divisor de bus',
    cat: 'Cableado',
    params: [
      { key: 'fan', label: 'Reparto', type: 'text', def: '1,1,1,1' },
      { key: 'bits', label: 'Bits de cada salida', type: 'text', def: '' },
      { key: 'dir', label: 'Sentido', type: 'select', options: ['salida', 'entrada'], def: 'salida' }
    ],
    /* La pata del bus se llama E y las ramas S0…Sn, en los dos sentidos:
       al invertir el sentido cambian de dirección, no de sitio, así que
       los cables ya tendidos siguen apuntando a la misma pata. */
    pins: c => {
      const groups = splitterGroups(c);
      const bus = splitterWidth(c);
      const merge = c.dir === 'entrada';
      const branch = (g, i) => (merge ? IN('S' + i, g.w) : OUT('S' + i, g.w));
      return [merge ? OUT('E', bus) : IN('E', bus), ...groups.map(branch)];
    },
    eval: (c, ins) => {
      const groups = splitterGroups(c);
      if (c.dir === 'entrada') {
        let bus = 0;
        groups.forEach((g, i) => {
          bus |= ((ins[i] || 0) & maskOf(g.w)) << g.lo;
        });
        return [bus & maskOf(splitterWidth(c))];
      }
      const v = ins[0] || 0;
      return groups.map(g => (v >>> g.lo) & maskOf(g.w));
    }
  },

  extender: {
    key: 'extender',
    label: 'Extensor de bits',
    cat: 'Cableado',
    params: [
      { key: 'inBits', label: 'Bits de entrada', type: 'int', min: 1, max: 31, def: 4 },
      { key: 'outBits', label: 'Bits de salida', type: 'int', min: 2, max: BITS_MAX, def: 8 },
      { key: 'sign', label: 'Con signo', type: 'bool', def: false }
    ],
    pins: c => [IN('E', c.inBits), OUT('S', c.outBits)],
    eval: (c, ins) => [extendValue(ins[0], c.inBits, c.outBits, c.sign)]
  },

  probe: {
    key: 'probe',
    label: 'Sonda',
    cat: 'Cableado',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }],
    pins: c => [IN('E', c.bits)],
    eval: () => []
  },

  clock: {
    key: 'clock',
    label: 'Reloj',
    cat: 'Cableado',
    params: [
      { key: 'hz', label: 'Frecuencia', type: 'int', min: 1, max: 100, def: 1 },
      { key: 'duty', label: 'Ciclo de trabajo', type: 'int', min: 1, max: 99, def: 50 },
      { key: 'phase', label: 'Fase', type: 'int', min: 0, max: 99, def: 0 }
    ],
    pins: () => [OUT('Q', 1)],
    init: () => ({ v: 0 }),
    eval: c => [libState(c).v ? 1 : 0]
  },

  power: {
    key: 'power',
    label: 'VCC',
    cat: 'Cableado',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }],
    pins: c => [OUT('Y', c.bits)],
    eval: c => [maskOf(c.bits)]
  },

  ground: {
    key: 'ground',
    label: 'GND',
    cat: 'Cableado',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }],
    pins: c => [OUT('Y', c.bits)],
    eval: () => [0]
  },

  transistor: {
    key: 'transistor',
    label: 'Transistor',
    cat: 'Cableado',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }],
    pins: c => [IN('G', 1), IN('D', c.bits), OUT('S', c.bits)],
    eval: (c, ins) => [(ins[0] ? ins[1] : 0) || 0]
  },

  transmission: {
    key: 'transmission',
    label: 'Puerta de transmisión',
    cat: 'Cableado',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }],
    pins: c => [IN('G', 1), IN('D', c.bits), OUT('S', c.bits)],
    eval: (c, ins) => [(ins[0] ? ins[1] : 0) || 0]
  },

  donotconnect: {
    key: 'donotconnect',
    label: 'No conectar',
    cat: 'Cableado',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }],
    pins: c => [IN('E', c.bits)],
    eval: () => []
  },

  pullresistor: {
    key: 'pullresistor',
    label: 'Resistencia de pull',
    cat: 'Cableado',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 },
      { key: 'pull', label: 'Tirar a', type: 'select', options: ['1', '0'], def: '1' }
    ],
    pins: c => [IN('E', c.bits), OUT('S', c.bits)],
    /* La resistencia sólo actúa cuando la entrada está AL AIRE. Si algo
       la sujeta a 0, no la sube: ésa es la diferencia entre una entrada
       flotante y un cero de verdad, y es lo que hace que una resistencia
       de pull-up sirva para algo. El motor dice qué patas no tienen red
       (o tienen red sin dueño) en `ins.float`. */
    eval: (c, ins) => {
      const alAire = ins.float ? !!ins.float[0] : !ins[0];
      if (alAire) return [c.pull === '0' ? 0 : maskOf(c.bits)];
      return [(ins[0] || 0) & maskOf(c.bits)];
    }
  },

  /* POR · Power-On Reset. Da 1 durante el primer paso y se apaga solo:
     es lo que deja un contador a cero al encender, sin pulsar nada. No
     tiene pata de reloj —avanza con cada paso del simulador—, y
     «Reiniciar» lo vuelve a encender. */
  por: {
    key: 'por',
    label: 'POR Reset',
    cat: 'Cableado',
    params: [],
    pins: () => [OUT('Q', 1)],
    init: () => ({ v: 1 }),
    eval: c => [libState(c).v ? 1 : 0],
    next: c => {
      const st = libState(c);
      if (!st.v) return false;
      st.v = 0;
      return true;
    }
  },

  /* ======================= COMPUERTAS ======================= */
  buf: {
    key: 'buf',
    label: 'Buffer',
    cat: 'Compuertas',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }],
    pins: c => [IN('E', c.bits), OUT('S', c.bits)],
    eval: (c, ins) => [ins[0] || 0]
  },

  controlled: {
    key: 'controlled',
    label: 'Buffer controlado',
    cat: 'Compuertas',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 },
      { key: 'invert', label: 'Activo a 0', type: 'bool', def: false }
    ],
    pins: c => [IN('E', c.bits), IN('EN', 1), OUT('S', c.bits)],
    eval: (c, ins) => {
      const en = c.invert ? !ins[1] : !!ins[1];
      return [en ? (ins[0] || 0) : 0];
    }
  },

  evenparity: {
    key: 'evenparity',
    label: 'Paridad par',
    cat: 'Compuertas',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 },
      { key: 'nIns', label: 'Entradas', type: 'int', min: 2, max: 16, def: 2 }
    ],
    pins: c => [...pinsOfWidth('E', c.nIns, c.bits), OUT('S', c.bits)],
    eval: (c, ins) => {
      let v = 0;
      for (const x of ins) v ^= x || 0;
      return [~v & maskOf(c.bits)];
    }
  },

  oddparity: {
    key: 'oddparity',
    label: 'Paridad impar',
    cat: 'Compuertas',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 },
      { key: 'nIns', label: 'Entradas', type: 'int', min: 2, max: 16, def: 2 }
    ],
    pins: c => [...pinsOfWidth('E', c.nIns, c.bits), OUT('S', c.bits)],
    eval: (c, ins) => {
      let v = 0;
      for (const x of ins) v ^= x || 0;
      return [v & maskOf(c.bits)];
    }
  },

  /* ======================= PLEXORES ======================= */
  mux: {
    key: 'mux',
    label: 'Multiplexor',
    cat: 'Plexores',
    params: [
      { key: 'bits', label: 'Bits de datos', type: 'int', min: 1, max: BITS_MAX, def: 1 },
      { key: 'selBits', label: 'Bits de selección', type: 'int', min: 1, max: 4, def: 1 }
    ],
    pins: c => [...pinsOfWidth('E', 2 ** c.selBits, c.bits), IN('SEL', c.selBits), OUT('S', c.bits)],
    eval: (c, ins) => {
      const sel = ins[2 ** c.selBits] || 0;
      return [ins[sel] || 0];
    }
  },

  dmux: {
    key: 'dmux',
    label: 'Demultiplexor',
    cat: 'Plexores',
    params: [
      { key: 'bits', label: 'Bits de datos', type: 'int', min: 1, max: BITS_MAX, def: 1 },
      { key: 'selBits', label: 'Bits de selección', type: 'int', min: 1, max: 4, def: 1 }
    ],
    pins: c => [IN('E', c.bits), IN('SEL', c.selBits), ...Array.from({ length: 2 ** c.selBits }, (_, i) => OUT('S' + i, c.bits))],
    eval: (c, ins) => {
      const sel = ins[1] || 0;
      return Array.from({ length: 2 ** c.selBits }, (_, i) => (i === sel ? (ins[0] || 0) : 0));
    }
  },

  decoder: {
    key: 'decoder',
    label: 'Decodificador',
    cat: 'Plexores',
    params: [
      { key: 'selBits', label: 'Bits de selección', type: 'int', min: 1, max: 5, def: 2 },
      { key: 'enable', label: 'Con enable', type: 'bool', def: true }
    ],
    pins: c => [
      IN('SEL', c.selBits),
      ...(c.enable ? [IN('EN', 1)] : []),
      ...Array.from({ length: 2 ** c.selBits }, (_, i) => OUT('S' + i, 1))
    ],
    eval: (c, ins) => {
      const sel = ins[0] || 0;
      const en = c.enable ? ins[1] : 1;
      return Array.from({ length: 2 ** c.selBits }, (_, i) => (en && i === sel ? 1 : 0));
    }
  },

  prioenc: {
    key: 'prioenc',
    label: 'Codificador de prioridad',
    cat: 'Plexores',
    params: [
      { key: 'selBits', label: 'Bits de salida', type: 'int', min: 1, max: 4, def: 2 },
      { key: 'enable', label: 'Con enable', type: 'bool', def: true }
    ],
    pins: c => [
      ...Array.from({ length: 2 ** c.selBits }, (_, i) => IN('E' + i, 1)),
      ...(c.enable ? [IN('EN', 1)] : []),
      OUT('SEL', c.selBits), OUT('GS', 1)
    ],
    eval: (c, ins) => {
      const n = 2 ** c.selBits;
      const en = c.enable ? ins[n] : 1;
      if (!en) return [0, 0];
      for (let i = n - 1; i >= 0; i--) if (ins[i]) return [i, 1];
      return [0, 0];
    }
  },

  bitsel: {
    key: 'bitsel',
    label: 'Selector de bit',
    cat: 'Plexores',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 2, max: BITS_MAX, def: 8 },
      { key: 'selBits', label: 'Bits de selección', type: 'int', min: 1, max: 5, def: 3 }
    ],
    pins: c => [IN('E', c.bits), IN('SEL', c.selBits), OUT('S', 1)],
    eval: (c, ins) => [(ins[0] >>> Math.min(31, ins[1] || 0)) & 1]
  },

  bitadder: {
    key: 'bitadder',
    label: 'Contador de unos',
    cat: 'Plexores',
    params: [{ key: 'nIns', label: 'Entradas', type: 'int', min: 2, max: 16, def: 4 }],
    pins: c => {
      const w = bitCountFor(c.nIns);
      return [...pinsOfWidth('E', c.nIns, 1), OUT('S', w)];
    },
    eval: (c, ins) => [ins.reduce((a, b) => a + (b ? 1 : 0), 0)]
  },

  /* ======================= ARITMÉTICA ======================= */
  adder: {
    key: 'adder',
    label: 'Sumador',
    cat: 'Aritmética',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 31, def: 8 }],
    pins: c => [IN('A', c.bits), IN('B', c.bits), IN('Ci', 1), OUT('S', c.bits), OUT('Co', 1)],
    eval: (c, ins) => {
      const m = maskOf(c.bits);
      const t = (ins[0] || 0) + (ins[1] || 0) + (ins[2] ? 1 : 0);
      return [t & m, t > m ? 1 : 0];
    }
  },

  subtractor: {
    key: 'subtractor',
    label: 'Restador',
    cat: 'Aritmética',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 31, def: 8 }],
    pins: c => [IN('A', c.bits), IN('B', c.bits), IN('Bi', 1), OUT('S', c.bits), OUT('Bo', 1)],
    eval: (c, ins) => {
      const m = maskOf(c.bits);
      const t = (ins[0] || 0) - (ins[1] || 0) - (ins[2] ? 1 : 0);
      return [t & m, t < 0 ? 1 : 0];
    }
  },

  multiplier: {
    key: 'multiplier',
    label: 'Multiplicador',
    cat: 'Aritmética',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 16, def: 4 }],
    pins: c => [IN('A', c.bits), IN('B', c.bits), OUT('S', c.bits * 2)],
    eval: (c, ins) => [((ins[0] || 0) * (ins[1] || 0)) & maskOf(c.bits * 2)]
  },

  divider: {
    key: 'divider',
    label: 'Divisor aritmético',
    cat: 'Aritmética',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 16, def: 4 }],
    pins: c => [IN('A', c.bits), IN('B', c.bits), OUT('Q', c.bits), OUT('R', c.bits)],
    eval: (c, ins) => {
      const a = ins[0] || 0;
      const b = ins[1] || 0;
      if (!b) return [0, 0];
      return [Math.floor(a / b) & maskOf(c.bits), a % b];
    }
  },

  comparator: {
    key: 'comparator',
    label: 'Comparador',
    cat: 'Aritmética',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: 31, def: 4 },
      { key: 'signed', label: 'Con signo', type: 'bool', def: false }
    ],
    pins: c => [IN('A', c.bits), IN('B', c.bits), OUT('>', 1), OUT('=', 1), OUT('<', 1)],
    eval: (c, ins) => {
      const a = c.signed ? toSigned(ins[0] || 0, c.bits) : (ins[0] || 0);
      const b = c.signed ? toSigned(ins[1] || 0, c.bits) : (ins[1] || 0);
      return [a > b ? 1 : 0, a === b ? 1 : 0, a < b ? 1 : 0];
    }
  },

  negator: {
    key: 'negator',
    label: 'Negador',
    cat: 'Aritmética',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 31, def: 8 }],
    pins: c => [IN('A', c.bits), OUT('S', c.bits)],
    eval: (c, ins) => [(-(ins[0] || 0)) & maskOf(c.bits)]
  },

  shifter: {
    key: 'shifter',
    label: 'Desplazador',
    cat: 'Aritmética',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: 31, def: 8 },
      /* Los cinco modos del shifter: los tres del desplazamiento
         y los dos de rotación (lo que entra por un lado sale por el otro). */
      { key: 'dir', label: 'Dirección', type: 'select', options: ['izquierda', 'derecha', 'aritmética', 'rotar izquierda', 'rotar derecha'], def: 'izquierda' }
    ],
    pins: c => [IN('A', c.bits), IN('D', c.bits), OUT('S', c.bits)],
    eval: (c, ins) => {
      const a = ins[0] || 0;
      const n = Math.min(31, ins[1] || 0);
      const m = maskOf(c.bits);
      /* Rotar da vueltas: se acota la distancia al ancho del bus para no
         desplazar 32 veces (en JavaScript eso es «shift 0» y mentiría). */
      const r = ((n % c.bits) + c.bits) % c.bits;
      if (c.dir === 'rotar derecha') return [((a >>> r) | (a << (c.bits - r))) & m];
      if (c.dir === 'rotar izquierda') return [((a << r) | (a >>> (c.bits - r))) & m];
      if (c.dir === 'derecha') return [(a >>> n) & m];
      if (c.dir === 'aritmética') return [(toSigned(a, c.bits) >> n) & m];
      return [(a << n) & m];
    }
  },

  minmax: {
    key: 'minmax',
    label: 'Mínimo / máximo',
    cat: 'Aritmética',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: 31, def: 8 },
      { key: 'mode', label: 'Modo', type: 'select', options: ['mínimo', 'máximo'], def: 'mínimo' },
      { key: 'signed', label: 'Con signo', type: 'bool', def: false }
    ],
    pins: c => [IN('A', c.bits), IN('B', c.bits), OUT('S', c.bits)],
    eval: (c, ins) => {
      const a = c.signed ? toSigned(ins[0] || 0, c.bits) : (ins[0] || 0);
      const b = c.signed ? toSigned(ins[1] || 0, c.bits) : (ins[1] || 0);
      const pick = c.mode === 'máximo' ? Math.max(a, b) : Math.min(a, b);
      return [pick & maskOf(c.bits)];
    }
  },

  absolute: {
    key: 'absolute',
    label: 'Valor absoluto',
    cat: 'Aritmética',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 2, max: 31, def: 8 }],
    pins: c => [IN('A', c.bits), OUT('S', c.bits)],
    eval: (c, ins) => [Math.abs(toSigned(ins[0] || 0, c.bits)) & maskOf(c.bits)]
  },

  exponent: {
    key: 'exponent',
    label: 'Exponente',
    cat: 'Aritmética',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 16, def: 4 }],
    pins: c => [IN('A', c.bits), IN('B', c.bits), OUT('S', c.bits)],
    eval: (c, ins) => {
      const a = ins[0] || 0;
      const b = Math.min(31, ins[1] || 0);
      let r = 1;
      for (let i = 0; i < b; i++) r = (r * a) & maskOf(c.bits);
      return [r];
    }
  },

  sqrt: {
    key: 'sqrt',
    label: 'Raíz cuadrada',
    cat: 'Aritmética',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 2, max: 31, def: 8 }],
    pins: c => [IN('A', c.bits), OUT('S', c.bits)],
    eval: (c, ins) => [Math.floor(Math.sqrt(ins[0] || 0)) & maskOf(c.bits)]
  },

  bitfinder: {
    key: 'bitfinder',
    label: 'Buscador de bit',
    cat: 'Aritmética',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: 31, def: 8 },
      { key: 'mode', label: 'Busca', type: 'select', options: ['el más bajo', 'el más alto'], def: 'el más bajo' }
    ],
    pins: c => {
      const w = bitCountFor(c.bits);
      return [IN('A', c.bits), OUT('IDX', w), OUT('V', 1)];
    },
    eval: (c, ins) => {
      const a = ins[0] || 0;
      if (!a) return [0, 0];
      let idx = 0;
      if (c.mode === 'el más alto') {
        for (let i = c.bits - 1; i >= 0; i--) if ((a >>> i) & 1) { idx = i; break; }
      } else {
        for (let i = 0; i < c.bits; i++) if ((a >>> i) & 1) { idx = i; break; }
      }
      return [idx, 1];
    }
  },

  /* ======================= MEMORIA ======================= */
  dff: {
    key: 'dff',
    label: 'Biestable D',
    cat: 'Memoria',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }, TRIGGER_PARAM ],
    pins: c => [IN('D', c.bits), IN('CLK', 1), IN('R', 1), OUT('Q', c.bits), OUT('Qn', c.bits)],
    init: () => ({ q: 0 }),
    eval: c => {
      const q = libState(c).q || 0;
      return [q, ~q & maskOf(c.bits)];
    },
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.q = 0; return true; }
      st.q = (inputByName(c, ins, 'D') || 0) & maskOf(c.bits);
      return true;
    }
  },

  jkff: {
    key: 'jkff',
    label: 'Biestable JK',
    cat: 'Memoria',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }, TRIGGER_PARAM ],
    pins: c => [IN('J', c.bits), IN('K', c.bits), IN('CLK', 1), IN('R', 1), OUT('Q', c.bits), OUT('Qn', c.bits)],
    init: () => ({ q: 0 }),
    eval: c => {
      const q = libState(c).q || 0;
      return [q, ~q & maskOf(c.bits)];
    },
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.q = 0; return true; }
      const j = inputByName(c, ins, 'J') || 0;
      const k = inputByName(c, ins, 'K') || 0;
      const m = maskOf(c.bits);
      const q = st.q || 0;
      /* J=K=1 conmuta; el resto, la tabla clásica del JK. */
      st.q = ((~k & (q | j)) | (j & k & ~q)) & m;
      return true;
    }
  },

  tff: {
    key: 'tff',
    label: 'Biestable T',
    cat: 'Memoria',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }, TRIGGER_PARAM ],
    pins: c => [IN('T', c.bits), IN('CLK', 1), IN('R', 1), OUT('Q', c.bits), OUT('Qn', c.bits)],
    init: () => ({ q: 0 }),
    eval: c => {
      const q = libState(c).q || 0;
      return [q, ~q & maskOf(c.bits)];
    },
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.q = 0; return true; }
      st.q = ((st.q || 0) ^ (inputByName(c, ins, 'T') || 0)) & maskOf(c.bits);
      return true;
    }
  },

  srff: {
    key: 'srff',
    label: 'Biestable SR',
    cat: 'Memoria',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: BITS_MAX, def: 1 }, TRIGGER_PARAM ],
    pins: c => [IN('S', c.bits), IN('R', c.bits), IN('CLK', 1), OUT('Q', c.bits), OUT('Qn', c.bits)],
    init: () => ({ q: 0 }),
    eval: c => {
      const q = libState(c).q || 0;
      return [q, ~q & maskOf(c.bits)];
    },
    next: (c, ins) => {
      const st = libState(c);
      const s = inputByName(c, ins, 'S') || 0;
      const r = inputByName(c, ins, 'R') || 0;
      st.q = ((st.q || 0) & ~r) | (s & maskOf(c.bits));
      return true;
    }
  },

  register: {
    key: 'register',
    label: 'Registro',
    cat: 'Memoria',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 31, def: 8 }, TRIGGER_PARAM ],
    pins: c => [IN('D', c.bits), IN('EN', 1), IN('CLK', 1), IN('R', 1), OUT('Q', c.bits)],
    init: () => ({ q: 0 }),
    eval: c => [libState(c).q || 0],
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.q = 0; return true; }
      if (inputByName(c, ins, 'EN')) st.q = (inputByName(c, ins, 'D') || 0) & maskOf(c.bits);
      return true;
    }
  },

  counter: {
    key: 'counter',
    label: 'Contador',
    cat: 'Memoria',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: 16, def: 4 },
      { key: 'dir', label: 'Cuenta', type: 'select', options: ['arriba', 'abajo'], def: 'arriba' },
      { key: 'max', label: 'Valor máximo', type: 'int', min: -1, max: 65535, def: -1 },
      { key: 'action', label: 'Al llegar', type: 'select', options: ['envolver', 'parar', 'seguir', 'cargar'], def: 'envolver' },
      TRIGGER_PARAM
    ],
    pins: c => [IN('CLK', 1), IN('R', 1), IN('EN', 1), IN('LD', 1), IN('D', c.bits), OUT('Q', c.bits), OUT('C', 1)],
    init: () => ({ q: 0 }),
    eval: c => {
      const q = libState(c).q || 0;
      const top = counterMax(c);
      const carry = c.dir === 'abajo' ? (q === 0 ? 1 : 0) : (q === top ? 1 : 0);
      return [q, carry];
    },
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.q = 0; return true; }
      if (inputByName(c, ins, 'LD')) { st.q = (inputByName(c, ins, 'D') || 0) & maskOf(c.bits); return true; }
      if (!inputByName(c, ins, 'EN')) return false;

      const m = maskOf(c.bits);
      const top = counterMax(c);
      const act = c.action || 'envolver';
      const load = () => (inputByName(c, ins, 'D') || 0) & m;
      let q = st.q || 0;

      if (c.dir === 'abajo') {
        if (q === 0) {
          if (act === 'parar') q = 0;
          else if (act === 'cargar') q = load();
          else if (act === 'seguir') q = (q - 1) & m;
          else q = top;
        } else q = (q - 1) & m;
      } else if (q >= top) {
        if (act === 'parar') q = top;
        else if (act === 'cargar') q = load();
        else if (act === 'seguir') q = (q + 1) & m;
        else q = 0;
      } else q = (q + 1) & m;

      st.q = q;
      return true;
    }
  },

  shiftreg: {
    key: 'shiftreg',
    label: 'Registro de desplazamiento',
    cat: 'Memoria',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: 31, def: 4 },
      { key: 'dir', label: 'Desplaza', type: 'select', options: ['izquierda', 'derecha'], def: 'izquierda' },
      TRIGGER_PARAM
    ],
    pins: c => [IN('D', 1), IN('CLK', 1), IN('R', 1), IN('EN', 1), OUT('Q', c.bits)],
    init: () => ({ q: 0 }),
    eval: c => [libState(c).q || 0],
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.q = 0; return true; }
      if (!inputByName(c, ins, 'EN')) return false;
      const m = maskOf(c.bits);
      const d = inputByName(c, ins, 'D') & 1;
      st.q = c.dir === 'derecha'
        ? ((st.q || 0) >>> 1) | (d << (c.bits - 1))
        : (((st.q || 0) << 1) | d) & m;
      return true;
    }
  },

  ram: {
    key: 'ram',
    label: 'RAM',
    cat: 'Memoria',
    params: RAM_PARAMS,
    pins: c => [IN('A', c.addrBits), IN('D', c.dataBits), IN('WE', 1), IN('CLK', 1), OUT('Q', c.dataBits)],
    init: () => ({ mem: [] }),
    eval: (c, ins) => {
      const st = libState(c);
      const idx = ramIndex(c, ins[0] || 0);
      const cur = idx < 0 ? 0 : (st.mem[idx] || 0);
      /* Lectura antes de escribir: mientras WE está activo se enseña lo
         que había antes del flanco, no lo que se acaba de meter. */
      if (c.transparente === false && st.holdSet && st.holdAt === idx &&
          inputByName(c, ins, 'WE')) {
        return [st.hold];
      }
      return [cur];
    },
    next: (c, ins) => {
      const st = libState(c);
      if (!inputByName(c, ins, 'WE')) return false;
      const idx = ramIndex(c, ins[0] || 0);
      if (idx < 0) return false;
      st.hold = st.mem[idx] || 0;
      st.holdAt = idx;
      st.holdSet = true;
      st.mem[idx] = (inputByName(c, ins, 'D') || 0) & maskOf(c.dataBits);
      return true;
    }
  },

  /* RAM de dos puertos: dos direcciones y dos datos independientes sobre
     la misma memoria, como una RAM de dos puertos. Cada puerto escribe
     en su flanco; las dos lecturas son combinacionales. */
  dualram: {
    key: 'dualram',
    label: 'RAM de dos puertos',
    cat: 'Memoria',
    params: RAM_PARAMS,
    pins: c => [
      IN('A1', c.addrBits), IN('D1', c.dataBits), IN('WE1', 1), IN('CLK1', 1),
      IN('A2', c.addrBits), IN('D2', c.dataBits), IN('WE2', 1), IN('CLK2', 1),
      OUT('Q1', c.dataBits), OUT('Q2', c.dataBits)
    ],
    init: () => ({ mem: [] }),
    eval: (c, ins) => {
      const st = libState(c);
      const i1 = ramIndex(c, inputByName(c, ins, 'A1'));
      const i2 = ramIndex(c, inputByName(c, ins, 'A2'));
      const leer = (idx, puerto) => {
        const cur = idx < 0 ? 0 : (st.mem[idx] || 0);
        if (c.transparente === false && st['holdSet' + puerto] && st['holdAt' + puerto] === idx &&
            inputByName(c, ins, 'WE' + puerto)) {
          return st['hold' + puerto];
        }
        return cur;
      };
      return [leer(i1, 1), leer(i2, 2)];
    },
    next: (c, ins) => {
      const st = libState(c);
      const m = maskOf(c.dataBits);
      let wrote = false;
      for (const p of [1, 2]) {
        if (!inputByName(c, ins, 'WE' + p)) continue;
        const idx = ramIndex(c, inputByName(c, ins, 'A' + p));
        if (idx < 0) continue;
        st['hold' + p] = st.mem[idx] || 0;
        st['holdAt' + p] = idx;
        st['holdSet' + p] = true;
        st.mem[idx] = (inputByName(c, ins, 'D' + p) || 0) & m;
        wrote = true;
      }
      return wrote;
    }
  },

  /* EEPROM: RAM no volátil. Escribe en el flanco de CLK cuando WE y CE
     están activos; la lectura es combinacional. La memoria SOBREVIVE al
     botón «Reiniciar» porque `resetLibState` la respeta (`nonVolatile`).
     Es la pieza que se programa con un grabador de EEPROM y que
     breadwire no tenía: es el mismo molde de la RAM con un CE y la
     memoria persistente. */
  eeprom: {
    key: 'eeprom',
    label: 'EEPROM',
    cat: 'Memoria',
    nonVolatile: true,
    params: RAM_PARAMS,
    pins: c => [IN('A', c.addrBits), IN('D', c.dataBits), IN('WE', 1), IN('CE', 1), IN('CLK', 1), OUT('Q', c.dataBits)],
    init: () => ({ mem: [] }),
    eval: (c, ins) => {
      const st = libState(c);
      const idx = ramIndex(c, ins[0] || 0);
      const cur = idx < 0 ? 0 : (st.mem[idx] || 0);
      /* Lectura antes de escribir: mientras WE y CE están activos se
         enseña lo que había antes del flanco, no lo recién metido. */
      if (c.transparente === false && st.holdSet && st.holdAt === idx &&
          inputByName(c, ins, 'WE') && inputByName(c, ins, 'CE')) {
        return [st.hold];
      }
      return [cur];
    },
    next: (c, ins) => {
      const st = libState(c);
      if (!inputByName(c, ins, 'WE') || !inputByName(c, ins, 'CE')) return false;
      const idx = ramIndex(c, ins[0] || 0);
      if (idx < 0) return false;
      st.hold = st.mem[idx] || 0;
      st.holdAt = idx;
      st.holdSet = true;
      st.mem[idx] = (inputByName(c, ins, 'D') || 0) & maskOf(c.dataBits);
      return true;
    }
  },

  rom: {
    key: 'rom',
    label: 'ROM',
    cat: 'Memoria',
    params: [
      { key: 'addrBits', label: 'Bits de dirección', type: 'int', min: 1, max: 10, def: 4 },
      { key: 'dataBits', label: 'Bits de datos', type: 'int', min: 1, max: 31, def: 8 },
      { key: 'rom', label: 'Contenido (hex)', type: 'rom', def: '' }
    ],
    pins: c => [IN('A', c.addrBits), OUT('Q', c.dataBits)],
    init: () => ({ mem: [], src: null }),
    eval: (c, ins) => {
      const st = libState(c);
      if (st.src !== (c.rom || '')) {
        st.mem = parseRomText(c.rom, c.dataBits);
        st.src = c.rom || '';
      }
      return [st.mem[ins[0] || 0] || 0];
    }
  },

  random: {
    key: 'random',
    label: 'Generador aleatorio',
    cat: 'Memoria',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 2, max: 31, def: 8 },
      { key: 'seed', label: 'Semilla', type: 'int', min: 1, max: 0x7FFFFFFF, def: 1 }
    ],
    pins: c => [IN('CLK', 1), IN('R', 1), IN('EN', 1), OUT('Q', c.bits)],
    init: c => ({ q: (c.seed || 1) & maskOf(c.bits) }),
    eval: c => [libState(c).q || 0],
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.q = c.seed & maskOf(c.bits); return true; }
      if (!inputByName(c, ins, 'EN')) return false;
      let x = st.q || 1;
      x ^= (x << 13) & 0xFFFFFFFF;
      x ^= x >>> 17;
      x ^= (x << 5) & 0xFFFFFFFF;
      st.q = (x >>> 0) & maskOf(c.bits);
      return true;
    }
  },

  /* ======================= SUBCIRCUITOS ======================= */
  /* La definición real vive en el componente (`comp.pins` y `comp.sub`):
     un subcircuito tiene las patas de SU interfaz, no una lista fija. */
  sub: {
    key: 'sub',
    label: 'Subcircuito',
    cat: 'Subcircuitos',
    params: [],
    pins: c => c.pins || [],
    init: () => ({})
  },

  /* ======================= ENTRADA / SALIDA ======================= */
  button: {
    key: 'button',
    label: 'Botón',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 8, def: 1 }],
    pins: c => [OUT('Q', c.bits)],
    init: () => ({ v: 0 }),
    eval: c => [libState(c).v || 0]
  },

  dipswitch: {
    key: 'dipswitch',
    label: 'Interruptor DIP',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 8, def: 8 }],
    pins: c => [OUT('Q', c.bits)],
    init: c => ({ v: 0 }),
    eval: c => [(libState(c).v || 0) & maskOf(c.bits)]
  },

  led: {
    key: 'led',
    label: 'LED',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 8, def: 1 }],
    pins: c => [IN('E', c.bits)],
    eval: () => []
  },

  ledbar: {
    key: 'ledbar',
    label: 'Barra de LED',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 16, def: 8 }],
    pins: c => [IN('E', c.bits)],
    eval: () => []
  },

  sevenseg: {
    key: 'sevenseg',
    label: '7 segmentos',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 8, def: 4 }],
    pins: c => [IN('E', c.bits)],
    eval: () => []
  },

  hexdigit: {
    key: 'hexdigit',
    label: 'Dígito hexadecimal',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 8, def: 4 }],
    pins: c => [IN('E', c.bits)],
    eval: () => []
  },

  /* El visualizador que se monta en la placa, con sus ocho patas (a…g y
     el punto) y el dibujo de un display de verdad. Es la pieza que hacía
     falta para que un 7447 con su display montado en el 2D llegue al
     esquemático sin perder los segmentos: cada pata es una entrada y el
     display sólo escucha. */
  segdisp: {
    key: 'segdisp',
    label: 'Display 7 segmentos',
    cat: 'Entrada/Salida',
    params: [{ key: 'activeLow', label: 'Activo a 0', type: 'bool', def: true }],
    pins: () => [...SEG_LETTERS.map(n => IN(n, 1)), IN('dp', 1)],
    eval: () => []
  },

  rgbled: {
    key: 'rgbled',
    label: 'LED RGB',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits por color', type: 'int', min: 1, max: 8, def: 1 }],
    pins: c => [IN('R', c.bits), IN('G', c.bits), IN('B', c.bits)],
    eval: () => []
  },

  /* ============ ENTRADA / SALIDA COMPLETA ============ */
  joystick: {
    key: 'joystick',
    label: 'Joystick',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits por eje', type: 'int', min: 1, max: 8, def: 4 }],
    pins: c => [OUT('X', c.bits), OUT('Y', c.bits), OUT('BTN', 1)],
    init: () => ({ x: 0, y: 0, btn: 0 }),
    eval: c => {
      const st = libState(c);
      const m = maskOf(c.bits);
      return [(st.x || 0) & m, (st.y || 0) & m, st.btn ? 1 : 0];
    }
  },

  slider: {
    key: 'slider',
    label: 'Deslizador',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 16, def: 8 }],
    pins: c => [OUT('Q', c.bits)],
    init: () => ({ v: 0 }),
    eval: c => [(libState(c).v || 0) & maskOf(c.bits)]
  },

  switch2: {
    key: 'switch2',
    label: 'Conmutador de dos vías',
    cat: 'Entrada/Salida',
    params: [],
    pins: () => [OUT('Q', 1)],
    init: () => ({ v: 0 }),
    eval: c => [libState(c).v ? 1 : 0]
  },

  twopinled: {
    key: 'twopinled',
    label: 'LED de dos patas',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 8, def: 1 }],
    pins: c => [IN('A', c.bits), IN('K', c.bits)],
    eval: () => []
  },

  buzzer: {
    key: 'buzzer',
    label: 'Zumbador',
    cat: 'Entrada/Salida',
    params: [{ key: 'hz', label: 'Tono (Hz)', type: 'int', min: 20, max: 20000, def: 440 }],
    pins: () => [IN('E', 1)],
    eval: () => []
  },

  /* El osciloscopio no calcula nada: MIDE. Su estado es la traza —una
     lista de muestras por canal— que rellena la aplicación en cada
     flanco de reloj y que el dibujo del plano pinta como una onda. Sin
     estado propio sería una caja con cuatro patas, que es lo que era. */
  oscilloscope: {
    key: 'oscilloscope',
    label: 'Osciloscopio digital',
    cat: 'Entrada/Salida',
    params: [
      { key: 'nIns', label: 'Canales', type: 'int', min: 1, max: 8, def: 4 },
      { key: 'bits', label: 'Bits por canal', type: 'int', min: 1, max: 16, def: 8 }
    ],
    pins: c => pinsOfWidth('E', c.nIns, c.bits),
    init: () => ({ tr: [] }),
    eval: () => []
  },

  matrix: {
    key: 'matrix',
    label: 'Matriz de puntos',
    cat: 'Entrada/Salida',
    params: [
      { key: 'cols', label: 'Columnas', type: 'int', min: 1, max: 64, def: 8 },
      { key: 'rows', label: 'Filas', type: 'int', min: 1, max: 64, def: 8 },
      { key: 'bits', label: 'Bits por punto', type: 'int', min: 1, max: 8, def: 1 }
    ],
    pins: c => [
      IN('D', Math.min(32, c.cols * c.bits)),
      IN('ROW', clampBits(Math.max(1, Math.ceil(Math.log2(c.rows + 1))))),
      IN('CLK', 1), IN('R', 1)
    ],
    init: () => ({ pix: {}, row: 0 }),
    eval: () => [],
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.pix = {}; st.row = 0; return true; }
      const row = inputByName(c, ins, 'ROW') % c.rows;
      const d = inputByName(c, ins, 'D');
      const per = c.bits;
      for (let col = 0; col < c.cols; col++) {
        const v = (d >>> (col * per)) & maskOf(per);
        st.pix[row + ':' + col] = v;
      }
      return true;
    }
  },

  keyboard: {
    key: 'keyboard',
    label: 'Teclado',
    cat: 'Entrada/Salida',
    params: [
      { key: 'text', label: 'Texto', type: 'text', def: 'Hola' },
      { key: 'bits', label: 'Bits de dato', type: 'int', min: 4, max: 16, def: 8 }
    ],
    pins: c => [IN('CLK', 1), IN('R', 1), OUT('D', c.bits), OUT('AVL', 1)],
    init: c => ({ i: 0, data: Array.from(String(c.text == null ? 'Hola' : c.text)).map(ch => ch.codePointAt(0)) }),
    eval: c => {
      const st = libState(c);
      const data = st.data || [];
      const ch = st.i < data.length ? data[st.i] : 0;
      return [ch & maskOf(c.bits), st.i < data.length ? 1 : 0];
    },
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.i = 0; return true; }
      const data = st.data || [];
      if (st.i < data.length) { st.i++; return true; }
      return false;
    }
  },

  keypad: {
    key: 'keypad',
    label: 'Teclado matricial',
    cat: 'Entrada/Salida',
    params: [
      { key: 'text', label: 'Secuencia', type: 'text', def: '1234' },
      { key: 'cols', label: 'Columnas', type: 'int', min: 1, max: 8, def: 3 },
      { key: 'rows', label: 'Filas', type: 'int', min: 1, max: 8, def: 4 }
    ],
    pins: c => [...pinsOfWidth('F', c.rows, 1), ...Array.from({ length: c.cols }, (_, i) => OUT('C' + i, 4)), OUT('AVL', 1)],
    init: c => ({ i: 0, data: String(c.text == null ? '1234' : c.text) }),
    eval: (c, ins) => {
      const st = libState(c);
      const data = st.data || '';
      const ch = st.i < data.length ? data.charCodeAt(st.i) & 15 : 0;
      const outs = [];
      for (let k = 0; k < c.cols; k++) outs.push(k === 0 ? ch : 0);
      outs.push(st.i < data.length ? 1 : 0);
      return outs;
    },
    next: (c, ins) => {
      const st = libState(c);
      if (st.i < (st.data || '').length) { st.i++; return true; }
      return false;
    }
  },

  tty: {
    key: 'tty',
    label: 'TTY',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 4, max: 16, def: 8 }],
    pins: c => [IN('D', c.bits), IN('CLK', 1), IN('R', 1), OUT('Q', c.bits), OUT('RDY', 1)],
    init: () => ({ last: 0, ready: 1, buf: '' }),
    eval: c => {
      const st = libState(c);
      return [st.last & maskOf(c.bits), st.ready ? 1 : 0];
    },
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.buf = ''; st.last = 0; st.ready = 1; return true; }
      const d = inputByName(c, ins, 'D') & maskOf(c.bits);
      if (d !== st.last) {
        st.last = d;
        st.buf = (st.buf || '') + (d >= 32 && d < 127 ? String.fromCharCode(d) : '');
        st.ready = 1;
        return true;
      }
      return false;
    }
  },

  terminal: {
    key: 'terminal',
    label: 'Terminal',
    cat: 'Entrada/Salida',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 4, max: 16, def: 8 },
      { key: 'text', label: 'Entrada', type: 'text', def: '' }
    ],
    pins: c => [IN('D', c.bits), IN('CLK', 1), IN('R', 1), OUT('Q', c.bits), OUT('AVL', 1)],
    init: c => ({ i: 0, data: String(c.text || ''), buf: '' }),
    eval: c => {
      const st = libState(c);
      const ch = st.i < st.data.length ? st.data.charCodeAt(st.i) & maskOf(c.bits) : 0;
      return [ch, st.i < st.data.length ? 1 : 0];
    },
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.i = 0; return true; }
      const d = inputByName(c, ins, 'D') & maskOf(c.bits);
      if (d) st.buf = (st.buf || '') + String.fromCharCode(d);
      if (st.i < st.data.length) { st.i++; return true; }
      return false;
    }
  },

  portio: {
    key: 'portio',
    label: 'Puerto de E/S',
    cat: 'Entrada/Salida',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: 32, def: 8 },
      { key: 'dir', label: 'Sentido', type: 'select', options: ['entrada', 'salida'], def: 'entrada' }
    ],
    pins: c => c.dir === 'salida'
      ? [IN('D', c.bits), OUT('Q', c.bits)]
      : [IN('D', c.bits), OUT('Q', c.bits)],
    eval: (c, ins) => [ins[0] || 0]
  },

  rtc: {
    key: 'rtc',
    label: 'Reloj de tiempo real',
    cat: 'Entrada/Salida',
    params: [],
    pins: () => [IN('CLK', 1), IN('R', 1), OUT('S', 6), OUT('M', 6), OUT('H', 5)],
    init: () => ({ s: 0, m: 0, h: 0 }),
    eval: c => {
      const st = libState(c);
      return [st.s || 0, st.m || 0, st.h || 0];
    },
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.s = st.m = st.h = 0; return true; }
      st.s = ((st.s || 0) + 1) % 60;
      if (st.s === 0) { st.m = ((st.m || 0) + 1) % 60; if (st.m === 0) st.h = ((st.h || 0) + 1) % 24; }
      return true;
    }
  },

  localbus: {
    key: 'localbus',
    label: 'Bus local',
    cat: 'Entrada/Salida',
    params: [{ key: 'bits', label: 'Bits', type: 'int', min: 1, max: 32, def: 8 }],
    pins: c => [IN('D', c.bits), IN('A', 16), IN('WE', 1), OUT('Q', c.bits)],
    eval: (c, ins) => [ins[0] || 0]
  },

  ne555: {
    key: 'ne555',
    label: 'Temporizador 555',
    cat: 'Entrada/Salida',
    params: [
      { key: 'hz', label: 'Frecuencia', type: 'int', min: 1, max: 1000, def: 1 },
      { key: 'mode', label: 'Modo', type: 'select', options: ['astable', 'monoestable'], def: 'astable' }
    ],
    pins: () => [IN('TRIG', 1), IN('THR', 1), IN('RST', 1), OUT('OUT', 1)],
    init: () => ({ q: 0 }),
    eval: c => [libState(c).q ? 1 : 0],
    next: (c, ins) => {
      const st = libState(c);
      if (!inputByName(c, ins, 'RST')) { st.q = 0; return true; }
      if (inputByName(c, ins, 'TRIG')) { st.q = 1; return true; }
      st.q = st.q ? 0 : 1;
      return true;
    }
  },

  programgen: {
    key: 'programgen',
    label: 'Generador programable',
    cat: 'Entrada/Salida',
    params: [
      { key: 'bits', label: 'Bits', type: 'int', min: 1, max: 31, def: 8 },
      { key: 'data', label: 'Datos (hex)', type: 'rom', def: '' }
    ],
    pins: c => [IN('CLK', 1), IN('R', 1), IN('EN', 1), OUT('Q', c.bits)],
    init: c => ({ i: 0, mem: [], src: null }),
    eval: c => {
      const st = libState(c);
      if (st.src !== (c.data || '')) {
        st.mem = parseRomText(c.data, c.bits);
        st.src = c.data || '';
      }
      return [st.mem[st.i % Math.max(1, st.mem.length)] || 0];
    },
    next: (c, ins) => {
      const st = libState(c);
      if (inputByName(c, ins, 'R')) { st.i = 0; return true; }
      if (inputByName(c, ins, 'EN') && st.mem && st.mem.length) { st.i = (st.i + 1) % st.mem.length; return true; }
      return false;
    }
  },

  /* ======================= PLA COMO CAJA ======================= */
  /* La misma PLA 4×8×4 que se monta en la placa, pero dibujable en el
     esquemático. Los términos se escriben de a uno: «1-0=1010» significa
     A=1, B=no importa, C=0 y D cualquiera enciende F0 y F2. */
  pla: {
    key: 'pla',
    label: 'PLA programable',
    cat: 'Plexores',
    params: [
      { key: 'inBits', label: 'Entradas', type: 'int', min: 1, max: 8, def: 4 },
      { key: 'outBits', label: 'Salidas', type: 'int', min: 1, max: 8, def: 4 },
      { key: 'terms', label: 'Términos', type: 'pla', def: '' }
    ],
    pins: c => [...pinsOfWidth('A', c.inBits, 1), ...Array.from({ length: c.outBits }, (_, j) => OUT('F' + j, 1))],
    init: () => ({ src: null, terms: [] }),
    eval: (c, ins) => {
      const st = libState(c);
      if (st.src !== (c.terms || '')) {
        st.terms = parsePlaTerms(c.terms, c.inBits, c.outBits);
        st.src = c.terms || '';
      }
      const out = new Array(c.outBits).fill(0);
      for (const term of st.terms) {
        let hit = true;
        for (let i = 0; i < c.inBits; i++) {
          if (term.p[i] === -1) continue;
          if ((ins[i] || 0) !== term.p[i]) { hit = false; break; }
        }
        if (hit) for (let j = 0; j < c.outBits; j++) if (term.o & (1 << j)) out[j] = 1;
      }
      return out;
    }
  },

  /* ======================= CONVERSIÓN BCD ======================= */
  /* De binario a BCD y de BCD a siete segmentos: las dos piezas que hacen
     falta para enseñar un número en un display sin cablear el
     decodificador a mano. */

  /* Binario → BCD. La función es la del «doble dabble»
     (desplazar y sumar 3 a los dígitos que pasan de 4); aquí se calcula
     dividiendo, que da exactamente la misma tabla y no depende de que el
     usuario cablee los sumadores. Los dígitos salen en D0 = unidades. */
  bintobcd: {
    key: 'bintobcd',
    label: 'Bin→BCD',
    cat: 'Conversión BCD',
    params: [
      { key: 'inBits', label: 'Bits de entrada', type: 'int', min: 1, max: 16, def: 8 }
    ],
    pins: c => [IN('D', c.inBits), OUT('BCD', 4 * bcdDigitsFor(c.inBits))],
    eval: (c, ins) => {
      const digits = bcdDigitsFor(c.inBits);
      const n = (ins[0] || 0) & maskOf(c.inBits);
      let v = 0;
      let x = n;
      for (let k = 0; k < digits; k++) {
        v |= (x % 10) << (4 * k);
        x = Math.floor(x / 10);
      }
      return [v];
    }
  },

  /* BCD → 7 segmentos, como el decodificador 7447:
     activo a 0 por defecto y apaga los códigos que no son dígito. */
  bcd7: {
    key: 'bcd7',
    label: 'BCD→7seg',
    cat: 'Conversión BCD',
    params: [{ key: 'activeLow', label: 'Activo a 0', type: 'bool', def: true }],
    pins: () => [IN('D', 4), ...SEG_LETTERS.map(n => OUT(n, 1))],
    eval: (c, ins) => {
      const d = (ins[0] || 0) & 0xF;
      const segs = d <= 9 ? BCD_SEGMENTS[d] : [0, 0, 0, 0, 0, 0, 0];
      const low = c.activeLow !== false;
      return segs.map(s => (low ? (s ? 0 : 1) : (s ? 1 : 0)));
    }
  },

  /* ======================= INTEGRADOS TTL ======================= */
  /* Un 74LS como caja del esquemático. Se reutiliza el catálogo y el
     pinout de la placa, así que la caja y el DIP son el MISMO chip. */
  ttl: {
    key: 'ttl',
    label: 'Integrado TTL',
    cat: 'TTL',
    params: [{ key: 'chip', label: 'Tipo', type: 'text', def: '7400' }],
    pins: c => {
      const sig = ttlSignals(c.chip);
      return sig ? sig.pins.map(p => ({ name: p.name, dir: p.dir, w: 1, pin: p.pin })) : [];
    },
    init: () => ({}),
    eval: (c, ins) => {
      const sig = ttlSignals(c.chip);
      if (!sig) return [];
      const st = libState(c);
      const v = ttlInputs(sig, ins);
      const out = sig.def.outputs
        ? sig.def.outputs(v, st)
        : sig.def.eval(v, st, { tick: st._tick || 0, prev: st._prev || {} });
      return sig.outs.map(p => (out && out[p] ? 1 : 0));
    },
    next: (c, ins) => {
      const sig = ttlSignals(c.chip);
      if (!sig || !sig.def.update) return false;
      const st = libState(c);
      const v = ttlInputs(sig, ins);
      st._tick = (st._tick || 0) + 1;
      sig.def.update(v, st, { tick: st._tick, prev: st._prev || {} });
      st._prev = v;
      return true;
    }
  },

  /* ======================= COMA FLOTANTE ======================= */
  fpconst: {
    key: 'fpconst',
    label: 'Constante flotante',
    cat: 'Coma flotante',
    params: [{ key: 'value', label: 'Valor', type: 'text', def: '1.0' }],
    pins: () => [OUT('S', 32)],
    eval: c => [floatToBits(Number(c.value) || 0)]
  },

  fpadd: {
    key: 'fpadd',
    label: 'Suma flotante',
    cat: 'Coma flotante',
    params: [],
    pins: () => [IN('A', 32), IN('B', 32), OUT('S', 32)],
    eval: (c, ins) => [floatToBits(bitsToFloat(ins[0]) + bitsToFloat(ins[1]))]
  },

  fpsub: {
    key: 'fpsub',
    label: 'Resta flotante',
    cat: 'Coma flotante',
    params: [],
    pins: () => [IN('A', 32), IN('B', 32), OUT('S', 32)],
    eval: (c, ins) => [floatToBits(bitsToFloat(ins[0]) - bitsToFloat(ins[1]))]
  },

  fpmul: {
    key: 'fpmul',
    label: 'Multiplicación flotante',
    cat: 'Coma flotante',
    params: [],
    pins: () => [IN('A', 32), IN('B', 32), OUT('S', 32)],
    eval: (c, ins) => [floatToBits(bitsToFloat(ins[0]) * bitsToFloat(ins[1]))]
  },

  fpdiv: {
    key: 'fpdiv',
    label: 'División flotante',
    cat: 'Coma flotante',
    params: [],
    pins: () => [IN('A', 32), IN('B', 32), OUT('S', 32)],
    eval: (c, ins) => [floatToBits(bitsToFloat(ins[0]) / bitsToFloat(ins[1]))]
  },

  fpcmp: {
    key: 'fpcmp',
    label: 'Comparador flotante',
    cat: 'Coma flotante',
    params: [],
    pins: () => [IN('A', 32), IN('B', 32), OUT('>', 1), OUT('=', 1), OUT('<', 1)],
    eval: (c, ins) => fpCompare(bitsToFloat(ins[0]), bitsToFloat(ins[1]))
  },

  fpabs: {
    key: 'fpabs',
    label: 'Valor absoluto flotante',
    cat: 'Coma flotante',
    params: [],
    pins: () => [IN('A', 32), OUT('S', 32)],
    eval: (c, ins) => [floatToBits(Math.abs(bitsToFloat(ins[0])))]
  },

  fpneg: {
    key: 'fpneg',
    label: 'Negación flotante',
    cat: 'Coma flotante',
    params: [],
    pins: () => [IN('A', 32), OUT('S', 32)],
    eval: (c, ins) => [floatToBits(-bitsToFloat(ins[0]))]
  },

  fpminmax: {
    key: 'fpminmax',
    label: 'Mín / máx flotante',
    cat: 'Coma flotante',
    params: [{ key: 'mode', label: 'Modo', type: 'select', options: ['mínimo', 'máximo'], def: 'mínimo' }],
    pins: () => [IN('A', 32), IN('B', 32), OUT('S', 32)],
    eval: (c, ins) => {
      const a = bitsToFloat(ins[0]);
      const b = bitsToFloat(ins[1]);
      return [floatToBits(c.mode === 'máximo' ? Math.max(a, b) : Math.min(a, b))];
    }
  },

  fpsqrt: {
    key: 'fpsqrt',
    label: 'Raíz flotante',
    cat: 'Coma flotante',
    params: [],
    pins: () => [IN('A', 32), OUT('S', 32)],
    eval: (c, ins) => [floatToBits(Math.sqrt(bitsToFloat(ins[0])))]
  },

  fpexp: {
    key: 'fpexp',
    label: 'Exponencial flotante',
    cat: 'Coma flotante',
    params: [],
    pins: () => [IN('A', 32), OUT('S', 32)],
    eval: (c, ins) => [floatToBits(Math.exp(bitsToFloat(ins[0])))]
  },

  fplog: {
    key: 'fplog',
    label: 'Logaritmo flotante',
    cat: 'Coma flotante',
    params: [
      { key: 'mode', label: 'Base', type: 'select', options: ['natural', 'base 2', 'base 10'], def: 'natural' }
    ],
    pins: () => [IN('A', 32), OUT('S', 32)],
    eval: (c, ins) => {
      const x = bitsToFloat(ins[0]);
      const v = c.mode === 'base 2' ? Math.log2(x) : c.mode === 'base 10' ? Math.log10(x) : Math.log(x);
      return [floatToBits(v)];
    }
  },

  fptrig: {
    key: 'fptrig',
    label: 'Trigonometría flotante',
    cat: 'Coma flotante',
    params: [
      { key: 'fn', label: 'Función', type: 'select', options: ['sin', 'cos', 'tan', 'asin', 'acos', 'atan'], def: 'sin' }
    ],
    pins: () => [IN('A', 32), OUT('S', 32)],
    eval: (c, ins) => {
      const x = bitsToFloat(ins[0]);
      const f = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan }[c.fn] || Math.sin;
      return [floatToBits(f(x))];
    }
  },

  fpround: {
    key: 'fpround',
    label: 'Redondeo flotante',
    cat: 'Coma flotante',
    params: [{ key: 'mode', label: 'Modo', type: 'select', options: ['al más cercano', 'truncar'], def: 'al más cercano' }],
    pins: () => [IN('A', 32), OUT('S', 32)],
    eval: (c, ins) => {
      const x = bitsToFloat(ins[0]);
      return [floatToBits(c.mode === 'truncar' ? Math.trunc(x) : roundToInt(x))];
    }
  },

  inttofp: {
    key: 'inttofp',
    label: 'Entero a flotante',
    cat: 'Coma flotante',
    params: [
      { key: 'bits', label: 'Bits de entrada', type: 'int', min: 1, max: 31, def: 16 },
      { key: 'signed', label: 'Con signo', type: 'bool', def: true }
    ],
    pins: c => [IN('A', c.bits), OUT('S', 32)],
    eval: (c, ins) => [floatToBits(c.signed ? toSigned(ins[0] || 0, c.bits) : (ins[0] || 0))]
  },

  fptoint: {
    key: 'fptoint',
    label: 'Flotante a entero',
    cat: 'Coma flotante',
    params: [
      { key: 'bits', label: 'Bits de salida', type: 'int', min: 1, max: 31, def: 16 },
      { key: 'mode', label: 'Modo', type: 'select', options: ['truncar', 'redondear'], def: 'truncar' }
    ],
    pins: c => [IN('A', 32), OUT('S', c.bits)],
    eval: (c, ins) => {
      const x = bitsToFloat(ins[0]);
      const n = c.mode === 'redondear' ? roundToInt(x) : Math.trunc(x);
      return [Number.isFinite(n) ? (n & maskOf(c.bits)) : 0];
    }
  },

  fpclass: {
    key: 'fpclass',
    label: 'Clasificador flotante',
    cat: 'Coma flotante',
    params: [],
    pins: () => [IN('A', 32), OUT('NaN', 1), OUT('∞', 1), OUT('0', 1), OUT('subnormal', 1), OUT('normal', 1)],
    eval: (c, ins) => {
      const bits = ins[0] || 0;
      const x = bitsToFloat(bits);
      const exp = (bits >>> 23) & 0xFF;
      const frac = bits & 0x7FFFFF;
      return [
        Number.isNaN(x) ? 1 : 0,
        !Number.isFinite(x) && !Number.isNaN(x) ? 1 : 0,
        x === 0 ? 1 : 0,
        exp === 0 && frac !== 0 ? 1 : 0,
        exp !== 0 && exp !== 0xFF ? 1 : 0
      ];
    }
  },

  /* ---------- texto libre ---------- */
  /* La herramienta de texto: una nota escrita sobre el
     plano. No tiene patas, no evalúa nada y no baja a la placa —es una
     ayuda de dibujo—, pero se guarda con el circuito y se imprime en el
     SVG/PDF, que es justo para lo que sirve: rotular («sumador de 4
     bits», «aquí empieza el acarreo»). El texto se escribe en el panel
     de propiedades, en el campo de siempre. */
  note: {
    key: 'note',
    label: 'Texto',
    cat: 'Cableado',
    params: [
      { key: 'text', label: 'Texto', type: 'text', def: 'Nota' },
      { key: 'size', label: 'Tamaño', type: 'int', min: 8, max: 28, def: 14 }
    ],
    pins: () => [],
    eval: () => []
  }
};

/* ---------- símbolos de las piezas de cableado ---------- */
/* El grupo de cableado no es una lista de cajas: cada pieza tiene
   su propio dibujo (la resistencia, el transistor, la puerta de
   transmisión, la toma de tierra…). Aquí está ese dibujo, en un cuadro
   de 24×24 unidades, para que lo pinten igual el lienzo y la paleta: un
   solo sitio donde cambiarlo. */
export const LIB_GLYPHS = {
  /* Resistencia en zigzag, como se pinta en el plano. */
  pullresistor: '<path d="M12 3v3l-4 2 8 3-8 3 8 3-4 2v2"/>',
  /* Constante: la cajita con el valor dentro. */
  const: '<rect x="3.5" y="8" width="17" height="8" rx="2"/><path d="M8 12h8"/>',
  /* Túnel: la etiqueta con punta, que no es un cable. */
  tunnel: '<path d="M3.5 7.5h11l5 4.5-5 4.5h-11z"/><path d="M7 12h7"/>',
  /* Texto: tres renglones escritos, como el icono de la herramienta
     de texto. */
  note: '<path d="M4 6h16M4 12h16M4 18h9"/>',
  /* Divisor: un bus que se abre en abanico. */
  splitter: '<path d="M3 12h6M9 12l7-6M9 12l7 6M16 6h4M16 18h4M9 12h6"/>',
  /* Extensor: el bus se ensancha hacia la derecha. */
  extender: '<path d="M3 9v6M6 10.5v3M9 8.5v7M12 6.5v11M15 9.5v5M18 11v2"/>',
  /* Sonda: la lupa que mira el valor de un cable. */
  probe: '<circle cx="10.5" cy="10" r="5.5"/><path d="M14.6 14.4 20 20"/><path d="M8.5 10h4"/>',
  /* Reloj: la onda cuadrada. */
  clock: '<path d="M3 16h4V8h5v8h5V8h4"/>',
  /* Alimentación y tierra: barra y escalera. */
  power: '<path d="M12 20v-8M5 12h14"/>',
  ground: '<path d="M12 3v8M4 11h16M7.5 15h9M10.5 19h3"/>',
  /* Transistor MOS: puerta, canal y drenador/fuente. */
  transistor: '<path d="M3 12h4M7 4v16M11 4v16M11 8h6V4M11 16h6v4M11 12h3"/>',
  /* Puerta de transmisión: dos triángulos enfrentados. */
  transmission: '<path d="M4 6l7 6-7 6z"/><path d="M20 6l-7 6 7 6z"/>',
  /* No conectar: la cruz sobre la pata. */
  donotconnect: '<path d="M6 6l12 12M18 6 6 18"/>',
  /* POR: la «P» de power-on y el pulso de arranque. */
  por: '<path d="M6 20V4h6a4.5 4.5 0 0 1 0 9H6"/><path d="M16 16h2.5v-4H22"/>'
};

export function libGlyph(key) {
  return LIB_GLYPHS[key] || '';
}

/* ---------- dibujo de la matriz de puntos ---------- */
/* La matriz era una caja con cuatro patas y nada dentro. Su dibujo es una
   rejilla: aquí se calcula —sin tocar el DOM— qué puntos están encendidos,
   en qué sitio y con qué brillo, y el lienzo sólo los pinta. Así se puede
   comprobar con `node` que un `state.pix` concreto da los puntos que toca.

   `band` es el alto de la banda reservada bajo las patas (la da
   `matrixBand`, que también mira `circuit.js` para dimensionar la caja). */
export function matrixBand(comp) {
  const rows = Math.max(1, Math.min(64, comp.rows || 8));
  return Math.max(30, Math.min(88, rows * 6 + 6));
}

/* Con más de 16 columnas o filas se agrupa: un punto por bloque y manda el
   más encendido del bloque. Dibujar 64×64 serían 4096 nudos de DOM para
   una banda de 88 px, donde no se distingue un punto de otro. */
export const MATRIX_MAX_DOTS = 16;

export function matrixDots(comp, w, h, band) {
  return matrixCells(comp, w, h, band).filter(c => c.o > 0);
}

/* Todas las celdas, encendidas o no: el lienzo pinta las apagadas muy
   tenues para que una matriz vacía se lea como una rejilla y no como un
   rectángulo negro. `o` es el brillo: 0 = apagada. */
export function matrixCells(comp, w, h, band) {
  const cols = Math.max(1, Math.min(64, comp.cols || 8));
  const rows = Math.max(1, Math.min(64, comp.rows || 8));
  const pix = libState(comp).pix || {};
  const full = maskOf(Math.max(1, Math.min(8, comp.bits || 1)));
  const cw = Math.ceil(cols / MATRIX_MAX_DOTS), rh = Math.ceil(rows / MATRIX_MAX_DOTS);
  const nC = Math.ceil(cols / cw), nR = Math.ceil(rows / rh);
  const cell = Math.min(9, (w - 16) / nC, (band - 8) / nR);
  const gx = comp.x + (w - cell * nC) / 2;
  const gy = comp.y + h - band + (band - cell * nR) / 2;
  const r = Math.max(0.7, cell * 0.36);
  const out = [];
  for (let br = 0; br < nR; br++) {
    for (let bc = 0; bc < nC; bc++) {
      let v = 0;
      for (let y = br * rh; y < Math.min(rows, (br + 1) * rh); y++) {
        for (let x = bc * cw; x < Math.min(cols, (bc + 1) * cw); x++) {
          v = Math.max(v, pix[y + ':' + x] || 0);
        }
      }
      out.push({
        x: +(gx + (bc + 0.5) * cell).toFixed(2),
        y: +(gy + (br + 0.5) * cell).toFixed(2),
        r: +r.toFixed(2),
        o: v ? +(0.3 + 0.7 * Math.min(1, v / full)).toFixed(2) : 0
      });
    }
  }
  return out;
}

/* ---------- familias para la paleta ---------- */
/* El orden del grupo «Cableado» es el de siempre, de
   arriba abajo: resistencia de pull, constante, túnel, divisor,
   extensor, sonda, reloj, alimentación, tierra, transistor, puerta de
   transmisión, no conectar y POR. */
export const LIB_GROUPS = [
  {
    name: 'Cableado',
    keys: ['pullresistor', 'const', 'tunnel', 'splitter', 'extender', 'probe', 'clock',
      'power', 'ground', 'transistor', 'transmission', 'donotconnect', 'por', 'note']
  },
  { name: 'Compuertas', gates: GATE_KEYS, keys: ['buf', 'controlled', 'evenparity', 'oddparity'] },
  { name: 'Plexores', keys: ['mux', 'dmux', 'decoder', 'prioenc', 'bitsel', 'bitadder', 'pla'] },
  {
    name: 'Aritmética',
    keys: ['adder', 'subtractor', 'multiplier', 'divider', 'comparator', 'negator', 'shifter', 'minmax', 'absolute', 'exponent', 'sqrt', 'bitfinder']
  },
  {
    name: 'Memoria',
    keys: ['dff', 'jkff', 'tff', 'srff', 'register', 'counter', 'shiftreg', 'ram', 'dualram', 'rom', 'random']
  },
  {
    name: 'Entrada/Salida',
    keys: ['button', 'dipswitch', 'slider', 'switch2', 'joystick', 'keyboard', 'keypad', 'led', 'ledbar', 'twopinled', 'sevenseg', 'segdisp', 'hexdigit', 'rgbled', 'matrix', 'buzzer', 'oscilloscope', 'tty', 'terminal', 'portio', 'rtc', 'localbus', 'ne555', 'programgen']
  },
  {
    name: 'Coma flotante',
    keys: ['fpconst', 'fpadd', 'fpsub', 'fpmul', 'fpdiv', 'fpcmp', 'fpabs', 'fpneg', 'fpminmax', 'fpsqrt', 'fpexp', 'fplog', 'fptrig', 'fpround', 'inttofp', 'fptoint', 'fpclass']
  },
  { name: 'Conversión BCD', keys: ['bintobcd', 'bcd7'] },
  { name: 'Integrados TTL', keys: ['ttl'] }
];

export const GATE_KEYS_EXPORT = GATE_KEYS;

/* ---------- parámetros ---------- */
export function defaultParams(key) {
  const def = LIB_DEFS[key];
  if (!def) return {};
  const out = {};
  for (const p of def.params || []) out[p.key] = p.def;
  return out;
}

export function paramDef(key, paramKey) {
  const def = LIB_DEFS[key];
  if (!def) return null;
  return (def.params || []).find(p => p.key === paramKey) || null;
}

/* Ancho total que pide un divisor a partir de su texto «1,1,2,4». */
export function splitterFan(comp) {
  const raw = typeof comp.fan === 'string' ? comp.fan : (comp.fan || []).join(',');
  const parts = String(raw || '1,1,1,1')
    .split(/[,\s;]+/)
    .map(x => clampBits(parseInt(x, 10) || 1))
    .slice(0, 16);
  return parts.length ? parts : [1];
}

/* Qué bits del bus entran en cada rama, como el «Bit X in».
   Hay dos formas de decirlo, y la segunda manda si está escrita:
     - `fan`  → reparto en orden («4,4» = bits 0-3 y 4-7);
     - `bits` → mapa explícito («0;1;2-3» = tres ramas, la última de dos
       bits que son el 2 y el 3). Un rango se escribe de menor a mayor y
       el primero es el menos significativo de esa rama, igual que el
       orden de patas del resto de la biblioteca.
   Así se puede repartir un bus de 8 en «mitades» o en «pares sueltos»
   sin cablear un solo cable de más. */
export function splitterGroups(comp) {
  const raw = String(comp.bits == null ? '' : comp.bits).trim();
  if (raw) {
    const out = [];
    for (const part of raw.split(/[;,]+/)) {
      const s = part.trim();
      if (!s) continue;
      const range = s.match(/^(\d+)\s*-\s*(\d+)$/);
      if (range) {
        let a = Number(range[1]);
        let b = Number(range[2]);
        if (a > b) { const t = a; a = b; b = t; }
        out.push({ lo: a, w: clampBits(b - a + 1) });
      } else if (/^\d+$/.test(s)) {
        out.push({ lo: Number(s), w: 1 });
      }
      if (out.length >= 16) break;
    }
    if (out.length) return out;
  }
  let at = 0;
  return splitterFan(comp).map(w => {
    const g = { lo: at, w };
    at += w;
    return g;
  });
}

/* Ancho del bus del divisor: el bit más alto que se usa, más uno. */
export function splitterWidth(comp) {
  return splitterGroups(comp).reduce((m, g) => Math.max(m, g.lo + g.w), 1);
}

export function extendValue(v, inBits, outBits, signed) {
  const m = maskOf(inBits);
  const x = (v || 0) & m;
  if (!signed || inBits >= outBits) return x & maskOf(outBits);
  const sign = (x >>> (inBits - 1)) & 1;
  if (!sign) return x;
  return (x | (maskOf(outBits) & ~m)) & maskOf(outBits);
}

/* Etiqueta de una pata para el dibujo: nombre + ancho si es bus. */
export function pinText(p) {
  return p.w > 1 ? `${p.name}·${p.w}` : p.name;
}

/* ---------- traza del osciloscopio ---------- */
/* Cuántas muestras guarda cada canal. Con el botón «Paso» a 1 Hz son
   casi dos minutos de onda; con «Simular» a 10 Hz, diez segundos. Es el
   sitio donde se ve un contador contando, no un adorno. */
export const SCOPE_SAMPLES = 96;

/* Las series del osciloscopio de una pieza (una lista por canal). */
export function scopeSeries(comp) {
  const st = libState(comp);
  if (!Array.isArray(st.tr)) st.tr = [];
  return st.tr;
}

/* Trazo escalonado de una serie digital, en el rectángulo dado. La onda
   se dibuja como la dibujaría un osciloscopio de verdad: transición
   vertical en la muestra y meseta horizontal hasta la siguiente. */
export function scopePath(series, x0, y0, w, h, max = SCOPE_SAMPLES) {
  const slice = (series || []).slice(-max);
  if (slice.length < 2) return '';
  const stepX = w / Math.max(1, max - 1);
  const off = w - (slice.length - 1) * stepX;
  const hi = y0 + h * 0.12;
  const lo = y0 + h * 0.88;
  let d = '';
  let prevY = slice[0] ? hi : lo;
  d = `M${(x0 + off).toFixed(1)} ${prevY.toFixed(1)}`;
  for (let i = 1; i < slice.length; i++) {
    const x = x0 + off + i * stepX;
    const y = slice[i] ? hi : lo;
    d += ` L${x.toFixed(1)} ${prevY.toFixed(1)} L${x.toFixed(1)} ${y.toFixed(1)}`;
    prevY = y;
  }
  d += ` L${(x0 + w).toFixed(1)} ${prevY.toFixed(1)}`;
  return d;
}

export const SCOPE_COLORS = ['#5ad1c0', '#f4a261', '#9d7bf0', '#e06c8a',
  '#7ec46a', '#d9b44a', '#6aa9e0', '#c8c8c8'];

export { popcount };
