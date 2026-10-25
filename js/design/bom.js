/* ============================================================
   Lista de materiales (BOM) · plan 03 §R2
   ============================================================
   Agrupa las piezas del netlist como se compran: «3 × Resistencia
   220 Ω ±5 % — R1, R4, R7». Dos resistencias solo van juntas si
   tienen el mismo valor; dos LED, si son del mismo color; dos
   transistores, si coinciden tipo y encapsulado.

   Módulo puro. Lo que depende del traductor (leer las bandas de una
   resistencia, el nombre de un color de LED) llega en `opts` para que
   las pruebas no necesiten `translator.js`:
     opts.resValue(bands) → '220 Ω ±5%'   opts.ledName(key) → 'Rojo'
     opts.name(type)      → 'Resistencia' opts.board → { cols, rows, modules }
     opts.jumpers         → [{ len }]      (del montaje, si se conoce)

   Salidas: `buildBom()` (filas) y `bomCsv(rows, 'generic'|'supplier')`.
   ============================================================ */

import { refOrder } from './erc.js';

/* Encapsulado de cada pieza en un montaje de protoboard (THT). Lo que
   no tiene huella de PCB (el Arduino, la pila) dice qué es. */
export const PACKAGE = {
  battery: 'Pila 9 V + broche', vsource: 'Fuente de laboratorio', isource: 'Fuente de corriente',
  vsource_ac: 'Generador de funciones', isource_ac: 'Fuente de corriente CA',
  resistor: 'Axial 1/4 W', potentiometer: 'Potenciómetro 3 patas', thermistor: 'NTC 5 mm',
  ldr: 'LDR 5 mm', led: 'LED 5 mm', diode: 'DO-41', zener: 'DO-35', photodiode: '5 mm',
  capacitor: 'Cerámico 5 mm', capacitor_el: 'Electrolítico radial', inductor: 'Axial',
  fuse: 'Fusible 5×20', buzzer: 'Zumbador 12 mm', motor: 'Motor DC', switch: 'Interruptor SPDT',
  pushbutton: 'Pulsador 6×6 mm', npn: 'TO-92', pnp: 'TO-92', transistor: 'TO-92',
  regulator: 'TO-220', lm311: 'DIP-8', lm358: 'DIP-8', opamp: 'DIP-8', acs712: 'Módulo',
  transformer: 'Transformador', bridge: 'Puente KBP', mcu: 'Placa Arduino UNO R3', display: 'Módulo LCD 16×2'
};

/* Notas de compra: lo que alguien que no sabe electrónica necesita oír
   para no llevarse la pieza equivocada. */
const NOTES = {
  led: 'Pata larga = ánodo (+)',
  capacitor_el: 'Tiene polaridad: la franja marca el −',
  regulator: 'Necesita condensadores de entrada y salida',
  lm358: 'Doble op-amp, 3–32 V',
  lm311: 'Comparador, salida en colector abierto',
  opamp: 'TL081 o equivalente',
  battery: 'Con broche de cables',
  mcu: 'Con cable USB'
};

function defaultName(type) { return type; }

/* Rellena los huecos `{x}` de una frase (sin traducirla). */
function fill(text, vars) {
  return vars ? String(text).replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : String(vars[k]))) : String(text);
}

/* El detalle que separa grupos: valor, color o configuración. */
function detailOf(c, opts) {
  if (c.type === 'resistor' && c.bands && opts.resValue) return opts.resValue(c.bands) || '';
  if (c.type === 'led' && c.color && opts.ledName) return opts.ledName(c.color) || '';
  if (c.type === 'transistor' || c.type === 'npn' || c.type === 'pnp') {
    return [c.subtype || (c.type === 'pnp' ? 'PNP' : 'NPN'), (c.pinout || []).join('-')].filter(Boolean).join(' · ');
  }
  if (c.type === 'regulator') return c.subtype || '7805';
  if (c.type === 'battery') return '9 V';
  return '';
}

function packageOf(c) {
  if ((c.type === 'transistor' || c.type === 'npn' || c.type === 'pnp') && c.package) return c.package;
  return PACKAGE[c.type] || '';
}

/* ------------------------------------------------------------
   buildBom(netlist, opts) → [{ qty, refs, type, name, value, pkg, note, kind }]
   `kind`: 'part' para las piezas del esquema, 'extra' para lo que el
   montaje necesita además (protoboard, cables).
   ------------------------------------------------------------ */
