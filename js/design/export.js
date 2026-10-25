/* ============================================================
   Exportar a SPICE y a KiCad · plan 03 §R4
   ============================================================
   Dos salidas para seguir el trabajo fuera de breadwire:

   · SPICE (`.cir`): se abre en ngspice/LTspice tal cual. Las piezas
     sin valor en el esquema (el editor solo guarda el de las
     resistencias y el color de los LED) salen con un valor típico y un
     comentario que lo dice: mejor un circuito que simula y avisa que
     uno que no abre.
   · KiCad (netlist S-expression, versión "E"): pcbnew → Archivo →
     Importar → Netlist. Cada pieza lleva su símbolo de las librerías
     oficiales y su huella THT; las patas se numeran como las del
     encapsulado real (la del LED: 1 = K, 2 = A).

   Módulo puro. `opts.resOhms(bands)` da el valor de una resistencia y
   `opts.ledVf(key)`, la tensión directa de un color de LED.
   Lo que no tiene modelo (el Arduino, el LCD) se lista en `skipped`.
   ============================================================ */

import { footprintOf } from './bom.js';

/* ---------- nodos ---------- */
const NEG = { battery: '-', vsource: '-', vsource_ac: '-', regulator: 'GND', mcu: 'GND1' };

/* Nombre de nodo válido en SPICE y en KiCad (sin espacios ni signos). */
function cleanNet(id) { return String(id).replace(/[^A-Za-z0-9_]/g, '_'); }

/* La referencia del circuito pasa a ser el nodo 0 de SPICE: el − de la
   primera fuente. Sin fuente, la red más poblada. */
function groundNet(netlist) {
  for (const c of netlist.components || []) {
    const p = NEG[c.type];
    if (p && c.pins && c.pins[p]) return c.pins[p];
    if (c.type === 'mcu' && c.pins) for (const k of ['GND', 'GND1', 'GND2']) if (c.pins[k]) return c.pins[k];
  }
  let best = null;
  for (const [id, list] of Object.entries(netlist.nets || {})) if (!best || list.length > best.n) best = { id, n: list.length };
  return best ? best.id : null;
}

/* Valor con sufijo de ingeniería que entiende SPICE: 4700 → 4.7k. */
export function spiceNum(v) {
  const a = Math.abs(v);
  const pick = [[1e9, 'G'], [1e6, 'Meg'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'u'], [1e-9, 'n'], [1e-12, 'p']];
  for (const [k, s] of pick) {
    if (a >= k) return String(Number((v / k).toPrecision(4))) + s;
  }
  return String(v);
}

/* Diodo que da 20 mA a la tensión directa del LED (N = 2, Rs = 10 Ω),
   el mismo criterio que el simulador de breadwire. */
function ledModel(name, vf) {
  const n = 2, vt = 0.025852, rs = 10;
  const vj = Math.max(0.3, vf - 0.02 * rs);
  const is = 0.02 / Math.expm1(vj / (n * vt));
  return `.model ${name} D(Is=${is.toExponential(3)} N=${n} Rs=${rs} BV=5 IBV=10u)`;
}

const LED_VF = { rojo: 1.8, naranja: 2.0, amarillo: 2.1, verde: 2.2, azul: 3.2, blanco: 3.1 };

/* ------------------------------------------------------------
   toSpice(netlist, opts) → { text, skipped: [ref], defaults: [ref] }
   ------------------------------------------------------------ */
function fill(text, vars) {
  return vars ? String(text).replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : String(vars[k]))) : String(text);
}

