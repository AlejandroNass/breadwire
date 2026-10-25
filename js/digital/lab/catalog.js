/* ============================================================
   Laboratorio digital · catálogo de integrados
   ------------------------------------------------------------
   Cada integrado se describe con datos, no con código especial:

     pins      número de patas del DIP
     vcc/gnd   patas de alimentación
     pinNames  nombre de cada pata (para dibujar y para cablear)
     eval      función que lee las entradas y devuelve las salidas

   `eval(v, s, ctx)` recibe:
     v    valores de las patas (0/1). Una entrada al aire llega a 1,
          como en TTL de verdad; una salida al aire llega a 0.
     s    estado propio del integrado (flip-flops, contadores…)
     ctx  { tick, prev }  tick actual y valores de las patas en la
          pasada anterior. Ojo: en el primer settle `prev` está vacío,
          así que un flanco se detecta con `prev[pata] === 0` (o `=== 1`
          para el de bajada) y nunca con `!prev[pata]`.

   Devuelve un objeto { pata: 0|1 } con las salidas. Las patas que no
   aparecen en el objeto no se tocan (entradas, alimentación, NC).

   Los pinouts son los de la serie 74LS (TI). Las señales activas por
   nivel bajo se llaman CLR, LOAD, G, E… y valen 0 cuando actúan.
   ============================================================ */

/* La segunda tanda (los 44 integrados que faltaban para los 88 del 097)
   vive en su propio archivo: es la misma tabla, sólo que partida para
   que cada mitad se pueda leer de una vez. */
import { MORE_CHIPS } from './catalog-more.js';
/* Los integrados que sólo tiene la biblioteca TTL de Logisim-evolution.
   Van aparte para no mezclarlos con los 88 del 097, que están cotejados
   contra el volcado del ejecutable. */
import { LOGISIM_CHIPS } from './catalog-logisim.js';
/* La segunda tanda de Logisim: los doce que faltaban de verdad. */
import { LOGISIM2_CHIPS } from './catalog-logisim2.js';
/* El patillaje del fabricante, por encima de todo lo anterior (ver
   `datasheet.js`): la lógica no cambia, las patas van donde dice el
   datasheet. */
import { applyDatasheet } from './datasheet.js';
/* Los modelos que el chip real desmentía, reescritos (ver el archivo). */
import { FIXED_CHIPS } from './catalog-fixes.js';
import { buildPinMigration } from './pinmap.js';

const b = (v, p) => (v[p] ? 1 : 0);
/* ---------- familias básicas ---------- */
const QUAD2 = (type) => ({
  pins: 14, vcc: 14, gnd: 7,
  pinNames: {
    1: '1A', 2: '1B', 3: '1Y', 4: '2A', 5: '2B', 6: '2Y',
    7: 'GND', 8: '3Y', 9: '3A', 10: '3B', 11: '4Y', 12: '4A', 13: '4B', 14: 'VCC'
  },
  units: [
    { ins: [1, 2], out: 3 }, { ins: [4, 5], out: 6 },
    { ins: [9, 10], out: 8 }, { ins: [12, 13], out: 11 }
  ],
  eval(v) {
    const f = {
      nand: (a, c) => (a && c ? 0 : 1),
      and: (a, c) => (a && c ? 1 : 0),
      or: (a, c) => (a || c ? 1 : 0),
      xor: (a, c) => (a ^ c ? 1 : 0)
    }[type];
    return {
      3: f(b(v, 1), b(v, 2)),
      6: f(b(v, 4), b(v, 5)),
      8: f(b(v, 9), b(v, 10)),
      11: f(b(v, 12), b(v, 13))
    };
  }
});

const TRIPLE3 = (type) => ({
  pins: 14, vcc: 14, gnd: 7,
  pinNames: {
    1: '1A', 2: '1B', 3: '2A', 4: '2B', 5: '2C', 6: '2Y', 7: 'GND',
    8: '3Y', 9: '3A', 10: '3B', 11: '3C', 12: '1Y', 13: '1C', 14: 'VCC'
  },
  units: [
    { ins: [1, 2, 13], out: 12 }, { ins: [3, 4, 5], out: 6 }, { ins: [9, 10, 11], out: 8 }
  ],
  eval(v) {
    const f = type === 'nand'
      ? (a, c, d) => (a && c && d ? 0 : 1)
      : (a, c, d) => (a && c && d ? 1 : 0);
    return { 12: f(b(v, 1), b(v, 2), b(v, 13)), 6: f(b(v, 3), b(v, 4), b(v, 5)), 8: f(b(v, 9), b(v, 10), b(v, 11)) };
  }
});

const DUAL4 = (type) => ({
  pins: 14, vcc: 14, gnd: 7,
  pinNames: {
    1: '1A', 2: '1B', 3: 'NC', 4: '1C', 5: '1D', 6: '1Y', 7: 'GND',
    8: '2Y', 9: '2A', 10: '2B', 11: 'NC', 12: '2C', 13: '2D', 14: 'VCC'
  },
  units: [{ ins: [1, 2, 4, 5], out: 6 }, { ins: [9, 10, 12, 13], out: 8 }],
  eval(v) {
    const f = type === 'nand'
      ? (a, c, d, e) => (a && c && d && e ? 0 : 1)
      : (a, c, d, e) => (a && c && d && e ? 1 : 0);
    return { 6: f(b(v, 1), b(v, 2), b(v, 4), b(v, 5)), 8: f(b(v, 9), b(v, 10), b(v, 12), b(v, 13)) };
  }
});

/* ---------- puertas compuestas y de muchas entradas ----------
   Las que no son «N compuertas iguales»: AOI, NOR de 5, NAND de 13.
   Los números de pata salen del propio 097 (`pines-097.json`), no de
   copiarlos a mano: así el montaje y el simulador hablan del mismo
   integrado. */

const NOR_N = (pinsIn, out, v) => (pinsIn.some(p => b(v, p)) ? 0 : 1);

/* Segmentos que enciende cada dígito BCD, en el orden a b c d e f g. Lo
   comparten el 7447 y el 74247: son el mismo decodificador con distinta
   salida (uno con transistor, otro en colector abierto). */
const BCD_SEGS = {
  0: [1, 1, 1, 1, 1, 1, 0], 1: [0, 1, 1, 0, 0, 0, 0], 2: [1, 1, 0, 1, 1, 0, 1],
  3: [1, 1, 1, 1, 0, 0, 1], 4: [0, 1, 1, 0, 0, 1, 1], 5: [1, 0, 1, 1, 0, 1, 1],
  6: [1, 0, 1, 1, 1, 1, 1], 7: [1, 1, 1, 0, 0, 0, 0], 8: [1, 1, 1, 1, 1, 1, 1],
  9: [1, 1, 1, 1, 0, 1, 1]
};

/* Decodificador BCD → 7 segmentos activo a 0. El orden de prioridad es el
   de Logisim (`DisplayDecoder.computeDisplayDecoderOutputs`): BI apaga,
   LT enciende todo y RBI apaga **sólo** cuando el dígito es 0, que es lo
   que encadena el borrado de ceros a la izquierda entre varios dígitos.
   La pata BI/RBO es bidireccional: cuando RBI pide borrar un cero, esa
   pata se pone a 0 como salida (RBO) para el dígito siguiente. */
