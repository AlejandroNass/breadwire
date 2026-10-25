/* ============================================================
   Electrónica digital · símbolo esquemático de cada integrado
   ------------------------------------------------------------
   Un 74LS no es una caja con nombres: es un símbolo con su función
   dentro, sus patas numeradas y su forma. Eso es lo que dibuja este
   módulo, y lo hace con DATOS, no con código por integrado:

     · qué pata es entrada, salida, alimentación o libre (`dirs`);
     · cómo se reparten esas patas en filas (`groups`);
     · qué se dibuja en medio (la compuerta de cada unidad, el trapecio
       del multiplexor, la Σ del sumador, el bloque del contador…).

   La geometría sale de aquí y la usan el editor del esquemático y los
   dos espejos del 2D y del 3D, así que el mismo integrado se ve igual
   en las cuatro vistas. El módulo no toca el DOM: devuelve números y
   trazados SVG en coordenadas locales (0,0 = esquina de la caja).

   La clasificación por familia es explícita (`FAMILY`) porque el título
   del catálogo está en español y adivinarlo con expresiones regulares
   falla en cuanto aparece un «doble» o un «con registro». Una prueba
   comprueba que los 105 integrados caen en alguna familia conocida.
   ============================================================ */

import { LAB_CHIPS } from './lab/catalog.js';

/* ---------- medidas ---------- */
const HEAD = 22;          /* franja del nombre */
const ROW = 16;           /* altura de una fila de pata */
const UNIT_H = 30;        /* altura mínima del bloque de una unidad */
const GAP = 8;            /* hueco entre unidades */
const STUB = 14;          /* largo de la pata fuera de la caja */
const MID = 48;           /* ancho de la columna del dibujo */
const MIN_W = 150;
const MAX_W = 320;
const FONT = 5.6;         /* ancho medio de un carácter de 9 px */

/* ---------- familias ----------
   Cada familia decide el dibujo del centro y, en las de compuertas, la
   forma de cada unidad. */
const FAMILY = {
  gate: [
    '7400', '7402', '7404', '7408', '7410', '7411', '7413', '7414', '7418',
    '7419', '7420', '7421', '7424', '7427', '7430', '7432', '7436', '7438',
    '7486', '74386', '74266', '747266', '74260', '74133'
  ],
  aoi: ['7451', '7454', '7455', '7458', '7464'],
  buffer: ['7434', '74125', '74240', '74241', '74244', '74541', '7487'],
  ff: [
    '7473', '7474', '7476', '7476A', '74107', '74109', '74112', '74113', '74114',
    '74174', '74175', '74273', '74377', '74378', '74379'
  ],
  latch: ['7475', '7477', '74279', '74375', '74256', '74259'],
  counter: [
    '7490', '7492', '7493', '74160', '74161', '74162', '74163', '74168',
    '74169', '74190', '74191', '74192', '74193', '74196', '74197', '74290',
    '74293', '74390', '74393', '74490', '74669', '744060'
  ],
  shift: ['74164', '74165', '74166', '74194', '74195', '74299', '74595'],
  register: ['7495', '74170', '74173', '74670'],
  mux: ['74151', '74153', '74157', '74158', '74352', '74298', '74398', '74399'],
  decoder: ['7442', '7443', '7444', '74137', '74138', '74139', '74155'],
  encoder: ['74147', '74148'],
  adder: ['74283', '7483A', '74182'],
  alu: ['74181', '74381'],
  /* El monoestable va en su propia familia porque su dibujo es un pulso:
     un bloque genérico no diría qué hace. */
  mono: ['74123'],
  comparator: ['7485'],
  parity: ['74280'],
  display: ['7447', '74247'],
  transceiver: ['74245'],
  pla: ['PLA']
};

const FAMILY_OF = {};
for (const [fam, ids] of Object.entries(FAMILY)) for (const id of ids) FAMILY_OF[id] = fam;

/* Tipo de compuerta de cada integrado de puertas. Sale del título del
   catálogo («Cuádruple NAND…»), que es la fuente que ya está cotejada
   contra el datasheet; el `units` sólo dice cuántas hay y qué patas. */
const GATE_WORDS = [
  ['nand', /NAND/i],
  ['nor', /NOR/i],
  ['xor', /XOR/i],
  ['xnor', /XNOR/i],
  ['not', /inversor|inversora|NOT/i],
  ['and', /AND/i],
  ['or', /\bOR\b/i]
];

function gateTypeOf(def) {
  const title = String(def.title || '');
  /* XNOR antes que XOR y NOR antes que OR: el título dice «XNOR» y una
     prueba de /XOR/ lo confundiría. El orden de la tabla ya lo evita. */
  for (const [type, re] of GATE_WORDS) if (re.test(title)) return type;
  return 'and';
}

/* ---------- patas: entrada, salida, alimentación o libre ---------- */