export function toSpice(netlist, opts = {}) {
  const L = opts.label || fill;
  const comps = (netlist && netlist.components) || [];
  const gnd = groundNet(netlist || {});
  const node = id => (!id ? null : id === gnd ? '0' : cleanNet(id));
  const lines = [];
  const models = new Map();
  const subckts = new Set();
  const skipped = [];
  const defaults = [];
  let hasAc = false;
  let floatN = 0;
  /* Una pata al aire en SPICE es un error: cada una a su propio nodo. */
  const pn = (c, p) => node(c.pins && c.pins[p]) || ('NC_' + (++floatN));
  /* El nombre manda el tipo en SPICE: «TH1» sería un elemento T. */
  const nm = (letter, ref) => (String(ref).toUpperCase().startsWith(letter) ? ref : letter + ref);

  for (const c of comps) {
    switch (c.type) {
      case 'resistor': {
        const ohms = c.bands && opts.resOhms ? opts.resOhms(c.bands) : null;
        if (!ohms) defaults.push(c.ref);
        lines.push(`${nm('R', c.ref)} ${pn(c, '1')} ${pn(c, '2')} ${spiceNum(ohms || 1000)}`);
        break;
      }
      case 'thermistor': case 'ldr':
        defaults.push(c.ref);
        lines.push(`${nm('R', c.ref)} ${pn(c, '1')} ${pn(c, '2')} 10k`);
        break;
      case 'potentiometer':
        defaults.push(c.ref);
        lines.push(`${nm('R', c.ref)}_AW ${pn(c, 'A')} ${pn(c, 'W')} 5k`);
        lines.push(`${nm('R', c.ref)}_WB ${pn(c, 'W')} ${pn(c, 'B')} 5k`);
        break;
      case 'buzzer':
        defaults.push(c.ref);
        lines.push(`${nm('R', c.ref)} ${pn(c, '1')} ${pn(c, '2')} 100`);
        break;
      case 'motor':
        defaults.push(c.ref);
        lines.push(`${nm('R', c.ref)} ${pn(c, '+')} ${pn(c, '-')} 10`);
        break;
      case 'fuse':
        lines.push(`${nm('R', c.ref)} ${pn(c, '1')} ${pn(c, '2')} 0.1`);
        break;
      case 'switch':
        lines.push(`${nm('R', c.ref)} ${pn(c, '1')} ${pn(c, '2')} 1m`);
        break;
      case 'pushbutton':
        /* Suelto: los dos lados no se tocan (las patas de cada lado ya
           están unidas en el netlist). */
        lines.push(`${nm('R', c.ref)} ${pn(c, '1a')} ${pn(c, '2a')} 1G`);
        break;
      case 'led': {
        const vf = (opts.ledVf && opts.ledVf(c.color)) || LED_VF[c.color] || 1.8;
        const mname = 'LED_' + String(c.color || 'rojo').toUpperCase();
        models.set(mname, ledModel(mname, vf));
        lines.push(`${nm('D', c.ref)} ${pn(c, 'A')} ${pn(c, 'K')} ${mname}`);
        break;
      }
      case 'diode': case 'photodiode':
        models.set('D1N4007', '.model D1N4007 D(Is=7.02n N=1.8 Rs=0.0341 BV=1000 IBV=5u Cjo=10p)');
        lines.push(`${nm('D', c.ref)} ${pn(c, 'A')} ${pn(c, 'K')} D1N4007`);
        break;
      case 'zener':
        models.set('DZ5V1', '.model DZ5V1 D(Is=1e-14 N=1 Rs=5 BV=5.1 IBV=5m)');
        lines.push(`${nm('D', c.ref)} ${pn(c, 'A')} ${pn(c, 'K')} DZ5V1`);
        break;
      case 'capacitor':
        defaults.push(c.ref);
        lines.push(`${nm('C', c.ref)} ${pn(c, '1')} ${pn(c, '2')} 100n`);
        break;
      case 'capacitor_el':
        defaults.push(c.ref);
        lines.push(`${nm('C', c.ref)} ${pn(c, '+')} ${pn(c, '-')} 10u`);
        break;
      case 'inductor':
        defaults.push(c.ref);
        lines.push(`${nm('L', c.ref)} ${pn(c, '1')} ${pn(c, '2')} 10m`);
        break;
      case 'battery':
        lines.push(`${nm('V', c.ref)} ${pn(c, '+')} ${pn(c, '-')} DC 9`);
        break;
      case 'vsource':
        defaults.push(c.ref);
        lines.push(`${nm('V', c.ref)} ${pn(c, '+')} ${pn(c, '-')} DC 5`);
        break;
      case 'vsource_ac':
        defaults.push(c.ref);
        hasAc = true;
        lines.push(`${nm('V', c.ref)} ${pn(c, '+')} ${pn(c, '-')} SIN(0 10 50)`);
        break;
      case 'isource':
        defaults.push(c.ref);
        /* En SPICE la corriente entra por el primer nodo: para que salga
           por el + de la pieza, el − va primero. */
        lines.push(`${nm('I', c.ref)} ${pn(c, '-')} ${pn(c, '+')} DC 10m`);
        break;
      case 'isource_ac':
        defaults.push(c.ref);
        hasAc = true;
        lines.push(`${nm('I', c.ref)} ${pn(c, '-')} ${pn(c, '+')} SIN(0 10m 50)`);
        break;
      case 'npn': case 'pnp': case 'transistor': {
        const pnp = c.type === 'pnp' || c.subtype === 'PNP';
        const m = pnp ? '2N3906' : '2N3904';
        models.set(m, pnp
          ? '.model 2N3906 PNP(Is=1.41f Xti=3 Eg=1.11 Vaf=18.7 Bf=180.7 Ne=1.5 Ise=0 Ikf=80m Xtb=1.5 Br=4.977 Nc=2 Isc=0 Ikr=0 Rc=2.5 Cjc=9.728p Mjc=.5776 Vjc=.75 Fc=.5 Cje=8.063p Mje=.3677 Vje=.75 Tr=33.42n Tf=179.3p Itf=.4 Vtf=4 Xtf=6 Rb=10)'
          : '.model 2N3904 NPN(Is=6.734f Xti=3 Eg=1.11 Vaf=74.03 Bf=416.4 Ne=1.259 Ise=6.734f Ikf=66.78m Xtb=1.5 Br=.7371 Nc=2 Isc=0 Ikr=0 Rc=1 Cjc=3.638p Mjc=.3085 Vjc=.75 Fc=.5 Cje=4.493p Mje=.2593 Vje=.75 Tr=239.5n Tf=301.2p Itf=.4 Vtf=4 Xtf=2 Rb=10)');
        lines.push(`${nm('Q', c.ref)} ${pn(c, 'C')} ${pn(c, 'B')} ${pn(c, 'E')} ${m}`);
        break;
      }
      case 'regulator':
        /* 7805 de comportamiento: 5 V mientras la entrada deje 2 V de margen. */
        lines.push(`${nm('B', c.ref)} ${pn(c, 'OUT')} ${pn(c, 'GND')} V=min(5,max(V(${pn(c, 'IN')},${pn(c, 'GND')})-2,0))`);
        break;
      case 'lm358':
        subckts.add('OPAMP');
        lines.push(`X${c.ref}A ${pn(c, 'IN1+')} ${pn(c, 'IN1-')} ${pn(c, 'OUT1')} ${pn(c, 'VCC')} ${pn(c, 'GND')} OPAMP`);
        lines.push(`X${c.ref}B ${pn(c, 'IN2+')} ${pn(c, 'IN2-')} ${pn(c, 'OUT2')} ${pn(c, 'VCC')} ${pn(c, 'GND')} OPAMP`);
        break;
      case 'opamp':
        subckts.add('OPAMP');
        lines.push(`X${c.ref} ${pn(c, 'IN+')} ${pn(c, 'IN-')} ${pn(c, 'OUT')} ${pn(c, 'VCC+')} ${pn(c, 'VCC-')} OPAMP`);
        break;
      case 'lm311':
        subckts.add('COMPARATOR');
        lines.push(`X${c.ref} ${pn(c, 'IN+')} ${pn(c, 'IN-')} ${pn(c, 'OUT')} ${pn(c, 'VCC+')} ${pn(c, 'GND')} COMPARATOR`);
        break;
      case 'bridge':
        models.set('D1N4007', '.model D1N4007 D(Is=7.02n N=1.8 Rs=0.0341 BV=1000 IBV=5u Cjo=10p)');
        lines.push(`D${c.ref}_1 ${pn(c, 'AC1')} ${pn(c, '+')} D1N4007`);
        lines.push(`D${c.ref}_2 ${pn(c, 'AC2')} ${pn(c, '+')} D1N4007`);
        lines.push(`D${c.ref}_3 ${pn(c, '-')} ${pn(c, 'AC1')} D1N4007`);
        lines.push(`D${c.ref}_4 ${pn(c, '-')} ${pn(c, 'AC2')} D1N4007`);
        break;
      case 'transformer':
        lines.push(`L${c.ref}_P ${pn(c, 'P1')} ${pn(c, 'P2')} 1`);
        lines.push(`L${c.ref}_S ${pn(c, 'S1')} ${pn(c, 'S2')} 10m`);
        lines.push(`K${c.ref} L${c.ref}_P L${c.ref}_S 0.999`);
        defaults.push(c.ref);
        break;
      default:
        skipped.push(c.ref);
        lines.push('* ' + L('{ref}: sin modelo SPICE, no se simula', { ref: c.ref }));
    }
  }

  const head = [
    `* ${opts.title || 'breadwire'}`,
    '* ' + L('Exportado desde breadwire. Nodo 0 = la referencia (el − de la alimentación).')
  ];
  if (defaults.length) head.push('* ' + L('Valores típicos puestos por breadwire (revísalos): {refs}', { refs: defaults.join(', ') }));
  const sub = [];
  if (subckts.has('OPAMP')) {
    sub.push('.subckt OPAMP inp inn out vcc vee',
      '* op-amp de comportamiento: ganancia 100 000, salida entre los raíles',
      'B1 out 0 V=min(V(vcc)-1.5,max(V(vee)+0.05,1e5*(V(inp)-V(inn))))',
      '.ends OPAMP');
  }
  if (subckts.has('COMPARATOR')) {
    sub.push('.subckt COMPARATOR inp inn out vcc gnd',
      '* comparador de comportamiento (el LM311 real es de colector abierto)',
      'B1 out gnd V=V(inp,inn)>0 ? V(vcc,gnd) : 0',
      '.ends COMPARATOR');
  }
  const tail = ['.op'];
  if (hasAc) tail.push('.tran 0.1m 100m');
  tail.push('.end');
  const text = [...head, '', ...lines, '', ...models.values(), ...sub, '', ...tail].join('\n') + '\n';
  return { text, skipped, defaults };
}