function bcdTo7seg(v, lt, bi, pins, rbi = null) {
  const n = b(v, 7) | (b(v, 1) << 1) | (b(v, 2) << 2) | (b(v, 6) << 3);
  const seg = BCD_SEGS[n] || [0, 0, 0, 0, 0, 0, 0];
  const blank = b(v, bi) === 0;
  const test = b(v, lt) === 0;
  const zeroBlank = rbi !== null && b(v, rbi) === 0 && n === 0;
  const out = {};
  pins.forEach((p, i) => { out[p] = blank || zeroBlank ? 1 : (test || seg[i] ? 0 : 1); });
  return out;
}

/* RBO: la pata BI/RBO se tira a 0 cuando RBI pide borrar un cero y no
   está activo el test de lámpara. Fuera de ese caso no se escribe (es
   una entrada), así que el borrado en cascada no se queda pegado. */
function rippleBlank(v, rboPin, ltPin, rbiPin) {
  const n = b(v, 7) | (b(v, 1) << 1) | (b(v, 2) << 2) | (b(v, 6) << 3);
  return b(v, rbiPin) === 0 && b(v, ltPin) === 1 && n === 0;
}

/* ---------- catálogo ---------- */
const BASE_CHIPS = {
  '7400': { name: '74LS00', title: 'Cuádruple NAND de 2 entradas', ...QUAD2('nand') },
  '7402': {
    name: '74LS02', title: 'Cuádruple NOR de 2 entradas',
    pins: 14, vcc: 14, gnd: 7,
    pinNames: {
      1: '1Y', 2: '1A', 3: '1B', 4: '2Y', 5: '2A', 6: '2B', 7: 'GND',
      8: '3A', 9: '3B', 10: '3Y', 11: '4A', 12: '4B', 13: '4Y', 14: 'VCC'
    },
    units: [{ ins: [2, 3], out: 1 }, { ins: [5, 6], out: 4 }, { ins: [8, 9], out: 10 }, { ins: [11, 12], out: 13 }],
    eval(v) {
      const f = (a, c) => (a || c ? 0 : 1);
      return { 1: f(b(v, 2), b(v, 3)), 4: f(b(v, 5), b(v, 6)), 10: f(b(v, 8), b(v, 9)), 13: f(b(v, 11), b(v, 12)) };
    }
  },
  '7404': {
    name: '74LS04', title: 'Séxtuple inversora',
    pins: 14, vcc: 14, gnd: 7,
    pinNames: {
      1: '1A', 2: '1Y', 3: '2A', 4: '2Y', 5: '3A', 6: '3Y', 7: 'GND',
      8: '4Y', 9: '4A', 10: '5Y', 11: '5A', 12: '6Y', 13: '6A', 14: 'VCC'
    },
    units: [{ ins: [1], out: 2 }, { ins: [3], out: 4 }, { ins: [5], out: 6 }, { ins: [9], out: 8 }, { ins: [11], out: 10 }, { ins: [13], out: 12 }],
    eval(v) {
      return { 2: b(v, 1) ? 0 : 1, 4: b(v, 3) ? 0 : 1, 6: b(v, 5) ? 0 : 1, 8: b(v, 9) ? 0 : 1, 10: b(v, 11) ? 0 : 1, 12: b(v, 13) ? 0 : 1 };
    }
  },
  '7408': { name: '74LS08', title: 'Cuádruple AND de 2 entradas', ...QUAD2('and') },
  '7410': { name: '74LS10', title: 'Triple NAND de 3 entradas', ...TRIPLE3('nand') },
  '7411': { name: '74LS11', title: 'Triple AND de 3 entradas', ...TRIPLE3('and') },
  '7420': { name: '74LS20', title: 'Doble NAND de 4 entradas', ...DUAL4('nand') },
  '7421': { name: '74LS21', title: 'Doble AND de 4 entradas', ...DUAL4('and') },
  '7430': {
    name: '74LS30', title: 'NAND de 8 entradas',
    pins: 14, vcc: 14, gnd: 7,
    pinNames: { 1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'E', 6: 'F', 7: 'GND', 8: 'Y', 9: 'NC', 10: 'NC', 11: 'G', 12: 'H', 13: 'NC', 14: 'VCC' },
    units: [{ ins: [1, 2, 3, 4, 5, 6, 11, 12], out: 8 }],
    eval(v) {
      const ins = [1, 2, 3, 4, 5, 6, 11, 12].map(p => b(v, p));
      return { 8: ins.every(x => x) ? 0 : 1 };
    }
  },
  '7432': { name: '74LS32', title: 'Cuádruple OR de 2 entradas', ...QUAD2('or') },
  '7486': { name: '74LS86', title: 'Cuádruple XOR de 2 entradas', ...QUAD2('xor') },
  /* El 74386 no es un 7486 con otro nombre: sus salidas caen en las patas
     3, 4, 10 y 11, no en 3, 6, 8 y 11. El volcado del 097 lo da igual
     (`escritos` = 3, 4, 10, 11) y el datasheet del 74LS386 también. */
  '74386': {
    name: '74LS386', title: 'Cuádruple XOR de 2 entradas',
    pins: 14, vcc: 14, gnd: 7,
    pinNames: {
      1: '1A', 2: '1B', 3: '1Y', 4: '2Y', 5: '2A', 6: '2B', 7: 'GND',
      8: '3A', 9: '3B', 10: '3Y', 11: '4Y', 12: '4A', 13: '4B', 14: 'VCC'
    },
    units: [
      { ins: [1, 2], out: 3 }, { ins: [5, 6], out: 4 },
      { ins: [8, 9], out: 10 }, { ins: [12, 13], out: 11 }
    ],
    eval(v) {
      const x = (a, c) => (b(v, a) ^ b(v, c));
      return { 3: x(1, 2), 4: x(5, 6), 10: x(8, 9), 11: x(12, 13) };
    }
  },

  /* ---------- decodificadores ---------- */
  '74138': {
    name: '74LS138', title: 'Decodificador 3 a 8 (salidas activas a 0)',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'A', 2: 'B', 3: 'C', 4: 'G2A', 5: 'G2B', 6: 'G1', 7: 'Y7', 8: 'GND',
      9: 'Y6', 10: 'Y5', 11: 'Y4', 12: 'Y3', 13: 'Y2', 14: 'Y1', 15: 'Y0', 16: 'VCC'
    },
    eval(v) {
      const en = b(v, 6) === 1 && b(v, 4) === 0 && b(v, 5) === 0;
      const idx = (b(v, 1)) | (b(v, 2) << 1) | (b(v, 3) << 2);
      const pins = [15, 14, 13, 12, 11, 10, 9, 7];
      const out = {};
      pins.forEach((p, i) => { out[p] = en && i === idx ? 0 : 1; });
      return out;
    }
  },
  '74139': {
    name: '74LS139', title: 'Doble decodificador 2 a 4 (activas a 0)',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: '1G', 2: '1A', 3: '1B', 4: '1Y0', 5: '1Y1', 6: '1Y2', 7: '1Y3', 8: 'GND',
      9: '2Y3', 10: '2Y2', 11: '2Y1', 12: '2Y0', 13: '2B', 14: '2A', 15: '2G', 16: 'VCC'
    },
    eval(v) {
      const out = {};
      const half = (g, a, bb, pins) => {
        const en = b(v, g) === 0;
        const idx = (b(v, a)) | (b(v, bb) << 1);
        pins.forEach((p, i) => { out[p] = en && i === idx ? 0 : 1; });
      };
      half(1, 2, 3, [4, 5, 6, 7]);
      half(15, 14, 13, [12, 11, 10, 9]);
      return out;
    }
  },

  /* ---------- multiplexores ---------- */
  '74151': {
    name: '74LS151', title: 'Multiplexor 8 a 1',
    pins: 16, vcc: 16, gnd: 8,
    /* El 74151 numera los datos al revés de lo que parece: D0 está en la
       pata 4 y D7 en la 12. Lo confirman el datasheet y la biblioteca TTL
       de Logisim (`Ttl74151`: D0=4, D1=3, D2=2, D3=1, D4=15, D5=14, D6=13,
       D7=12), y el volcado del 097 marca como salidas las patas 5 y 6. */
    pinNames: {
      1: 'D3', 2: 'D2', 3: 'D1', 4: 'D0', 5: 'Y', 6: 'W', 7: 'G', 8: 'GND',
      9: 'C', 10: 'B', 11: 'A', 12: 'D7', 13: 'D6', 14: 'D5', 15: 'D4', 16: 'VCC'
    },
    eval(v) {
      const en = b(v, 7) === 0;
      const idx = (b(v, 11)) | (b(v, 10) << 1) | (b(v, 9) << 2);
      const data = [4, 3, 2, 1, 15, 14, 13, 12].map(p => b(v, p));
      const y = en ? data[idx] : 0;
      return { 5: y, 6: y ? 0 : 1 };
    }
  },
  '74153': {
    name: '74LS153', title: 'Doble multiplexor 4 a 1',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: '1G', 2: 'B', 3: '1C0', 4: '1C1', 5: '1C2', 6: '1C3', 7: '1Y', 8: 'GND',
      9: '2Y', 10: '2C3', 11: '2C2', 12: '2C1', 13: '2C0', 14: 'A', 15: '2G', 16: 'VCC'
    },
    eval(v) {
      const idx = (b(v, 14)) | (b(v, 2) << 1);
      const y1 = b(v, 1) === 0 ? [b(v, 3), b(v, 4), b(v, 5), b(v, 6)][idx] : 0;
      const y2 = b(v, 15) === 0 ? [b(v, 13), b(v, 12), b(v, 11), b(v, 10)][idx] : 0;
      return { 7: y1, 9: y2 };
    }
  },
  '74157': {
    name: '74LS157', title: 'Cuádruple multiplexor 2 a 1',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'S', 2: '1A', 3: '1B', 4: '1Y', 5: '2A', 6: '2B', 7: '2Y', 8: 'GND',
      9: '3Y', 10: '3B', 11: '3A', 12: '4Y', 13: '4B', 14: '4A', 15: 'E', 16: 'VCC'
    },
    eval(v) {
      const en = b(v, 15) === 0;
      const s = b(v, 1);
      const pick = (a, bb) => (en ? (s ? b(v, bb) : b(v, a)) : 0);
      return { 4: pick(2, 3), 7: pick(5, 6), 9: pick(11, 10), 12: pick(14, 13) };
    }
  },

  /* ---------- flip-flops ---------- */
  '7474': {
    name: '74LS74', title: 'Doble flip-flop D (flanco de subida)',
    pins: 14, vcc: 14, gnd: 7,
    pinNames: {
      1: '1CLR', 2: '1D', 3: '1CLK', 4: '1PRE', 5: '1Q', 6: '1Qb', 7: 'GND',
      8: '2Qb', 9: '2Q', 10: '2PRE', 11: '2CLK', 12: '2D', 13: '2CLR', 14: 'VCC'
    },
    init: () => ({ q1: 0, q2: 0 }),
    update(v, s, ctx) {
      if (b(v, 1) === 0) s.q1 = 0;          /* clear asíncrono */
      else if (b(v, 4) === 0) s.q1 = 1;     /* preset asíncrono */
      else if (ctx.prev[3] === 0 && b(v, 3)) s.q1 = b(v, 2);

      if (b(v, 13) === 0) s.q2 = 0;
      else if (b(v, 10) === 0) s.q2 = 1;
      else if (ctx.prev[11] === 0 && b(v, 11)) s.q2 = b(v, 12);
    },
    outputs(v, s) {
      return { 5: s.q1, 6: s.q1 ? 0 : 1, 9: s.q2, 8: s.q2 ? 0 : 1 };
    }
  },
  '74107': {
    name: '74LS107', title: 'Doble JK (flanco de bajada)',
    pins: 14, vcc: 14, gnd: 7,
    pinNames: {
      1: '1J', 2: '1Qb', 3: '1Q', 4: '1K', 5: '2Q', 6: '2Qb', 7: 'GND',
      8: '2J', 9: '2CLK', 10: '2K', 11: '2CLR', 12: '1CLK', 13: '1CLR', 14: 'VCC'
    },
    init: () => ({ q1: 0, q2: 0 }),
    update(v, s, ctx) {
      const jk = (q, j, k) => (j && k ? (q ? 0 : 1) : j ? 1 : k ? 0 : q);
      if (b(v, 13) === 0) s.q1 = 0;
      else if (ctx.prev[12] === 1 && !b(v, 12)) s.q1 = jk(s.q1, b(v, 1), b(v, 4));

      if (b(v, 11) === 0) s.q2 = 0;
      else if (ctx.prev[9] === 1 && !b(v, 9)) s.q2 = jk(s.q2, b(v, 8), b(v, 10));
    },
    outputs(v, s) {
      return { 3: s.q1, 2: s.q1 ? 0 : 1, 5: s.q2, 6: s.q2 ? 0 : 1 };
    }
  },

  /* ---------- contadores y registros ---------- */
  '74161': {
    name: '74LS161', title: 'Contador binario de 4 bits (reset asíncrono)',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'CLR', 2: 'CLK', 3: 'A', 4: 'B', 5: 'C', 6: 'D', 7: 'ENP', 8: 'GND',
      9: 'LOAD', 10: 'ENT', 11: 'QD', 12: 'QC', 13: 'QB', 14: 'QA', 15: 'RCO', 16: 'VCC'
    },
    init: () => ({ count: 0 }),
    update(v, s, ctx) {
      if (b(v, 1) === 0) s.count = 0;
      else if (ctx.prev[2] === 0 && b(v, 2)) {
        if (b(v, 9) === 0) s.count = b(v, 3) | (b(v, 4) << 1) | (b(v, 5) << 2) | (b(v, 6) << 3);
        else if (b(v, 7) && b(v, 10)) s.count = (s.count + 1) & 15;
      }
    },
    outputs(v, s) {
      const q = s.count;
      return {
        14: q & 1, 13: (q >> 1) & 1, 12: (q >> 2) & 1, 11: (q >> 3) & 1,
        15: b(v, 10) && q === 15 ? 1 : 0
      };
    }
  },
  '74164': {
    name: '74LS164', title: 'Registro de desplazamiento serie → paralelo',
    pins: 14, vcc: 14, gnd: 7,
    pinNames: {
      1: 'A', 2: 'B', 3: 'QA', 4: 'QB', 5: 'QC', 6: 'QD', 7: 'GND',
      8: 'CLK', 9: 'CLR', 10: 'QE', 11: 'QF', 12: 'QG', 13: 'QH', 14: 'VCC'
    },
    init: () => ({ bits: 0 }),
    update(v, s, ctx) {
      if (b(v, 9) === 0) s.bits = 0;
      else if (ctx.prev[8] === 0 && b(v, 8)) {
        s.bits = ((s.bits << 1) | (b(v, 1) && b(v, 2) ? 1 : 0)) & 0xFF;
      }
    },
    outputs(v, s) {
      return {
        3: s.bits & 1, 4: (s.bits >> 1) & 1, 5: (s.bits >> 2) & 1, 6: (s.bits >> 3) & 1,
        10: (s.bits >> 4) & 1, 11: (s.bits >> 5) & 1, 12: (s.bits >> 6) & 1, 13: (s.bits >> 7) & 1
      };
    }
  },
  '74194': {
    name: '74LS194', title: 'Registro universal de 4 bits',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'CLR', 2: 'SR', 3: 'A', 4: 'B', 5: 'C', 6: 'D', 7: 'SL', 8: 'GND',
      9: 'S0', 10: 'S1', 11: 'CLK', 12: 'QA', 13: 'QB', 14: 'QC', 15: 'QD', 16: 'VCC'
    },
    init: () => ({ bits: 0 }),
    update(v, s, ctx) {
      if (b(v, 1) === 0) s.bits = 0;
      else if (ctx.prev[11] === 0 && b(v, 11)) {
        const mode = (b(v, 9)) | (b(v, 10) << 1);
        if (mode === 1) s.bits = ((s.bits << 1) | b(v, 2)) & 15;              /* derecha */
        else if (mode === 2) s.bits = ((s.bits >> 1) | (b(v, 7) << 3)) & 15; /* izquierda */
        else if (mode === 3) s.bits = b(v, 3) | (b(v, 4) << 1) | (b(v, 5) << 2) | (b(v, 6) << 3);
      }
    },
    outputs(v, s) {
      return { 12: s.bits & 1, 13: (s.bits >> 1) & 1, 14: (s.bits >> 2) & 1, 15: (s.bits >> 3) & 1 };
    }
  },

  /* ---------- 74595 · registro de desplazamiento con latch ----------
     La pieza que enseña a multiplicar salidas: entra un bit cada flanco de
     SRCLK y los ocho no salen a la vez, salen cuando RCLK los copia al
     latch. Es lo que hace falta para gobernar un display o 16 LEDs con
     tres patas del micro.

     El modelo es el del datasheet, no una aproximación: el registro de
     desplazamiento (SRCLK) y el latch (RCLK) son dos estados separados,
     SRCLR borra **sólo** el registro (activo a 0) y QH' saca el registro,
     no el latch, que es justo lo que permite encadenar dos 595.

     OE (activo a 0) apaga las ocho salidas del latch. Aquí se apagan a 0
     y no a alta impedancia, como el resto del catálogo: el motor de la
     placa maneja 0 y 1, y decir «z» sería mentir sobre lo que se simula. */
  '74595': {
    name: '74HC595', title: 'Registro de desplazamiento con latch de 8 bits',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'QB', 2: 'QC', 3: 'QD', 4: 'QE', 5: 'QF', 6: 'QG', 7: 'QH', 8: 'GND',
      9: "QH'", 10: 'SRCLR', 11: 'SRCLK', 12: 'RCLK', 13: 'OE', 14: 'SER', 15: 'QA', 16: 'VCC'
    },
    init: () => ({ sr: 0, lat: 0 }),
    update(v, s, ctx) {
      /* El borrado serie es asíncrono y activo a 0: no espera al reloj. */
      if (b(v, 10) === 0) s.sr = 0;
      /* Flanco de subida de SRCLK: entra SER por abajo (QA es el último
         bit que entró) y lo que había en QH se va por QH'. */
      if (ctx.prev[11] === 0 && b(v, 11)) s.sr = ((s.sr << 1) | b(v, 14)) & 255;
      /* Flanco de subida de RCLK: el latch copia el registro entero. */
      if (ctx.prev[12] === 0 && b(v, 12)) s.lat = s.sr;
    },
    outputs(v, s) {
      const oe = b(v, 13);
      const out = {};
      /* QA…QH salen del LATCH, en el orden de patas del DIP. */
      [15, 1, 2, 3, 4, 5, 6, 7].forEach((p, i) => { out[p] = oe ? 0 : (s.lat >> i) & 1; });
      /* QH' sale del registro y no le afecta OE. */
      out[9] = (s.sr >> 7) & 1;
      return out;
    }
  },

  /* ---------- decodificador BCD a 7 segmentos ---------- */
  '7447': {    name: '74LS47', title: 'BCD a 7 segmentos (activo a 0)',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'B', 2: 'C', 3: 'LT', 4: 'BI', 5: 'RBI', 6: 'D', 7: 'A', 8: 'GND',
      9: 'e', 10: 'd', 11: 'c', 12: 'b', 13: 'a', 14: 'g', 15: 'f', 16: 'VCC'
    },
    /* BI/RBO es **bidireccional** en el chip de verdad: entrada para
       borrar el dígito y salida de colector abierto para encadenar el
       borrado al siguiente decodificador. Aquí se dibuja como entrada
       —es lo que el usuario conduce— pero el modelo la escribe cuando
       hace de RBO, y eso hay que decirlo, no dejarlo escondido. */
    bidi: [4],
    eval(v) {
      const out = bcdTo7seg(v, 3, 4, [13, 12, 11, 10, 9, 15, 14], 5);
      if (rippleBlank(v, 4, 3, 5)) out[4] = 0;
      return out;
    }
  },

  /* ---------- más puertas ---------- */
  '7427': {
    name: '74LS27', title: 'Triple NOR de 3 entradas',
    pins: 14, vcc: 14, gnd: 7,
    pinNames: {
      1: '1A', 2: '1B', 13: '1C', 12: '1Y', 3: '2A', 4: '2B', 5: '2C', 6: '2Y',
      7: 'GND', 8: '3Y', 9: '3A', 10: '3B', 11: '3C', 14: 'VCC'
    },
    units: [{ ins: [1, 2, 13], out: 12 }, { ins: [3, 4, 5], out: 6 }, { ins: [9, 10, 11], out: 8 }],
    eval(v) {
      return {
        12: NOR_N([1, 2, 13], 12, v),
        6: NOR_N([3, 4, 5], 6, v),
        8: NOR_N([9, 10, 11], 8, v)
      };
    }
  },
  '74260': {
    name: '74LS260', title: 'Doble NOR de 5 entradas',
    pins: 14, vcc: 14, gnd: 7,
    pinNames: {
      1: '1A', 2: '1B', 3: '1C', 4: '1D', 13: '1E', 5: '1Y', 6: '2Y',
      7: 'GND', 8: '2E', 9: '2D', 10: '2C', 11: '2B', 12: '2A', 14: 'VCC'
    },
    units: [{ ins: [1, 2, 3, 4, 13], out: 5 }, { ins: [12, 11, 10, 9, 8], out: 6 }],
    eval(v) {
      return { 5: NOR_N([1, 2, 3, 4, 13], 5, v), 6: NOR_N([12, 11, 10, 9, 8], 6, v) };
    }
  },
  '7451': {
    name: '74LS51', title: 'Doble AND-OR-Invert (2 y 3 entradas)',
    pins: 14, vcc: 14, gnd: 7,
    pinNames: {
      1: '1A', 2: '1B', 3: '1C', 4: '1D', 5: '1E', 6: '1Y', 7: 'GND',
      8: '2Y', 9: '2A', 10: '2B', 11: '2C', 12: '2D', 13: '2E', 14: 'VCC'
    },
    units: [{ ins: [1, 2, 3, 4, 5], out: 6 }, { ins: [9, 10, 11, 12, 13], out: 8 }],
    /* Y = ¬(A·B + C·D·E): un AND ancho partido en dos, y la salida
       negada. Es la forma que pide una SOP de dos términos. */
    eval(v) {
      const f = (a, c, d, e, g) =>
        ((b(v, a) && b(v, c)) || (b(v, d) && b(v, e) && b(v, g)) ? 0 : 1);
      return { 6: f(1, 2, 3, 4, 5), 8: f(9, 10, 11, 12, 13) };
    }
  },
  '74133': {
    name: '74LS133', title: 'NAND de 13 entradas',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'E', 6: 'F', 7: 'G', 8: 'GND',
      9: 'Y', 10: 'H', 11: 'I', 12: 'J', 13: 'K', 14: 'L', 15: 'M', 16: 'VCC'
    },
    units: [{ ins: [1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15], out: 9 }],
    eval(v) {
      const ins = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15].map(p => b(v, p));
      return { 9: ins.every(x => x) ? 0 : 1 };
    }
  },

  /* ---------- codificadores y decodificadores ---------- */
  '74147': {
    name: '74LS147', title: 'Codificador de prioridad 10 a 4 (activo a 0)',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: 'A2', 7: 'A1', 8: 'GND',
      9: 'A0', 10: '6', 11: '7', 12: '8', 13: '9', 14: 'A3', 15: 'NC', 16: 'VCC'
    },
    units: [],
    /* Todo activo a 0: manda la entrada MÁS ALTA que esté a 0, y la
       salida es el código binario de esa entrada, también negado. Si no
       hay ninguna, el código es 0. */
    eval(v) {
      const map = [[9, 13], [8, 12], [7, 11], [6, 10], [5, 5], [4, 4], [3, 3], [2, 2], [1, 1]];
      let n = 0;
      for (const [line, pin] of map) {
        if (b(v, pin) === 0) { n = line; break; }
      }
      return { 14: n & 8 ? 0 : 1, 6: n & 4 ? 0 : 1, 7: n & 2 ? 0 : 1, 9: n & 1 ? 0 : 1 };
    }
  },
  '74148': {
    name: '74LS148', title: 'Codificador de prioridad 8 a 3 (activo a 0)',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'EI', 2: '7', 3: '6', 4: '5', 5: '4', 6: 'A2', 7: 'A1', 8: 'GND',
      9: 'A0', 10: '3', 11: '2', 12: '1', 13: '0', 14: 'GS', 15: 'EO', 16: 'VCC'
    },
    units: [],
    eval(v) {
      const ei = b(v, 1);
      const map = [[7, 2], [6, 3], [5, 4], [4, 5], [3, 10], [2, 11], [1, 12], [0, 13]];
      let n = -1;
      for (const [line, pin] of map) {
        if (b(v, pin) === 0) { n = line; break; }
      }
      const code = n < 0 ? 7 : n;
      const on = ei === 0;
      return {
        6: on && (code & 4) ? 0 : 1,
        7: on && (code & 2) ? 0 : 1,
        9: on && (code & 1) ? 0 : 1,
        14: on && n >= 0 ? 0 : 1,      /* GS: hay alguna entrada */
        15: on && n < 0 ? 0 : 1        /* EO: no hay ninguna */
      };
    }
  },
  '7442': {
    name: '74LS42', title: 'Decodificador BCD a decimal (activo a 0)',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: '0', 2: '1', 3: '2', 4: '3', 5: '4', 6: '5', 7: '6', 8: 'GND',
      9: '7', 10: '8', 11: '9', 12: 'D', 13: 'C', 14: 'B', 15: 'A', 16: 'VCC'
    },
    units: [],
    eval(v) {
      const n = b(v, 15) | (b(v, 14) << 1) | (b(v, 13) << 2) | (b(v, 12) << 3);
      const pins = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11];
      const out = {};
      pins.forEach((p, i) => { out[p] = i === n ? 0 : 1; });
      return out;
    }
  },
  '74155': {
    name: '74LS155', title: 'Doble decodificador 2 a 4 (activas a 0)',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: '1G', 2: '1B', 3: '1A', 4: '1Y3', 5: '1Y2', 6: '1Y1', 7: '1Y0', 8: 'GND',
      9: '2Y0', 10: '2Y1', 11: '2Y2', 12: '2Y3', 13: '2A', 14: '2B', 15: '2G', 16: 'VCC'
    },
    units: [],
    eval(v) {
      const half = (g, a, bb, pins) => {
        const en = b(v, g) === 0;
        const idx = b(v, a) | (b(v, bb) << 1);
        const out = {};
        pins.forEach((p, i) => { out[p] = en && i === idx ? 0 : 1; });
        return out;
      };
      return {
        ...half(1, 3, 2, [7, 6, 5, 4]),
        ...half(15, 13, 14, [9, 10, 11, 12])
      };
    }
  },

  /* ---------- más multiplexores ---------- */
  '74158': {
    name: '74LS158', title: 'Cuádruple multiplexor 2 a 1 (inversor)',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'S', 2: '1A', 3: '1B', 4: '1Y', 5: '2A', 6: '2B', 7: '2Y', 8: 'GND',
      9: '3Y', 10: '3A', 11: '3B', 12: '4Y', 13: '4A', 14: '4B', 15: 'E', 16: 'VCC'
    },
    units: [],
    /* La salida va negada: por eso el integrado «deshabilitado» saca 1. */
    eval(v) {
      const en = b(v, 15) === 0;
      const s = b(v, 1);
      const pick = (a, bb) => (en ? ((s ? b(v, bb) : b(v, a)) ? 0 : 1) : 1);
      return { 4: pick(2, 3), 7: pick(5, 6), 9: pick(10, 11), 12: pick(13, 14) };
    }
  },
  '74352': {
    name: '74LS352', title: 'Doble multiplexor 4 a 1 (inversor)',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: '1G', 2: 'B', 3: '1C0', 4: '1C1', 5: '1C2', 6: '1C3', 7: '1Y', 8: 'GND',
      9: '2Y', 10: '2C3', 11: '2C2', 12: '2C1', 13: '2C0', 14: 'A', 15: '2G', 16: 'VCC'
    },
    units: [],
    eval(v) {
      const idx = b(v, 14) | (b(v, 2) << 1);
      const pick = (g, data) => (b(v, g) === 0 ? (data[idx] ? 0 : 1) : 1);
      return {
        7: pick(1, [b(v, 3), b(v, 4), b(v, 5), b(v, 6)]),
        9: pick(15, [b(v, 13), b(v, 12), b(v, 11), b(v, 10)])
      };
    }
  },

  /* ---------- aritmética ---------- */
  '74283': {
    name: '74LS283', title: 'Sumador binario de 4 bits con acarreo',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'S2', 2: 'B2', 3: 'A2', 4: 'S1', 5: 'A1', 6: 'B1', 7: 'C0', 8: 'GND',
      9: 'C4', 10: 'S4', 11: 'B4', 12: 'A4', 13: 'S3', 14: 'B3', 15: 'A3', 16: 'VCC'
    },
    units: [],
    eval(v) {
      const a = b(v, 5) | (b(v, 3) << 1) | (b(v, 15) << 2) | (b(v, 12) << 3);
      const bb = b(v, 6) | (b(v, 2) << 1) | (b(v, 14) << 2) | (b(v, 11) << 3);
      const s = a + bb + b(v, 7);
      return { 4: s & 1, 1: (s >> 1) & 1, 13: (s >> 2) & 1, 10: (s >> 3) & 1, 9: (s >> 4) & 1 };
    }
  },
  '7483A': {
    name: '74LS83A', title: 'Sumador binario de 4 bits con acarreo',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'A3', 2: 'S3', 3: 'B3', 4: 'A2', 5: 'B2', 6: 'S2', 7: 'A1', 8: 'GND',
      9: 'S1', 10: 'B1', 11: 'A4', 12: 'B4', 13: 'C0', 14: 'C4', 15: 'S4', 16: 'VCC'
    },
    units: [],
    eval(v) {
      const a = b(v, 7) | (b(v, 4) << 1) | (b(v, 1) << 2) | (b(v, 11) << 3);
      const bb = b(v, 10) | (b(v, 5) << 1) | (b(v, 3) << 2) | (b(v, 12) << 3);
      const s = a + bb + b(v, 13);
      return { 9: s & 1, 6: (s >> 1) & 1, 2: (s >> 2) & 1, 15: (s >> 3) & 1, 14: (s >> 4) & 1 };
    }
  },
  '7485': {
    name: '74LS85', title: 'Comparador de magnitud de 4 bits',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'B3', 2: 'A<B', 3: 'A=B', 4: 'A>B', 5: 'O(A>B)', 6: 'O(A=B)', 7: 'O(A<B)', 8: 'GND',
      9: 'B2', 10: 'A2', 11: 'A1', 12: 'B1', 13: 'A0', 14: 'B0', 15: 'A3', 16: 'VCC'
    },
    units: [],
    /* Con palabras iguales manda la entrada en cascada: así se encadenan
       dos 7485 para comparar 8 bits. */
    eval(v) {
      const a = b(v, 13) | (b(v, 11) << 1) | (b(v, 10) << 2) | (b(v, 15) << 3);
      const bb = b(v, 14) | (b(v, 12) << 1) | (b(v, 9) << 2) | (b(v, 1) << 3);
      if (a > bb) return { 5: 1, 6: 0, 7: 0 };
      if (a < bb) return { 5: 0, 6: 0, 7: 1 };
      return { 5: b(v, 4), 6: b(v, 3), 7: b(v, 2) };
    }
  },

  /* ---------- visualización ---------- */
  '74247': {
    name: '74LS247', title: 'BCD a 7 segmentos (activo a 0)',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'B', 2: 'C', 3: 'LT', 4: 'BI', 5: 'RBI', 6: 'D', 7: 'A', 8: 'GND',
      9: 'e', 10: 'd', 11: 'c', 12: 'b', 13: 'a', 14: 'g', 15: 'f', 16: 'VCC'
    },
    units: [],
    /* La misma pata BI/RBO que el 7447, por la misma razón. */
    bidi: [4],
    eval(v) {
      const out = bcdTo7seg(v, 3, 4, [13, 12, 11, 10, 9, 15, 14], 5);
      if (rippleBlank(v, 4, 3, 5)) out[4] = 0;
      return out;
    }
  },

  /* ---------- registros y flip-flops ---------- */
  '74273': {
    name: '74LS273', title: 'Octal flip-flop D con borrado',
    pins: 20, vcc: 20, gnd: 10,
    pinNames: {
      1: 'CLR', 2: 'Q0', 3: 'D0', 4: 'D1', 5: 'Q1', 6: 'Q2', 7: 'D2', 8: 'D3', 9: 'Q3', 10: 'GND',
      11: 'CLK', 12: 'Q4', 13: 'D4', 14: 'D5', 15: 'Q5', 16: 'Q6', 17: 'D6', 18: 'D7', 19: 'Q7', 20: 'VCC'
    },
    units: [],
    init: () => ({ q: 0 }),
    update(v, s, ctx) {
      if (b(v, 1) === 0) { s.q = 0; return; }
      if (ctx.prev[11] === 0 && b(v, 11)) {
        s.q = 0;
        [3, 4, 7, 8, 13, 14, 17, 18].forEach((p, i) => { if (b(v, p)) s.q |= 1 << i; });
      }
    },
    outputs(v, s) {
      const out = {};
      [2, 5, 6, 9, 12, 15, 16, 19].forEach((p, i) => { out[p] = (s.q >> i) & 1; });
      return out;
    }
  },
  '74174': {
    name: '74LS174', title: 'Séxtuple flip-flop D con borrado',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'CLR', 2: 'Q0', 3: 'D0', 4: 'D1', 5: 'Q1', 6: 'Q2', 7: 'D2', 8: 'GND',
      9: 'CLK', 10: 'Q3', 11: 'D3', 12: 'Q4', 13: 'D4', 14: 'D5', 15: 'Q5', 16: 'VCC'
    },
    units: [],
    init: () => ({ q: 0 }),
    update(v, s, ctx) {
      if (b(v, 1) === 0) { s.q = 0; return; }
      if (ctx.prev[9] === 0 && b(v, 9)) {
        s.q = 0;
        [3, 4, 7, 11, 13, 14].forEach((p, i) => { if (b(v, p)) s.q |= 1 << i; });
      }
    },
    outputs(v, s) {
      const out = {};
      [2, 5, 6, 10, 12, 15].forEach((p, i) => { out[p] = (s.q >> i) & 1; });
      return out;
    }
  },
  '74175': {
    name: '74LS175', title: 'Cuádruple flip-flop D con Q y Q negada',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'CLR', 2: '1Q', 3: '1Qb', 4: '1D', 5: '2D', 6: '2Q', 7: '2Qb', 8: 'GND',
      9: 'CLK', 10: '3Qb', 11: '3Q', 12: '3D', 13: '4D', 14: '4Q', 15: '4Qb', 16: 'VCC'
    },
    units: [],
    init: () => ({ q: 0 }),
    update(v, s, ctx) {
      if (b(v, 1) === 0) { s.q = 0; return; }
      if (ctx.prev[9] === 0 && b(v, 9)) {
        s.q = 0;
        [4, 5, 12, 13].forEach((p, i) => { if (b(v, p)) s.q |= 1 << i; });
      }
    },
    outputs(v, s) {
      const q = [2, 6, 11, 14];
      const qb = [3, 7, 10, 15];
      const out = {};
      q.forEach((p, i) => { out[p] = (s.q >> i) & 1; out[qb[i]] = (s.q >> i) & 1 ? 0 : 1; });
      return out;
    }
  },
  '74259': {
    name: '74LS259', title: 'Latch direccionable de 8 bits',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'A0', 2: 'A1', 3: 'A2', 4: 'Q0', 5: 'Q1', 6: 'Q2', 7: 'Q3', 8: 'GND',
      9: 'Q4', 10: 'Q5', 11: 'Q6', 12: 'Q7', 13: 'D', 14: 'E', 15: 'CLR', 16: 'VCC'
    },
    units: [],
    init: () => ({ q: 0 }),
    /* Con E a 0 se carga SÓLO la salida direccionada; con E a 1 las
       ocho se quedan como están. */
    update(v, s) {
      if (b(v, 15) === 0) { s.q = 0; return; }
      if (b(v, 14) !== 0) return;
      const idx = b(v, 1) | (b(v, 2) << 1) | (b(v, 3) << 2);
      s.q = b(v, 13) ? (s.q | (1 << idx)) : (s.q & ~(1 << idx));
    },
    outputs(v, s) {
      const out = {};
      [4, 5, 6, 7, 9, 10, 11, 12].forEach((p, i) => { out[p] = (s.q >> i) & 1; });
      return out;
    }
  },

  /* ---------- contadores ---------- */
  '74192': {
    name: '74LS192', title: 'Contador décadas arriba/abajo con carga',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'B', 2: 'QB', 3: 'QA', 4: 'DOWN', 5: 'UP', 6: 'QC', 7: 'QD', 8: 'GND',
      9: 'C', 10: 'D', 11: 'LOAD', 12: 'CO', 13: 'BO', 14: 'CLR', 15: 'A', 16: 'VCC'
    },
    units: [],
    init: () => ({ n: 0 }),
    max: 9,
    update(v, s, ctx) {
      if (b(v, 14) === 1) { s.n = 0; return; }          /* CLR activo a 1 */
      if (b(v, 11) === 0) {                             /* LOAD activo a 0 */
        s.n = b(v, 15) | (b(v, 1) << 1) | (b(v, 9) << 2) | (b(v, 10) << 3);
        return;
      }
      if (ctx.prev[5] === 0 && b(v, 5)) s.n = s.n >= 9 ? 0 : s.n + 1;
      else if (ctx.prev[4] === 0 && b(v, 4)) s.n = s.n === 0 ? 9 : s.n - 1;
    },
    outputs(v, s) {
      return {
        3: s.n & 1, 2: (s.n >> 1) & 1, 6: (s.n >> 2) & 1, 7: (s.n >> 3) & 1,
        12: s.n === 9 && b(v, 5) === 0 ? 0 : 1,
        13: s.n === 0 && b(v, 4) === 0 ? 0 : 1
      };
    }
  },
  '74193': {
    name: '74LS193', title: 'Contador binario de 4 bits arriba/abajo',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'B', 2: 'QB', 3: 'QA', 4: 'DOWN', 5: 'UP', 6: 'QC', 7: 'QD', 8: 'GND',
      9: 'C', 10: 'D', 11: 'LOAD', 12: 'CO', 13: 'BO', 14: 'CLR', 15: 'A', 16: 'VCC'
    },
    units: [],
    init: () => ({ n: 0 }),
    max: 15,
    update(v, s, ctx) {
      if (b(v, 14) === 1) { s.n = 0; return; }
      if (b(v, 11) === 0) {
        s.n = b(v, 15) | (b(v, 1) << 1) | (b(v, 9) << 2) | (b(v, 10) << 3);
        return;
      }
      if (ctx.prev[5] === 0 && b(v, 5)) s.n = s.n >= 15 ? 0 : s.n + 1;
      else if (ctx.prev[4] === 0 && b(v, 4)) s.n = s.n === 0 ? 15 : s.n - 1;
    },
    outputs(v, s) {
      return {
        3: s.n & 1, 2: (s.n >> 1) & 1, 6: (s.n >> 2) & 1, 7: (s.n >> 3) & 1,
        12: s.n === 15 && b(v, 5) === 0 ? 0 : 1,
        13: s.n === 0 && b(v, 4) === 0 ? 0 : 1
      };
    }
  },
  '74195': {
    name: '74LS195', title: 'Registro de desplazamiento de 4 bits',
    pins: 16, vcc: 16, gnd: 8,
    pinNames: {
      1: 'CLR', 2: 'SH/LD', 3: 'J', 4: 'Kb', 5: 'A', 6: 'B', 7: 'C', 8: 'GND',
      9: 'D', 10: 'CLK', 11: 'QA', 12: 'QB', 13: 'QC', 14: 'QD', 15: 'QHb', 16: 'VCC'
    },
    units: [],
    init: () => ({ bits: 0 }),
    update(v, s, ctx) {
      if (b(v, 1) === 0) { s.bits = 0; return; }
      if (!(ctx.prev[10] === 0 && b(v, 10))) return;
      if (b(v, 2) === 0) {
        s.bits = b(v, 5) | (b(v, 6) << 1) | (b(v, 7) << 2) | (b(v, 9) << 3);
        return;
      }
      /* En serie: J y K negada deciden el bit que entra. */
      const j = b(v, 3), kb = b(v, 4);
      const next = j && !kb ? 1 : !j && kb ? 0 : (s.bits & 1);
      s.bits = ((s.bits >> 1) | (next << 3)) & 15;
    },
    outputs(v, s) {
      return {
        11: s.bits & 1, 12: (s.bits >> 1) & 1, 13: (s.bits >> 2) & 1, 14: (s.bits >> 3) & 1,
        15: (s.bits >> 3) & 1 ? 0 : 1
      };
    }
  }
};

