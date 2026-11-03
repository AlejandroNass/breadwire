(function () {
'use strict';
/* ============================================================
breadwire · Motor Traductor v10 (rieles por placa · distancia física · densidad por placa)
============================================================ */
const ROWS_AE = ['a', 'b', 'c', 'd', 'e'];
const ROWS_FJ = ['f', 'g', 'h', 'i', 'j'];
const ALL_ROWS = ROWS_AE.concat(ROWS_FJ);
/* Fila ('a'…'j') → índice. Se usa en los bucles que van por pata y
   candidato: `ALL_ROWS.indexOf` costaba una búsqueda lineal por pata. */
const ROW_IX = new Map(ALL_ROWS.map((r, i) => [r, i]));
const MAX_PER_STRIP = 4;
/* Los rieles se leen del tablero: uno por tipo y placa (ver boardGeom). */
const LED_RAIL_SPAN = 4;
const RES_BAND_COLORS = [
{ key: 'negro',    name: 'Negro',     hex: '#262626', digit: 0, mult: 1 },
{ key: 'marron',   name: 'Marrón',    hex: '#8b5a2b', digit: 1, mult: 10 },
{ key: 'rojo',     name: 'Rojo',      hex: '#cf2e2e', digit: 2, mult: 100 },
{ key: 'naranja',  name: 'Naranja',   hex: '#e67e22', digit: 3, mult: 1000 },
{ key: 'amarillo', name: 'Amarillo',  hex: '#e8c32a', digit: 4, mult: 10000 },
{ key: 'verde',    name: 'Verde',     hex: '#27ae60', digit: 5, mult: 100000 },
{ key: 'azul',     name: 'Azul',      hex: '#2e6bd6', digit: 6, mult: 1000000 },
{ key: 'violeta',  name: 'Violeta',   hex: '#8e44ad', digit: 7, mult: 10000000 },
{ key: 'gris',     name: 'Gris',      hex: '#7f8c8d', digit: 8, mult: 100000000 },
{ key: 'blanco',   name: 'Blanco',    hex: '#f2f2ea', digit: 9, mult: 1000000000 },
{ key: 'oro',      name: 'Dorado',    hex: '#d4af37', digit: -1, mult: 0.1 },
{ key: 'plata',    name: 'Plateado',  hex: '#c0c0c0', digit: -1, mult: 0.01 }
];
const RES_TOLERANCES = [
{ key: 'oro',   name: 'Dorado  ±5%',    pct: 5 },
{ key: 'plata', name: 'Plateado ±10%', pct: 10 },
{ key: 'sin',   name: 'Sin banda ±20%', pct: 20 }
];
function resBandColor(key) {
for (let i = 0; i < RES_BAND_COLORS.length; i++) if (RES_BAND_COLORS[i].key === key) return RES_BAND_COLORS[i];
return null;
}
function resistorOhms(bands) {
if (!bands) return null;
const c1 = resBandColor(bands.d1), c2 = resBandColor(bands.d2), m = resBandColor(bands.mult);
if (!c1 || !c2 || !m || c1.digit < 0 || c2.digit < 0) return null;
return (c1.digit * 10 + c2.digit) * m.mult;
}
function resTolerancePct(bands) {
if (!bands) return null;
for (let i = 0; i < RES_TOLERANCES.length; i++) if (RES_TOLERANCES[i].key === bands.tol) return RES_TOLERANCES[i].pct;
return null;
}
function formatOhms(v) {
if (v == null || !isFinite(v)) return ' —';
const trim = n => String(+n.toFixed(2));
if (v >= 1e6) return trim(v / 1e6) + ' MΩ';
if (v >= 1e3) return trim(v / 1e3) + ' kΩ';
return trim(v) + ' Ω';
}
/* ---------- Valor escrito a mano → ohmios ----------
   Es la puerta que tiene el panel de la resistencia para rellenar las
   bandas escribiendo el valor: «14000», «14k», «4k7», «1M», «1M2»,
   «220R». Acepta coma o punto decimal y «Ω»/«ohm» pegados o no. La «m»
   se lee como MEGA, no como mili: es lo que se quiere decir al escribir
   una resistencia, y el miliohmio no lo alcanzan las bandas. Devuelve
   null si no se entiende el texto. */
function parseOhms(text) {
if (text == null) return null;
const s = String(text).trim().toLowerCase()
.replace(/\s+/g, '')
.replace(/(ohmios|ohm|ohms|ω)/g, '')
.replace(',', '.');
const m = /^(\d+(?:\.\d+)?)([rkm]?)(\d*)$/.exec(s);
if (!m) return null;
const mult = m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : 1;
const v = m[3] ? parseFloat(m[1] + '.' + m[3]) : parseFloat(m[1]);
if (!isFinite(v) || v <= 0) return null;
return v * mult;
}
/* ---------- Ohmios → bandas ----------
   La inversa de `resistorOhms`: dos cifras significativas, como
   cualquier resistencia de bandas. Si el valor no cae exacto (145 Ω) se
   ajusta al más cercano que sí existe (150 Ω); el panel enseña el valor
   real, así que el ajuste se ve en pantalla. Devuelve null si no hay
   banda para ese valor (por encima de ~99 GΩ o por debajo de 0,1 Ω). */
function bandsForOhms(ohms) {
if (!(ohms > 0) || !isFinite(ohms)) return null;
let e = Math.floor(Math.log10(ohms)) - 1;
let digits = Math.round(ohms / Math.pow(10, e));
if (digits >= 100) { digits = 10; e += 1; }
const byDigit = d => RES_BAND_COLORS.filter(c => c.digit === d)[0];
const c1 = byDigit(Math.floor(digits / 10)), c2 = byDigit(digits % 10);
const mult = Math.pow(10, e);
const cm = RES_BAND_COLORS.filter(c => Math.abs(c.mult - mult) <= Math.abs(mult) * 1e-9)[0];
if (!c1 || !c2 || !cm) return null;
return { d1: c1.key, d2: c2.key, mult: cm.key };
}
const COMPONENT_SPECS = {
battery:     { pinNames: ['+', '-'], source: true },
vsource:     { pinNames: ['+', '-'], source: true },
isource:     { pinNames: ['+', '-'], source: true },
vsource_ac:  { pinNames: ['+', '-'], source: true },
isource_ac:  { pinNames: ['+', '-'], source: true },
resistor: { pinNames: ['1', '2'], step: 4 },
switch: { pinNames: ['1', '2'], step: 3 },
led: { pinNames: ['A', 'K'], step: 1, verticalPairs: [['e', 'f']], rail: true, railSpan: LED_RAIL_SPAN },
diode: { pinNames: ['A', 'K'], step: 1, verticalPairs: [['e', 'f']], rail: true, railSpan: LED_RAIL_SPAN },
potentiometer: { pinNames: ['A', 'W', 'B'], step: 1 },
capacitor: { pinNames: ['1', '2'], step: 3 },
capacitor_el: { pinNames: ['+', '-'], step: 3 },
inductor: { pinNames: ['1', '2'], step: 3 },
fuse: { pinNames: ['1', '2'], step: 3 },
thermistor: { pinNames: ['1', '2'], step: 3 },
photodiode: { pinNames: ['A', 'K'], step: 3 },
zener: { pinNames: ['A', 'K'], step: 1, verticalPairs: [['e', 'f']], rail: true, railSpan: LED_RAIL_SPAN },
buzzer: { pinNames: ['1', '2'], step: 3 },
ldr: { pinNames: ['1', '2'], step: 3 },
motor: { pinNames: ['+', '-'], step: 3 },
regulator: { pinNames: ['IN', 'GND', 'OUT'], step: 1 },
pushbutton: { pinNames: ['1a', '1b', '2a', '2b'], special: 'pushbutton', internalPairs: [['1a', '1b'], ['2a', '2b']] },
npn:        { pinNames: ['B', 'C', 'E'], special: 'transistor' },
pnp:        { pinNames: ['B', 'C', 'E'], special: 'transistor' },
transistor: { pinNames: ['B', 'C', 'E'], special: 'transistor' },
lm311: { pinNames: ['GND', 'IN+', 'IN-', 'VCC-', 'BAL', 'STRB', 'OUT', 'VCC+'], special: 'dip' },
lm358: { pinNames: ['OUT1', 'IN1-', 'IN1+', 'GND', 'IN2+', 'IN2-', 'OUT2', 'VCC'], special: 'dip' },
/* Op-amp sencillo en su DIP-8 de verdad (TL081 / LM741): 1 y 5 son el
   ajuste de offset, 8 libre. Antes era un «DIP» de 5 patas (3 + 2), que
   no existe: en la protoboard no se podía montar tal cual. */
opamp: { pinNames: ['NULL1', 'IN-', 'IN+', 'VCC-', 'NULL2', 'OUT', 'VCC+', 'NC'], special: 'dip' },
acs712: { pinNames: ['IP+', 'IP-', 'VCC', 'GND', 'OUT'], special: 'acs712', internalPairs: [['IP+', 'IP-']] },
transformer: { pinNames: ['P1', 'P2', 'S1', 'S2'], special: 'dip' },
bridge: { pinNames: ['AC1', 'AC2', '+', '-'], special: 'dip' },
mcu: {
pinNames: [
'SCL', 'SDA', 'AREF', 'GND', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8',
'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0',
'ICSP-MISO', 'ICSP-VCC', 'ICSP-SCK', 'ICSP-MOSI', 'ICSP-RESET', 'ICSP-GND',
'IOREF', 'RESET', '3V3', '5V', 'GND1', 'GND2', 'VIN',
'A0', 'A1', 'A2', 'A3', 'A4', 'A5'
],
special: 'dip'
},
display: { pinNames: ['VSS', 'VDD', 'V0', 'RS', 'E', 'D4', 'D5', 'D6', 'D7', 'A', 'K'], special: 'dip' }
};

const SOURCE_TYPES = Object.keys(COMPONENT_SPECS).filter(t => COMPONENT_SPECS[t].source);
const TRANSISTOR_TYPES = Object.keys(COMPONENT_SPECS).filter(t => COMPONENT_SPECS[t].special === 'transistor');
const isSourceType = t => SOURCE_TYPES.indexOf(t) >= 0;
const EXTERNAL_TYPES = ['mcu'];
const isExternalType = t => EXTERNAL_TYPES.indexOf(t) >= 0;

/* ---------- El cuerpo de la pieza, en milímetros (V8.14) ----------
   El reparto reservaba el **rectángulo de las patas**, y una pieza puede
   medir más que sus patas: un electrolítico de 5 mm ocupa dos filas de
   agujeros y se colocaba como si ocupara una, así que dos piezas que no
   comparten ni un agujero podían quedar dibujadas una encima de otra. Con
   los cuerpos de verdad (V8.13) eso dejó de ser invisible: 15 solapes en
   117 piezas, el peor del 79 % de la pieza pequeña.

   Estos son **los mismos números** que `CUERPO_PIEZA`
   (`js/parts/packages.js`), que es la tabla con la que se dibuja. Están
   aquí, y no se leen de allí, porque este fichero es un script clásico sin
   un solo `import`: un dato que llega «si el módulo se cargó antes» es un
   dato que a veces no llega, y un motor que a veces reserva y a veces no
   es peor que uno que siempre reserva lo mismo. Que las dos tablas digan lo
   mismo lo comprueba `tests/piezas-2d.test.js`, que lee esta de aquí y la
   compara con la del catálogo: si una cambia y la otra no, rojo.

   Faltan las cinco piezas que se dibujaban por su huella —`acs712`,
   `transformer`, `bridge`, `mcu` y `display`—. V8.13 les fue dando su
   **anclaje**: cuánto se aparta el centro del cuerpo del centro de la
   huella, en milímetros y con signo. Cuatro ya lo traen y el motor reserva
   su cuerpo entero; queda el `transformer`, y no por descuido: su ficha no
   dice dónde caen sus patas dentro de los 25 × 21 mm, y un dato que no está
   no se inventa. Mientras falte, el motor reserva lo que reserva el dibujo,
   que es la huella: las dos vistas siguen de acuerdo. */
const CUERPO_MM = {
resistor: { largo: 6.3, ancho: 2.3 },
inductor: { largo: 6.3, ancho: 2.5 },
fuse: { largo: 6.3, ancho: 2.5 },
diode: { largo: 3.8, ancho: 1.85 },
zener: { largo: 3.8, ancho: 1.85 },
led: { largo: 5.8, ancho: 5.8 },
photodiode: { largo: 5.8, ancho: 5.8 },
capacitor: { largo: 5, ancho: 5 },
capacitor_el: { largo: 5, ancho: 5 },
thermistor: { largo: 5, ancho: 5 },
ldr: { largo: 5, ancho: 5 },
switch: { largo: 8.7, ancho: 3.5 },
potentiometer: { largo: 9.5, ancho: 9.5 },
pushbutton: { largo: 6, ancho: 6 },
buzzer: { largo: 12, ancho: 12 },
motor: { largo: 15.4, ancho: 15.4 },
regulator: { largo: 10, ancho: 4.5 },
npn: { largo: 5.2, ancho: 4.2 },
pnp: { largo: 5.2, ancho: 4.2 },
transistor: { largo: 5.2, ancho: 4.2 },
lm311: { largo: 9.27, ancho: 6.35 },
lm358: { largo: 9.27, ancho: 6.35 },
opamp: { largo: 9.27, ancho: 6.35 },
bridge: { largo: 14.5, ancho: 3.5, anclaje: 5 },
acs712: { largo: 30, ancho: 15, anclaje: 0 },
mcu: { largo: 68.6, ancho: 53.4, anclaje: 0 },
display: { largo: 80, ancho: 36, anclaje: 18 }
};
/* Un paso de la placa, en milímetros: lo que mide un agujero de distancia. */
const PITCH_MM = 2.54;
const internalPairsOf = t => {
const s = COMPONENT_SPECS[t];
return (s && s.internalPairs) || null;
};
/* ---------- CLASIFICACIÓN DE REDES (alimentación / masa / señal) ----------
   El netlist no trae nombres de red, así que la pista fiable es el
   nombre de la pata: una red que toca el "+" de una fuente DC o la
   salida de un regulador es alimentación; la que toca un GND/VSS o el
   "−" es masa. Con eso el montaje abastece los rieles como un ingeniero
   (un puente por red, el resto cuelga del riel) en vez de cablear todo
   punto a punto. Las fuentes AC no son alimentación de riel: su red es
   una señal, y un motor o un capacitor tampoco declaran riel con su
   "+"/"−" (por eso el mapa genérico no incluye "+"/"−" sueltos). */
const POWER_PIN_NAMES = {
pos: ['VCC', 'VCC+', 'VDD', 'AVCC', 'VBAT', '5V', '3V3', 'VIN', 'IOREF'],
neg: ['GND', 'AGND', 'VSS', 'VCC-', 'VEE', 'GND1', 'GND2']
};
/* Patas que solo son alimentación en ciertos encapsulados: el "+"/"−" de
   una fuente DC o del puente, el IN/OUT del 7805. En un op-amp "IN+" es
   señal, así que no puede entrar en el mapa genérico. */
const POWER_PINS_BY_TYPE = {
battery:   { pos: ['+'], neg: ['-'] },
vsource:   { pos: ['+'], neg: ['-'] },
isource:   { pos: ['+'], neg: ['-'] },
regulator: { pos: ['IN', 'OUT'], neg: ['GND'] },
bridge:    { pos: ['+'], neg: ['-'] }
};
function pinRole(type, pin) {
const byType = POWER_PINS_BY_TYPE[type];
if (byType) {
if (byType.pos.indexOf(pin) >= 0) return 'power+';
if (byType.neg.indexOf(pin) >= 0) return 'power-';
}
if (POWER_PIN_NAMES.pos.indexOf(pin) >= 0) return 'power+';
if (POWER_PIN_NAMES.neg.indexOf(pin) >= 0) return 'power-';
return null;
}
/* Devuelve { netId: 'power+' | 'power-' | 'signal' }. Una red con votos de
   los dos signos queda como señal: abastecerla uniría dos rieles (corto). */
function classifyNets(netlist) {
const roles = {};
if (!netlist || !netlist.nets || !netlist.components) return roles;
const typeByRef = new Map();
netlist.components.forEach(c => { if (c && c.ref) typeByRef.set(c.ref, c.type); });
Object.keys(netlist.nets).forEach(netId => {
let pos = 0, neg = 0;
(netlist.nets[netId] || []).forEach(pinRef => {
const text = String(pinRef);
const dot = text.lastIndexOf('.');
if (dot < 1 || dot === text.length - 1) return;
const role = pinRole(typeByRef.get(text.slice(0, dot)), text.slice(dot + 1));
if (role === 'power+') pos++;
else if (role === 'power-') neg++;
});
roles[netId] = (pos > 0 && neg === 0) ? 'power+'
: (neg > 0 && pos === 0) ? 'power-'
: 'signal';
});
return roles;
}
/* ---------- OPTIMIZACIÓN NIVEL 1: Pesos recalibrados ---------- */
const SCORE_REUSE_STRIP    =  -5;
const SCORE_COMPACT_BONUS  = -10;
const SCORE_FIRST_STRIP    =   8;
const SCORE_NEW_STRIP      =  10;
const SCORE_JUMPER_LENGTH  =  10;
const JUMPER_LENGTH_CAP    =  20;
const SCORE_RAIL_ALIGN     = -12;
const SCORE_PROXIMITY      =  15;
const PROXIMITY_CAP        =  20;
const SCORE_VERT_LED       =  -8;
/* Densidad por defecto: 10 % = el montaje compacto (menos cable). El
   mando separa las piezas a partir de ahí (ver densityTarget). */
const DEFAULT_BALANCE = 0.1;
/* ---------- Placas (módulos) ----------
   Con más de una placa la rejilla lógica es una «serpiente» sobre la placa
   física: dos columnas contiguas pueden caer en placas distintas y quedar
   muy lejos una de otra. Un componente no puede saltar de una placa a otra,
   así que todas sus patas tienen que caer en la misma. Con un solo módulo
   esto no cambia absolutamente nada. */
function moduleIndexOfCol(board, col) {
if (!board) return null;
if (typeof board.moduleIndexOf === 'function') return board.moduleIndexOf(col);
if (typeof board.moduleOfCol === 'function') {
const m = board.moduleOfCol(col);
if (m === null || m === undefined) return null;
if (typeof m === 'number') return m;
if (m.index !== undefined) return m.index;
if (m.band !== undefined) return m.band;
}
/* El tablero de la vista 3D no expone moduleOfCol: solo publica cuántas
   columnas tiene cada placa (moduleCols) y cuántas placas hay. Con eso
   basta, porque las columnas lógicas se reparten en bloques consecutivos
   del mismo tamaño: placa = floor((col - 1) / columnasPorPlaca). */
const per = (typeof board.moduleCols === 'number' && board.moduleCols > 0) ? board.moduleCols
: (typeof board.colsPerModule === 'number' && board.colsPerModule > 0) ? board.colsPerModule
: 0;
if (per > 0) return col < 1 ? 0 : Math.floor((col - 1) / per);
return null;
}
function pinsShareModule(board, pins) {
if (!board || !pins || pins.length < 2) return true;
const first = moduleIndexOfCol(board, pins[0].col);
if (first === null) return true;
for (let i = 1; i < pins.length; i++) {
const p = pins[i];
if (!p || p.col == null) continue;
if (moduleIndexOfCol(board, p.col) !== first) return false;
}
return true;
}
/* Igual, pero agrupando una lista de patas por componente. */
function movesShareModule(board, list) {
if (!board || !list || !list.length) return true;
const byPl = new Map();
for (const np of list) {
if (!byPl.has(np.pl)) byPl.set(np.pl, []);
byPl.get(np.pl).push(np);
}
for (const pins of byPl.values()) if (!pinsShareModule(board, pins)) return false;
return true;
}
/* ---------- M11: Margen de seguridad para encapsulados ----------
   Una celda entera (2,54 mm) de holgura entre cajas, en columnas. Nació
   cuando la caja de una pieza eran sus patas y el margen hacía de cuerpo;
   desde V8.14 la caja **es** el cuerpo dibujado, así que el margen ya no
   añade nada que no esté medido. Se probó a 0 el 3 nov: el cable total
   bajaba de +7,42 % a +5,08 % frente a v9 y el mando de densidad volvía a
   separar en los 18 grupos, **pero el optimizador devolvía un plan peor que
   el de partida** en dos pruebas (su coste ponderado y el objetivo que
   miden las pruebas no coinciden, y con más libertad el desacuerdo se ve).
   Arreglar eso es otro trabajo: aquí se queda en 1, que es lo que había, y
   la deuda queda escrita. */
const BODY_MARGIN = 1;
/* ============================================================
   GEOMETRÍA DE LA PLACA (v10)
   ------------------------------------------------------------
   Dos cosas que el traductor necesitaba saber y no sabía:

   1. **Cada placa tiene sus propios rieles.** En una protoboard real el
      riel + de la placa 1 y el de la placa 2 no se tocan: hace falta un
      cable. Antes el tablero tenía UN nodo `rail-top+` con huecos en todas
      las placas, y el traductor daba por unidos rieles que en la mesa
      están separados: la pila iba al riel de la placa 1, el LED al de la
      placa 2, `verify()` decía «bien» y el circuito real no encendía.
      Ahora el tablero trae un nodo por riel y placa (`rail-top+` en la
      placa 0, `rail-top+@1` en la 1…) y aquí se leen todos.

   2. **La distancia real entre dos huecos.** La columna lógica es una
      tira continua de placa en placa: dos placas apiladas quedan a 63
      columnas «lógicas» y a 0 en la mesa. Para medir cables se usa la
      posición física (placa en su sitio, columna y fila locales), igual
      que el router geométrico. Con una sola placa es la misma cuenta de
      siempre: x = columna, y = fila.

   Se calcula una vez por tablero y se guarda (`WeakMap`). */
const RAIL_ID_RE = /^rail-(top|bot)([+-])(?:@(\d+))?$/;
const POS_KINDS = ['top+', 'bot+'];
const NEG_KINDS = ['bot-', 'top-'];
const GEOM_CACHE = typeof WeakMap === 'function' ? new WeakMap() : null;
function boardGeom(board) {
if (GEOM_CACHE && GEOM_CACHE.has(board)) return GEOM_CACHE.get(board);
const holes = board.holes || [];
let phys = true, cpm = 0, rpm = 0, maxGr = 0;
for (const h of holes) {
if (h.gc == null || h.gr == null || h.lx == null || h.ly == null) { phys = false; break; }
if (h.lx > cpm) cpm = h.lx;
if (h.ly > rpm) rpm = h.ly;
if (h.gr > maxGr) maxGr = h.gr;
}
rpm += 1;
const GR = maxGr + 1;
const physOf = phys
? h => ({ x: h.gc * cpm + h.lx, y: (GR - 1 - h.gr) * rpm + h.ly })
: h => ({ x: h.x, y: h.y });
/* Columna lógica → placa y columna local. Sale de los huecos de tira. */
const colInfo = new Map();
const modules = new Map();
for (const h of holes) {
if (h.rail || h.col == null) continue;
const m = h.module != null ? h.module : 0;
if (!colInfo.has(h.col)) colInfo.set(h.col, { module: m, gc: h.gc, gr: h.gr, lx: h.lx != null ? h.lx : h.col });
let md = modules.get(m);
if (!md) modules.set(m, md = { index: m, first: h.col, last: h.col });
if (h.col < md.first) md.first = h.col;
if (h.col > md.last) md.last = h.col;
}
const moduleList = [...modules.values()].sort((a, b) => a.index - b.index);
moduleList.forEach(md => { md.cols = md.last - md.first + 1; });
/* Rieles: uno por (tipo, placa). */
const rails = [];
const railById = new Map();
if (board.rails && board.nodes) {
board.nodes.forEach((node, id) => {
const m = RAIL_ID_RE.exec(id);
if (!m || !node || !node.holes || !node.holes.length) return;
const h0 = node.holes[0];
const info = {
id, kind: m[1] + m[2], side: m[1], pol: m[2],
module: m[3] != null ? +m[3] : (h0.module != null ? h0.module : 0),
ly: h0.ly != null ? h0.ly : h0.y,
xs: new Set(node.holes.map(h => h.x))
};
rails.push(info);
railById.set(id, info);
});
}
rails.sort((a, b) => a.module - b.module);
const railsOfKind = kind => rails.filter(r => r.kind === kind).map(r => r.id);
/* Posición física del centro de una columna lógica (para puntuar). */
const colPhys = col => {
const c = colInfo.get(col);
if (!c || !phys) return { x: col, y: 0 };
return { x: c.gc * cpm + c.lx, y: (GR - 1 - c.gr) * rpm };
};
const g = { phys, cpm, rpm, GR, physOf, colInfo, colPhys, modules: moduleList, rails, railById, railsOfKind,
moduleOfCol: col => { const c = colInfo.get(col); return c ? c.module : 0; },
moduleOfHole: h => (h && h.module != null ? h.module : 0) };
if (GEOM_CACHE) GEOM_CACHE.set(board, g);
return g;
}
/* Distancia física (pasos de rejilla) entre dos huecos. */
function physDist(geom, a, b) {
const p = geom.physOf(a), q = geom.physOf(b);
return Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
}
/* Densidad → ancho objetivo (en columnas de UNA placa).
   El mando va de 10 % a 95 %: 10 % es «lo más junto posible» (el ancho
   compacto) y 95 % es «toda la placa». En medio, recta. Así cada paso del
   mando hace algo, nunca hay tramo muerto y nunca se reparte un circuito
   por varias placas sólo porque haya más placas: la densidad se mide
   dentro de cada una. */
const DENSITY_MIN = 0.1, DENSITY_MAX = 0.95;
function densityTarget(ratio, compactWidth, boardCols) {
const r = Math.max(DENSITY_MIN, Math.min(DENSITY_MAX, +ratio || 0));
const s = (r - DENSITY_MIN) / (DENSITY_MAX - DENSITY_MIN);
const full = Math.max(compactWidth, boardCols);
return Math.round(compactWidth + s * (full - compactWidth));
}
/* Las cajas de cuerpo viven aquí, en el ámbito del fichero, y no dentro de
   `translateCircuit`: `structOk` —el validador del plan— está anidado en
   `optimizeAssembly`, que es otra función, y desde allí no se ve nada de lo
   que se declara dentro de `translateCircuit`. No es teoría: la primera
   versión de V8.14 llamaba a `getBodyFromObj` desde `structOk` y el
   optimizador se caía con «getBodyFromObj is not defined» mientras el
   reparto normal funcionaba. Lo que necesiten los dos, aquí arriba. */

/* ---------- M11 (CORREGIDA): Colisión 2D Real (Bounding Box) ---------- */
/* El cuerpo de una pieza, en celdas de 2,54 mm. `null` si se dibuja por su
   huella (el transformador, declarado en V8.13) o si el tipo no es del
   montaje. `anclaje` son las celdas que el centro del cuerpo se aparta del
   centro de la huella, positivo hacia donde crece la fila de patas. */
function cuerpoEnCeldas(type) {
const c = type ? CUERPO_MM[type] : null;
if (!c) return null;
return {
largo: c.largo / PITCH_MM,
ancho: c.ancho / PITCH_MM,
anclaje: (c.anclaje || 0) / PITCH_MM
};
}
/* Caja del cuerpo de una pieza: la columna y la fila extremas de sus patas,
   **crecidas hasta el cuerpo dibujado** (V8.14). La caja de las patas sigue
   siendo la base —una pieza nunca reserva menos que sus agujeros— y el
   cuerpo la agranda por igual a los dos lados del centro, que es como se
   dibuja: centrado en su huella. El eje largo del cuerpo va por el eje en
   que las patas están más separadas, igual que lo dibuja el montaje.
   Se recorre en UNA pasada y sin arrays intermedios. La versión anterior
   creaba dos arrays por llamada (`cols`, `rows`), hacía un `indexOf` por
   pata y cerraba con `Math.min(...cols)`; esta función se llama una vez por
   pieza y candidato, y con el perfil en la mano (`node --cpu-prof
   tests/modules.test.js`) era el 32 % del tiempo de todo el traductor. */
function getBodyFromObj(obj, type) {
if (!obj || !obj.pins) return null;
let minC = Infinity, maxC = -Infinity, minR = Infinity, maxR = -Infinity, any = false;
let filaTira = null;
const ver = p => {
if (!p || p.col === undefined || p.row === undefined) return;
any = true;
if (p.col < minC) minC = p.col;
if (p.col > maxC) maxC = p.col;
const r = ROW_IX.get(p.row);
if (r === undefined) return;
if (r < minR) minR = r;
if (r > maxR) maxR = r;
if (filaTira === null) filaTira = p.row;
};
if (Array.isArray(obj.pins)) { for (const p of obj.pins) ver(p); }
else { for (const k in obj.pins) ver(obj.pins[k]); }
if (!any || minR === Infinity) return null;
const cel = cuerpoEnCeldas(type || obj.type);
if (!cel) return { minC, maxC, minR, maxR };
/* Una pieza que va al riel no se dibuja encima de su pata: va **entre la
   pata y el riel**, con la pata doblada (el montaje la dibuja con el centro
   a medio camino). El motor mide en filas de tira y el riel no está en
   `ALL_ROWS`, así que ese medio camino se cuenta: las filas que quedan
   hasta el borde de la tira más el hueco del riel. Sin esto, un LED en `c`
   se cree en `c` mientras el dibujo lo cuelga hasta `a`, y el resistor de
   `a` le pasa por debajo (medido: 2,23 mm² de solape, V8.14). */
if (obj.orientation === 'vertical-to-rail' && filaTira) {
const abajo = ROWS_AE.indexOf(filaTira) >= 0;     /* el riel de 'a'…'e' está más abajo */
const filas = abajo ? ROWS_AE : ROWS_FJ;
const idx = filas.indexOf(filaTira);              /* 0 = la fila pegada al riel */
const centro = minR + (abajo ? -1 : 1) * (idx + 1) / 2;
const medio = cel.largo / PITCH_MM / 2;
const wC = cel.ancho / PITCH_MM;
const cx = (minC + maxC) / 2;
return {
minC: Math.min(minC, cx - wC / 2), maxC: Math.max(maxC, cx + wC / 2),
minR: Math.min(minR, centro - medio), maxR: Math.max(maxR, centro + medio)
};
}
const horizontal = (maxC - minC) >= (maxR - minR);
const wC = horizontal ? cel.largo : cel.ancho;
const wR = horizontal ? cel.ancho : cel.largo;
const cx = (minC + maxC) / 2, cy = (minR + maxR) / 2;
/* El cuerpo cuelga de su anclaje, no del centro de la huella (V8.13): un
   LCD de 36 mm de fondo con las 16 patas en un borde tiene el cuerpo
   **entero** a un lado de ellas. `cy` es el eje de filas, que en esta placa
   crece hacia abajo, así que el signo del anclaje va tal cual. */
const ccy = cy + cel.anclaje;
return {
minC: Math.min(minC, cx - wC / 2), maxC: Math.max(maxC, cx + wC / 2),
minR: Math.min(minR, ccy - wR / 2), maxR: Math.max(maxR, ccy + wR / 2)
};
}
function bodiesCollide(b1, b2) {
if (!b1 || !b2) return false;
const colOverlap = (b1.minC <= b2.maxC + BODY_MARGIN) && (b1.maxC >= b2.minC - BODY_MARGIN);
const rowOverlap = (b1.minR <= b2.maxR) && (b1.maxR >= b2.minR);
return colOverlap && rowOverlap;
}

function translateCircuit(netlist, board, options) {
/* «El montaje más fácil»: búsqueda multi-arranque por encima de este
   mismo algoritmo (ver translateEasiest). Sin la opción, nada cambia. */
if (options && options.easiest) return translateEasiest(netlist, board, options);
const opts = Object.assign({ balanceDensity: DEFAULT_BALANCE, weights: {} }, options || {});
const W = Object.assign({
maxPerStrip: MAX_PER_STRIP,
reuseStrip: SCORE_REUSE_STRIP,
compactBonus: SCORE_COMPACT_BONUS,
firstStrip: SCORE_FIRST_STRIP,
newStrip: SCORE_NEW_STRIP,
jumperLength: SCORE_JUMPER_LENGTH,
jumperLengthCap: JUMPER_LENGTH_CAP,
railAlign: SCORE_RAIL_ALIGN,
proximity: SCORE_PROXIMITY,
proximityCap: PROXIMITY_CAP,
vertLed: SCORE_VERT_LED
}, opts.weights || {});
const placements = [];
const jumpers = [];
const problems = [];
if (!netlist || !netlist.components || !netlist.nets) {
return { placements, jumpers, problems: ['Netlist vacío o malformado.'] };
}
/* Un esquema **sin piezas** no es un montaje vacío: es que no hay nada que
   montar, y hasta hoy se devolvía un resultado vacío sin decirlo. Quien lo
   llamaba no podía distinguir «no había nada» de «algo falló». */
if (!netlist.components.length) {
return { placements, jumpers, problems: ['El esquema no tiene piezas: no hay nada que montar.'] };
}
const geom = boardGeom(board);
const multiBoard = geom.modules.length > 1;
const RAIL_SET = new Set(geom.rails.map(r => r.id));
const isRailRow = row => typeof row === 'string' && RAIL_SET.has(row);
const comps = netlist.components.filter(c => !isSourceType(c.type) && !isExternalType(c.type));
const batteries = netlist.components.filter(c => isSourceType(c.type));
const externals = netlist.components.filter(c => isExternalType(c.type));
const groups = new Map();
const groupOrder = [];
comps.forEach(comp => {
const pins = Object.keys(comp.pins);
if (pins.length < 2) return;
const key = pins.map(p => comp.pins[p]).sort().join('|');
if (!groups.has(key)) { groups.set(key, []); groupOrder.push(key); }
groups.get(key).push(comp);
});
const netSize = {};
Object.keys(netlist.nets).forEach(id => { netSize[id] = netlist.nets[id].length; });
/* OPTIMIZACIÓN NIVEL 2: Clustering funcional */
groupOrder.sort((a, b) => {
const sum = k => k.split('|').reduce((acc, id) => acc + (netSize[id] || 0), 0);
const sizeA = sum(a);
const sizeB = sum(b);
const penaltyA = sizeA > 5 ? 5 : 0;
const penaltyB = sizeB > 5 ? 5 : 0;
return (sizeB - penaltyB) - (sizeA - penaltyA);
});
/* ---------- Rieles de alimentación ----------
   `hubOverride` guía la colocación y sigue moviéndose solo con las redes de
   la fuente, como siempre. `railBus` es el mapa de ruteo: reparte los rieles
   libres entre las demás redes de alimentación (p. ej. el 5 V del
   regulador), así que el resto de su red cuelga del riel con un único
   puente en vez de cablearse punto a punto. Dos redes nunca comparten riel
   (sería un corto) y las redes con más patas eligen primero. */
const netRoles = classifyNets(netlist);
/* Redes de las fuentes DC (batería, fuente V/I): son las que toman riel
   primero. Las fuentes AC quedan fuera a propósito: su red es la señal de
   línea, no una alimentación de riel, y antes se comía los rieles. */
const dcSourceNets = new Set();
netlist.components.forEach(c => {
if (!c || !isSourceType(c.type) || /_ac$/.test(c.type)) return;
Object.keys(c.pins || {}).forEach(pn => { if (c.pins[pn]) dcSourceNets.add(c.pins[pn]); });
});
/* Se reparte por TIPO de riel (superior +, inferior −…): una red de
   alimentación se queda con ese tipo en TODAS las placas, y cada placa
   aporta su propio nodo. Que dos placas compartan red no las une: lo
   hace un cable de riel a riel que tiende el cableado sólo si la red se
   usa de verdad en las dos (ver `routeAssembly`). */
const hubOverride = {};
const railKindOf = {};
if (board.rails) {
const posKinds = POS_KINDS.filter(k => geom.railsOfKind(k).length);
const negKinds = NEG_KINDS.filter(k => geom.railsOfKind(k).length);
const sourceNets = role => Object.keys(netlist.nets)
.filter(n => netRoles[n] === role && dcSourceNets.has(n))
.sort((a, b) => (netSize[b] || 0) - (netSize[a] || 0));
sourceNets('power+').slice(0, posKinds.length).forEach((net, i) => { railKindOf[net] = posKinds[i]; hubOverride[net] = geom.railsOfKind(posKinds[i]); });
sourceNets('power-').slice(0, negKinds.length).forEach((net, i) => { railKindOf[net] = negKinds[i]; hubOverride[net] = geom.railsOfKind(negKinds[i]); });
}
const railBus = {};
Object.keys(hubOverride).forEach(net => { railBus[net] = hubOverride[net].slice(); });
if (board.rails) {
const taken = new Set(Object.values(railKindOf));
const freePos = POS_KINDS.filter(k => geom.railsOfKind(k).length && !taken.has(k));
const freeNeg = NEG_KINDS.filter(k => geom.railsOfKind(k).length && !taken.has(k));
const pending = role => Object.keys(netlist.nets)
.filter(n => netRoles[n] === role && !railBus[n])
.sort((a, b) => (netSize[b] || 0) - (netSize[a] || 0));
pending('power+').slice(0, freePos.length).forEach((net, i) => { railKindOf[net] = freePos[i]; railBus[net] = geom.railsOfKind(freePos[i]); });
pending('power-').slice(0, freeNeg.length).forEach((net, i) => { railKindOf[net] = freeNeg[i]; railBus[net] = geom.railsOfKind(freeNeg[i]); });
}
function railHasHoleAt(rn, col) {
const r = geom.railById.get(rn);
return !!(r && r.xs.has(col));
}
/* Filas desde las que una pata de LED llega al riel. Se mide con la fila
   LOCAL de la placa: con placas apiladas la `y` global del riel de la
   placa de arriba está a 17 filas de cualquier `board.layout[r]` y antes
   no salía ningún candidato (el LED nunca iba al riel en esa placa). */
function rowsForRail(rn, maxSpan) {
const r = geom.railById.get(rn);
if (!r) return [];
const candidates = r.side === 'top' ? ROWS_FJ : ROWS_AE;
return candidates
.map(row => ({ row, dist: Math.abs(board.layout[row] - r.ly) }))
.filter(x => x.dist <= maxSpan)
.sort((a, b) => a.dist - b.dist)
.map(x => x.row);
}
const occupancy = new Map();
const stripCount = {};
const stripNet = {};
const netToStrips = new Map();
const halfOfRow = row => (ROWS_AE.includes(row) ? 'ae' : 'fj');
/* Caché numérica de huecos y de nodos por (columna, fila). `findHole` y
   `nodeId` se llaman una vez por pata y candidato —millones de veces al
   colocar cien piezas— y construir la cadena `${col}${row}` y buscarla en
   un mapa era buena parte del coste. La placa no cambia en toda la
   traducción, así que el índice vale de principio a fin; vive dentro de
   `translateCircuit`, así que no se hereda de una llamada a otra. */
const HOLE_STRIDE = 16;
const holeCache = [];
const nodeCache = [];
function findHole(col, row) {
if (isRailRow(row)) {
const node = board.nodes.get(row);
if (!node) return null;
return node.holes.find(h => h.x === col) || null;
}
if (col < 1 || col > board.cols) return null;
const k = col * HOLE_STRIDE + ROW_IX.get(row);
let h = holeCache[k];
if (h === undefined) { h = board.holeById(`${col}${row}`) || null; holeCache[k] = h; }
return h;
}
function nodeId(col, row) {
if (isRailRow(row)) return row;
const k = col * HOLE_STRIDE + ROW_IX.get(row);
let id = nodeCache[k];
if (id === undefined) { id = `col${col}-${halfOfRow(row)}`; nodeCache[k] = id; }
return id;
}
function parseNodeCol(id) {
if (isRailRow(id)) return -1;
return parseInt(id.slice(3, id.indexOf('-')), 10);
}
/* Distancia física entre dos columnas lógicas: con una placa es |Δcol|;
   con varias suma el salto real entre placas (apiladas, una al lado). */
function colDist(c1, c2) {
if (!geom.phys) return Math.abs(c1 - c2);
const a = geom.colPhys(c1), b = geom.colPhys(c2);
return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}
/* Distancia de una tira (o un riel) a una columna. Un riel está «a 0» de
   las columnas de SU placa; el de otra placa está tan lejos como la otra
   placa. Antes cualquier riel valía 0 aunque estuviese en otra placa. */
function nodeToColDist(nid, col) {
if (isRailRow(nid)) {
const r = geom.railById.get(nid);
if (!r || r.module === geom.moduleOfCol(col)) return 0;
let best = Infinity;
r.xs.forEach(x => { const d = colDist(x, col); if (d < best) best = d; });
return best;
}
return colDist(parseNodeCol(nid), col);
}
function pinLimitForNet(net) {
if (net == null) return 1;
const stripsNeeded = Math.ceil((netSize[net] || 0) / W.maxPerStrip);
return stripsNeeded >= 2 ? W.maxPerStrip - 1 : W.maxPerStrip;
}
function canPlacePin(col, row, net) {
const h = findHole(col, row);
if (!h) return false;
if (occupancy.has(h.id)) return false;
const node = nodeId(col, row);
if (!isRailRow(row) && (stripCount[node] || 0) >= pinLimitForNet(net)) return false;
if (net == null) {
return (stripCount[node] || 0) === 0;
}
if (stripNet[node] !== undefined && stripNet[node] !== net) return false;
return true;
}
function placePin(col, row, net, ref) {
const h = findHole(col, row);
if (!h) return;
occupancy.set(h.id, ref);
const node = nodeId(col, row);
stripCount[node] = (stripCount[node] || 0) + 1;
stripNet[node] = net;
let s = netToStrips.get(net);
if (!s) { s = new Set(); netToStrips.set(net, s); }
s.add(node);
}
function removePin(col, row) {
const h = findHole(col, row);
if (!h) return;
occupancy.delete(h.id);
const node = nodeId(col, row);
const net = stripNet[node];
stripCount[node] = (stripCount[node] || 0) - 1;
if (stripCount[node] <= 0) {
delete stripCount[node];
delete stripNet[node];
const s = netToStrips.get(net);
if (s) { s.delete(node); if (s.size === 0) netToStrips.delete(net); }
}
}
function collidesWithPlacements(newBody) {
if (!newBody) return false;
for (const pl of placements) {
if (pl.external || isSourceType(pl.type)) continue;
const eb = getBodyFromObj(pl);
if (bodiesCollide(newBody, eb)) return true;
}
return false;
}
/* ---------- Contexto de una pasada de colocación (v10.1, rendimiento) ----------
   `tryPlaceComponent` prueba cada pieza en todas las columnas de la placa y
   con todas sus orientaciones. Dentro de esa pasada las piezas ya colocadas
   NO se mueven, así que sus cajas y el índice de redes se pueden calcular
   **una vez** y reutilizar en todos los candidatos. Antes se recalculaba la
   caja de cada pieza colocada —recorriendo sus patas con `for…in`— por cada
   candidato: con 100 piezas en 3 × 3 eran millones de recorridos y 9,3 s.
   El contexto se tira al terminar la pasada: no hay caché que invalidar. */
function placementContext() {
const bodies = [];
const byNet = new Map();
placements.forEach((pl, idx) => {
if (!pl.external && !isSourceType(pl.type)) {
const b = getBodyFromObj(pl);
if (b) bodies.push(b);
}
/* El índice lleva TODAS las piezas, también las fuentes: `proximityPenalty`
   las cuenta. Una pieza con dos patas en la misma red entra una sola vez. */
const pins = pl.pins;
if (!pins) return;
for (const pn in pins) {
const q = pins[pn];
if (!q || q.net == null) continue;
let list = byNet.get(q.net);
if (!list) byNet.set(q.net, list = []);
if (list[list.length - 1] !== idx) list.push(idx);
}
});
return { bodies, byNet };
}
function hasAnyBodyCollision() {
const bodies = [];
for (const pl of placements) {
if (pl.external || isSourceType(pl.type)) continue;
const b = getBodyFromObj(pl);
if (b) bodies.push(b);
}
for (let i = 0; i < bodies.length; i++) {
for (let j = i + 1; j < bodies.length; j++) {
if (bodiesCollide(bodies[i], bodies[j])) return true;
}
}
return false;
}
function candidatePositions(comp, col) {
const spec = COMPONENT_SPECS[comp.type];
if (!spec) return [];
const pinNames = spec.pinNames || Object.keys(comp.pins);
const nets = pinNames.map(n => comp.pins[n]);
const out = [];
if (spec.special === 'pushbutton') {
   const rTop = 'f', rBot = 'e';
   out.push({
     pins: [
       { col, row: rTop, net: nets[0], pinName: pinNames[0] }, { col, row: rBot, net: nets[1], pinName: pinNames[1] },
       { col: col + 1, row: rTop, net: nets[2], pinName: pinNames[2] }, { col: col + 1, row: rBot, net: nets[3], pinName: pinNames[3] }
     ], orientation: 'vertical', row: rTop
   });
   out.push({
     pins: [
       { col: col + 1, row: rTop, net: nets[0], pinName: pinNames[0] }, { col: col + 1, row: rBot, net: nets[1], pinName: pinNames[1] },
       { col, row: rTop, net: nets[2], pinName: pinNames[2] }, { col, row: rBot, net: nets[3], pinName: pinNames[3] }
     ], orientation: 'vertical', row: rTop
   });
   return out;
 }
 if (spec.special === 'transistor') {
   const pinout = (Array.isArray(comp.pinout) && comp.pinout.length === 3)
     ? comp.pinout
     : (comp.package === 'TO-220' ? ['B','C','E'] : ['E','B','C']);
   const allPresent = pinout.every(n => Object.prototype.hasOwnProperty.call(comp.pins, n));
   if (!allPresent) return out;
   for (const row of ALL_ROWS) {
     out.push({
       pins: pinout.map((name, i) => ({ col: col + i, row, net: comp.pins[name], pinName: name })),
       orientation: 'horizontal', row, _pinout: pinout
     });
     const rev = [...pinout].reverse();
     out.push({
       pins: rev.map((name, i) => ({ col: col + i, row, net: comp.pins[name], pinName: name })),
       orientation: 'horizontal', row, _pinout: rev
     });
   }
   return out;
 }
 if (spec.special === 'acs712') {
   const topN = ['IP+', 'IP-'];
   /* El módulo de protoboard trae la cabecera en este orden: VCC · OUT · GND. */
   const botN = ['VCC', 'OUT', 'GND'];
   const make = (rowTop, rowBot, mirror) => {
     const tc = i => mirror ? col + (1 - i) : col + i;
     const bc = i => mirror ? col + (2 - i) : col + i;
     const pins = [];
     topN.forEach((name, i) => pins.push({ col: tc(i), row: rowTop, net: comp.pins[name], pinName: name }));
     botN.forEach((name, i) => pins.push({ col: bc(i), row: rowBot, net: comp.pins[name], pinName: name }));
     return { pins, orientation: 'dip', row: rowTop };
   };
   out.push(make('f', 'e', false));
   out.push(make('e', 'f', false));
   out.push(make('f', 'e', true));
   out.push(make('e', 'f', true));
   return out;
 }
 if (spec.special === 'dip') {
   const half = Math.ceil(pinNames.length / 2);
   const top = pinNames.slice(0, half);
   const bot = pinNames.slice(half).reverse();
   const make = (rowTop, rowBot, mirror) => {
     const at = i => mirror ? col + (half - 1 - i) : col + i;
     const pins = [];
     top.forEach((name, i) => pins.push({ col: at(i), row: rowTop, net: comp.pins[name], pinName: name }));
     bot.forEach((name, i) => pins.push({ col: at(i), row: rowBot, net: comp.pins[name], pinName: name }));
     return { pins, orientation: 'dip', row: rowTop };
   };
   out.push(make('f', 'e', false));
   out.push(make('e', 'f', false));
   out.push(make('f', 'e', true));
   out.push(make('e', 'f', true));
   return out;
 }
 if (spec.verticalPairs) {
   for (const [r0, r1] of spec.verticalPairs) {
     out.push({
       pins: [
         { col, row: r0, net: nets[0], pinName: pinNames[0] },
         { col, row: r1, net: nets[1], pinName: pinNames[1] }
       ], orientation: 'vertical', row: r0
     });
   }
 }
 if (spec.step) {
   for (const row of ALL_ROWS) {
     out.push({
       pins: pinNames.map((n, i) => ({ col: col + i * spec.step, row, net: comp.pins[n], pinName: n })),
       orientation: 'horizontal', row
     });
     const rev = [...pinNames].reverse();
     out.push({
       pins: rev.map((n, i) => ({ col: col + i * spec.step, row, net: comp.pins[n], pinName: n })),
       orientation: 'horizontal', row
     });
   }
 }
 if (spec.rail && pinNames.length === 2) {
   for (let idx = 0; idx < 2; idx++) {
     const rails = hubOverride[nets[idx]] || [];
     for (const rn of rails) {
       if (!railHasHoleAt(rn, col)) continue;
       for (const row of rowsForRail(rn, spec.railSpan)) {
         out.push({
           pins: [
             { col, row: idx === 0 ? rn : row, net: nets[0], pinName: pinNames[0] },
             { col, row: idx === 1 ? rn : row, net: nets[1], pinName: pinNames[1] }
           ],
           orientation: 'vertical-to-rail', row
         });
       }
     }
   }
 }
 return out;
}
function configFits(config, ctx, type) {
for (const p of config.pins) if (!canPlacePin(p.col, p.row, p.net)) return false;
if (!pinsShareModule(board, config.pins)) return false;
const newBody = getBodyFromObj(config, type);
const bodies = ctx ? ctx.bodies : null;
if (bodies) {
for (const b of bodies) if (bodiesCollide(newBody, b)) return false;
} else if (collidesWithPlacements(newBody)) return false;
return true;
}
function proximityPenalty(config, ctx) {
if (placements.length === 0) return 0;
/* Sin arrays intermedios: la versión anterior hacía tres arrays por
   llamada (`myNets`, `cols` y el `plNets` de cada pieza) y buscaba con
   `indexOf`, y esto se ejecuta una vez por pieza colocada y candidato. */
let minC = Infinity, maxC = -Infinity;
for (const p of config.pins) { if (p.col < minC) minC = p.col; if (p.col > maxC) maxC = p.col; }
/* Con el contexto, se pregunta por las redes del candidato en vez de
   recorrer todas las piezas: el resultado es el mismo —se suma en el orden
   de `placements`— y el coste pasa de «piezas × patas» a «patas del
   candidato + piezas que comparten red». */
if (ctx) {
const hit = new Set();
for (const p of config.pins) {
const list = ctx.byNet.get(p.net);
if (list) for (const i of list) hit.add(i);
}
if (hit.size === 0) return 0;
const idxs = [...hit].sort((a, b) => a - b);
let penalty = 0;
for (const i of idxs) {
const pl = placements[i];
const dMid = multiBoard
? (colDist(minC, pl._minCol) + colDist(maxC, pl._maxCol)) / 2
: Math.abs((pl._minCol + pl._maxCol) / 2 - (minC + maxC) / 2);
penalty += Math.min(dMid, W.proximityCap);
}
return penalty * W.proximity;
}
let penalty = 0;
for (const pl of placements) {
let shares = false;
const pins = pl.pins;
if (pins) {
for (const pn in pins) {
const q = pins[pn];
if (!q) continue;
for (const p of config.pins) if (p.net === q.net) { shares = true; break; }
if (shares) break;
}
}
if (!shares) continue;
/* Media de las distancias entre extremos = distancia entre centros con
   una placa; con varias placas cuenta el salto físico entre ellas. */
const dMid = multiBoard
? (colDist(minC, pl._minCol) + colDist(maxC, pl._maxCol)) / 2
: Math.abs((pl._minCol + pl._maxCol) / 2 - (minC + maxC) / 2);
penalty += Math.min(dMid, W.proximityCap);
}
return penalty * W.proximity;
}
function jumperCostScore(config) {
let cost = 0;
const seen = new Set();
for (const p of config.pins) {
const node = nodeId(p.col, p.row);
if (seen.has(node)) continue;
seen.add(node);
if (stripNet[node] === p.net) {
cost += W.reuseStrip;
if ((stripCount[node] || 0) >= 2) cost += W.compactBonus;
} else {
const existing = netToStrips.get(p.net);
const nStrips = existing ? existing.size : 0;
if (nStrips === 0) {
cost += W.firstStrip;
} else {
cost += W.newStrip;
let minD = Infinity;
for (const otherNode of existing) {
const d = nodeToColDist(otherNode, p.col);
if (d < minD) minD = d;
}
if (Number.isFinite(minD)) cost += Math.min(minD, W.jumperLengthCap) * W.jumperLength;
}
}
}
return cost;
}
function railAlignmentScore(config) {
let bonus = 0;
for (const p of config.pins) {
if (isRailRow(p.row)) { bonus += W.railAlign * 2; continue; }
const rails = hubOverride[p.net];
if (!rails) continue;
for (const rn of rails) {
if (railHasHoleAt(rn, p.col)) { bonus += W.railAlign; break; }
}
}
return bonus;
}
function configScore(config, ctx) {
const oriBonus = (config.orientation === 'vertical' && config.pins.length === 2) ? W.vertLed : 0;
return jumperCostScore(config)
+ railAlignmentScore(config)
+ oriBonus
+ proximityPenalty(config, ctx);
}
function stripFreedom(config) {
let cap = 0;
const seen = new Set();
for (const p of config.pins) {
const node = nodeId(p.col, p.row);
if (seen.has(node)) continue;
seen.add(node);
cap += pinLimitForNet(p.net) - (stripCount[node] || 0);
}
return cap;
}
function commitConfig(comp, config) {
const pinNames = Object.keys(comp.pins);
const byName = new Map();
for (const p of config.pins) if (p.pinName) byName.set(p.pinName, p);
const placedPins = {};
for (let i = 0; i < pinNames.length; i++) {
const pn = pinNames[i];
const p = byName.get(pn) || config.pins[i];
placePin(p.col, p.row, p.net, comp.ref);
const h = findHole(p.col, p.row);
placedPins[pn] = Object.assign({}, h, { net: p.net, col: p.col, row: p.row });
}
const cols = config.pins.map(p => p.col);
const placement = {
ref: comp.ref, type: comp.type,
col: Math.min(...cols), orientation: config.orientation, row: config.row,
pins: placedPins, _minCol: Math.min(...cols), _maxCol: Math.max(...cols)
};
if (TRANSISTOR_TYPES.indexOf(comp.type) >= 0) {
if (config._pinout) placement.pinout = [...config._pinout];
if (comp.subtype) placement.subtype = comp.subtype;
if (comp.package) placement.package = comp.package;
if (!placement.pinout) placement.pinout = comp.pinout || ['E','B','C'];
if (!placement.subtype) placement.subtype = (comp.type === 'pnp') ? 'PNP' : 'NPN';
if (!placement.package) placement.package = 'TO-92';
}
if (comp.type === 'regulator') {
placement.package = comp.package || 'TO-220';
placement.subtype = comp.subtype || '7805';
}
if (comp.type === 'lm358' || comp.type === 'lm311') {
    placement.package = 'DIP-8';
    placement.subtype = comp.type.toUpperCase();
}
if (comp.bands) placement.bands = Object.assign({}, comp.bands);
if (comp.color) placement.color = comp.color;
placements.push(placement);
}
function tryPlaceComponent(comp) {
let best = null, bestScore = Infinity, bestFreedom = -Infinity;
/* Las piezas ya colocadas no se mueven en esta pasada: sus cajas y el
   índice de redes se calculan una vez y sirven para todos los candidatos. */
const ctx = placementContext();
for (let col = 1; col <= board.cols; col++) {
const configs = candidatePositions(comp, col);
for (const cfg of configs) {
if (!configFits(cfg, ctx, comp.type)) continue;
const sc = configScore(cfg, ctx);
const freedom = stripFreedom(cfg);
if (sc < bestScore || (sc === bestScore && freedom > bestFreedom)) {
bestScore = sc;
bestFreedom = freedom;
best = cfg;
}
}
}
return best;
}
const pending = [];
groupOrder.forEach(key => {
groups.get(key).forEach(comp => {
const config = tryPlaceComponent(comp);
if (!config) { pending.push(comp); return; }
commitConfig(comp, config);
});
});
function buildClusters() {
const parent = new Map();
const find = x => { if (!parent.has(x)) parent.set(x, x); let r = x; while (parent.get(r) !== r) r = parent.get(r); while (parent.get(x) !== r) { const n = parent.get(x); parent.set(x, r); x = n; } return r; };
const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
const nodeToIdx = new Map();
placements.forEach((pl, idx) => {
if (isSourceType(pl.type)) return;
Object.values(pl.pins).forEach(h => {
if (!h || !h.node) return;
if (!nodeToIdx.has(h.node)) nodeToIdx.set(h.node, []);
nodeToIdx.get(h.node).push(idx);
});
});
for (const list of nodeToIdx.values()) for (let i = 1; i < list.length; i++) union(list[0], list[i]);
const groupsMap = new Map();
placements.forEach((pl, idx) => {
if (isSourceType(pl.type)) return;
const r = find(idx);
if (!groupsMap.has(r)) groupsMap.set(r, []);
groupsMap.get(r).push(pl);
});
return [...groupsMap.values()];
}
function shiftCluster(cluster, delta) {
if (delta === 0) return true;
for (const pl of cluster) {
if (pl._minCol + delta < 1 || pl._maxCol + delta > board.cols) return false;
}
const oldPins = [];
for (const pl of cluster) for (const pn of Object.keys(pl.pins)) {
const p = pl.pins[pn];
oldPins.push({ col: p.col, row: p.row, net: p.net, ref: pl.ref, pn, pl });
}
for (const o of oldPins) removePin(o.col, o.row);
const newPositions = []; let ok = true;
 for (const o of oldPins) {
   const nc = o.col + delta;
   const h = findHole(nc, o.row);
   if (!h || !canPlacePin(nc, o.row, o.net)) { ok = false; break; }
   placePin(nc, o.row, o.net, o.ref);
   newPositions.push({ pl: o.pl, pn: o.pn, col: nc, row: o.row, net: o.net });
 }
 if (ok && !movesShareModule(board, newPositions)) ok = false;
 if (ok && hasAnyBodyCollision()) ok = false;
 if (!ok) {
   for (const np of newPositions) removePin(np.col, np.row);
   for (const o of oldPins) placePin(o.col, o.row, o.net, o.ref);
   return false;
 }
 for (const np of newPositions) {
   const h = findHole(np.col, np.row);
   np.pl.pins[np.pn] = Object.assign({}, h, { net: np.net, col: np.col, row: np.row });
 }
 for (const pl of cluster) {
   const cols = Object.values(pl.pins).map(p => p.col);
   pl._minCol = Math.min(...cols); pl._maxCol = Math.max(...cols); pl.col = pl._minCol;
 }
 return true;
}
function compact() {
let changed = true, iter = 0;
while (changed && iter < 60) {
changed = false; iter++;
const clusters = buildClusters();
clusters.sort((a, b) => Math.max(...b.map(p => p._minCol)) - Math.max(...a.map(p => p._minCol)));
for (const c of clusters) while (shiftCluster(c, -1)) changed = true;
}
}
compact();
/* ---------- Densidad (v10) ----------
   Se mide y se aplica DENTRO de cada placa. Antes el objetivo era una
   fracción del ancho de TODAS las placas juntas: con 2 placas el 60 %
   empujaba medio circuito a la segunda (y con eso nacían cables entre
   placas y, con los rieles compartidos, circuitos abiertos); y como los
   bloques se escalaban desde la columna 1, el ancho no crecía con el
   mando (15, 17, 16, 25, 10 columnas al subirlo en 2 × 2).

   Ahora, por placa:
     · ancho compacto  = lo que ocupan sus bloques tras `compact()`;
     · ancho objetivo  = `densityTarget()` (10 % compacto … 95 % placa);
     · los bloques (piezas que comparten tira) se reparten dejando el
       hueco que sobra en partes iguales entre ellos, moviendo primero el
       de la derecha. Es una cuenta directa, no iterativa: el mismo mando
       da siempre el mismo ancho y subirlo nunca lo estrecha.
   Un bloque solo no se puede abrir sin poner cables; eso lo hace el
   optimizador global, que recibe el ancho objetivo de cada placa
   (`opts.spreadTargets`) y lo persigue por los dos lados. */
const balanceInfo = { applied: false, densityBefore: 1, densityAfter: 1, passes: 0, vMoved: 0, targets: {} };
const clusterModule = cluster => geom.moduleOfCol(cluster[0]._minCol);
const moduleSpan = m => {
let lo = Infinity, hi = -Infinity;
placements.forEach(p => {
if (isSourceType(p.type) || p._minCol == null || geom.moduleOfCol(p._minCol) !== m.index) return;
if (p._minCol < lo) lo = p._minCol;
if (p._maxCol > hi) hi = p._maxCol;
});
return isFinite(lo) ? { lo, hi, w: hi - lo + 1 } : null;
};
if (placements.length > 0 && opts.balanceDensity > 0) {
const spreadTargets = {};
let before = 0, after = 0, cpmRef = 0;
for (const m of geom.modules) {
const span0 = moduleSpan(m);
if (!span0) continue;
const target = densityTarget(opts.balanceDensity, span0.w, m.cols);
spreadTargets[m.index] = target;
balanceInfo.targets[m.index] = target;
if (span0.w / m.cols > before) { before = span0.w / m.cols; cpmRef = m.cols; }
const clusters = buildClusters().filter(c => clusterModule(c) === m.index)
.map(c => ({ c, lo: Math.min(...c.map(p => p._minCol)), hi: Math.max(...c.map(p => p._maxCol)) }))
.sort((a, b) => a.lo - b.lo);
const extra = target - span0.w;
if (clusters.length >= 2 && extra > 0) {
balanceInfo.passes = 1;
const gap = extra / (clusters.length - 1);
/* De derecha a izquierda: así el sitio al que va cada bloque ya está
   libre. Si no cabe exacto, se prueba con un paso menos. */
for (let i = clusters.length - 1; i >= 1; i--) {
let delta = Math.round(gap * i);
const room = m.last - clusters[i].hi;
if (delta > room) delta = room;
while (delta > 0 && !shiftCluster(clusters[i].c, delta)) delta--;
}
}
}
opts.spreadTargets = spreadTargets;
for (const m of geom.modules) { const s = moduleSpan(m); if (s && s.w / m.cols > after) after = s.w / m.cols; }
balanceInfo.densityBefore = before;
balanceInfo.densityAfter = after;
balanceInfo.applied = after > before + 1e-9;
balanceInfo._cpm = cpmRef;
}
function shiftComponentVertical(comp, deltaRows, rows) {
if (deltaRows === 0) return true;
const pinNames = Object.keys(comp.pins);
const newPositions = [];
for (const pn of pinNames) {
const p = comp.pins[pn];
if (isRailRow(p.row)) return false;
const rowIdx = rows.indexOf(p.row);
if (rowIdx < 0) return false;
const newRowIdx = rowIdx + deltaRows;
if (newRowIdx < 0 || newRowIdx >= rows.length) return false;
newPositions.push({ pn, col: p.col, row: rows[newRowIdx], net: p.net });
}
pinNames.forEach(pn => removePin(comp.pins[pn].col, comp.pins[pn].row));
let ok = true;
for (const np of newPositions) if (!findHole(np.col, np.row) || !canPlacePin(np.col, np.row, np.net)) { ok = false; break; }
 if (ok) {
   const oldPinsBackup = {};
   pinNames.forEach(pn => oldPinsBackup[pn] = Object.assign({}, comp.pins[pn]));
   for (const np of newPositions) {
     comp.pins[np.pn] = Object.assign({}, comp.pins[np.pn], { col: np.col, row: np.row });
   }
   if (hasAnyBodyCollision()) ok = false;
   pinNames.forEach(pn => comp.pins[pn] = oldPinsBackup[pn]);
 }
 if (!ok) { pinNames.forEach(pn => placePin(comp.pins[pn].col, comp.pins[pn].row, comp.pins[pn].net, comp.ref)); return false; }
 for (const np of newPositions) {
   placePin(np.col, np.row, np.net, comp.ref);
   const h = findHole(np.col, np.row);
   comp.pins[np.pn] = Object.assign({}, h, { net: np.net, col: np.col, row: np.row });
 }
 comp.row = newPositions[0].row;
 return true;
}
function verticalBalance() {
const halves = { ae: ROWS_AE, fj: ROWS_FJ };
let moved = 0;
for (const halfName of ['ae', 'fj']) {
const rows = halves[halfName];
const relevant = placements.filter(p => {
if (isSourceType(p.type) || p.type === 'pushbutton') return false;
if (TRANSISTOR_TYPES.indexOf(p.type) >= 0) return false;
const pinRows = Object.values(p.pins).filter(h => h).map(h => h.row);
if (pinRows.some(r => isRailRow(r))) return false;
return pinRows.length > 0 && pinRows.every(r => rows.includes(r));
});
if (relevant.length < 2) continue;
relevant.sort((a, b) => {
const aRow = a.pins[Object.keys(a.pins)[0]].row;
const bRow = b.pins[Object.keys(b.pins)[0]].row;
return rows.indexOf(aRow) - rows.indexOf(bRow);
});
const n = relevant.length; 
for (let i = 0; i < n; i++) {
const t = n === 1 ? 0 : i / (n - 1);
const targetIdx = Math.round(t * (rows.length - 1));
const pl = relevant[i];
const currentIdx = rows.indexOf(pl.pins[Object.keys(pl.pins)[0]].row);
let delta = targetIdx - currentIdx;
if (delta === 0) continue;
let step = Math.abs(delta), sign = delta > 0 ? 1 : -1;
while (step > 0) { if (shiftComponentVertical(pl, step * sign, rows)) { moved++; break; } step--; }
}
}
return moved;
}
balanceInfo.vMoved = verticalBalance();
let placedInRetry = 0;
if (pending.length > 0) {
let retryPass = 0;
let remaining = pending.slice();
while (remaining.length > 0 && retryPass < 3) {
retryPass++;
const still = [];
for (const comp of remaining) {
const config = tryPlaceComponent(comp);
if (!config) { still.push(comp); continue; }
commitConfig(comp, config);
placedInRetry++;
}
if (still.length === remaining.length) break;
remaining = still;
}
/* Reparación (v10): si una pieza sigue sin sitio, se prueba a sacar UNA
   de las ya colocadas, meter la que falta y volver a colocar la sacada
   donde mejor le venga. Es lo que hace cualquiera al montar: «quito este
   LED, pongo la resistencia y el LED lo corro». Se acepta sólo si caben
   las dos; si no, todo vuelve exactamente a como estaba. El número de
   intentos está acotado para que un circuito que no cabe de ninguna
   manera (tablero diminuto) no se quede pensando. */
const compByRef = new Map(comps.map(c => [c.ref, c]));
let repairBudget = 80;
const unplace = pl => { Object.values(pl.pins).forEach(h => { if (h) removePin(h.col, h.row); }); placements.splice(placements.indexOf(pl), 1); };
const replace = (pl, idx) => { Object.values(pl.pins).forEach(h => { if (h) placePin(h.col, h.row, h.net, pl.ref); }); placements.splice(idx, 0, pl); };
remaining = remaining.filter(comp => {
for (const pl of placements.slice()) {
if (repairBudget-- <= 0) return true;
if (isSourceType(pl.type) || pl.external || !compByRef.has(pl.ref)) continue;
const idx = placements.indexOf(pl);
unplace(pl);
const cfg = tryPlaceComponent(comp);
if (cfg) {
commitConfig(comp, cfg);
const mine = placements[placements.length - 1];
const cfg2 = tryPlaceComponent(compByRef.get(pl.ref));
if (cfg2) { commitConfig(compByRef.get(pl.ref), cfg2); placedInRetry++; return false; }
unplace(mine);
}
replace(pl, idx);
}
return true;
});
remaining.forEach(comp => problems.push(`${comp.ref}: sin sitio libre.`));
if (placedInRetry > 0) {
let after = 0;
for (const m of geom.modules) { const s = moduleSpan(m); if (s && s.w / m.cols > after) after = s.w / m.cols; }
balanceInfo.densityAfter = after;
}
}
/* Cableado: la misma rutina que usa el optimizador (ver routeAssembly). */
const placeProblems = problems.slice();
const assembly = routeAssembly(board, netlist, placements, hubOverride, railBus);
assembly.problems.forEach(p => problems.push(p));
const result = { placements: assembly.placements, jumpers: assembly.jumpers, problems, totalLength: assembly.totalLength, balance: balanceInfo, netRoles, netRails: railBus };
result.verify = verify(netlist, result);
/* ---------- OPTIMIZACIÓN GLOBAL (opt-in) ---------- */
let final = result;
if (opts.optimize) {
const improved = optimizeAssembly(netlist, board, result, hubOverride, railBus, opts);
if (improved) final = improved;
}
/* Cableado final con distancias REALES (ver `exact` en routeAssembly):
   la colocación ya está decidida; aquí sólo se vuelve a elegir qué tira
   se une con cuál midiendo el camino que de verdad tendrá el cable.
   No siempre gana: con el canal libre, la cuenta a vuelo de pájaro ya
   acierta y a veces reparte mejor los extremos. Así que, si se va a
   rutear, se rutean LOS DOS cableados y se queda el que de verdad sale
   mejor (longitud + cruces + solapes); el otro se descarta. */
let exactCand = null;
{
const comps = final.placements.filter(p => !p.external && !isSourceType(p.type));
const exactAsm = routeAssembly(board, netlist, comps, hubOverride, railBus, { exact: true });
const cand = Object.assign({}, final, {
placements: exactAsm.placements, jumpers: exactAsm.jumpers,
problems: placeProblems.concat(exactAsm.problems), totalLength: exactAsm.totalLength
});
cand.verify = verify(netlist, cand, railBus);
/* Si sale exactamente el mismo cableado no hay nada que comparar: así
   no se rutea dos veces lo mismo (el ruteo es lo más caro). */
const sig = r => r.jumpers.map(j => j.a.hole.id + '>' + j.b.hole.id).join(' ');
if (!final.verify.ok && cand.verify.ok) final = cand;
else if (cand.verify.ok && sig(cand) !== sig(final)) exactCand = cand;
}
/* El clasificador y el bus de rieles valen para cualquier montaje devuelto. */
final.netRoles = netRoles;
final.netRails = railBus;
/* El optimizador global puede volver a juntar lo que el balance había
   repartido: su objetivo penaliza el área ocupada, así que en circuitos
   pequeños deshace el reparto entero. El informe de Densidad tiene que
   decir lo que ha quedado DE VERDAD en el tablero que se devuelve, no lo
   que consiguió el balance antes de que el optimizador entrase; si no,
   el panel anuncia un cambio que el usuario no ve por ninguna parte. */
{
/* Por placa, igual que el objetivo: ancho de la placa más llena entre
   las columnas de esa placa. */
const spans = new Map();
final.placements.forEach(p => {
if (isSourceType(p.type) || p.external || typeof p._minCol !== 'number') return;
const m = geom.moduleOfCol(p._minCol), s = spans.get(m);
if (!s) spans.set(m, { lo: p._minCol, hi: p._maxCol });
else { if (p._minCol < s.lo) s.lo = p._minCol; if (p._maxCol > s.hi) s.hi = p._maxCol; }
});
let after = 0;
spans.forEach((s, m) => {
const md = geom.modules.find(x => x.index === m);
const d = (s.hi - s.lo + 1) / (md ? md.cols : board.cols);
if (d > after) after = d;
});
if (spans.size) {
balanceInfo.densityAfter = after;
balanceInfo.applied = after > balanceInfo.densityBefore + 1e-9;
}
}
/* ---------- RUTEO GEOMÉTRICO (A* + rip-up & reroute) ---------- */
if (opts.geometric !== false) {
geometricReroute(board, netlist, final, hubOverride);
if (exactCand) {
geometricReroute(board, netlist, exactCand, hubOverride);
const score = r => (r.totalLength || 0) + 8 * (r.crossings || 0) + 2 * (r.overlaps || 0);
if (score(exactCand) < score(final)) {
['netRoles', 'netRails', 'balance'].forEach(k => { exactCand[k] = final[k]; });
final = exactCand;
}
}
}
return final;
}
/* ============================================================
   OPTIMIZACIÓN GLOBAL (recocido simulado + LNS)
   ------------------------------------------------------------
   Mejora el montaje greedy minimizando un objetivo explícito:
   longitud total de cable + nº de cruces + área ocupada. Usa
   verify() como restricción dura: solo se devuelve un montaje
   que verifique. La búsqueda es determinista (semilla fija),
   así que el resultado es reproducible.
   ============================================================ */
const OPT_DEFAULT_WEIGHTS = { wire: 1, crossing: 8, area: 0.3, spread: 8 };
function optRng(seed) {
let a = (seed >>> 0) || 1;
return function () {
	a |= 0; a = (a + 0x6D2B79F5) | 0;
	let t = Math.imul(a ^ (a >>> 15), 1 | a);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}
function optCross(ax, ay, bx, by, cx, cy) { return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); }
function optSegCross(s, t) {
const d1 = optCross(s.x1, s.y1, s.x2, s.y2, t.x1, t.y1);
const d2 = optCross(s.x1, s.y1, s.x2, s.y2, t.x2, t.y2);
const d3 = optCross(t.x1, t.y1, t.x2, t.y2, s.x1, s.y1);
const d4 = optCross(t.x1, t.y1, t.x2, t.y2, s.x2, s.y2);
return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
function countCrossings(segs) {
let n = 0;
for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) if (optSegCross(segs[i], segs[j])) n++;
return n;
}
function bboxSpan(holes) {
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
for (const h of holes) {
if (!h || h.x == null || h.y == null) continue;
if (h.x < minX) minX = h.x; if (h.x > maxX) maxX = h.x;
if (h.y < minY) minY = h.y; if (h.y > maxY) maxY = h.y;
}
return isFinite(minX) ? { w: maxX - minX + 1, h: maxY - minY + 1 } : { w: 0, h: 0 };
}
function bboxArea(holes) {
const s = bboxSpan(holes);
return s.w * s.h;
}
function realAssess(result, W, spreadTargets, geom) {
const segs = [];
let length = 0;
const P = h => (geom ? geom.physOf(h) : h);
result.jumpers.forEach(j => {
if (!j || !j.a || !j.b || !j.a.hole || !j.b.hole) return;
const a = P(j.a.hole), b = P(j.b.hole);
length += Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
});
const crossings = countCrossings(segs);
const holes = [];
result.placements.forEach(pl => Object.values(pl.pins).forEach(h => { if (h) holes.push(P(h)); }));
const area = bboxArea(holes);
/* Densidad (v10): cada placa tiene un ancho objetivo y se castiga
   quedarse corto Y pasarse. Antes era de un solo lado y sólo por encima
   del 60 %: de 10 % a 60 % el mando no hacía nada y al cruzar el 60 % el
   ancho saltaba de golpe. El ancho de una placa es lo que va de su pieza
   más a la izquierda a la más a la derecha (las fuentes no cuentan). Se
   mide así, y no desde la columna 1, porque si no correr el circuito
   entero hacia la derecha «cumplía» la densidad sin separar nada. */
let spread = 0;
if (spreadTargets && geom) {
const span = new Map();
result.placements.forEach(pl => {
if (isSourceType(pl.type) || pl.external) return;
Object.values(pl.pins).forEach(h => {
if (!h || h.rail || h.col == null) return;
const m = geom.moduleOfCol(h.col);
const s = span.get(m);
if (!s) span.set(m, { lo: h.col, hi: h.col });
else { if (h.col < s.lo) s.lo = h.col; if (h.col > s.hi) s.hi = h.col; }
});
});
span.forEach((s, m) => {
const t = spreadTargets[m];
if (t > 0) spread += Math.abs(t - (s.hi - s.lo + 1)) * (W.spread || 0);
});
}
/* Cada puente es una operación de montaje (cortar, pelar, clavar dos
   veces). Con `W.jumper` el recocido busca también tender MENOS cables,
   no sólo más cortos. Por defecto vale 0 y el objetivo es el de siempre. */
const jumperCount = result.jumpers.filter(j => j && j.a && j.b).length;
return { length, crossings, area, spread, jumpers: jumperCount,
cost: length * W.wire + crossings * W.crossing + area * W.area + spread + jumperCount * (W.jumper || 0) };
}
function optClonePlan(plan) {
return plan.map(pl => {
const pins = {};
Object.keys(pl.pins).forEach(pn => { const p = pl.pins[pn]; pins[pn] = p ? { col: p.col, row: p.row, net: p.net } : null; });
return { ref: pl.ref, type: pl.type, orientation: pl.orientation, row: pl.row, col: pl.col, _minCol: pl._minCol, _maxCol: pl._maxCol, pins };
});
}
function optimizeAssembly(netlist, board, baseResult, hubOverride, railBus, opts) {
const W = Object.assign({}, OPT_DEFAULT_WEIGHTS, opts.optimizeWeights || {});
const spreadTargets = opts.spreadTargets || null;
const geomOpt = boardGeom(board);
const nodes = board.nodes;
const railNames = new Set(geomOpt.rails.map(r => r.id));
const isRail = row => typeof row === 'string' && railNames.has(row);
const halfOf = row => (ROWS_AE.indexOf(row) >= 0 ? 'ae' : 'fj');
const rowsOf = half => (half === 'ae' ? ROWS_AE : ROWS_FJ);
const nid = (col, row) => (isRail(row) ? row : `col${col}-${halfOf(row)}`);
const holeCache = new Map();
function holeAt(col, row) {
const key = col + '|' + row;
if (holeCache.has(key)) return holeCache.get(key);
let h = null;
if (isRail(row)) { const n = nodes.get(row); if (n) h = n.holes.find(x => x.x === col) || null; }
else if (col >= 1 && col <= board.cols) h = board.holeById(`${col}${row}`) || null;
holeCache.set(key, h);
return h;
}
function remin(pl) {
let minC = Infinity, maxC = -Infinity;
Object.keys(pl.pins).forEach(pn => { const p = pl.pins[pn]; if (!p || p.col == null) return; minC = Math.min(minC, p.col); maxC = Math.max(maxC, p.col); });
pl._minCol = isFinite(minC) ? minC : 0; pl._maxCol = isFinite(maxC) ? maxC : 0; pl.col = pl._minCol;
}
/* Fila «de cabecera» de un componente: la más alta de sus patas, que es
   la que guarda commitConfig en `row`. Hay que recalcularla cada vez que
   el optimizador mueve patas de fila: antes cambiaba las filas de las
   patas pero dejaba `row` con el valor viejo, y assignOffsets() agrupa
   por `row` para separar los cuerpos que comparten fila, así que el
   dibujo 2D colocaba mal (sin separar o separando de más) justo los
   componentes que el optimizador había movido en vertical. */
function rerow(pl) {
let best = null, bestIdx = Infinity;
Object.keys(pl.pins).forEach(pn => {
const p = pl.pins[pn]; if (!p || p.row == null) return;
const idx = ALL_ROWS.indexOf(p.row);
if (idx >= 0 && idx < bestIdx) { bestIdx = idx; best = p.row; }
});
if (best != null) pl.row = best;
}
function structOk(plan) {
const occ = new Map(), nodeNet = new Map(), nodeCount = new Map();
for (const pl of plan) {
for (const pn of Object.keys(pl.pins)) {
const p = pl.pins[pn]; if (!p) continue;
if (p.col == null || p.row == null) return false;
const h = holeAt(p.col, p.row); if (!h) return false;
if (occ.has(h.id)) return false; occ.set(h.id, pl.ref);
if (isRail(p.row)) continue;
const id = nid(p.col, p.row);
if (nodeNet.has(id) && nodeNet.get(id) !== p.net) return false;
nodeNet.set(id, p.net);
const c = (nodeCount.get(id) || 0) + 1; nodeCount.set(id, c);
if (p.net == null && c > 1) return false;
if (c > MAX_PER_STRIP) return false;
}
}
/* Ningún componente puede saltar de una placa (módulo) a otra: todas sus
   patas tienen que caer en el mismo módulo físico. Con una sola placa esta
   comprobación es siempre cierta y no altera nada. */
for (const pl of plan) {
const mods = new Set();
for (const pn of Object.keys(pl.pins)) {
const p = pl.pins[pn]; if (!p || p.col == null) continue;
mods.add(moduleIndexOfCol(board, p.col));
if (mods.size > 1) return false;
}
}
/* Las cajas de cuerpo, con la MISMA función que usa el reparto: si el
   validador midiera a mano y el reparto con otra cuenta, uno de los dos
   diría que no a un plan que el otro aprobó (V8.14). */
const bodies = [];
for (const pl of plan) { const b = getBodyFromObj(pl); if (b) bodies.push(b); }
for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
const a = bodies[i], b = bodies[j];
if (a.minC <= b.maxC + BODY_MARGIN && a.maxC >= b.minC - BODY_MARGIN && a.minR <= b.maxR && a.maxR >= b.minR) return false;
}
for (const pl of plan) {
const spec = COMPONENT_SPECS[pl.type]; if (!spec) continue;
const needDistinct = spec.special === 'dip' || spec.special === 'acs712' || TRANSISTOR_TYPES.indexOf(pl.type) >= 0 || pl.type === 'regulator';
if (!needDistinct) continue;
const set = new Set();
let total = 0;
for (const pn of Object.keys(pl.pins)) { const p = pl.pins[pn]; if (!p || p.col == null) continue; total++; set.add(isRail(p.row) ? p.row : nid(p.col, p.row)); }
if (total > 1 && set.size < total) return false;
}
return true;
}
function shiftCol(pl, d) { Object.keys(pl.pins).forEach(pn => { const p = pl.pins[pn]; if (p) p.col += d; }); remin(pl); }
function shiftRow(pl, k) {
const names = Object.keys(pl.pins);
for (const pn of names) {
const p = pl.pins[pn]; if (!p) continue;
if (isRail(p.row)) return false;
const rows = rowsOf(halfOf(p.row)); const idx = rows.indexOf(p.row);
if (idx + k < 0 || idx + k >= rows.length) return false;
}
for (const pn of names) { const p = pl.pins[pn]; if (!p) continue; const rows = rowsOf(halfOf(p.row)); p.row = rows[rows.indexOf(p.row) + k]; }
rerow(pl);
return true;
}
const baseComps = baseResult.placements.filter(p => !p.external && !isSourceType(p.type));
if (baseComps.length < 2) return null;
const seedPlan = baseComps.map(pl => {
const pins = {};
Object.keys(pl.pins).forEach(pn => { const p = pl.pins[pn]; pins[pn] = p ? { col: p.col, row: p.row, net: p.net } : null; });
return { ref: pl.ref, type: pl.type, orientation: pl.orientation, row: pl.row, col: pl.col, _minCol: pl._minCol, _maxCol: pl._maxCol, pins };
});
const origByRef = new Map(baseComps.map(pl => [pl.ref, pl]));
function rebuildPlan(plan) {
return plan.map(bp => {
const orig = origByRef.get(bp.ref) || {};
const pins = {};
Object.keys(bp.pins).forEach(pn => {
const p = bp.pins[pn];
if (!p) { pins[pn] = null; return; }
const h = holeAt(p.col, p.row);
if (!h) { pins[pn] = null; return; }
const out = {};
for (const key in h) out[key] = h[key];
out.node = nid(p.col, p.row); out.net = p.net; out.col = p.col; out.row = p.row;
pins[pn] = out;
});
const rebuilt = Object.assign({}, orig, { pins, row: bp.row, col: bp._minCol, _minCol: bp._minCol, _maxCol: bp._maxCol });
rerow(rebuilt);
return rebuilt;
});
}
/* La evaluación usa el ruteo real + verify(): el objetivo es el del
   entregable, no un proxy. Cada error de verify() penaliza fuerte, así
   que el descenso prioriza montajes válidos (verify como restricción). */
const ERROR_PENALTY = 1000;
function evalPlan(plan) {
if (!structOk(plan)) return null;
const assembly = routeAssembly(board, netlist, rebuildPlan(plan), hubOverride, railBus);
const full = { placements: assembly.placements, jumpers: assembly.jumpers, problems: baseResult.problems.concat(assembly.problems), totalLength: assembly.totalLength, balance: baseResult.balance };
full.verify = verify(netlist, full, railBus);
const errs = full.verify.ok ? 0 : ((full.verify.errors && full.verify.errors.length) || 1);
const assess = realAssess(full, W, spreadTargets, geomOpt);
return { full, assess, errors: errs, cost: assess.cost + errs * ERROR_PENALTY };
}
const rand = optRng(opts.optimizeSeed || 1337);
const iterations = Math.max(200, Math.round(opts.optimizeIterations || 1200));
let curPlan = optClonePlan(seedPlan);
let curEval = evalPlan(curPlan);
if (!curEval) return null;
const baseCost = curEval.cost;
let bestEval = curEval;
const T0 = Math.max(4, baseCost * 0.04), T1 = Math.max(0.05, baseCost * 0.0005);
for (let it = 0; it < iterations; it++) {
const T = T0 * Math.pow(T1 / T0, it / iterations);
const cand = optClonePlan(curPlan);
const n = cand.length;
const i = (rand() * n) | 0;
const r = rand();
if (r < 0.6) {
const d = (1 + ((rand() * 6) | 0)) * (rand() < 0.5 ? -1 : 1);
shiftCol(cand[i], d);
} else if (r < 0.85) {
const k = (1 + ((rand() * 3) | 0)) * (rand() < 0.5 ? -1 : 1);
if (!shiftRow(cand[i], k)) continue;
} else {
const j = (rand() * n) | 0;
if (j === i) continue;
const d = cand[j]._minCol - cand[i]._minCol;
shiftCol(cand[i], d); shiftCol(cand[j], -d);
}
const candEval = evalPlan(cand);
if (!candEval) continue;
const delta = candEval.cost - curEval.cost;
if (delta <= 0 || rand() < Math.exp(-delta / T)) {
curPlan = cand; curEval = candEval;
if (candEval.cost < bestEval.cost) bestEval = candEval;
}
}
if (bestEval.cost >= baseCost - 1e-9) return null;
if (!bestEval.full.verify.ok) return null;
return bestEval.full;
}
/* ============================================================
   CABLEADO (v10) — una sola implementación
   ------------------------------------------------------------
   Antes había dos copias casi iguales de esto (el montaje base y el
   optimizador). Ahora las dos llaman aquí.

   Para cada red:
     1. Sus nodos: las tiras donde tiene patas y, si la red va por riel,
        el riel de CADA placa donde tiene alguna pata (cada placa trae
        sus propios rieles: no están unidos entre sí).
     2. Árbol de expansión mínimo (Kruskal) sobre esos nodos con la
        distancia FÍSICA más corta entre sus huecos. El riel es un nodo
        más: una tira cuelga del riel si le queda más cerca que la tira
        vecina, y dos placas se unen riel con riel sólo si la red las
        necesita a las dos. Con un solo riel es el árbol de siempre más
        el riel, así que nunca sale más cable que antes (el árbol de
        antes es uno de los que el mínimo considera).
     3. Cada arista es un puente entre los dos huecos libres que menos
        cable piden sin sellar la salida de otro extremo.
   Después, la pila y el Arduino se clavan en un hueco de su red que ya
   esté conectado (el riel, si la red va por riel). */
function routeAssembly(board, netlist, compPlacements, hubOverride, railBus, routeOpts) {
const problems = [];
const jumpers = [];
const geom = boardGeom(board);
const RAIL_SET = new Set(geom.rails.map(r => r.id));
const isRailRow = row => typeof row === 'string' && RAIL_SET.has(row);
function findHole(col, row) {
if (isRailRow(row)) {
const node = board.nodes.get(row);
if (!node) return null;
return node.holes.find(h => h.x === col) || null;
}
if (col < 1 || col > board.cols) return null;
return board.holeById(`${col}${row}`);
}
const occupancy = new Map();
const placements = compPlacements.map(pl => Object.assign({}, pl, { pins: Object.assign({}, pl.pins) }));
placements.forEach(pl => {
Object.keys(pl.pins).forEach(pn => {
const p = pl.pins[pn];
if (!p || p.col === undefined || p.row === undefined) return;
const h = findHole(p.col, p.row);
if (h) occupancy.set(h.id, pl.ref);
});
});
const stripParent = new Map();
function stripFind(s) { if (!stripParent.has(s)) stripParent.set(s, s); let r = s; while (stripParent.get(r) !== r) r = stripParent.get(r); while (stripParent.get(s) !== r) { const n = stripParent.get(s); stripParent.set(s, r); s = n; } return r; }
function stripUnion(a, b) { const ra = stripFind(a), rb = stripFind(b); if (ra !== rb) stripParent.set(ra, rb); }
placements.forEach(pl => {
const pairs = internalPairsOf(pl.type); if (!pairs) return;
pairs.forEach(([a, b]) => {
const hA = pl.pins[a], hB = pl.pins[b];
if (hA && hA.node && hB && hB.node) stripUnion(hA.node, hB.node);
});
});
const netStrips = {};
placements.forEach(pl => {
Object.values(pl.pins).forEach(h => {
if (!h || !h.node || !h.net) return;
(netStrips[h.net] || (netStrips[h.net] = new Set())).add(h.node);
});
});
const nodeModule = nid => {
const r = geom.railById.get(nid);
if (r) return r.module;
const n = board.nodes.get(nid);
return n && n.holes.length ? geom.moduleOfHole(n.holes[0]) : 0;
};
/* ---------- Distancia REAL (modo `exact`) ----------
   A vuelo de pájaro dos tiras pueden estar a 11 pasos y no tener camino:
   tres DIP seguidos tapan el canal central y el cable tiene que dar la
   vuelta (en el medidor salía uno de 89 celdas). Con `exact`, la
   distancia entre dos nodos es el camino más corto de verdad sobre la
   placa física: las patas no se pueden pisar y pasar por encima de un
   cuerpo cuesta (lo mismo que hará después el router). Es más caro, así
   que sólo se usa para el cableado final, no en cada paso del recocido. */
const exact = !!(routeOpts && routeOpts.exact);
let field = null, physKeyOf = null;
if (exact) {
const proj = geoProjection(board);
const obst = geoObstacles(board, placements, proj);
const GW = proj ? proj.W : (geom.phys ? geom.modules.length * geom.cpm : board.cols);
const GH = proj ? proj.H : (geom.phys ? geom.GR * geom.rpm : board.layout.height);
const walk = proj ? proj.walkable : null;
const BODY_STEP = 8;
physKeyOf = h => { const p = geom.physOf(h); return p.x * GH + p.y; };
const fieldCache = new Map();
field = nid => {
if (fieldCache.has(nid)) return fieldCache.get(nid);
const node = board.nodes.get(nid);
const dist = new Float64Array((GW + 1) * GH).fill(Infinity);
const heap = geoHeap();
if (node) node.holes.forEach(h => {
if (occupancy.has(h.id)) return;
const p = geom.physOf(h), k = p.x * GH + p.y;
if (dist[k] !== Infinity) return;
dist[k] = 0; heap.push({ x: p.x, y: p.y, g: 0, f: 0 });
});
let budget = 60000;
while (heap.size() && budget-- > 0) {
const c = heap.pop();
const ck = c.x * GH + c.y;
if (c.g > dist[ck]) continue;
for (const [dx, dy] of SIDES) {
const nx = c.x + dx, ny = c.y + dy;
if (nx < 1 || nx > GW || ny < 0 || ny > GH - 1) continue;
const nk = nx * GH + ny, nkey = cellKey(nx, ny);
if (walk && !walk.has(nkey)) continue;
if (obst.blocked.has(nkey)) continue;
const g = c.g + 1 + (obst.body.has(nkey) ? BODY_STEP : 0);
const old = dist[nk];
if (g < old) { dist[nk] = g; heap.push({ x: nx, y: ny, g, f: g }); }
}
}
fieldCache.set(nid, dist);
return dist;
};
}
/* Distancia del camino real desde el nodo `a` hasta el hueco libre más
   cercano del nodo `b` (o null si no hay camino). */
function exactDist(a, b) {
const fa = field(a), nb = board.nodes.get(b);
if (!nb) return null;
let best = Infinity;
for (const h of nb.holes) {
if (occupancy.has(h.id)) continue;
const d = fa[physKeyOf(h)];
if (d !== Infinity && d < best) best = d;
}
return isFinite(best) ? best : null;
}
/* Distancia física mínima entre dos nodos (hueco a hueco). */
const distCache = new Map();
function nodeDist(a, b) {
const k = a < b ? a + '|' + b : b + '|' + a;
if (distCache.has(k)) return distCache.get(k);
if (exact) {
const d = exactDist(a, b);
if (d != null) { distCache.set(k, d); return d; }
}
const na = board.nodes.get(a), nb = board.nodes.get(b);
let best = Infinity;
if (na && nb) {
const posB = nb.holes.map(h => geom.physOf(h));
for (const ha of na.holes) {
const p = geom.physOf(ha);
for (let k = 0; k < posB.length; k++) {
const q = posB[k];
const d = Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
if (d < best) best = d;
}
}
}
/* Sin camino real (nodo encerrado): se deja como último recurso. */
if (exact) best += 1000;
distCache.set(k, best);
return best;
}
function pickLeftmostFreeHole(nidv) {
const node = board.nodes.get(nidv); if (!node) return null;
for (const h of node.holes) if (!occupancy.has(h.id)) return h;
return null;
}
/* Extremos de cable repartidos y sin sellar, para que ningún cable tenga
   que pisar el extremo de otro (el router no deja pasar por ellos). */
const jumperTerminals = new Set();
const holeByPos = new Map();
board.holes.forEach(h => holeByPos.set(h.x * 1024 + h.y, h));
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/* Vecinos de cada hueco, calculados una vez: `holeScore` se llama por
   cada pareja candidata de cada cable y antes construía dos cadenas por
   vecino para buscar en `holeByPos`. La lista es la misma. */
const neighbours = new Map();
board.holes.forEach(h => {
const list = [];
for (const dir of SIDES) {
const nb = holeByPos.get((h.x + dir[0]) * 1024 + (h.y + dir[1]));
if (nb) list.push(nb);
}
neighbours.set(h.id, list);
});
function holeFree(h) {
return !occupancy.has(h.id) && !jumperTerminals.has(h.id);
}
function holeExits(h, ignoreId) {
const list = neighbours.get(h.id);
if (!list) return 0;
let n = 0;
for (const nb of list) {
if (nb.id === ignoreId) continue;
if (!holeFree(nb)) continue;
n++;
}
return n;
}
/* ¿Elegir este hueco dejaría a otro extremo sin ninguna salida? */
function sealedBy(h) {
const list = neighbours.get(h.id);
if (!list) return 0;
let n = 0;
for (const nb of list) {
if (!jumperTerminals.has(nb.id)) continue;
if (holeExits(nb, h.id) === 0) n++;
}
return n;
}
/* Hondo penalizado: sin salidas propias o que sella a un extremo vecino;
   un extremo sellado obligaría al router a pasar por encima de otro cable. */
function holeScore(h) {
const exits = holeExits(h);
return (exits === 0 ? 500 : exits === 1 ? 25 : 0) + sealedBy(h) * 300;
}
/* Par de huecos libres (uno en cada nodo). Los candidatos de cada lado
   son los más cercanos a los huecos del OTRO nodo, no a su centro: el
   centro de un riel es el centro de la placa, y antes el cable a riel
   acababa yendo a media placa en vez de bajar recto. */
function bestHolePair(nodeA, nodeB) {
const nA = board.nodes.get(nodeA), nB = board.nodes.get(nodeB);
if (!nA || !nB) return null;
/* Con `exact` la cercanía es el camino real desde el otro nodo. */
const fOther = exact ? (node => field(node.id)) : null;
const near = (node, other) => {
const fo = fOther ? fOther(other) : null;
/* Las posiciones físicas del otro nodo se calculan UNA vez: antes se
   pedían dentro del doble bucle y con dos rieles de 30 huecos eran 900
   objetos por cada cable, por cada vuelta del optimizador. */
const oPos = other.holes.map(o => geom.physOf(o));
return node.holes
.filter(h => !occupancy.has(h.id))
.map(h => {
const p = geom.physOf(h);
let d = Infinity;
for (let k = 0; k < other.holes.length; k++) { const q = oPos[k]; const dd = Math.abs(p.x - q.x) + Math.abs(p.y - q.y); if (dd < d) d = dd; }
if (fo) { const r = fo[physKeyOf(h)]; d = Math.max(d, r === Infinity ? d + 1000 : r); }
return { h, d };
})
.sort((a, b) => a.d - b.d)
.slice(0, 8);
};
const candA = near(nA, nB), candB = near(nB, nA);
let best = null;
for (const ca of candA) for (const cb of candB) {
const d = exact ? Math.max(physDist(geom, ca.h, cb.h), (ca.d + cb.d) / 2) : physDist(geom, ca.h, cb.h);
const score = d + holeScore(ca.h) + holeScore(cb.h);
if (!best || score < best.score) best = { hA: ca.h, hB: cb.h, score };
}
return best;
}
function connect(nodeA, nodeB, net) {
if (stripFind(nodeA) === stripFind(nodeB)) return true;
const pair = bestHolePair(nodeA, nodeB);
if (!pair) return false;
const hA = pair.hA, hB = pair.hB;
occupancy.set(hA.id, '_jumper'); occupancy.set(hB.id, '_jumper');
jumperTerminals.add(hA.id); jumperTerminals.add(hB.id);
stripUnion(nodeA, nodeB);
jumpers.push({ net, a: { node: hA.node || nodeA, hole: hA }, b: { node: hB.node || nodeB, hole: hB } });
return true;
}
/* Kruskal: todas las parejas, de la más corta a la más larga; a igual
   distancia, en orden de nodo (determinista). Las parejas ya unidas por
   dentro (pulsador, ACS712) no gastan cable.
   Con CAPACIDAD: cada cable gasta un hueco libre en cada extremo, y una
   tira de 5 con tres patas sólo admite dos cables. Un árbol que le pida
   un tercero deja la red abierta («sin huecos para el jumper»). Primero
   se arma el árbol respetando los huecos libres de cada nodo; sólo si así
   no se puede cerrar la red se completa sin ese límite. */
function freeHoles(nid) {
const node = board.nodes.get(nid);
if (!node) return 0;
let n = 0;
for (const h of node.holes) if (!occupancy.has(h.id)) n++;
return n;
}
function mstEdges(nodes) {
if (nodes.length <= 1) return [];
const pairs = [];
for (let i = 0; i < nodes.length; i++) for (let k = i + 1; k < nodes.length; k++) {
pairs.push({ a: nodes[i], b: nodes[k], d: nodeDist(nodes[i], nodes[k]), i, k });
}
pairs.sort((p, q) => (p.d - q.d) || (p.i - q.i) || (p.k - q.k));
const up = new Map();
const f = x => { const s0 = stripFind(x); if (!up.has(s0)) up.set(s0, s0); let r = s0; while (up.get(r) !== r) r = up.get(r); up.set(s0, r); return r; };
const cap = new Map(nodes.map(n => [n, freeHoles(n)]));
const edges = [];
for (const strict of [true, false]) {
for (const p of pairs) {
const ra = f(p.a), rb = f(p.b);
if (ra === rb) continue;
if (strict && (cap.get(p.a) < 1 || cap.get(p.b) < 1)) continue;
up.set(ra, rb);
cap.set(p.a, cap.get(p.a) - 1); cap.set(p.b, cap.get(p.b) - 1);
edges.push([p.a, p.b]);
}
}
return edges;
}
/* Nodo «ancla» de cada red: dónde se clava la pila o el Arduino. */
const anchors = {};
Object.keys(netStrips).forEach(net => {
const strips = [...netStrips[net]];
const nodes = strips.slice();
const bus = railBus[net];
if (bus && bus.length) {
const used = new Set(strips.map(nodeModule));
bus.forEach(rn => {
if (nodes.indexOf(rn) >= 0) return;
if (used.has(nodeModule(rn))) nodes.push(rn);
});
}
let edges = mstEdges(nodes);
/* Un riel sin patas que queda colgando de una sola arista no lleva
   corriente a nadie: se quita (y su cable). Se repite hasta que no
   quede ninguno, pero la red conserva al menos un riel: es donde se
   clava la pila y lo que el usuario espera ver alimentado. */
const optional = new Set(nodes.filter(n => isRailRow(n) && strips.indexOf(n) < 0));
let kept = nodes.slice();
for (let guard = 0; guard < nodes.length; guard++) {
const deg = new Map(kept.map(n => [n, 0]));
edges.forEach(([a, b]) => { deg.set(a, deg.get(a) + 1); deg.set(b, deg.get(b) + 1); });
const railsLeft = kept.filter(n => isRailRow(n)).length;
const leaf = kept.find(n => optional.has(n) && deg.get(n) <= 1);
if (!leaf || railsLeft <= 1) break;
kept = kept.filter(n => n !== leaf);
edges = edges.filter(([a, b]) => a !== leaf && b !== leaf);
}
for (const [a, b] of edges) if (!connect(a, b, net)) problems.push(`Sin huecos para el jumper de ${net} entre ${a} y ${b}.`);
anchors[net] = kept;
});
/* Hueco libre ya conectado a la red: primero un riel de la red (de la
   placa más baja), después cualquier tira suya. */
function anchorHole(net, preferRail) {
const nodes = anchors[net] || [];
const rails = nodes.filter(n => isRailRow(n)).sort((a, b) => nodeModule(a) - nodeModule(b));
if (preferRail) for (const rn of rails) { const h = pickLeftmostFreeHole(rn); if (h) return h; }
for (const s of nodes) {
if (isRailRow(s)) continue;
const node = board.nodes.get(s); if (!node) continue;
const h = node.holes.find(x => !occupancy.has(x.id));
if (h) return h;
}
for (const rn of rails) { const h = pickLeftmostFreeHole(rn); if (h) return h; }
/* Red sin ninguna pata en la placa (p. ej. la pila sola): su riel de la
   primera placa hace de punto de encuentro. */
const bus = railBus[net];
if (bus && bus.length) {
const rn = bus[0];
const h = pickLeftmostFreeHole(rn);
if (h) { anchors[net] = [rn]; return h; }
}
return null;
}
const batteries = netlist.components.filter(c => isSourceType(c.type));
const externals = netlist.components.filter(c => isExternalType(c.type));
batteries.forEach(bat => {
const posNet = bat.pins['+'], negNet = bat.pins['-'];
const hPos = posNet ? anchorHole(posNet, !!hubOverride[posNet] || !!railBus[posNet]) : null;
if (hPos) occupancy.set(hPos.id, bat.ref);
const hNeg = negNet ? anchorHole(negNet, !!hubOverride[negNet] || !!railBus[negNet]) : null;
if (hNeg) occupancy.set(hNeg.id, bat.ref);
if (!hPos) problems.push(`${bat.ref}: sin hueco para + (${posNet}).`);
if (!hNeg) problems.push(`${bat.ref}: sin hueco para − (${negNet}).`);
placements.push({
ref: bat.ref, type: bat.type,
pins: {
'+': hPos ? Object.assign({}, hPos, { net: posNet }) : null,
'-': hNeg ? Object.assign({}, hNeg, { net: negNet }) : null
}
});
});
externals.forEach(ext => {
const pins = {};
Object.keys(ext.pins).forEach(pn => {
const net = ext.pins[pn];
let hole = null;
if (net) {
hole = anchorHole(net, !!hubOverride[net]);
if (hole) occupancy.set(hole.id, ext.ref);
else problems.push(`${ext.ref}: sin hueco para ${pn} (${net}).`);
}
pins[pn] = hole ? Object.assign({}, hole, { net }) : null;
});
placements.push({ ref: ext.ref, type: ext.type, pins, external: true });
});
let totalLength = 0;
jumpers.forEach(j => { if (j.a.hole && j.b.hole) totalLength += physDist(geom, j.a.hole, j.b.hole); });
return { placements, jumpers, problems, totalLength };
}
/* ============================================================
   ROUTER GEOMÉTRICO (A* maze + rip-up & reroute)
   ------------------------------------------------------------
   Calcula la polilínea real de cada puente sobre la rejilla de
   huecos: rodea los cuerpos de los componentes, penaliza cruces
   y aplica rip-up & reroute para eliminarlos. Añade `path` y
   `length` a cada jumper sin tocar a.node / b.node, así que
   verify() sigue siendo válido.
   ============================================================ */
const GEO_CROSS_PENALTY = 12;   /* coste extra por cruzar otro cable */
/* Coste por cada giro del cable. Un puente de verdad es una grapa: sale de
   un hueco, hace uno o dos tramos rectos y entra en el otro. Con 1,5 el
   router encadenaba escaleras (hasta 12 giros en un solo cable del medidor)
   porque cada doblez le salía casi gratis. A 20 elige el trazado con los
   dobleces justos: 83 → 48 giros en el medidor, y el peor cable baja de 12
   a 9. */
const GEO_TURN_PENALTY = 20;    /* coste por cada giro del cable    */
const GEO_RIPUP_PASSES = 6;
/* Pasillo: un cable puede apartarse del camino más corto para bordear
   patas y cuerpos, pero cada paso que se aleja del rectángulo entre sus
   dos huecos cuesta. Sin esto el router prefería dar vueltas enormes
   (p. ej. subir al riel, cruzar la placa y bajar por la otra punta)
   antes que pisar un cuerpo de componente o cruzar otro cable. */
const GEO_DETOUR_PENALTY = 4;   /* coste por paso de más a lo largo */
const GEO_ACROSS_PENALTY = 1;   /* coste por apartarse de lado: los
                                   cables de verdad corren en paralelo,
                                   así que desplazarse lateralmente es
                                   barato y reparte los pasillos */
const GEO_DETOUR_SLACK = 1;     /* pasos gratis a lo largo          */
const GEO_MERGE_PASSES = 12;     /* intentos de deshacer empalmes      */
/* Coste de pasar por encima del cuerpo de un componente (un chip, una
   resistencia). No es infranqueable: es una preferencia fuerte. */
const GEO_BODY_PENALTY = 120;
const GEO_OVERLAP_PENALTY = 18;  /* coste por pisar la celda de otro cable */
/* Coste de saltar de una placa a otra. Con la rejilla física las placas
   apiladas son vecinas, y sin este coste el A* usaba la placa de arriba
   como pasillo libre: un cable del medidor con las dos patas en la placa
   de abajo subía a la de arriba, corría por ella y volvía a bajar (30
   pasos para 10) antes que rodear un cuerpo en su propia placa. No lo
   prohíbe —una red puede tener patas en las dos placas y entonces hay
   que cruzar— pero lo deja para cuando de verdad no queda otra. */
const GEO_BOARD_PENALTY = 40;
function geoHeap() {
const a = [];
function less(i, j) {
const x = a[i], y = a[j];
if (x.f !== y.f) return x.f < y.f;
if (x.g !== y.g) return x.g < y.g;
if (x.y !== y.y) return x.y < y.y;
return x.x < y.x;
}
function swap(i, j) { const t = a[i]; a[i] = a[j]; a[j] = t; }
return {
size: () => a.length,
push(v) {
a.push(v);
let i = a.length - 1;
while (i > 0) { const p = (i - 1) >> 1; if (less(i, p)) { swap(i, p); i = p; } else break; }
},
pop() {
const top = a[0]; const last = a.pop();
if (a.length) {
a[0] = last;
let i = 0;
for (;;) {
const l = 2 * i + 1, r = 2 * i + 2; let m = i;
if (l < a.length && less(l, m)) m = l;
if (r < a.length && less(r, m)) m = r;
if (m === i) break;
swap(i, m); i = m;
}
}
return top;
}
};
}
/* Estorbos de la rejilla, en dos escalones:
     - `blocked`: los huecos que ocupa una pata. Infranqueables.
     - `body`: el cuerpo de un componente (el rectángulo que encierran sus
       patas, canal incluido). Es PASABLE pero caro, así que el cable lo
       rodea siempre que puede y solo pasa por encima —como hace cualquiera
       al montar— cuando no le queda otra. Antes costaba 6, casi gratis, y
       el último recurso del router lo ignoraba del todo: en el medidor de
       desfase 9 de 38 cables atravesaban un componente.
   Hacerlo infranqueable del todo se probó y sale peor: rodea más, el cable
   se alarga un 25 % y las celdas compartidas pasan de 54 a 96, que es más
   altura apilada —justo lo que se quería evitar—. */
/* Clave de una celda de la rejilla física: un entero, no `x|y`. El ruteo
   consulta estas claves cientos de miles de veces con cien cables, y una
   cadena cuesta el doble que un entero: es la diferencia entre 2,1 s y
   1,5 s en el caso de 100 piezas. Todo el subsistema de ruteo usa la
   misma clave —obstáculos, celdas pisadas, aristas y el campo exacto—,
   así que no hay dos formatos que se puedan desincronizar. */
const GEO_W = 1024;
const cellKey = (x, y) => x * GEO_W + y;
function geoObstacles(board, placements, proj) {
const blocked = new Set();
const body = new Set();
const cols = proj ? proj.colsPerModule : 0;
for (const pl of placements) {
let minC = Infinity, maxC = -Infinity, minR = Infinity, maxR = -Infinity, any = false, band = 0;
Object.values(pl.pins).forEach(h => {
if (!h || h.x == null || h.y == null) return;
const p = proj ? proj.toPhys(h.x, h.y) : { x: h.x, y: h.y };
if (p) blocked.add(cellKey(p.x, p.y));
if (h.rail) return;
if (!any && proj && h.lx != null) band = h.x - h.lx + 1;
any = true;
minC = Math.min(minC, h.x); maxC = Math.max(maxC, h.x);
minR = Math.min(minR, h.y); maxR = Math.max(maxR, h.y);
});
if (!any || isSourceType(pl.type) || pl.external) continue;
let x1 = Math.floor(minC) - 1, x2 = Math.ceil(maxC) + 1;
/* El cuerpo no puede salirse de su placa: si no, el rectángulo de un
   componente pegado al borde penalizaría huecos de la placa vecina. */
if (proj && cols > 0) { x1 = Math.max(x1, band); x2 = Math.min(x2, band + cols - 1); }
const y1 = Math.floor(minR), y2 = Math.ceil(maxR);
for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) {
const p = proj ? proj.toPhys(x, y) : { x, y };
if (p) body.add(cellKey(p.x, p.y));
}
}
return { blocked, body };
}
/* Clave de la arista (paso unitario) que va de una celda a la vecina: un
   paso horizontal y uno vertical que comparten celda dan claves
   distintas (par e impar), así que saber si un paso cruza otro cable es
   una consulta a un mapa, en vez de recorrer todos los cables ya
   ruteados. */