/* Patas que el integrado escribe. Se prueba el propio `eval` con varios
   patrones: los búferes de tres estados sólo sacan sus salidas cuando
   están habilitados, así que con un solo patrón no basta, y `units` no
   sirve como fuente (describe el 240/241/244 con dos unidades de cuatro
   entradas cuando en realidad tiene ocho búferes). */
function outPinsOf(def) {
  if (def._symOut) return def._symOut;
  const seen = new Set();
  for (const seed of [0xFF, 0x00, 0x55, 0xAA, 0x33, 0x0F, 0xF0]) {
    const v = {};
    for (let p = 1; p <= def.pins; p++) v[p] = (seed >> (p % 8)) & 1;
    const st = def.init ? def.init() : null;
    let out = {};
    try {
      out = def.outputs
        ? def.outputs(v, st)
        : def.eval(v, st, { tick: 0, prev: {} });
    } catch (_) { out = {}; }
    if (out) Object.keys(out).forEach(k => seen.add(Number(k)));
  }
  def._symOut = seen;
  return seen;
}

function dirsOf(def) {
  if (def._symDirs) return def._symDirs;
  const dirs = {};
  for (let p = 1; p <= def.pins; p++) dirs[p] = 'in';
  dirs[def.vcc] = 'pwr';
  dirs[def.gnd] = 'pwr';
  for (const p of outPinsOf(def)) if (p >= 1 && p <= def.pins) dirs[p] = 'out';
  for (let p = 1; p <= def.pins; p++) {
    const name = String((def.pinNames && def.pinNames[p]) || '');
    if (/^NC$/i.test(name)) dirs[p] = 'nc';
  }
  /* Una pata no puede ser salida y alimentación a la vez: si el catálogo
     se equivocara, manda la alimentación (el dibujo no puede mentir). */
  dirs[def.vcc] = 'pwr';
  dirs[def.gnd] = 'pwr';
  /* El 245 es el único bidireccional del catálogo. El motor lo simula de
     A hacia B (DIR alto), así que en el plano A son entradas y B salidas;
     dejarlo como lo deja la sonda daría dieciséis salidas a la derecha y
     un símbolo que no se puede cablear. */
  if (def === LAB_CHIPS['74245']) {
    for (let p = 2; p <= 9; p++) dirs[p] = 'in';
  }
  def._symDirs = dirs;
  return dirs;
}

/* ---------- formas ---------- */
/* Cuerpo de compuerta con la misma geometría que usa el editor para las
   compuertas sueltas, para que un 74LS00 y una NAND dibujada a mano se
   parezcan (que es lo que el usuario espera). */
export function gateShape(type, x, y, w, h) {
  const cy = y + h / 2;
  const top = y + 2;
  const bot = y + h - 2;
  const bulge = (h - 4) / 2;
  const nose = x + w - 9;

  if (type === 'not') {
    return {
      path: `M${x} ${top} L${nose} ${cy} L${x} ${bot} Z`,
      bubble: { x: nose + 3.4, y: cy, r: 3.4 },
      extra: null
    };
  }
  if (type === 'and' || type === 'nand') {
    const flat = x + w * 0.52;
    /* El arco no puede tener de radio media altura sin más: en una
       compuerta de trece entradas (el 74133) la altura es 202 px y el
       semicírculo se salía de la caja por la derecha. El radio se acota
       a lo que queda de ancho, y si no llega se dibuja elíptico. */
    const ry = (bot - top) / 2;
    const rx = Math.min(ry, Math.max(6, x + w - flat - 6));
    return {
      path: `M${x} ${top} H${flat} A${rx} ${ry} 0 0 1 ${flat} ${bot} H${x} Z`,
      bubble: { x: flat + rx + 3.4, y: cy, r: 3.4 },
      extra: null
    };
  }
  const back = x + 11;
  const path = `M${back} ${top} Q${x + w * 0.56} ${cy} ${back} ${bot} ` +
    `Q${x + w * 0.72} ${cy + bulge * 0.5} ${nose} ${cy} ` +
    `Q${x + w * 0.72} ${cy - bulge * 0.5} ${back} ${top} Z`;
  const extra = (type === 'xor' || type === 'xnor')
    ? `M${back - 6} ${top} Q${x + w * 0.5} ${cy} ${back - 6} ${bot}`
    : null;
  return {
    path,
    bubble: (type === 'nor' || type === 'xnor') ? { x: nose + 3.4, y: cy, r: 3.4 } : null,
    extra
  };
}

const negated = type => type === 'nand' || type === 'nor' || type === 'xnor' || type === 'not';

/* Trapecio del multiplexor: entra ancho por la izquierda y sale
   estrecho por la derecha, que es el símbolo de toda la vida. */
function muxPath(x, y, w, h) {
  const k = Math.min(10, h * 0.16);
  return `M${x} ${y} H${x + w} L${x + w - k} ${y + h / 2} L${x + w} ${y + h} H${x} Z`;
}

/* Y el del decodificador, al revés. */
function decPath(x, y, w, h) {
  const k = Math.min(10, h * 0.16);
  return `M${x + k} ${y} H${x + w} V${y + h} H${x + k} L${x} ${y + h / 2} Z`;
}

