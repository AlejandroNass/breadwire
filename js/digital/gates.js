/* ============================================================
   Electrónica digital · compuertas y catálogo de integrados
   ------------------------------------------------------------
   Dos cosas en un solo sitio:

   1. Las COMPUERTAS que entiende el simulador (not, and, or, nand,
      nor, xor, xnor) con su función lógica y su símbolo IEEE.
   2. Los INTEGRADOS 74LS que las implementan, con el pinout real de
      cada uno. El pinout no es decorativo: es el que se usa para
      cablear la protoboard, así que un 7400 pone su primera NAND en
      los pines 1, 2 y 3, y un 7402 (que tiene otra disposición) en
      los pines 2, 3 y 1.

   Fuente de los pinouts: Floyd, «Fundamentos de sistemas digitales»,
   apéndice; Tocci, «Sistemas digitales», cap. 5; y las hojas de
   datos de Texas Instruments de la serie 74LS.
   ============================================================ */

/* ---------- 1. Compuertas ---------- */
export const GATES = {
  not: { ins: 1, label: 'NOT', chip: '7404', desc: 'Inversora' },
  and: { ins: 2, label: 'AND', chip: '7408', desc: 'Producto lógico' },
  or: { ins: 2, label: 'OR', chip: '7432', desc: 'Suma lógica' },
  nand: { ins: 2, label: 'NAND', chip: '7400', desc: 'AND negada' },
  nor: { ins: 2, label: 'NOR', chip: '7402', desc: 'OR negada' },
  xor: { ins: 2, label: 'XOR', chip: '7486', desc: 'O exclusiva' },
  xnor: { ins: 2, label: 'XNOR', chip: '7486', desc: 'O exclusiva negada' }
};

/* Nombre corto para las etiquetas del esquemático. */
export function gateLabel(type, nIns) {
  const base = GATES[type] ? GATES[type].label : type.toUpperCase();
  return nIns > 2 ? base + nIns : base;
}

/* Evaluación de una compuerta. `ins` es un array de 0/1.
   El tipo puede venir con el número de entradas pegado (`nand3`, `nand4`):
   `board.js` lo usa para saber cuántas patas tiene la compuerta, pero la
   función lógica es la misma, así que se compara por familia. */
export function gateEval(type, ins) {
  const family = String(type).replace(/\d+$/, '');
  switch (family) {
    case 'not': return ins[0] ? 0 : 1;
    case 'and': return ins.every(v => v) ? 1 : 0;
    case 'or': return ins.some(v => v) ? 1 : 0;
    case 'nand': return ins.every(v => v) ? 0 : 1;
    case 'nor': return ins.some(v => v) ? 0 : 1;
    case 'xor': return ins.reduce((a, b) => a ^ b, 0);
    case 'xnor': return ins.reduce((a, b) => a ^ b, 0) ? 0 : 1;
    default: return 0;
  }
}

/* Compuerta equivalente con exactamente 2 entradas (para el dibujo). */
export function gateHasBubble(type) {
  return type === 'not' || type === 'nand' || type === 'nor' || type === 'xnor';
}

/* ---------- 2. Integrados ---------- */
/* Los del laboratorio (74LS00…74LS194) viven en `lab/catalog.js` con su
   pinout completo y su función lógica; aquí se suman al catálogo que ya
   usan el esquemático, el 2D y el 3D. */
import { LAB_CHIPS } from './lab/catalog.js';

/* Cada unidad es una compuerta del chip: `ins` y `out` son NÚMEROS DE
   PIN. `vcc` y `gnd` también. */
const DIP14 = { pins: 14, vcc: 14, gnd: 7 };
const DIP16 = { pins: 16, vcc: 16, gnd: 8 };

/* Disposición estándar «cuádruple 2 entradas» (7400/7408/7432/7486). */
const QUAD2 = [
  { ins: [1, 2], out: 3 },
  { ins: [4, 5], out: 6 },
  { ins: [9, 10], out: 8 },
  { ins: [12, 13], out: 11 }
];