function geoEdgeKey(ax, ay, bx, by) {
/* La misma arista se recorre en los dos sentidos: la clave tiene que ser
   la misma. Horizontal (misma fila) → par, con la columna menor;
   vertical (misma columna) → impar, con la fila menor. */
const a = cellKey(Math.min(ax, bx), Math.min(ay, by));
return (ay === by) ? a * 2 : a * 2 + 1;
}
/* ------------------------------------------------------------
   Rejilla de ruteo: el espacio FÍSICO
   ------------------------------------------------------------
   Con varias placas el espacio lógico NO coincide con la placa
   física: cada módulo ocupa una banda de columnas distinta (por
   índice en la lista), así que dos placas apiladas —una encima de
   otra— acaban en bandas diferentes. En el espacio lógico esas dos
   placas solo se tocan en una esquina, así que no hay camino
   ortogonal entre ellas: todo cable que tuviera que cruzar de una
   placa a la otra caía en el recorrido en L. Y como al cruzar de
   banda el dibujo salta de una columna a la de la otra placa, ese L
   se veía como un latigazo enorme por encima de todo: medido con el
   medidor de desfase y una placa encima, 3 de 59 cables cruzaban de
   placa y salían hasta 2,5 veces más largos de lo que toca (uno de
   55 px de recta recorría 137, con la vuelta entera al tablero).

   El router trabaja ahora sobre la rejilla FÍSICA: la que forman los
   módulos en su sitio real (gc a la derecha, gr hacia arriba). Ahí
   dos placas apiladas comparten columna y son vecinas de verdad, así
   que el A* encuentra camino entre ellas y el cable sale recto. La
   proyección se calcula a partir de los propios huecos (gc, gr, lx,
   ly), así que vale igual para la vista 2D y para la 3D.

   Con una sola fila de placas (1 × 1, 1 × 2, 1 × 3) la rejilla
   física y la lógica son la MISMA, así que no cambia absolutamente
   nada: `geoProjection` devuelve null y el router rutea como
   siempre. */