/* La ALU: un escudo con la punta abajo. Es el símbolo clásico del 74181
   (y el que dibuja Logisim): un rectángulo al que se le hunde el centro
   del borde inferior, por donde salen los acarreos. */
function aluPath(x, y, w, h) {
  const n = Math.min(h * 0.22, 16);
  return `M${x} ${y} H${x + w} V${y + h - n} L${x + w / 2} ${y + h} ` +
    `L${x} ${y + h - n} Z`;
}

/* El contador: un rectángulo con un escalón en la esquina de abajo a la
   izquierda. Es la marca que distingue un contador de un registro cuando
   los dos son una caja con patas. */
function ctrPath(x, y, w, h) {
  const s = Math.min(10, w * 0.18);
  return `M${x} ${y} H${x + w} V${y + h - s} H${x + s} V${y + h} H${x} Z`;
}

function bufPath(x, y, w, h) {
  return `M${x} ${y + 2} L${x + w} ${y + h / 2} L${x} ${y + h - 2} Z`;
}

/* Bloque redondeado del centro (contadores, registros, ALU…). */
function blockPath(x, y, w, h, r = 5) {
  const rr = Math.min(r, w / 2, h / 2);
  return `M${x + rr} ${y} H${x + w - rr} Q${x + w} ${y} ${x + w} ${y + rr} ` +
    `V${y + h - rr} Q${x + w} ${y + h} ${x + w - rr} ${y + h} ` +
    `H${x + rr} Q${x} ${y + h} ${x} ${y + h - rr} V${y + rr} Q${x} ${y} ${x + rr} ${y} Z`;
}

/* ---------- siluetas por familia ----------
   Once familias compartían el mismo bloque redondeado y sólo se
   distinguían por la sigla de dentro. En un plano con un registro, un
   contador y un biestable juntos eso obliga a leer las etiquetas una por
   una; con un borde propio cada una se reconoce de un vistazo, que es lo
   que hace Logisim. Los trazados son baratos: no cambian ni las patas ni
   el tamaño de la caja, sólo el borde. */

/* Sumador: trapecio que se estrecha hacia la salida, que es como se
   dibuja el bloque que suma (y como lo dibuja Logisim). */
function addPath(x, y, w, h) {
  const k = Math.min(w * 0.34, h * 0.24);
  return `M${x} ${y} L${x + w} ${y + k} V${y + h - k} L${x} ${y + h} Z`;
}

/* Codificador: el decodificador al revés. El decodificador abre hacia la
   salida (punta a la izquierda); el codificador cierra hacia la salida
   (punta a la derecha). Con el mismo trazado, los dos se dibujaban igual
   y el símbolo no decía nada. */
function encPath(x, y, w, h) {
  const k = Math.min(10, h * 0.16);
  return `M${x} ${y} H${x + w - k} L${x + w} ${y + h / 2} L${x + w - k} ${y + h} H${x} Z`;
}

/* Comparador: el lado de la salida en chaflán, que es como se dibuja el
   bloque que decide «mayor, igual, menor». */
function cmpPath(x, y, w, h) {
  const k = Math.min(w * 0.24, h * 0.28);
  return `M${x} ${y} H${x + w - k} L${x + w} ${y + k} V${y + h - k} ` +
    `L${x + w - k} ${y + h} H${x} Z`;
}

/* Transceptor: hexágono, puntiagudo por los dos lados —el bus va y viene—. */
function hexPath(x, y, w, h) {
  const k = Math.min(w * 0.26, h * 0.3);
  return `M${x + k} ${y} H${x + w - k} L${x + w} ${y + h / 2} L${x + w - k} ${y + h} ` +
    `H${x + k} L${x} ${y + h / 2} Z`;
}

/* Registro: escalón arriba a la izquierda (el banco de biestables). */
function regPath(x, y, w, h) {
  const s = Math.min(10, w * 0.18);
  return `M${x} ${y + s} H${x + s} V${y} H${x + w} V${y + h} H${x} Z`;
}

/* Biestable: muesca arriba a la derecha. El contador ya se lleva el
   escalón de abajo a la izquierda, así que los dos no se confunden. */
function ffPath(x, y, w, h) {
  const s = Math.min(10, w * 0.18);
  return `M${x} ${y} H${x + w - s} V${y + s} H${x + w} V${y + h} H${x} Z`;
}

/* Latch: el lado de entrada hundido en uve, la marca del «transparente». */
function latchPath(x, y, w, h) {
  const k = Math.min(w * 0.22, h * 0.3);
  return `M${x} ${y} H${x + w} V${y + h} H${x} V${y + h / 2 + k / 2} ` +
    `L${x + k} ${y + h / 2} L${x} ${y + h / 2 - k / 2} Z`;
}