export function buildBom(netlist, opts = {}) {
  const name = opts.name || defaultName;
  const L = opts.label || fill;
  const comps = (netlist && Array.isArray(netlist.components)) ? netlist.components : [];
  const groups = new Map();
  for (const c of comps) {
    if (!c || !c.type) continue;
    const value = detailOf(c, opts);
    const pkg = packageOf(c);
    const key = c.type + '|' + value + '|' + pkg;
    if (!groups.has(key)) {
      groups.set(key, { qty: 0, refs: [], type: c.type, name: name(c.type), value, pkg, note: NOTES[c.type] || '', kind: 'part' });
    }
    const g = groups.get(key);
    g.qty += 1;
    g.refs.push(c.ref);
  }
  const rows = [...groups.values()];
  for (const r of rows) r.refs.sort(refOrder);
  rows.sort((a, b) => refOrder(a.refs[0], b.refs[0]));

  /* Lo que no está en el esquema pero hace falta para montarlo. */
  if (comps.length && opts.board) {
    const b = opts.board;
    const mods = Math.max(1, Number(b.modules) || 1);
    rows.push({
      qty: mods, refs: [], type: 'breadboard', name: 'Protoboard', kind: 'extra',
      value: b.cols ? L('{n} columnas', { n: b.cols }) : '',
      pkg: '', note: mods > 1 ? 'Unidas por los laterales' : ''
    });
  }
  if (comps.length && Array.isArray(opts.jumpers) && opts.jumpers.length) {
    const total = opts.jumpers.reduce((s, j) => s + (Number(j.len) || 0), 0);
    rows.push({
      qty: opts.jumpers.length, refs: [], type: 'jumper', name: 'Cable de puente', kind: 'extra',
      value: total ? L('{n} huecos en total', { n: Math.round(total) }) : '', pkg: 'Macho-macho', note: ''
    });
  }
  return rows;
}

/* Total de piezas (para el resumen y la estimación de tiempo). */
export function bomCount(rows) {
  return (rows || []).filter(r => r.kind === 'part').reduce((s, r) => s + r.qty, 0);
}