function geoProjection(board) {
const holes = (board && board.holes) || null;
if (!holes || !holes.length) return null;
let maxGc = -1, maxGr = -1, colsPerModule = 0, rowsPerModule = 0;
for (const h of holes) {
if (!h || h.gc == null || h.gr == null || h.lx == null || h.ly == null) return null;
if (h.gc > maxGc) maxGc = h.gc;
if (h.gr > maxGr) maxGr = h.gr;
if (h.lx > colsPerModule) colsPerModule = h.lx;
if (h.ly > rowsPerModule) rowsPerModule = h.ly;
}
rowsPerModule += 1;
const gridRows = maxGr + 1, gridCols = maxGc + 1;
/* Una sola fila de placas: lógico y físico ya coinciden. */
if (gridRows === 1) return null;
const colOf = new Map(), bandOf = new Map();
for (const h of holes) {
if (!colOf.has(h.x)) colOf.set(h.x, { gc: h.gc, lx: h.lx });
const k = h.gc + ':' + h.gr, b = bandOf.get(k);
if (b === undefined || h.x < b) bandOf.set(k, h.x);
}
const W = gridCols * colsPerModule, H = gridRows * rowsPerModule;
/* Celda lógica -> celda física. */
const toPhys = (x, y) => {
const c = colOf.get(x);
if (!c) return null;
const gr = Math.floor(y / rowsPerModule);
if (gr < 0 || gr > gridRows - 1) return null;
return { x: c.gc * colsPerModule + c.lx, y: (gridRows - 1 - gr) * rowsPerModule + (y - gr * rowsPerModule) };
};
/* Celda física -> celda lógica (null donde no hay placa). */
const toLogical = (px, py) => {
if (px < 1 || px > W || py < 0 || py > H - 1) return null;
const gc = Math.floor((px - 1) / colsPerModule), lc = px - gc * colsPerModule;
const grIdx = Math.floor(py / rowsPerModule), gr = gridRows - 1 - grIdx, lr = py - grIdx * rowsPerModule;
const band = bandOf.get(gc + ':' + gr);
if (band === undefined) return null;
return { x: band + lc - 1, y: gr * rowsPerModule + lr };
};
/* Placa (gc:gr) a la que pertenece una celda física: sirve para cobrar
   el salto de una placa a otra. */
const boardAt = (px, py) => {
if (px < 1 || px > W || py < 0 || py > H - 1) return null;
return Math.floor((px - 1) / colsPerModule) + ':' + (gridRows - 1 - Math.floor(py / rowsPerModule));
};
/* Celdas que existen de verdad: las que caen dentro de una placa. En
   una rejilla rectangular son todas; con placas en diagonal quedan
   cuadrantes enteros sin un solo hueco y ahí no se puede rutear. */
const walkable = new Set();
bandOf.forEach((band, k) => {
const sep = k.indexOf(':');
const gc = +k.slice(0, sep), gr = +k.slice(sep + 1);
const y0 = (gridRows - 1 - gr) * rowsPerModule;
for (let x = gc * colsPerModule + 1; x <= gc * colsPerModule + colsPerModule; x++) {
for (let y = y0; y < y0 + rowsPerModule; y++) walkable.add(cellKey(x, y));
}
});
return { W, H, colsPerModule, gridRows, gridCols, toPhys, toLogical, boardAt, walkable };
}
/* A* sobre la rejilla de huecos (pasos ortogonales). Devuelve la
   polilínea o null si no encuentra camino.
   opts.blocked  huecos infranqueables (patas y huecos terminales ajenos)
   opts.edgeUse  aristas ya pisadas por otro cable; con hardEdges:true
                 no se pueden repetir (dos cables no comparten tramo,
                 porque el dibujo mostraría una unión en T)
   opts.cellUse  celdas compartidas: un cruce se permite, pagando
   opts.avoid    celdas caras pero PASABLES (patas y cuerpos de componentes):
                 el cable las rodea y solo las pisa si no le queda otra */