/* Elipse de la paridad: un bloque redondo, el ⊕ grande. Se dibuja con
   esquinas de radio máximo (una píldora) en vez de con arcos: el trazado
   de esquinas se queda dentro de la caja por construcción, y el de arcos
   se apoyaba justo en el borde. */
function pillPath(x, y, w, h) {
  return blockPath(x, y, w, h, Math.min(w, h) / 2);
}

/* Flecha del desplazamiento. */
function arrowPath(x0, cy, x1) {
  const k = Math.max(3, Math.min(5, (x1 - x0) * 0.3));
  return `M${x0} ${cy} H${x1 - k} M${x1 - k} ${cy - k} L${x1} ${cy} L${x1 - k} ${cy + k}`;
}

/* El dígito de siete segmentos, en pequeño: dos rectángulos apilados, que
   es el «8» de un display. */
function segGlyph(cx, cy, s) {
  const w = Math.max(6, s * 0.9), h = Math.max(10, s * 1.7);
  const x0 = cx - w / 2, y0 = cy - h / 2, x1 = x0 + w, ym = y0 + h / 2, y1 = y0 + h;
  return `M${x0} ${y0} H${x1} V${ym} H${x0} Z M${x0} ${ym} H${x1} V${y1} H${x0} Z`;
}

/* Rejilla del PLA: las dos filas de producto y las columnas de término. */
function hatchPath(x, y, w, h) {
  let d = '';
  for (let i = 1; i < 4; i++) d += `M${x} ${y + (h * i) / 4} H${x + w} `;
  for (let i = 1; i < 3; i++) d += `M${x + (w * i) / 3} ${y} V${y + h} `;
  return d;
}

/* Pulso del monoestable: sube, se queda arriba un rato y baja. Es el
   dibujo que se espera de un 74123 y no se parece a nada más. */
function pulsePath(x, y, w, h) {
  const x0 = x + 6, x1 = x + w - 6;
  const base = y + h * 0.74, alto = y + h * 0.28;
  const a = x0 + (x1 - x0) * 0.30, b = x0 + (x1 - x0) * 0.62;
  return `M${x0} ${base} H${a} V${alto} H${b} V${base} H${x1}`;
}

/* Etiqueta corta de cada familia: lo que se lee dentro del bloque. */
const FAM_LABEL = {
  ff: 'FF', latch: 'LATCH', counter: 'CTR', shift: 'SHIFT', register: 'REG',
  adder: 'Σ', alu: 'ALU', comparator: '≥', parity: '⊕', display: '8.8',
  transceiver: '⇄', pla: 'PLA', aoi: 'AOI', mux: 'MUX', decoder: 'DEC',
  encoder: 'COD', gate: '&', buffer: '▷', mono: '⏱'
};

/* Las familias que ya se identifican por el dibujo de dentro no llevan
   además la sigla: en un bloque de 42 px las dos cosas se pisan. */
const SIN_SIGLA = new Set(['shift', 'display', 'pla', 'mono']);

/* Silueta de la familia, en el hueco del medio. Devuelve las piezas de
   dibujo (trazos y círculos) que van dentro de la caja. */
export function famArt(family, x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2;
  switch (family) {
    case 'mux': return [{ k: 'path', d: muxPath(x, y, w, h) }];
    case 'decoder': return [{ k: 'path', d: decPath(x, y, w, h) }];
    case 'encoder': return [{ k: 'path', d: encPath(x, y, w, h) }];
    case 'alu': return [{ k: 'path', d: aluPath(x, y, w, h) }];
    case 'counter': return [{ k: 'path', d: ctrPath(x, y, w, h) }];
    case 'adder': return [{ k: 'path', d: addPath(x, y, w, h) }];
    case 'comparator': return [{ k: 'path', d: cmpPath(x, y, w, h) }];
    case 'transceiver': return [{ k: 'path', d: hexPath(x, y, w, h) }];
    case 'ff': return [{ k: 'path', d: ffPath(x, y, w, h) }];
    case 'latch': return [{ k: 'path', d: latchPath(x, y, w, h) }];
    case 'register': return [{ k: 'path', d: regPath(x, y, w, h) }];
    case 'parity':
      return [{ k: 'path', d: pillPath(x, y, w, h) }];
    /* La AOI se reconoce por la burbuja en la boca de la salida. Va por
       dentro del borde: en el borde mismo se montaba encima del cable. */
    case 'aoi':
      return [{ k: 'path', d: blockPath(x, y, w, h) }, { k: 'circle', x: x + w - 4, y: cy, r: 4 }];
    case 'shift':
      return [{ k: 'path', d: blockPath(x, y, w, h) },
              { k: 'path', d: arrowPath(x + 7, cy, x + w - 7) }];
    case 'display':
      return [{ k: 'path', d: blockPath(x, y, w, h) },
              { k: 'path', d: segGlyph(cx, cy, Math.min(w, h) * 0.28) }];
    case 'pla':
      return [{ k: 'path', d: blockPath(x, y, w, h) },
              { k: 'path', d: hatchPath(x + 5, y + 4, w - 10, h - 8) }];
    case 'mono':
      return [{ k: 'path', d: blockPath(x, y, w, h) },
              { k: 'path', d: pulsePath(x, y, w, h) }];
    default: return [{ k: 'path', d: blockPath(x, y, w, h) }];
  }
}