/* ---------- KiCad ---------- */
/* Símbolo de las librerías oficiales de KiCad (lib, part) y numeración
   de patas del encapsulado. */
const KICAD = {
  resistor: ['Device', 'R', { 1: '1', 2: '2' }],
  thermistor: ['Device', 'Thermistor', { 1: '1', 2: '2' }],
  ldr: ['Device', 'R_Photo', { 1: '1', 2: '2' }],
  potentiometer: ['Device', 'R_Potentiometer', { A: '1', W: '2', B: '3' }],
  led: ['Device', 'LED', { K: '1', A: '2' }],
  diode: ['Device', 'D', { K: '1', A: '2' }],
  zener: ['Device', 'D_Zener', { K: '1', A: '2' }],
  photodiode: ['Device', 'D_Photo', { K: '1', A: '2' }],
  capacitor: ['Device', 'C', { 1: '1', 2: '2' }],
  capacitor_el: ['Device', 'C_Polarized', { '+': '1', '-': '2' }],
  inductor: ['Device', 'L', { 1: '1', 2: '2' }],
  fuse: ['Device', 'Fuse', { 1: '1', 2: '2' }],
  buzzer: ['Device', 'Buzzer', { 1: '1', 2: '2' }],
  switch: ['Switch', 'SW_SPST', { 1: '1', 2: '2' }],
  pushbutton: ['Switch', 'SW_Push', { '1a': '1', '1b': '1', '2a': '2', '2b': '2' }],
  battery: ['Device', 'Battery', { '+': '1', '-': '2' }],
  motor: ['Motor', 'Motor_DC', { '+': '1', '-': '2' }],
  regulator: ['Regulator_Linear', 'L7805', { IN: '1', GND: '2', OUT: '3' }],
  lm358: ['Amplifier_Operational', 'LM358', { OUT1: '1', 'IN1-': '2', 'IN1+': '3', GND: '4', 'IN2+': '5', 'IN2-': '6', OUT2: '7', VCC: '8' }],
  lm311: ['Comparator', 'LM311', { GND: '1', 'IN+': '2', 'IN-': '3', 'VCC-': '4', BAL: '5', STRB: '6', OUT: '7', 'VCC+': '8' }],
  opamp: ['Amplifier_Operational', 'TL081', { 'IN-': '2', 'IN+': '3', 'VCC-': '4', OUT: '6', 'VCC+': '7' }],
  bridge: ['Device', 'D_Bridge_+-AA', { '+': '1', '-': '2', AC1: '3', AC2: '4' }]
};