/* ---------- PLA 4 × 8 × 4 ----------
   El «PLA de 4 x 8 x 4» del 097 no es un integrado de catálogo: es una
   pieza que se programa. Cuatro entradas (A, B, C, D), ocho términos
   producto y cuatro salidas (F0..F3). Cada término es una fila:

     p[0..3]   1 = la entrada tal cual · 0 = negada · -1 = no importa
     o         cuatro bits: qué salidas enciende ese término

   La salida Fj es la OR de todos los términos que la encienden, o sea
   una SOP de verdad con el plano AND y el plano OR en el mismo sitio.
   Sirve para montar cualquier función de cuatro variables en un solo
   DIP-14 en vez de en los once que pide la versión con compuertas.

   La tabla vive en `s.terms`, así que viaja con el montaje en
   localStorage sin cambiar el formato de guardado. */
const PLA_ROWS = 8;
const PLA_IN = [1, 2, 3, 4];     /* A, B, C, D */
const PLA_OUT = [8, 9, 10, 11];  /* F0..F3 */

export const blankPla = () => ({
  terms: Array.from({ length: PLA_ROWS }, () => ({ p: [-1, -1, -1, -1], o: 0 }))
});

/* Devuelve la tabla de verdad de la PLA ya programada: 16 filas con las
   cuatro entradas y las cuatro salidas. La usa el panel lateral para
   enseñar qué está haciendo la matriz sin obligar a simular a mano. */