/* Qué silueta usa una familia. `block` es el bloque redondeado genérico.
   Lo lee `tools/audit-symbols.mjs` para no llevar su propia lista de
   familias: una lista copiada en la herramienta se queda vieja en cuanto
   se toca el dibujo, y el informe empieza a mentir sin avisar. */
export function famShape(family) {
  /* Las compuertas y los búferes no dibujan UNA silueta: dibujan una por
     unidad (cuatro NAND, ocho búferes…), así que no pasan por `famArt`. */
  if (family === 'gate' || family === 'buffer') return family;
  const shapes = famArt(family, 0, 0, 60, 40);
  const soloBloque = shapes.length === 1 && shapes[0].k === 'path' &&
    shapes[0].d === blockPath(0, 0, 60, 40);
  return soloBloque ? 'block' : family;
}

/* ---------- reparto de patas ---------- */
/* Devuelve los grupos (unidades) con sus filas. Las patas que no están
   en ningún `unit` —habilitaciones, relojes, cargas— van en un grupo
   extra al final: si se quedaran fuera, no tendrían punto de conexión y
   el integrado no se podría cablear entero.

   Los búferes se emparejan por NOMBRE y no por `units`: el catálogo
   describe el 240/241/244 con dos unidades de cuatro entradas (una por
   mitad, con su habilitador), pero el integrado tiene ocho búferes y el
   símbolo tiene que enseñar los ocho. La pareja sale de `1A1` → `1Y1`,
   que es como los nombra el datasheet. */
function pairByName(def, dirs) {
  const names = def.pinNames || {};
  const at = new Map();
  for (let p = 1; p <= def.pins; p++) {
    const n = String(names[p] || '');
    if (n) at.set(n, p);
  }
  const groups = [];
  const used = new Set();
  for (let p = 1; p <= def.pins; p++) {
    if (dirs[p] !== 'in') continue;
    const n = String(names[p] || '');
    const j = n.indexOf('A');
    if (j < 0) continue;
    const y = at.get(n.slice(0, j) + 'Y' + n.slice(j + 1));
    if (!y || dirs[y] !== 'out') continue;
    groups.push({ ins: [p], out: y, gate: true, compact: true });
    used.add(p);
    used.add(y);
  }
  return { groups, used };
}

function buildGroups(def, dirs, family) {
  const groups = [];
  const covered = new Set();

  if (family === 'buffer') {
    const pair = pairByName(def, dirs);
    groups.push(...pair.groups);
    for (const p of pair.used) covered.add(p);
  }

  if (!groups.length) {
    const units = Array.isArray(def.units) ? def.units.filter(u => u && u.out) : [];
    for (const u of units) {
      const ins = (u.ins || []).filter(p => dirs[p] === 'in');
      groups.push({ ins, out: u.out, gate: true });
      for (const p of ins) covered.add(p);
      covered.add(u.out);
    }
  }

  const leftIns = [];
  const leftOuts = [];
  for (let p = 1; p <= def.pins; p++) {
    if (covered.has(p)) continue;
    if (dirs[p] === 'in') leftIns.push(p);
    else if (dirs[p] === 'out') leftOuts.push(p);
  }
  if (leftIns.length || leftOuts.length) {
    groups.push({
      ins: leftIns,
      out: leftOuts.length === 1 && !groups.length ? leftOuts[0] : null,
      outs: leftOuts,
      gate: false
    });
  }
  if (!groups.length) groups.push({ ins: [], out: null, outs: [], gate: false });
  return groups;
}

/* ---------- patas activas por nivel bajo, por integrado ----------
   Ver la explicación en `buildLayout`. Cada línea sale del datasheet; el
   nombre de la pata no basta porque el mismo nombre cambia de polaridad
   entre familias (CLR del 74174 a 0, CLR del 74192 a 1). */