/* Espacio de trabajo del A*, reutilizado entre rutas (ver geoRoute). */
let A_STAR_DIST = null, A_STAR_PREV = null;
function geoRoute(board, start, goal, opts) {
if (!start || !goal) return null;
const blocked = (opts && opts.blocked) || new Set();
/* `hardBlock`: celdas donde termina otro cable, infranqueables salvo en
   los extremos de éste. Antes `routeOne` copiaba el conjunto entero de
   `blocked` en uno nuevo por cada cable; con 100 cables eran decenas de
   miles de inserciones para nada: el resultado es el mismo consultando
   los dos conjuntos. */
const hardBlock = (opts && opts.hardBlock) || null;
const used = (opts && opts.cellUse) || null;
const edges = (opts && opts.edgeUse) || null;
const avoid = (opts && opts.avoid) || null;
const avoidCost = (opts && opts.avoidCost) || 0;
/* Celdas que existen de verdad (ver geoProjection): en una rejilla de
   placas no rectangular quedan cuadrantes enteros sin un solo hueco y
   por ahí no se puede pasar. */
const walk = (opts && opts.walkable) || null;
/* Placa de cada celda: cobra el salto de una placa a otra (ver
   GEO_BOARD_PENALTY). */
const boards = (opts && opts.boardOf) || null;
const hardEdges = !opts || opts.hardEdges !== false;
if (start.x === goal.x && start.y === goal.y) return [{ x: start.x, y: start.y }];
/* Dimensiones de la rejilla de ruteo. Con varias placas apiladas es
   la física (ver geoProjection), no la lógica. */
const W = (opts && opts.W) || board.cols, H = (opts && opts.H) || board.layout.height;
const startKey = cellKey(start.x, start.y), goalKey = cellKey(goal.x, goal.y);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const hh = (x, y) => Math.abs(x - goal.x) + Math.abs(y - goal.y);
/* Pasos fuera del rectángulo que forman los dos huecos: 0 = camino
   recto posible, 1 = una columna/fila de desvío, etc. */
const colMin = Math.min(start.x, goal.x), colMax = Math.max(start.x, goal.x);
const rowMin = Math.min(start.y, goal.y), rowMax = Math.max(start.y, goal.y);
const colSpan = colMax - colMin, rowSpan = rowMax - rowMin;
const longIsCol = colSpan >= rowSpan;   /* ¿el cable va sobre todo en columnas? */
/* Desvío a lo largo (pasarse del recorrido, se penaliza) y a lo ancho
   (correr en paralelo al camino recto, se deja barato para que los
   cables puedan repartirse en vez de amontonarse en el canal). */
const outside = (x, y) => {
const dxOut = Math.max(0, colMin - x, x - colMax);
const dyOut = Math.max(0, rowMin - y, y - rowMax);
const along = longIsCol ? dxOut : dyOut;
const across = longIsCol ? dyOut : dxOut;
return (along > GEO_DETOUR_SLACK ? (along - GEO_DETOUR_SLACK) * GEO_DETOUR_PENALTY : 0) + across * GEO_ACROSS_PENALTY;
};
const heap = geoHeap();
/* `dist` y `prev` eran dos Map con clave numérica. El A* los toca cuatro
   veces por celda expandida y con 100 cables son cientos de miles de
   búsquedas; un `Float64Array` y un `Int32Array` con la misma clave
   cuestan una fracción y no cambian ni un coste ni un desempate, así que
   el montaje sale idéntico. Se reutilizan entre rutas del mismo tamaño
   para no llenar el heap de basura. `blocked`, `walk`, `used` y `avoid`
   siguen con su clave de texto porque los construyen otras funciones. */
const nCeldas = (W + 1) * H * 5;
if (!A_STAR_DIST || A_STAR_DIST.length < nCeldas) {
A_STAR_DIST = new Float64Array(nCeldas);
A_STAR_PREV = new Int32Array(nCeldas);
}
const dist = A_STAR_DIST, prev = A_STAR_PREV;
dist.fill(Infinity, 0, nCeldas);
prev.fill(-1, 0, nCeldas);
const idx = (x, y, d) => (x * H + y) * 5 + d;
/* Relaja una arista: `cur` → (nx,ny) entrando en la dirección `di`. */
const relaxFrom = (cur, nx, ny, di) => {
if (nx < 1 || nx > W || ny < 0 || ny > H - 1) return;
const nk2 = cellKey(nx, ny);
const isEnd = (nk2 === startKey || nk2 === goalKey);
if (!isEnd && blocked.has(nk2)) return;
if (!isEnd && hardBlock && hardBlock.has(nk2)) return;
/* Fuera de la caja de ningún módulo no hay placa: no se puede pasar. */
if (walk && !isEnd && !walk.has(nk2)) return;
let cost = 1;
if (cur.d !== 4 && cur.d !== di) cost += GEO_TURN_PENALTY;
if (boards) {
const b1 = boards(cur.x, cur.y), b2 = boards(nx, ny);
if (b1 && b2 && b1 !== b2) cost += GEO_BOARD_PENALTY;
}
if (edges && edges.size) {
const e = edges.get(geoEdgeKey(cur.x, cur.y, nx, ny));
if (e) {
/* Pisar el mismo tramo que otro cable se vería como un empalme
   (unión en T): se prohíbe; sin ruta, se permite pagando. */
if (hardEdges) return;
cost += GEO_CROSS_PENALTY * e;
}
}
/* Pisar la celda de otro cable cuesta: en la placa dos cables no
   pueden ocupar el mismo hueco del recorrido. */
if (used && used.size && !isEnd) {
const share = used.get(nk2);
if (share) cost += GEO_OVERLAP_PENALTY * share;
}
/* Rodear una pata o un cuerpo sale caro, pero se puede: es la última red
   antes del recorrido en L. */
if (avoid && avoidCost && avoid.has(nk2)) cost += avoidCost;
/* Fuera del pasillo cada paso cuesta: así un cable no da la vuelta a
   la placa para ahorrarse un cruce o el borde de un chip, pero puede
   correr en paralelo para no pisar a otro. */
cost += outside(nx, ny);
const ng = cur.g + cost;
const nk = idx(nx, ny, di);
const old = dist[nk];
if (ng < old - 1e-9) {
dist[nk] = ng;
prev[nk] = idx(cur.x, cur.y, cur.d);
heap.push({ x: nx, y: ny, d: di, g: ng, f: ng + hh(nx, ny) });
}
};
dist[idx(start.x, start.y, 4)] = 0;
heap.push({ x: start.x, y: start.y, d: 4, g: 0, f: hh(start.x, start.y) });
let found = null;
/* Tope de seguridad: el A* siempre termina (los costes son positivos),
   pero conviene cortar antes de que un caso raro se coma la memoria. Si
   se agota, se devuelve «sin ruta» y el cable cae en el recorrido en L,
   que es lo que ya se hace cuando no hay camino. */
let budget = 400000;
while (heap.size() && budget-- > 0) {
const cur = heap.pop();
if (cur.x === goal.x && cur.y === goal.y) { found = cur; break; }
const ck = idx(cur.x, cur.y, cur.d);
if (cur.g > dist[ck] + 1e-9) continue;
for (let di = 0; di < 4; di++) relaxFrom(cur, cur.x + DIRS[di][0], cur.y + DIRS[di][1], di);
}
if (!found) return null;
const path = [{ x: found.x, y: found.y }];
let ck2 = idx(found.x, found.y, found.d);
let guard = 0;
while (prev[ck2] >= 0 && guard++ < 100000) {
const pk = prev[ck2];
const pd = pk % 5, pt = (pk - pd) / 5, py = pt % H, px = (pt - py) / H;
path.push({ x: px, y: py });
ck2 = pk;
}
path.reverse();
return path;
}
function pathSegments(path) {
if (!path || path.length < 2) return [];
const out = [];
for (let i = 1; i < path.length; i++) out.push({ x1: path[i - 1].x, y1: path[i - 1].y, x2: path[i].x, y2: path[i].y });
return out;
}
function polyLen(path) {
if (!path || path.length < 2) return 0;
let L = 0;
for (let i = 1; i < path.length; i++) L += Math.abs(path[i].x - path[i - 1].x) + Math.abs(path[i].y - path[i - 1].y);
return L;
}
/* Descompone una polilínea ortogonal en pasos unitarios. El resto del
   montaje (longitud, carriles, dibujo, verificación) da por hecho que
   `path` es la lista de celdas por las que pasa el cable, una por paso; el
   recorrido en L del último recurso trae esquinas sueltas y hay que
   rellenarlas.
   Se rellena SOLO al entregar el montaje. Durante el ruteo ese L se marca
   por sus esquinas, como siempre: si se marcasen todas sus celdas, el cable
   de emergencia acapararía el tablero y los siguientes cables acabarían
   cayendo también en el último recurso (medido: 0 → 5 cables por debajo de
   un chip y 61 → 90 celdas compartidas). El ruteo no cambia; lo que cambia
   es que el `path` que se devuelve ya es la lista completa de celdas. */