export function plaTable(state) {
  const terms = (state && state.terms) || blankPla().terms;
  const rows = [];
  for (let n = 0; n < 16; n++) {
    const inp = [(n >> 3) & 1, (n >> 2) & 1, (n >> 1) & 1, n & 1];
    const out = [0, 0, 0, 0];
    for (const term of terms) {
      if (!term || !term.p) continue;
      let hit = true;
      for (let i = 0; i < 4; i++) {
        if (term.p[i] === -1) continue;
        if (inp[i] !== term.p[i]) { hit = false; break; }
      }
      if (!hit) continue;
      for (let j = 0; j < 4; j++) if (term.o & (1 << j)) out[j] = 1;
    }
    rows.push({ inp, out });
  }
  return rows;
}

const PLA4 = {
  name: 'PLA 4x8x4',
  title: 'Matriz lógica programable de 4 entradas, 8 términos y 4 salidas',
  pins: 14, vcc: 14, gnd: 7,
  pinNames: {
    1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'NC', 6: 'NC', 7: 'GND',
    8: 'F0', 9: 'F1', 10: 'F2', 11: 'F3', 12: 'NC', 13: 'NC', 14: 'VCC'
  },
  units: [],
  init: blankPla,
  /* Marca para que la interfaz sepa que esta pieza se edita, no sólo se
     cablea. */
  programmable: true,
  eval(v, s) {
    const terms = (s && s.terms) || blankPla().terms;
    const inp = PLA_IN.map(p => b(v, p));
    const out = [0, 0, 0, 0];
    for (const term of terms) {
      if (!term || !term.p) continue;
      let hit = true;
      for (let i = 0; i < 4; i++) {
        if (term.p[i] === -1) continue;
        if (inp[i] !== term.p[i]) { hit = false; break; }
      }
      if (!hit) continue;
      for (let j = 0; j < 4; j++) if (term.o & (1 << j)) out[j] = 1;
    }
    const res = {};
    PLA_OUT.forEach((p, j) => { res[p] = out[j]; });
    return res;
  }
};