function kicadPins(c) {
  if (c.type === 'npn' || c.type === 'pnp' || c.type === 'transistor') {
    const order = Array.isArray(c.pinout) && c.pinout.length === 3 ? c.pinout : ['E', 'B', 'C'];
    const map = {};
    order.forEach((p, i) => { map[p] = String(i + 1); });
    return map;
  }
  return KICAD[c.type] ? KICAD[c.type][2] : null;
}

function kicadPart(c) {
  if (c.type === 'npn' || c.type === 'pnp' || c.type === 'transistor') {
    return ['Transistor_BJT', (c.type === 'pnp' || c.subtype === 'PNP') ? '2N3906' : '2N3904'];
  }
  return KICAD[c.type] ? KICAD[c.type].slice(0, 2) : null;
}

const q = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';

/* ------------------------------------------------------------
   toKicad(netlist, opts) → { text, skipped }
   ------------------------------------------------------------ */
export function toKicad(netlist, opts = {}) {
  const comps = (netlist && netlist.components) || [];
  const skipped = [];
  const parts = [];
  const nets = new Map();
  for (const c of comps) {
    const part = kicadPart(c);
    const pins = kicadPins(c);
    if (!part || !pins) { skipped.push(c.ref); continue; }
    let value = part[1];
    if (c.type === 'resistor' && c.bands && opts.resOhms) {
      const ohms = opts.resOhms(c.bands);
      if (ohms) value = spiceNum(ohms);
    }
    if (c.type === 'led' && c.color) value = 'LED_' + c.color;
    parts.push(`    (comp (ref ${q(c.ref)})\n      (value ${q(value)})\n      (footprint ${q(footprintOf(c))})\n      (libsource (lib ${q(part[0])}) (part ${q(part[1])}) (description ""))\n      (sheetpath (names "/") (tstamps "/")))`);
    for (const [pin, net] of Object.entries(c.pins || {})) {
      if (!net || !pins[pin]) continue;
      if (!nets.has(net)) nets.set(net, []);
      const list = nets.get(net);
      /* Dos patas del pulsador van a la misma pata del encapsulado. */
      if (!list.some(n => n.ref === c.ref && n.pin === pins[pin])) list.push({ ref: c.ref, pin: pins[pin] });
    }
  }
  const gnd = groundNet(netlist || {});
  let code = 0;
  const netLines = [];
  for (const [id, list] of nets) {
    code += 1;
    const name = id === gnd ? 'GND' : cleanNet(id);
    netLines.push(`    (net (code ${q(code)}) (name ${q(name)})\n` + list.map(n => `      (node (ref ${q(n.ref)}) (pin ${q(n.pin)}))`).join('\n') + ')');
  }
  const date = opts.date || new Date().toISOString().slice(0, 19).replace('T', ' ');
  const text = `(export (version "E")\n  (design\n    (source ${q((opts.title || 'breadwire') + '.kicad_sch')})\n    (date ${q(date)})\n    (tool "breadwire"))\n  (components\n${parts.join('\n')})\n  (nets\n${netLines.join('\n')}))\n`;
  return { text, skipped };
}