function expandPath(pts) {
if (!pts || pts.length < 2) return pts;
const out = [{ x: pts[0].x, y: pts[0].y }];
for (let i = 1; i < pts.length; i++) {
const tx = pts[i].x, ty = pts[i].y;
const sx = Math.sign(tx - out[out.length - 1].x), sy = Math.sign(ty - out[out.length - 1].y);
let x = out[out.length - 1].x, y = out[out.length - 1].y;
while (x !== tx || y !== ty) { x += sx; y += sy; out.push({ x, y }); }
}
return out;
}
/* Recorrido de un solo tramo (malla + A*). `blocked` es infranqueable;
   `heavy` se puede pisar pagando; `used` penaliza el recorrido de otro
   cable. Devuelve la polilínea o null si no encuentra camino. */
function geometricReroute(board, netlist, result, hubOverride) {
const jumpers = result.jumpers;
result.crossings = 0;
result.overlaps = 0;
if (!jumpers || !jumpers.length) return result;
/* El ruteo va sobre la rejilla física (ver geoProjection). Con una sola
   fila de placas `proj` es null y todo queda exactamente como estaba. */
const proj = geoProjection(board);
const routeW = proj ? proj.W : board.cols;
const routeH = proj ? proj.H : board.layout.height;
const at = (x, y) => (proj ? proj.toPhys(x, y) : { x, y });
const keyOf = p => cellKey(p.x, p.y);
const boardOf = proj ? proj.boardAt : null;
const obstacles = geoObstacles(board, result.placements, proj);
const blocked = obstacles.blocked, body = obstacles.body;
const walkable = proj ? proj.walkable : null;
/* Celdas ocupadas por cables ya ruteados: penaliza que dos cables
   vayan por encima del mismo recorrido, como al montar de verdad. */
const used = new Map();
const edges = new Map();
/* Huecos donde termina un cable: ningún OTRO cable puede pasar por
   ellos; si no, el dibujo muestra un cable terminando sobre otro
   (unión en T) en vez de ir de hueco a hueco. */
const terminalCells = new Set();
jumpers.forEach(j => {
if (j && j.a && j.a.hole) { const p = at(j.a.hole.x, j.a.hole.y); if (p) terminalCells.add(keyOf(p)); }
if (j && j.b && j.b.hole) { const p = at(j.b.hole.x, j.b.hole.y); if (p) terminalCells.add(keyOf(p)); }
});
const routes = new Array(jumpers.length).fill(null);
const segsOf = new Array(jumpers.length).fill(null);
const bump = (map, k, delta) => { const v = (map.get(k) || 0) + delta; if (v <= 0) map.delete(k); else map.set(k, v); };
function markUsed(path, delta) {
if (!path) return;
path.forEach(p => bump(used, cellKey(p.x, p.y), delta));
}
/* Marca las aristas que cruza un recorrido, para que los siguientes
   cables sepan por dónde no conviene pasar. */
function markEdges(path, delta) {
if (!path) return;
for (let i = 1; i < path.length; i++) bump(edges, geoEdgeKey(path[i - 1].x, path[i - 1].y, path[i].x, path[i].y), delta);
}
function routeOne(i, callOpts) {
const strictOnly = !!(callOpts && callOpts.strict);
const j = jumpers[i];
if (!j || !j.a || !j.b || !j.a.hole || !j.b.hole) return null;
const s = at(j.a.hole.x, j.a.hole.y), g = at(j.b.hole.x, j.b.hole.y);
if (!s || !g) return null;
/* Huecos terminales ajenos: infranqueables para este cable. Se pasan como
   conjunto aparte en vez de copiar `blocked` entero por cable. */
const blockers = blocked;
const hardBlock = terminalCells.size ? terminalCells : null;
/* 1) sin compartir ni un tramo con otro cable y rodeando los
   componentes; 2) si no hay ruta, permitiendo pisar tramos ajenos
   (un empalme feo es mejor que dejar la red sin cable). Los cuerpos de
   los componentes se respetan en las dos: no hay una pasada que los
   ignore. */
let p = geoRoute(board, s, g, { blocked: blockers, hardBlock, cellUse: used, edgeUse: edges, hardEdges: true, avoid: body, avoidCost: GEO_BODY_PENALTY, walkable, boardOf, W: routeW, H: routeH });
if (p) return p;
if (strictOnly) return null;
/* 2) si no hay ruta, se relajan los extremos de otros cables (rozar uno
   cuesta caro por `cellUse`, pero se puede) y se sigue evitando pasar por
   encima de un cuerpo. Es la pasada que evita el recorrido en L, que es el
   que acaba apoyándose en los chips. */
p = geoRoute(board, s, g, { blocked, cellUse: used, edgeUse: edges, hardEdges: false, avoid: body, avoidCost: GEO_BODY_PENALTY, walkable, boardOf, W: routeW, H: routeH });
if (p) return p;
/* Último recurso: recorrido en L entre los dos huecos (nunca en
   diagonal). Se elige la esquina que menos estorbos pise: pasar por una
   pata o por el extremo de otro cable se penaliza muchísimo. */
const cellCost = (x, y) => {
const k = cellKey(x, y);
let sc = 0;
if (blocked.has(k)) sc += 1000;
if (body && body.has(k)) sc += GEO_BODY_PENALTY;
if (used && used.get(k)) sc += 2;
return sc;
};
const segmentCost = (a, b) => {
const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
let sc = 0, x = a.x, y = a.y;
while (x !== b.x || y !== b.y) { x += dx; y += dy; sc += cellCost(x, y); }
return sc;
};
const corners = [{ x: g.x, y: s.y }, { x: s.x, y: g.y }];
let corner = null, cornerCost = Infinity;
for (const c of corners) {
if ((c.x === s.x && c.y === s.y) || (c.x === g.x && c.y === g.y)) continue;
const sc = segmentCost(s, c) + segmentCost(c, g);
if (sc < cornerCost) { cornerCost = sc; corner = c; }
}
const fallback = [{ x: s.x, y: s.y }];
if (corner) fallback.push(corner);
fallback.push({ x: g.x, y: g.y });
return fallback;
}
/* De más largo a más corto, midiendo en la rejilla de ruteo (la
   física con varias placas apiladas): los largos primero tienen más
   donde elegir. */
const order = jumpers.map((j, i) => {
let d = 0;
if (j.a && j.a.hole && j.b && j.b.hole) {
const a = at(j.a.hole.x, j.a.hole.y), b = at(j.b.hole.x, j.b.hole.y);
if (a && b) d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}
return { i, d };
}).sort((a, b) => b.d - a.d);
order.forEach(({ i }) => { routes[i] = routeOne(i); segsOf[i] = pathSegments(routes[i]); markUsed(routes[i], 1); markEdges(routes[i], 1); });
/* Cuánto molesta cada cable: cruces con otros + celdas compartidas. */
function involvement() {
const per = new Array(jumpers.length).fill(0);
let crossings = 0, overlaps = 0;
/* Caja de cada cable: dos segmentos que no se solapan en x ni en y no
   pueden cruzarse, y con 100 cables eso descarta la mayoría de las
   parejas antes de tocar la geometría. La caja incluye los extremos. */
const caja = new Array(segsOf.length).fill(null);
for (let i = 0; i < segsOf.length; i++) {
const ss = segsOf[i]; if (!ss || !ss.length) continue;
let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
for (const s of ss) {
if (s.x1 < x0) x0 = s.x1; if (s.x1 > x1) x1 = s.x1;
if (s.x2 < x0) x0 = s.x2; if (s.x2 > x1) x1 = s.x2;
if (s.y1 < y0) y0 = s.y1; if (s.y1 > y1) y1 = s.y1;
if (s.y2 < y0) y0 = s.y2; if (s.y2 > y1) y1 = s.y2;
}
caja[i] = { x0, x1, y0, y1 };
}
for (let a = 0; a < segsOf.length; a++) {
const sa = segsOf[a], ba = caja[a]; if (!sa) continue;
for (let b = a + 1; b < segsOf.length; b++) {
const sb = segsOf[b], bb = caja[b]; if (!sb) continue;
if (ba.x1 < bb.x0 || bb.x1 < ba.x0 || ba.y1 < bb.y0 || bb.y1 < ba.y0) continue;
let hit = false;
for (const s1 of sa) { for (const s2 of sb) if (optSegCross(s1, s2)) { hit = true; break; } if (hit) break; }
if (hit) { crossings++; per[a]++; per[b]++; }
}
}
const owners = new Map();
routes.forEach((p, i) => {
if (!p) return;
p.forEach(q => {
const k = q.x * 1024 + q.y;
let s = owners.get(k);
if (!s) owners.set(k, s = new Set());
s.add(i);
});
});
owners.forEach(s => {
if (s.size < 2) return;
overlaps += s.size - 1;
s.forEach(i => per[i]++);
});
return { crossings, overlaps, per, total: crossings * 8 + overlaps };
}
let best = involvement();
for (let pass = 0; pass < GEO_RIPUP_PASSES && best.total > 0; pass++) {
/* Cable que más molesta (cruces + solapes) */
let worst = -1, worstN = 0;
best.per.forEach((n, i) => { if (n > worstN) { worstN = n; worst = i; } });
if (worst < 0) break;
const rip = new Set([worst]);
segsOf.forEach((ss, i) => {
if (i === worst || !ss || !segsOf[worst]) return;
for (const s1 of segsOf[worst]) { let done = false; for (const s2 of ss) if (optSegCross(s1, s2)) { rip.add(i); done = true; break; } if (done) break; }
});
/* Los que comparten recorrido con el peor cable también se levantan. */
const ownCells = routes[worst] ? new Set(routes[worst].map(q => q.x + '|' + q.y)) : null;
if (ownCells) routes.forEach((p, i) => {
if (i === worst || !p || rip.has(i)) return;
if (p.some(q => ownCells.has(q.x + '|' + q.y))) rip.add(i);
});
const backup = [];
rip.forEach(i => { backup.push({ i, p: routes[i], s: segsOf[i] }); markUsed(routes[i], -1); markEdges(routes[i], -1); routes[i] = null; segsOf[i] = null; });
[...rip].forEach(i => { routes[i] = routeOne(i); segsOf[i] = pathSegments(routes[i]); markUsed(routes[i], 1); markEdges(routes[i], 1); });
const after = involvement();
if (after.total < best.total) { best = after; }
else {
rip.forEach(i => { markUsed(routes[i], -1); markEdges(routes[i], -1); routes[i] = null; segsOf[i] = null; });
backup.forEach(b => { routes[b.i] = b.p; segsOf[b.i] = b.s; markUsed(b.p, 1); markEdges(b.p, 1); });
break;
}
}
/* ---------- Fase de empalmes ----------
   Dos cables que comparten un tramo se ven como un solo cable que se
   abre en T. Aquí se levanta el cable más conflictivo y se vuelve a
   rutear con la regla estricta (sin pisar tramos ajenos). Si no
   encuentra ruta se deja como estaba: nunca se empeora. */
for (let pass = 0; pass < GEO_MERGE_PASSES; pass++) {
const owners = new Map();
routes.forEach((p, i) => {
if (!p) return;
for (let k = 1; k < p.length; k++) {
const ek = geoEdgeKey(p[k - 1].x, p[k - 1].y, p[k].x, p[k].y);
let s = owners.get(ek);
if (!s) owners.set(ek, s = new Set());
s.add(i);
}
});
const hits = new Map();
owners.forEach(s => { if (s.size > 1) s.forEach(i => hits.set(i, (hits.get(i) || 0) + 1)); });
if (!hits.size) break;
let worst = -1, worstN = 0;
hits.forEach((n, i) => { if (n > worstN) { worstN = n; worst = i; } });
if (worst < 0) break;
const backup = routes[worst] ? routes[worst].slice() : null;
if (backup) { markUsed(backup, -1); markEdges(backup, -1); }
routes[worst] = null; segsOf[worst] = null;
const rep = routeOne(worst, { strict: true });
if (!rep) {
if (backup) { routes[worst] = backup; segsOf[worst] = pathSegments(backup); markUsed(backup, 1); markEdges(backup, 1); }
break;
}
routes[worst] = rep; segsOf[worst] = pathSegments(rep); markUsed(rep, 1); markEdges(rep, 1);
}
/* El recorrido que se entrega va en celdas LÓGICAS (las que saben
   dibujar las dos vistas, vía X/Y). El ruteo, la longitud y la cuenta
   de cruces se hacen sobre la rejilla física: al cruzar de placa una
   celda lógica salta, y medir ahí daría longitudes y cruces falsos. */
let total = 0;
const routed = new Array(jumpers.length).fill(null);
jumpers.forEach((j, i) => {
if (!j) return;
const p = routes[i];
if (!p || p.length < 2) return;
const full = expandPath(p);
routed[i] = full;
j.length = polyLen(full);
total += j.length;
const path = proj ? full.map(q => proj.toLogical(q.x, q.y)).filter(Boolean) : full;
if (path.length >= 2) j.path = path;
});
/* Los cruces y las celdas compartidas se cuentan sobre el recorrido
   ENTREGADO, no sobre la versión gruesa que el router usa por dentro: si
   no, el número que se publica no cuadra con el cable que se dibuja. */
{
const segs = [], owners = new Map();
jumpers.forEach((j, i) => {
const p = routed[i];
if (!p) return;
for (let k = 1; k < p.length; k++) segs.push({ j: i, x1: p[k - 1].x, y1: p[k - 1].y, x2: p[k].x, y2: p[k].y });
new Set(p.map(q => q.x + '|' + q.y)).forEach(k => {
let s = owners.get(k);
if (!s) owners.set(k, s = new Set());
s.add(i);
});
});
let crossings = 0;
for (let a = 0; a < segs.length; a++) for (let b = a + 1; b < segs.length; b++) {
if (segs[a].j !== segs[b].j && optSegCross(segs[a], segs[b])) crossings++;
}
let overlaps = 0;
owners.forEach(s => { if (s.size >= 2) overlaps += s.size - 1; });
result.crossings = crossings;
result.overlaps = overlaps;
}
result.totalLength = total;
return result;
}
function verify(netlist, translation, netRails) {
const errors = [];
/* Riel asignado a cada red de alimentación (net → [rieles]). Un puente
   puede terminar en el riel de su red aunque ahí no haya ninguna pata:
   el riel es el bus, no una tira con pines. */
const railMap = netRails || (translation && translation.netRails) || {};
const placedRefs = new Set(translation.placements.map(p => p.ref));
netlist.components.forEach(comp => { if (!placedRefs.has(comp.ref)) errors.push(`Componente ${comp.ref} no se colocó en la protoboard.`); });
const parent = new Map();
function find(k) { if (!parent.has(k)) parent.set(k, k); let r = k; while (parent.get(r) !== r) r = parent.get(r); while (parent.get(k) !== r) { const n = parent.get(k); parent.set(k, r); k = n; } return r; }
function union(a, b) { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); }
translation.jumpers.forEach(j => { if (j.a.hole && j.b.hole) union(j.a.node, j.b.node); });
translation.placements.forEach(pl => {
const pairs = internalPairsOf(pl.type); if (!pairs) return;
pairs.forEach(([a, b]) => {
const hA = pl.pins[a], hB = pl.pins[b];
if (hA && hA.node && hB && hB.node) union(hA.node, hB.node);
});
});
Object.keys(netlist.nets).forEach(netId => {
const pins = netlist.nets[netId];
const roots = new Set();
(pins || []).forEach(pinRef => {
const dot = pinRef.lastIndexOf('.');
if (dot < 1 || dot === pinRef.length - 1) {
errors.push(`Red ${netId}: referencia de pata malformada "${pinRef}".`);
return;
}
const ref = pinRef.slice(0, dot), pin = pinRef.slice(dot + 1);
let found = false;
for (const pl of translation.placements) {
if (pl.ref !== ref) continue;
found = true;
const h = pl.pins[pin];
/* Netlist coherente: una pata listada en una red debe declarar esa
   misma red en su componente. Si no, el problema es del netlist y no
   de la colocación (dos representaciones que se contradicen). */
if (h && h.net && h.net !== netId) errors.push(`Red ${netId}: el pin ${pinRef} pertenece a ${h.net} según el componente.`);
if (h && h.node) roots.add(find(h.node));
break;
}
if (!found) errors.push(`Red ${netId}: la pata ${pinRef} no está en ningún componente colocado.`);
});
if (roots.size > 1) errors.push(`Red ${netId}: sus patas quedaron en ${roots.size} zonas separadas.`);
if (roots.size === 0 && (pins || []).length > 0) errors.push(`Red ${netId}: sin conexión física.`);
});
const byStrip = {};
const stripPinCount = {};
translation.placements.forEach(pl => {
Object.values(pl.pins).forEach(h => {
if (!h || !h.node) return;
stripPinCount[h.node] = (stripPinCount[h.node] || 0) + 1;
if (!h.net) return;
(byStrip[h.node] || (byStrip[h.node] = new Set())).add(h.net);
});
});
Object.keys(byStrip).forEach(strip => {
if (byStrip[strip].size > 1) errors.push(`Corto: la tira ${strip} tiene patas de ${[...byStrip[strip]].join(', ')}.`);
});
translation.placements.forEach(pl => {
Object.values(pl.pins).forEach(h => {
if (h && h.node && h.net == null && (stripPinCount[h.node] || 0) > 1) {
errors.push(`Pata flotante de ${pl.ref} comparte la tira ${h.node} con otra pata.`);
}
});
});
const THREE_PIN_TYPES = TRANSISTOR_TYPES.concat(['regulator']);
translation.placements.forEach(pl => {
if (THREE_PIN_TYPES.indexOf(pl.type) < 0) return;
const nodes = new Set();
Object.values(pl.pins).forEach(h => { if (h && h.node) nodes.add(h.node); });
if (nodes.size < 3) errors.push(`${pl.ref}: sus 3 patas quedaron en ${nodes.size} tira(s).`);
});
translation.placements.forEach(pl => {
const spec = COMPONENT_SPECS[pl.type];
if (!spec || (spec.special !== 'dip' && spec.special !== 'acs712')) return;
if (pl.external) return;
const total = Object.keys(pl.pins).filter(pn => pl.pins[pn]).length;
const nodes = new Set();
Object.values(pl.pins).forEach(h => { if (h && h.node) nodes.add(h.node); });
if (nodes.size < total) errors.push(`${pl.ref}: sus ${total} patas quedaron en ${nodes.size} tira(s).`);
});
const jumpersByNet = {};
translation.jumpers.forEach((j, i) => {
if (!j || !j.a || !j.b || !j.a.hole || !j.b.hole) return;
(jumpersByNet[j.net] || (jumpersByNet[j.net] = [])).push({ i, j });
});
Object.keys(jumpersByNet).forEach(net => {
const up = new Map();
const ufind = k => { if (!up.has(k)) up.set(k, k); let r = k; while (up.get(r) !== r) r = up.get(r); while (up.get(k) !== r) { const n = up.get(k); up.set(k, r); k = n; } return r; };
const uunion = (a, b) => { const ra = ufind(a), rb = ufind(b); if (ra !== rb) up.set(ra, rb); };
jumpersByNet[net].forEach(({ i, j }) => {
if (ufind(j.a.node) === ufind(j.b.node)) {
errors.push(`Jumper ${i} de ${net} es redundante (${j.a.node} ↔ ${j.b.node}).`);
} else {
uunion(j.a.node, j.b.node);
}
});
});
const netStripsVerify = {};
translation.placements.forEach(pl => {
Object.values(pl.pins).forEach(h => {
if (h && h.node && h.net) (netStripsVerify[h.net] || (netStripsVerify[h.net] = new Set())).add(h.node);
});
});
translation.jumpers.forEach((j, i) => {
if (!j || !j.a || !j.b) return;
const strips = netStripsVerify[j.net];
const rails = railMap[j.net];
const belongs = node => (strips && strips.has(node)) || (rails && rails.indexOf(node) >= 0);
if (j.a.hole && j.a.node && !belongs(j.a.node)) {
errors.push(`Jumper ${i} de ${j.net} sale de una tira ajena a la red (${j.a.node}).`);
}
if (j.b.hole && j.b.node && !belongs(j.b.node)) {
errors.push(`Jumper ${i} de ${j.net} llega a una tira ajena a la red (${j.b.node}).`);
}
});
/* ---------- Comprobaciones físicas (v10) ----------
   Lo de arriba confía en el campo `node` que el propio traductor escribe.
   Esto mira el HUECO, que es lo que de verdad hay en la placa:
     · el nodo que dice un cable es el del hueco donde se clava;
     · un hueco no puede tener dos cosas clavadas;
     · un cable no puede tocar una tira (o un riel) de OTRA red: corto;
     · ninguna pieza puede tener patas en dos placas distintas. */