/* Metadatos para el selector de la interfaz. */
export const CHIP_GROUPS = [
  {
    name: 'Puertas básicas',
    chips: [
      '7400', '7402', '7404', '7408', '7410', '7411', '7420', '7421', '7427',
      '7430', '7432', '7451', '7454', '7455', '7486', '74386', '74133', '74260'
    ]
  },
  {
    name: 'Combinacionales',
    chips: [
      '74137', '74138', '74139', '74147', '74148', '74155', '7442',
      '74151', '74153', '74157', '74158', '74352',
      '74256', '74259', '74298', '74398', '74399'
    ]
  },
  {
    name: 'Aritmética',
    chips: ['74181', '74280', '74283', '7483A', '7485']
  },
  {
    name: 'Flip-flops y latches',
    chips: [
      '7473', '7474', '7475', '7476A', '7477', '74107', '74109', '74112',
      '74113', '74114', '74174', '74175', '74273', '74279', '74375', '74377',
      '74378', '74379'
    ]
  },
  {
    name: 'Registros y contadores',
    chips: [
      '74160', '74161', '74162', '74163', '74164', '74165', '74166', '74168',
      '74169', '74170', '74190', '74191', '74192', '74193', '74194', '74195',
      '74196', '74197', '74595', '7495', '74669'
    ]
  },
  {
    name: 'Contadores de rizado',
    chips: ['7490', '7492', '7493', '74290', '74293', '74390', '74393', '74490']
  },
  {
    name: 'Visualización',
    chips: ['7447', '74247']
  },
  {
    /* Los que están en la biblioteca TTL de Logisim-evolution y no en el
       097: búferes, compuertas conmutadas y las XNOR de colector abierto. */
    name: 'De Logisim',
    chips: [
      '7413', '7414', '7418', '7419', '7424', '7434', '7436', '7438',
      '74266', '747266', '74240', '74241', '74244', '74245', '74541', '74125',
      /* Segunda tanda: los doce que faltaban para tener la biblioteca
         TTL de Logisim entera, y el 74123 en la tercera (el monoestable
         con RC, que al final sí cabe: Logisim también lo cuenta en
         ticks, no en tiempo continuo). */
      '7443', '7444', '7458', '7464', '7476', '7487', '74173', '74182',
      '74299', '74381', '744060', '74670', '74123'
    ]
  },
  {
    /* El PLA del 097 no es un 74LS: es una matriz que se programa desde
       el panel. Va en su propio grupo para que se encuentre. */
    name: 'Programables',
    chips: ['PLA']
  }
];

/* Los 88 modelos del 097 se reparten entre las dos tandas del catálogo.
   Se mezclan aquí para que el resto del programa sólo conozca una tabla. */
/* El catálogo como estaba antes de cotejarlo con los chips reales: sólo
   sirve para saber a qué pata nueva va cada cable de un montaje viejo.
   Se exporta para que la sonda de la migración (`tools/t-migrate.cjs`)
   pueda comprobar el resultado por NOMBRE de pata y no por el número que
   le devuelve la propia migración, que sería comprobarse a sí misma. */
export const BEFORE_DATASHEET = { ...BASE_CHIPS, ...MORE_CHIPS, ...LOGISIM_CHIPS, ...LOGISIM2_CHIPS };

export const LAB_CHIPS = applyDatasheet({
  ...BASE_CHIPS, ...MORE_CHIPS, ...LOGISIM_CHIPS, ...LOGISIM2_CHIPS, PLA: PLA4, ...FIXED_CHIPS
});

/* integrado → { pata vieja: pata nueva | null } */
export const PIN_MIGRATION = buildPinMigration(BEFORE_DATASHEET, LAB_CHIPS);