export const ACTIVE_LOW = {
  /* Decodificadores: habilitadores a 0 y salidas a 0. */
  /* 74137: GL̄ es el latch de dirección (transparente a 0) y G2̄ el
     habilitador; el G1 es activo a 1. */
  '74137': ['GL', 'G2', 'Y0', 'Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6', 'Y7'],
  '74138': ['G2A', 'G2B', 'Y0', 'Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6', 'Y7'],
  '74139': ['1G', '2G', '1Y0', '1Y1', '1Y2', '1Y3', '2Y0', '2Y1', '2Y2', '2Y3'],
  /* 74155: 2C también es activo a 0 (1C es activo a 1). */
  '74155': ['1G', '2G', '2C', '1Y0', '1Y1', '1Y2', '1Y3', '2Y0', '2Y1', '2Y2', '2Y3'],
  '7442': ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
  /* Codificadores de prioridad: entradas y salidas a 0. */
  '74147': ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'A0', 'A1', 'A2', 'A3'],
  '74148': ['EI', 'A0', 'A1', 'A2', 'GS', 'EO'],
  /* Plexores: el habilitador a 0; el 74151 saca además la W negada. */
  '74151': ['G', 'W'],
  '74153': ['1G', '2G'],
  '74352': ['1G', '2G'],
  '74157': ['E'],
  '74158': ['E'],
  /* Búferes de tres estados. */
  '74125': ['1G', '2G', '3G', '4G'],
  '74240': ['n1G', 'n2G'],
  /* El 2G del 74241 es activo a 1: sólo el 1G lleva burbuja. */
  '74241': ['n1G'],
  '74244': ['n1G', 'n2G'],
  '74541': ['nOE1', 'nOE2'],
  '74245': ['nOE'],
  /* Decodificador a siete segmentos: control y segmentos a 0. */
  '7447': ['LT', 'BI', 'RBI', 'a', 'b', 'c', 'd', 'e', 'f', 'g'],
  '74247': ['LT', 'BI', 'RBI', 'a', 'b', 'c', 'd', 'e', 'f', 'g'],
  /* Contadores y registros: CLR y LOAD a 0. En el 74168/74169/74669
     ENP̄, ENT̄ y RCŌ también son activos a 0 (datasheet TI; en el 74160
     y familia, no). */
  '74160': ['CLR', 'LOAD'],
  '74161': ['CLR', 'LOAD'],
  '74162': ['CLR', 'LOAD'],
  '74163': ['CLR', 'LOAD'],
  '74168': ['LOAD', 'ENP', 'ENT', 'RCO'],
  '74169': ['LOAD', 'ENP', 'ENT', 'RCO'],
  '74669': ['LOAD', 'ENP', 'ENT', 'RCO'],
  '74164': ['CLR'],
  '74165': ['SH/LD'],
  '74166': ['CLR', 'SH/LD'],
  '74174': ['CLR'],
  '74175': ['CLR'],
  '74273': ['CLR'],
  /* Monoestable 74123: los dos borrados y las dos salidas negadas. La
     tabla es del datasheet y va por integrado, como todas: el nombre
     `1RD` no dice que sea activo a 0 (el CLR del 74192 tampoco). */
  '74123': ['1RD', '2RD', '1nQ', '2nQ'],
  '74194': ['CLR'],
  '74195': ['CLR', 'SH/LD'],
  '74196': ['CLR', 'LOAD'],
  '74197': ['CLR', 'LOAD'],
  '74190': ['CTEN', 'LOAD', 'RCO'],
  '74191': ['CTEN', 'LOAD', 'RCO'],
  /* El CLR del 74192 y del 74193 se activa a 1: sólo el LOAD lleva
     burbuja. Es justo el caso que una regla por nombre dibujaría mal. */
  '74192': ['LOAD'],
  '74193': ['LOAD'],
  /* Latches direccionables. */
  '74256': ['E', 'CLR'],
  '74259': ['E', 'CLR'],
  /* Biestables: CLR̄ y PRË asíncronos a 0 (el 74109 lleva además la K
     negada). */
  '7473': ['1CLR', '2CLR'],
  '7474': ['1CLR', '2CLR', '1PRE', '2PRE'],
  '7476A': ['1CLR', '2CLR', '1PRE', '2PRE'],
  '74107': ['1CLR', '2CLR'],
  '74109': ['1CLR', '2CLR', '1PRE', '2PRE', '1Kb', '2Kb'],
  '74112': ['1CLR', '2CLR', '1PRE', '2PRE'],
  '74113': ['1PRE', '2PRE'],
  '74114': ['CLR', '1PRE', '2PRE'],
  /* Latches S̄-R̄ del 74279 y fichero de registros 74170. */
  '74279': ['1R', '1S1', '1S2', '2R', '2S', '3R', '3S1', '3S2', '4R', '4S'],
  '74170': ['GR', 'GW']
};