export const CHIPS = {
  '7400': {
    ...DIP14,
    name: '74LS00',
    title: 'Cuádruple NAND de 2 entradas',
    gate: 'nand',
    units: QUAD2
  },
  '7402': {
    ...DIP14,
    name: '74LS02',
    title: 'Cuádruple NOR de 2 entradas',
    gate: 'nor',
    /* El 7402 tiene la salida ANTES de las entradas: es el chip que más
       se cablea mal en el laboratorio. */
    units: [
      { ins: [2, 3], out: 1 },
      { ins: [5, 6], out: 4 },
      { ins: [8, 9], out: 10 },
      { ins: [11, 12], out: 13 }
    ]
  },
  '7404': {
    ...DIP14,
    name: '74LS04',
    title: 'Séxtuple inversora',
    gate: 'not',
    units: [
      { ins: [1], out: 2 },
      { ins: [3], out: 4 },
      { ins: [5], out: 6 },
      { ins: [9], out: 8 },
      { ins: [11], out: 10 },
      { ins: [13], out: 12 }
    ]
  },
  '7408': {
    ...DIP14,
    name: '74LS08',
    title: 'Cuádruple AND de 2 entradas',
    gate: 'and',
    units: QUAD2
  },
  '7432': {
    ...DIP14,
    name: '74LS32',
    title: 'Cuádruple OR de 2 entradas',
    gate: 'or',
    units: QUAD2
  },
  '7486': {
    ...DIP14,
    name: '74LS86',
    title: 'Cuádruple XOR de 2 entradas',
    gate: 'xor',
    units: QUAD2
  },
  '7410': {
    ...DIP14,
    name: '74LS10',
    title: 'Triple NAND de 3 entradas',
    gate: 'nand3',
    units: [
      { ins: [1, 2, 13], out: 12 },
      { ins: [3, 4, 5], out: 6 },
      { ins: [9, 10, 11], out: 8 }
    ]
  },
  '7420': {
    ...DIP14,
    name: '74LS20',
    title: 'Doble NAND de 4 entradas',
    gate: 'nand4',
    units: [
      { ins: [1, 2, 4, 5], out: 6 },
      { ins: [9, 10, 12, 13], out: 8 }
    ]
  },
  '7430': {
    ...DIP14,
    name: '74LS30',
    title: 'NAND de 8 entradas',
    gate: 'nand8',
    /* G y H van en 11 y 12 (9, 10 y 13 son NC), datasheet SN74LS30. */
    units: [{ ins: [1, 2, 3, 4, 5, 6, 11, 12], out: 8 }]
  }
};

/* El catálogo del laboratorio se suma al del esquemático: así un
   74LS138 se puede dibujar y cablear en las mismas vistas. */
Object.assign(CHIPS, LAB_CHIPS);

/* Un chip del catálogo que puede implementar una compuerta de N entradas.
   Preferimos el que menos entradas desperdicia (7420 antes que 7400 para
   una NAND de 4). */
const PREF = {
  not: ['7404'],
  and: ['7408'],
  or: ['7432'],
  nand: ['7400'],
  nor: ['7402'],
  xor: ['7486'],
  xnor: ['7486']     /* XNOR = XOR + inversora */
};

export function chipForGate(type, nIns) {
  if (type === 'nand' && nIns === 3) return '7410';
  if (type === 'nand' && nIns === 4) return '7420';
  if (type === 'nand' && nIns >= 5) return '7430';
  if (type === 'and' && nIns === 3) return '7410';   /* se usa como NAND + NOT */

  /* `board.js` renombra las NAND de varias entradas a nand3/nand4 para
     que el dibujo sepa cuántas patas tiene la compuerta. Aquí se
     traducen al integrado que de verdad las tiene. */
  const m = /^nand(\d+)$/.exec(type);
  if (m) {
    const k = Number(m[1]);
    if (k >= 5) return '7430';
    if (k === 4) return '7420';
    if (k === 3) return '7410';
  }

  /* PREF guarda una lista por tipo (para poder añadir alternativas sin
     tocar el resto); el elegido es siempre el primero. */
  const pref = PREF[type];
  return pref && pref.length ? pref[0] : '7400';
}

/* Nombres de pin para dibujar el integrado. Devuelve un array de
   `pins` posiciones: { n, name, side:'l'|'r', row } con row 0..6. */
/* Acepta el id o la propia definición: el laboratorio tiene integrados
   que no están en este catálogo (contadores, sumadores…) y también
   quieren su pinout dibujado. */
export function chipPinout(idOrDef) {
  const chip = typeof idOrDef === 'string' ? CHIPS[idOrDef] : idOrDef;
  if (!chip) return [];

  /* Los integrados del laboratorio ya traen el nombre de cada pata. */
  if (chip.pinNames) {
    const half = chip.pins / 2;
    const out = [];
    for (let n = 1; n <= chip.pins; n++) {
      const left = n <= half;
      out.push({
        n,
        name: chip.pinNames[n] || '—',
        side: left ? 'l' : 'r',
        row: left ? n - 1 : chip.pins - n
      });
    }
    return out;
  }

  const names = new Array(chip.pins + 1).fill('');
  names[chip.vcc] = 'VCC';
  names[chip.gnd] = 'GND';

  chip.units.forEach((u, i) => {
    const tag = chip.units.length > 1 ? String(i + 1) : '';
    u.ins.forEach((p, k) => { names[p] = (tag ? tag : '') + 'A' + (u.ins.length > 1 ? k + 1 : ''); });
    names[u.out] = (tag ? tag : '') + 'Y';
  });

  /* Pines 1..7 a la izquierda (arriba→abajo), 8..N a la derecha
     (abajo→arriba). */
  const half = chip.pins / 2;
  const out = [];
  for (let n = 1; n <= chip.pins; n++) {
    const left = n <= half;
    const row = left ? n - 1 : chip.pins - n;
    out.push({ n, name: names[n] || '—', side: left ? 'l' : 'r', row });
  }
  return out;
}

/* Color por tipo de compuerta (para el esquemático y la placa). */
export const GATE_COLOR = {
  not: '#7dd3fc',
  and: '#86efac',
  or: '#fcd34d',
  nand: '#86efac',
  nor: '#fcd34d',
  xor: '#c4b5fd',
  xnor: '#c4b5fd'
};