const holeUse = new Map();
const nodeNets = new Map();
const mark = (h, who, net) => {
if (!h || !h.id) return;
if (holeUse.has(h.id)) errors.push(`El hueco ${h.id} lo usan a la vez ${holeUse.get(h.id)} y ${who}.`);
else holeUse.set(h.id, who);
if (h.node && net != null) { let s = nodeNets.get(h.node); if (!s) nodeNets.set(h.node, s = new Set()); s.add(net); }
};
translation.placements.forEach(pl => {
const mods = new Set();
Object.keys(pl.pins).forEach(pn => {
const h = pl.pins[pn];
mark(h, pl.ref + '.' + pn, h && h.net);
if (h && h.module != null && !pl.external && !isSourceType(pl.type)) mods.add(h.module);
});
if (mods.size > 1) errors.push(`${pl.ref}: sus patas quedaron en ${mods.size} placas distintas.`);
});
translation.jumpers.forEach((j, i) => {
if (!j || !j.a || !j.b) return;
[j.a, j.b].forEach(end => {
if (!end.hole) return;
if (end.hole.node && end.node && end.hole.node !== end.node) errors.push(`Jumper ${i} de ${j.net}: dice ir a ${end.node} pero su hueco ${end.hole.id} es de ${end.hole.node}.`);
mark(end.hole, `el cable ${i} (${j.net})`, j.net);
});
});
nodeNets.forEach((nets, node) => {
if (nets.size > 1 && !(byStrip[node] && byStrip[node].size > 1)) errors.push(`Corto: ${node} une las redes ${[...nets].join(', ')}.`);
});
return { ok: errors.length === 0, errors };
}
/* ============================================================
   COLORES DE CABLE
   ------------------------------------------------------------
   Reparte el color de cada puente de un montaje con un tope: ningún
   color aparece en más de CABLE_COLOR_CAP cables (3). Las redes
   cortas se quedan con un color propio; una red con muchos puentes
   (p. ej. GND) se parte en tramos de 3 cables como máximo, así que
   en esas redes el color deja de identificar la red entera (para
   eso está el resaltado al pasar el ratón).
   Cada red estrena un color mientras la paleta dé, y las redes que
   comparten componente (las dos patas de una fuente, todas las del
   Arduino) se ven juntas, así que se les buscan tonos separados: si
   no, dos de ellas caían en el mismo naranja y sus cables parecían
   uno solo. Los cables de una red sin puentes (que sólo se dibujan
   como pata del componente) también estrenan color.
   El reparto baraja la paleta con un PRNG sembrado: un mismo montaje
   se ve siempre igual (y 2D y 3D coinciden), pero los colores no
   siguen el orden de las redes.
   ============================================================ */