/* ---------- construcción de la geometría ---------- */
function buildLayout(id, def, dirs, family) {
  const groups = buildGroups(def, dirs, family);
  const names = def.pinNames || {};
  const nameOf = p => String(names[p] || '');

  /* --- alto y filas ---
     Un búfer es una unidad de una fila: dibujar ocho triángulos de 30 px
     dejaría un DIP-20 de 300 px de alto. Con una fila cada uno cabe en
     150 y se sigue leyendo. */
  const compact = family === 'buffer';
  const unitH = compact ? ROW : UNIT_H;
  const gap = compact ? 0 : GAP;

  let y = HEAD;
  for (const g of groups) {
    const n = Math.max(g.ins.length, (g.outs && g.outs.length) || (g.out ? 1 : 0), 1);
    g.top = y;
    g.n = n;
    g.h = Math.max(g.gate ? unitH : UNIT_H, n * ROW);
    /* Una unidad de compuerta se centra: sus entradas van simétricas
       respecto al eje del dibujo (y su salida, en el centro). Un bloque
       grande llena desde arriba. */
    g.centered = !!g.out;
    y += g.h + gap;
  }
  const h = Math.max(90, y - gap + 6);

  /* Alimentación y patas libres. No se dibujan como pata: van en la
     cabecera del símbolo («GND 7 · VCC 14») para que se sepa con qué
     número se alimenta el integrado. Las libres se guardan en `foot`
     con `kind: 'nc'` porque las pruebas las necesitan, pero el dibujo no
     las lista: seis NC en el 7493 sacaban el texto de la caja.
     Se calcula ANTES del ancho: la cabecera es uno de los tres mínimos
     que deciden cuánto mide la caja. */
  const foot = [];
  for (let p = 1; p <= def.pins; p++) {
    if (dirs[p] !== 'pwr' && dirs[p] !== 'nc') continue;
    const isVcc = p === def.vcc;
    const isGnd = p === def.gnd;
    foot.push({ p, name: nameOf(p), kind: isVcc ? 'vcc' : isGnd ? 'gnd' : 'nc' });
  }
  const footTxt = foot.filter(f => f.kind !== 'nc').map(f => `${f.name} ${f.p}`).join(' · ');

  /* --- ancho ---
     Tres cosas piden ancho: la columna de nombres de la izquierda, la de
     la derecha y el dibujo del centro. Y una cuarta, la cabecera (el
     nombre del integrado y su alimentación), que no puede salirse.
     La caja mide lo que pida el mayor de los cuatro, no un número fijo:
     antes todas medían 176 y el dibujo del centro quedaba escorado a la
     izquierda, porque la columna del medio empezaba donde acababan los
     nombres y no en el centro de la caja. */
  let li = 3, lo = 3;
  for (let p = 1; p <= def.pins; p++) {
    if (dirs[p] === 'in') li = Math.max(li, nameOf(p).length);
    else if (dirs[p] === 'out') lo = Math.max(lo, nameOf(p).length);
  }
  const leftW = 8 + li * FONT + 6;
  const rightW = 8 + lo * FONT + 6;
  const headW = (def.name || id).length * FONT + footTxt.length * FONT + 20;
  const content = leftW + MID + rightW;
  const w = Math.max(MIN_W, Math.min(MAX_W, Math.round(Math.max(content, headW))));

  /* Lo que sobre de ancho se reparte a los dos lados por igual, para que
     la columna del dibujo quede en el centro exacto de la caja. */
  const slack = (w - content) / 2;
  const lw = leftW + slack;
  const rw = rightW + slack;

  /* --- patas --- */
  const pos = {};
  const conn = {};
  const side = {};
  const put = (p, sx, sy) => {
    pos[p] = { x: sx, y: sy };
    conn[p] = { x: sx === 0 ? -STUB : w + STUB, y: sy };
    side[p] = sx === 0 ? 'left' : 'right';
  };

  for (const g of groups) {
    const cy = g.top + g.h / 2;
    g.ins.forEach((p, i) => {
      const n = g.ins.length;
      const py = g.centered
        ? cy + (i - (n - 1) / 2) * ROW
        : g.top + ROW / 2 + i * ROW;
      put(p, 0, Math.round(py * 2) / 2);
    });
    const outs = g.outs && g.outs.length ? g.outs : (g.out ? [g.out] : []);
    outs.forEach((p, i) => {
      const m = outs.length;
      const py = g.centered
        ? cy + (i - (m - 1) / 2) * ROW
        : g.top + ROW / 2 + i * ROW;
      put(p, w, Math.round(py * 2) / 2);
    });
  }

  /* --- dibujo del centro --- */
  const art = [];
  const inner = [];
  const gx = lw + 2;
  const invBuffer = family === 'buffer' && /inversor/i.test(String(def.title || ''));

  if (family === 'gate' || family === 'buffer') {
    const type = family === 'gate' ? gateTypeOf(def) : 'not';
    for (const g of groups) {
      if (!g.out) continue;
      const bh = Math.min(g.h - 6, Math.max(22, g.ins.length * ROW - 4));
      const gy = g.top + (g.h - bh) / 2;
      const gw = Math.min(44, Math.max(30, Math.round(bh * 0.45)));
      if (family === 'buffer') {
        art.push({ k: 'path', d: bufPath(gx + 2, gy, gw - 8, bh) });
        if (invBuffer) art.push({ k: 'circle', x: gx + gw - 3, y: gy + bh / 2, r: 3.2 });
        art.push({ k: 'path', d: `M${gx + gw + (invBuffer ? 1 : 0)} ${gy + bh / 2} H${w}` });
      } else {
        const shape = gateShape(type, gx, gy, gw, bh);
        art.push({ k: 'path', d: shape.path });
        if (shape.extra) art.push({ k: 'path', d: shape.extra });
        if (negated(type) && shape.bubble) {
          art.push({ k: 'circle', x: shape.bubble.x, y: shape.bubble.y, r: shape.bubble.r });
        }
        /* La salida de la compuerta sale por la punta, no por el centro
           del bloque: es lo que hace que el dibujo se lea. */
        const tip = type === 'not' ? gx + gw - 9 : gx + gw - 10;
        art.push({ k: 'path', d: `M${tip + (negated(type) ? 7 : 0)} ${gy + bh / 2} H${w}` });
      }
      for (const p of g.ins) inner.push({ k: 'path', d: `M0 ${pos[p].y} H${gx + 1}` });
      inner.push({ k: 'path', d: `M${gx + gw} ${pos[g.out].y} H${w}` });
    }
  } else {
    /* Un solo bloque con la etiqueta de la familia, en la columna del
       medio. Crece con el alto hasta un tope: antes medía 42 px fijos y
       en un 74181 (24 patas, 252 px de caja) el símbolo parecía vacío. */
    const bw = Math.min(MID - 6, Math.max(42, Math.round(h * 0.28)));
    const bx = lw + (MID - bw) / 2;
    const bh = Math.min(h - HEAD - 12, Math.max(24, Math.round(h * 0.62)));
    const top = HEAD + (h - HEAD - bh) / 2;
    const label = FAM_LABEL[family] || 'IC';
    art.push(...famArt(family, bx, top, bw, bh));
    if (!SIN_SIGLA.has(family)) {
      art.push({ k: 'label', x: bx + bw / 2, y: top + bh / 2 + 3.4, s: label, size: 9 });
    }
  }

  /* --- patas activas por nivel bajo ---
     En el 74xx una pata activa por nivel bajo se escribe con una barra
     encima (/CLR), que en SVG no cabe en una fila de 16 px. Se dibuja lo
     que usa Logisim: una burbuja en la boca de la pata.

     La lista es POR INTEGRADO y sale del datasheet, no del nombre. Hay
     parejas donde el mismo nombre significa cosas distintas: el CLR del
     74174 se activa a 0 y el del 74192 a 1; el G del 7475 es un
     habilitador activo a 1 y el del 74125 activo a 0. Deducirlo del
     nombre pondría burbujas falsas, y una burbuja de más es un dato
     mentiroso en un catálogo que se coteja con el datasheet.

     Las que llevan prefijo `n` (nOE, n1G, n2G) ya lo dicen en el nombre;
     se listan igual para que la polaridad se lea en un solo sitio. */
  const tabla = ACTIVE_LOW[id];
  const low = {};
  for (let p = 1; p <= def.pins; p++) {
    const dir = dirs[p];
    if (dir !== 'in' && dir !== 'out') continue;
    const n = nameOf(p);
    if (!n) continue;
    if (/^n[A-Z0-9]/.test(n)) { low[p] = 1; continue; }
    if (tabla) { if (tabla.includes(n)) low[p] = 1; continue; }
    /* Sin dato del datasheet, sólo los cuatro nombres donde la
       convención no admite duda. */
    if (dir === 'in' && /^(CLR|LOAD|MR|OE)/i.test(n)) low[p] = 1;
  }

  return { w, h, pos, conn, side, groups, art: [...inner, ...art], foot, low, head: HEAD };
}