/* ---------- CSV ---------- */
const BOM_MARK = String.fromCharCode(0xFEFF);
function cell(v) {
  const s = String(v == null ? '' : v);
  return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/* Huella de KiCad: es la columna que piden los montadores (JLCPCB,
   PCBWay…) junto con el designador. La comparte el exportador KiCad. */
export const FOOTPRINT = {
  resistor: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal',
  potentiometer: 'Potentiometer_THT:Potentiometer_Bourns_3386P_Vertical',
  thermistor: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal',
  ldr: 'OptoDevice:R_LDR_5.1x4.3mm_P3.4mm_Vertical',
  led: 'LED_THT:LED_D5.0mm',
  diode: 'Diode_THT:D_DO-41_SOD81_P10.16mm_Horizontal',
  zener: 'Diode_THT:D_DO-35_SOD27_P7.62mm_Horizontal',
  photodiode: 'LED_THT:LED_D5.0mm',
  capacitor: 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm',
  capacitor_el: 'Capacitor_THT:CP_Radial_D5.0mm_P2.00mm',
  inductor: 'Inductor_THT:L_Axial_L9.0mm_D4.0mm_P12.70mm_Horizontal_Fastron_MECC',
  fuse: 'Fuse:Fuseholder_Cylinder-5x20mm_Stelvio-Kontek_PTF78_Horizontal_Open',
  buzzer: 'Buzzer_Beeper:Buzzer_12x9.5RM7.6',
  switch: 'Button_Switch_THT:SW_Slide_1P2T_CK_OS102011MS2Q',
  pushbutton: 'Button_Switch_THT:SW_PUSH_6mm',
  npn: 'Package_TO_SOT_THT:TO-92_Inline', pnp: 'Package_TO_SOT_THT:TO-92_Inline',
  transistor: 'Package_TO_SOT_THT:TO-92_Inline',
  regulator: 'Package_TO_SOT_THT:TO-220-3_Vertical',
  lm311: 'Package_DIP:DIP-8_W7.62mm', lm358: 'Package_DIP:DIP-8_W7.62mm', opamp: 'Package_DIP:DIP-8_W7.62mm',
  battery: 'Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical',
  motor: 'Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical',
  bridge: 'Diode_THT:Diode_Bridge_Round_D9.8mm'
};

export function footprintOf(c) {
  if ((c.type === 'transistor' || c.type === 'npn' || c.type === 'pnp') && c.package === 'TO-220') {
    return 'Package_TO_SOT_THT:TO-220-3_Vertical';
  }
  return FOOTPRINT[c.type] || '';
}

/* `generic`: para leer y comprar en una tienda; `supplier`: las columnas
   que piden los servicios de montaje (Comment, Designator, Footprint). */
export function bomCsv(rows, variant = 'generic', opts = {}) {
  const lines = [];
  const L = opts.label || (s => s);
  if (variant === 'supplier') {
    lines.push(['Comment', 'Designator', 'Footprint', 'Quantity', 'Supplier Part'].join(','));
    for (const r of rows) {
      if (r.kind !== 'part') continue;
      const fp = footprintOf({ type: r.type, package: r.pkg });
      lines.push([cell([L(r.name), r.value].filter(Boolean).join(' ')), cell(r.refs.join(',')), cell(fp), r.qty, ''].join(','));
    }
  } else {
    lines.push([L('Cantidad'), L('Referencias'), L('Componente'), L('Valor'), L('Encapsulado'), L('Notas')].map(cell).join(','));
    for (const r of rows) {
      lines.push([r.qty, cell(r.refs.join(' ')), cell(L(r.name)), cell(r.value), cell(L(r.pkg)), cell(L(r.note))].join(','));
    }
  }
  /* BOM al principio: Excel abre el UTF-8 con tildes sin estropearlas. */
  return BOM_MARK + lines.join('\r\n') + '\r\n';
}

/* ------------------------------------------------------------
   buildLabBom(lab, opts) → filas, igual que `buildBom`
   ------------------------------------------------------------
   El montaje digital. En el laboratorio un LED, un interruptor o un
   display son ideales; en una protoboard de verdad cada LED lleva su
   resistencia y cada interruptor la suya de pull-down. La lista lo
   dice, porque es lo que hay que comprar.
   `opts.chipMeta(type)` → { name: '74LS00', title, pins }. */
export function buildLabBom(lab, opts = {}) {
  const comps = (lab && Array.isArray(lab.comps)) ? lab.comps : [];
  const groups = new Map();
  const add = (key, row, ref) => {
    if (!groups.has(key)) groups.set(key, { qty: 0, refs: [], kind: 'part', note: '', pkg: '', value: '', ...row });
    const g = groups.get(key);
    g.qty += row.qtyEach || 1;
    if (ref) g.refs.push(ref);
  };
  let leds = 0, pulls = 0, segs = 0;
  for (const c of comps) {
    switch (c.kind) {
      case 'chip': {
        const meta = opts.chipMeta ? opts.chipMeta(c.type) : null;
        const name = meta && meta.name ? meta.name : c.type;
        add('chip|' + name, { type: 'chip', name: 'Integrado', value: name, pkg: 'DIP-' + ((meta && meta.pins) || 14), note: (meta && meta.title) || '' }, c.id);
        break;
      }
      case 'switch':
        add('switch', { type: 'switch', name: 'Interruptor', pkg: 'Deslizante 2,54 mm', note: 'Con resistencia de 10 kΩ a GND' }, c.id);
        pulls++;
        break;
      case 'button':
        add('button', { type: 'pushbutton', name: 'Pulsador', pkg: '6×6 mm', note: 'Con resistencia de 10 kΩ a GND' }, c.id);
        pulls++;
        break;
      case 'led':
        add('led', { type: 'led', name: 'LED', pkg: 'LED 5 mm', note: 'Con resistencia de 330 Ω en serie' }, c.id);
        leds++;
        break;
      case 'display': {
        const anode = c.activeLow !== false;
        add('display|' + anode, { type: 'display7', name: 'Display de 7 segmentos', value: anode ? 'Ánodo común' : 'Cátodo común', pkg: '0,56 pulgadas' }, c.id);
        segs += 8;
        break;
      }
      case 'clock':
        add('clock|' + (c.hz || 1), { type: 'clock', name: 'Reloj', value: (c.hz || 1) + ' Hz', pkg: 'NE555 en astable' }, c.id);
        break;
      case 'mcu':
        add('mcu', { type: 'mcu', name: 'Arduino UNO', pkg: 'Placa Arduino UNO R3', note: 'Con cable USB' }, c.id);
        break;
      case 'module':
        add('module|' + (c.lib || ''), { type: 'module', name: 'Módulo', value: String(c.lib || '') }, c.id);
        break;
      default:
        break;
    }
  }
  if (leds + segs) add('r330', { type: 'resistor', name: 'Resistencia', value: '330 Ω', pkg: 'Axial 1/4 W', note: 'Para los LED y segmentos', qtyEach: leds + segs });
  if (pulls) add('r10k', { type: 'resistor', name: 'Resistencia', value: '10 kΩ', pkg: 'Axial 1/4 W', note: 'De pull-down, para interruptores y pulsadores', qtyEach: pulls });
  const rows = [...groups.values()];
  for (const r of rows) { delete r.qtyEach; r.refs.sort(refOrder); }
  if (comps.some(c => c.kind === 'chip')) {
    rows.push({ qty: 1, refs: [], type: 'psu', name: 'Fuente de 5 V', value: '5 V · 1 A', pkg: '', note: 'TTL necesita 4,75–5,25 V', kind: 'extra' });
  }
  if (comps.length) rows.push({ qty: 1, refs: [], type: 'breadboard', name: 'Protoboard', value: '', pkg: '', note: '', kind: 'extra' });
  return rows;
}