const CABLE_COLOR_CAP = 3;
const CABLE_COLOR_PALETTE = [
'#ff2e2e', '#00e0ff', '#ffd000', '#a855f7', '#22e05e',
'#ff3bd4', '#ff8c00', '#3b8aff', '#a3e635', '#dc2626',
'#14d0b6', '#e879f9', '#ffaa00', '#6366f1', '#10b981',
'#f472b6', '#fb923c', '#0ea5e9', '#84cc16', '#c084fc'
];
function hexHsl(hex) {
const h = String(hex).replace('#', '');
const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
let hue = 0;
if (d) {
if (max === r) hue = ((g - b) / d) % 6;
else if (max === g) hue = (b - r) / d + 2;
else hue = (r - g) / d + 4;
hue = ((hue * 60) % 360 + 360) % 360;
}
return { h: hue, l: (max + min) / 2 };
}
/* Cuánto se distinguen dos colores: grados de matiz (0 = mismo tono) más
   un extra por diferencia de luminosidad. Dos naranjas distintos dan una
   separación pequeña, que es justo lo que se quiere detectar. */
function colorSeparation(a, b) {
const x = hexHsl(a), y = hexHsl(b);
let dh = Math.abs(x.h - y.h);
if (dh > 180) dh = 360 - dh;
return Math.sqrt(dh * dh + Math.pow(Math.abs(x.l - y.l) * 100 * 0.5, 2));
}
function cableColorRng(seed) {
let s = (seed >>> 0) || 0xC0FFEE;
return function () {
s = (s + 0x6D2B79F5) >>> 0;
let t = s;
t = Math.imul(t ^ (t >>> 15), t | 1);
t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}
function cableShuffle(rng, list) {
const out = list.slice();
for (let i = out.length - 1; i > 0; i--) { const k = (rng() * (i + 1)) | 0; const tmp = out[i]; out[i] = out[k]; out[k] = tmp; }
return out;
}
function hslHex(h, s, l) {
const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
const f = n => {
const k = (n + h / 30) % 12;
const v = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
return Math.round(255 * v).toString(16).padStart(2, '0');
};
return '#' + f(0) + f(8) + f(4);
}
/* Tonos extra (rotación dorada de matiz) cuando la paleta se agota. */
function extraCableColor(i) { return hslHex((i * 137.508) % 360, 62 + (i % 4) * 8, 46 + (i % 5) * 5); }
function colorsForAssembly(netlist, jumpers, options) {
const opts = options || {};
const cap = Math.max(1, Math.round(opts.maxPerColor || CABLE_COLOR_CAP));
const list = jumpers || [];
const rng = cableColorRng(opts.seed || 0xB0A7D);
const netIds = Object.keys((netlist && netlist.nets) || {});
const weights = new Map();
netIds.forEach(id => weights.set(id, 0));
list.forEach(j => { if (j && j.net != null) weights.set(j.net, (weights.get(j.net) || 0) + 1); });
/* Redes que comparten componente: sus cables se ven juntos. */
const related = new Map();
((netlist && netlist.components) || []).forEach(c => {
const nets = [...new Set(Object.values(c.pins || {}).filter(n => n != null))];
for (let i = 0; i < nets.length; i++) for (let j = i + 1; j < nets.length; j++) {
if (!related.has(nets[i])) related.set(nets[i], new Set());
if (!related.has(nets[j])) related.set(nets[j], new Set());
related.get(nets[i]).add(nets[j]);
related.get(nets[j]).add(nets[i]);
}
});
/* Las redes con más cables eligen primero: aprovechan la paleta entera. */
const order = cableShuffle(rng, [...weights.keys()]).sort((a, b) => (weights.get(b) || 0) - (weights.get(a) || 0));
const slots = cableShuffle(rng, opts.palette && opts.palette.length ? opts.palette : CABLE_COLOR_PALETTE).map(color => ({ color, free: cap, used: false }));
let extra = 0;
/* Entre los huecos con sitio, si la red tiene vecinas que se ven junto a
   ella manda la separación de tono (estrenar el color solo desempata: forzar
   el último color libre podía dejar dos cables vecinos casi iguales). Sin
   vecinas, cada red estrena color mientras la paleta dé. */
const FRESH_BONUS = 30;
/* Por debajo de esta separación dos tonos se confunden a simple vista. */
const MIN_SEPARATION = 45;
function separationFrom(color, away) {
let sep = Infinity;
for (const c of away) sep = Math.min(sep, colorSeparation(color, c));
return isFinite(sep) ? sep : 0;
}
/* Tono nuevo lo más alejado posible de las redes vecinas: barrido fino de
   matiz y tres luminosidades, para que dos cables que se ven juntos no
   queden casi del mismo color aunque la paleta no dé para tantas redes. */
function mintColor(away) {
let best = hslHex(0, 72, 52), bestSep = -1;
for (let h = 0; h < 360; h += 5) {
for (const l of [40, 52, 64]) {
const c = hslHex(h, 72, l);
const sep = separationFrom(c, away);
if (sep > bestSep) { bestSep = sep; best = c; }
}
}
return best;
}
function takeSlot(need, net, avoid) {
let pool = slots.filter(s => s.free >= need);
if (!pool.length) pool = slots.filter(s => s.free > 0);
if (!pool.length) { const s = { color: extraCableColor(extra++), free: cap, used: false }; slots.push(s); pool = [s]; }
const away = [];
const rel = related.get(net);
if (rel) rel.forEach(o => { const c = base[o]; if (c) away.push(c); });
if (avoid) avoid.forEach(c => away.push(c));
let best = pool[0], bestScore = -Infinity, bestSep = -1;
for (const s of pool) {
const sep = away.length ? separationFrom(s.color, away) : 0;
const score = away.length ? sep + (s.used ? 0 : FRESH_BONUS) : (s.used ? 0 : 1);
if (score > bestScore) { bestScore = score; bestSep = sep; best = s; }
}
if (away.length && bestSep < MIN_SEPARATION) {
const cand = { color: mintColor(away), free: cap, used: false };
const sep = separationFrom(cand.color, away);
if (sep > bestSep) { bestSep = sep; best = cand; }
if (slots.indexOf(best) < 0) slots.push(best);
}
best.used = true;
return best;
}
const base = {}, queues = {};
order.forEach(net => {
let remaining = weights.get(net) || 0;
const chunks = [];
while (remaining > 0) {
const s = takeSlot(Math.min(remaining, cap), net, chunks.map(c => c.color));
const use = Math.min(s.free, remaining);
s.free -= use;
chunks.push({ color: s.color, left: use });
remaining -= use;
}
if (!chunks.length) chunks.push({ color: takeSlot(0, net).color, left: 0 });
base[net] = chunks[0].color;
queues[net] = chunks;
});
const cables = list.map(j => {
if (!j || j.net == null || !queues[j.net]) return null;
const q = queues[j.net];
let i = 0;
while (i < q.length && q[i].left <= 0) i++;
if (i >= q.length) return base[j.net] || null;
q[i].left--;
return q[i].color;
});
return { cap, nets: base, cables };
}
window.WIREBOARD_CABLE_COLORS = {
cap: CABLE_COLOR_CAP,
palette: CABLE_COLOR_PALETTE,
colorsForAssembly,
extraColor: extraCableColor,
separation: colorSeparation
};
/* ============================================================
   EL MONTAJE MÁS FÁCIL (búsqueda multi-arranque)
   ------------------------------------------------------------
   Lo que cuesta montar un circuito en una protoboard real, por orden:

     · cada cable es una operación (cortar, pelar, clavar dos veces);
     · cada hueco de cable cuenta (un cable largo se dobla y estorba);
     · un cruce o dos cables por el mismo sitio obligan a montar en orden
       y hacen el montaje difícil de revisar;
     · un cable de más de 12 huecos ya no va pegado a la placa;
     · un montaje muy ancho obliga a ir y venir por la placa.

   `easeOf()` pone esos números en una sola cifra (menor = más fácil). Y
   `translateEasiest()` prueba varias formas de llegar al montaje —el
   algoritmo de siempre, el recocido con otras semillas y contando los
   cables, y el colocador con pesos que prefieren compartir tira— y se
   queda con la más fácil. El candidato 0 es SIEMPRE el resultado de
   siempre: otro sólo gana si verifica, no deja piezas sin colocar y es
   estrictamente más fácil. Así no puede empeorar nada, y con las mismas
   entradas da siempre lo mismo (semillas fijas). */
const EASE_WEIGHTS = { jumper: 10, length: 1, crossing: 12, overlap: 4, width: 0.5, long: 6 };
const EASE_LONG = 12;
function easeOf(result) {
const W = EASE_WEIGHTS;
const jumpers = (result.jumpers || []).filter(j => j && j.a && j.b);
/* Ancho de la placa más llena (columna local): con varias placas la
   columna lógica salta de una a otra y daría anchos de 60 sin serlo. */
const spans = new Map();
(result.placements || []).forEach(p => Object.values(p.pins || {}).forEach(h => {
if (!h || h.x == null) return;
const m = h.module != null ? h.module : 0, x = h.lx != null ? h.lx : h.x;
const s = spans.get(m);
if (!s) spans.set(m, { lo: x, hi: x });
else { if (x < s.lo) s.lo = x; if (x > s.hi) s.hi = x; }
}));
let width = 0;
spans.forEach(s => { if (s.hi - s.lo + 1 > width) width = s.hi - s.lo + 1; });
const length = result.totalLength || 0;
const crossings = result.crossings || 0;
const overlaps = result.overlaps || 0;
const long = jumpers.filter(j => (j.length || 0) > EASE_LONG).length;
const cost = jumpers.length * W.jumper + length * W.length + crossings * W.crossing +
overlaps * W.overlap + width * W.width + long * W.long;
return { jumpers: jumpers.length, length, crossings, overlaps, width, long, cost };
}
/* Variantes que se prueban, en este orden. La 0 es la del usuario. */
function easeVariants(base) {
const iters = Math.max(1200, base.optimizeIterations || 0);
const sa = (seed, extra) => Object.assign({}, base, {
optimize: true, optimizeIterations: iters, optimizeSeed: seed,
optimizeWeights: Object.assign({ jumper: 10 }, base.optimizeWeights || {})
}, extra || {});
const shareStrips = Object.assign({}, base.weights || {}, { reuseStrip: -9, newStrip: 16 });
const compact = Object.assign({}, base.weights || {}, { proximity: 24, jumperLength: 14 });
return [
{ name: 'base', opts: Object.assign({}, base) },
{ name: 'cables-1337', opts: sa(1337) },
{ name: 'cables-7', opts: sa(7) },
{ name: 'cables-4242', opts: sa(4242) },
{ name: 'tiras', opts: sa(1337, { weights: shareStrips }) },
{ name: 'compacto', opts: sa(1337, { weights: compact }) }
];
}
/* El rodeo más largo de un montaje: recorrido del cable menos la distancia
   en línea recta (en pasos de la rejilla) entre sus dos huecos. */
function worstDetour(r) {
let worst = 0;
(r.jumpers || []).forEach(j => {
if (!j || !j.path || !j.a || !j.b || !j.a.hole || !j.b.hole) return;
let len = 0;
for (let k = 1; k < j.path.length; k++) len += Math.abs(j.path[k].x - j.path[k - 1].x) + Math.abs(j.path[k].y - j.path[k - 1].y);
worst = Math.max(worst, len - Math.abs(j.a.hole.x - j.b.hole.x) - Math.abs(j.a.hole.y - j.b.hole.y));
});
return worst;
}
function translateEasiest(netlist, board, options) {
const base = Object.assign({}, options || {});
delete base.easiest;
const variants = easeVariants(base);
let best = null, bestEase = null, bestName = null, firstEase = null, baseProblems = 0, baseDetour = Infinity;
const tried = [];
for (let i = 0; i < variants.length; i++) {
let r;
try { r = translateCircuit(netlist, board, variants[i].opts); } catch (e) { continue; }
if (!r) continue;
const e = easeOf(r);
tried.push({ name: variants[i].name, cost: e.cost, ok: !!(r.verify && r.verify.ok) });
if (i === 0) {
best = r; bestEase = e; bestName = variants[i].name; firstEase = e;
baseProblems = (r.problems || []).length;
baseDetour = worstDetour(r);
continue;
}
if (!r.verify || !r.verify.ok) continue;
if ((r.problems || []).length > baseProblems) continue;
/* Menos cables no vale si alguno da más rodeo que el peor de la base. */
if (worstDetour(r) > baseDetour) continue;
if (e.cost < bestEase.cost - 1e-9) { best = r; bestEase = e; bestName = variants[i].name; }
}
if (!best) return translateCircuit(netlist, board, base);
best.ease = bestEase;
best.easiest = { chosen: bestName, before: firstEase, after: bestEase, tried };
return best;
}
window.translateCircuit = translateCircuit;
window.WIREBOARD_EASE = { easeOf, weights: EASE_WEIGHTS };
/* Orden de patas (datasheet) de los DIP de una pieza: el 2D y el 3D lo usan
   para pintar también las patas que quedan libres. */
window.WIREBOARD_DIP_PINS = { lm311: COMPONENT_SPECS.lm311.pinNames, lm358: COMPONENT_SPECS.lm358.pinNames, opamp: COMPONENT_SPECS.opamp.pinNames };
window.verifyTranslation = verify;
window.WIREBOARD_NET_ROLES = {
classify: classifyNets,
pinRole,
powerPinNames: POWER_PIN_NAMES,
powerPinsByType: POWER_PINS_BY_TYPE
};
/* ============================================================
   COLORES DE LED
   ------------------------------------------------------------
   El LED lleva su color en el propio componente (`c.color`), igual
   que la resistencia lleva sus bandas. Sirve para dos cosas: que el
   dibujo se parezca al montaje real y, en proyectos como el medidor
   de desfase, que el color sea la codificación de la máquina (cada
   color identifica un rango). La paleta vive aquí porque la usan las
   tres páginas: el editor (panel), la vista 2D y la vista 3D.
   ============================================================ */
const LED_COLORS = [
{ key: 'rojo',     name: 'Rojo',     hex: '#e62d2d', rim: '#b31414', emissive: 0x4a0d0d },
{ key: 'verde',    name: 'Verde',    hex: '#2ed45f', rim: '#128a38', emissive: 0x0a4418 },
{ key: 'amarillo', name: 'Amarillo', hex: '#f0cf24', rim: '#a88c00', emissive: 0x4a4000 },
{ key: 'naranja',  name: 'Naranja',  hex: '#f28c28', rim: '#a85c00', emissive: 0x4a2600 },
{ key: 'azul',     name: 'Azul',     hex: '#3b8aff', rim: '#1c4fb0', emissive: 0x0a1c46 },
{ key: 'blanco',   name: 'Blanco',   hex: '#f0f0e8', rim: '#a8a8a0', emissive: 0x3a3a36 }
];
const DEFAULT_LED_COLOR = 'rojo';
function ledColorOf(key) {
for (let i = 0; i < LED_COLORS.length; i++) if (LED_COLORS[i].key === key) return LED_COLORS[i];
for (let i = 0; i < LED_COLORS.length; i++) if (LED_COLORS[i].key === DEFAULT_LED_COLOR) return LED_COLORS[i];
return LED_COLORS[0];
}
window.WIREBOARD_LED_COLORS = {
list: LED_COLORS,
defaultKey: DEFAULT_LED_COLOR,
colorOf: ledColorOf
};
window.WIREBOARD_RES = {
colors: RES_BAND_COLORS,
tolerances: RES_TOLERANCES,
colorOf: resBandColor,
valueOf: resistorOhms,
format: formatOhms,
tolerancePct: resTolerancePct,
parseOhms: parseOhms,
bandsForOhms: bandsForOhms
};
})();