/* ---------- API ---------- */
const CACHE = new Map();

export function chipMeta(id) {
  if (!id) return null;
  if (CACHE.has(id)) return CACHE.get(id);
  const def = LAB_CHIPS[id];
  if (!def) { CACHE.set(id, null); return null; }
  const dirs = dirsOf(def);
  const family = FAMILY_OF[id] || 'generic';
  const layout = buildLayout(id, def, dirs, family);
  const meta = {
    id,
    def,
    name: def.name || id,
    title: def.title || '',
    pins: def.pins,
    vcc: def.vcc,
    gnd: def.gnd,
    dirs,
    family,
    gate: family === 'gate' ? gateTypeOf(def) : null,
    sequential: !!def.update,
    units: Array.isArray(def.units) ? def.units.length : 0,
    ...layout
  };
  CACHE.set(id, meta);
  return meta;
}

/* Patas que se pueden cablear (todo menos alimentación y libres). */
export function chipConnectable(meta, pin) {
  if (!meta) return false;
  const d = meta.dirs[pin];
  return d === 'in' || d === 'out';
}

/* Índice de la pata entre las salidas: es lo que numera las redes
   (`U1`, `U1#1`, `U1#2`…). */
export function chipOutIndex(meta, pin) {
  if (!meta) return -1;
  let k = 0;
  for (let p = 1; p <= meta.pins; p++) {
    if (meta.dirs[p] !== 'out') continue;
    if (p === pin) return k;
    k++;
  }
  return -1;
}

export function chipOutPins(meta) {
  const out = [];
  if (!meta) return out;
  for (let p = 1; p <= meta.pins; p++) if (meta.dirs[p] === 'out') out.push(p);
  return out;
}

/* Familias conocidas, para la prueba que vigila que no quede ninguna
   pieza sin clasificar. */
export const FAMILIES = Object.keys(FAMILY);
