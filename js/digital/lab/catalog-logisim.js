/* ============================================================
   Laboratorio digital · integrados que sólo tiene Logisim
   ------------------------------------------------------------
   La paleta base son 88 integrados de la serie 74LS; la biblioteca TTL
   de Logisim-evolution trae además estos, que aquí no estaban. Van en su
   propio archivo para que se vea de dónde sale cada uno y para no
   mezclarlos con los 88, que están cotejados pata a pata con la hoja de
   datos del fabricante.

   Todos son combinacionales y de pinout estándar de la serie 74LS.
   Las compuertas conmutadas (Schmitt) se comportan como sus primas
   sin hiséresis: el modelo es digital, no analógico, así que el
   umbral no se simula; lo que cambia es el nombre y el pinout.

   Tres estados: cuando un buffer está deshabilitado **no devuelve
   sus patas de salida**, y el motor las deja como están. Eso es lo
   que hace que dos buffers puedan compartir un cable sin pelearse.
   ============================================================ */

const b = (v, p) => (v[p] ? 1 : 0);

/* Nombre para todas las patas del DIP, incluidas VCC, GND y NC. */
const names = (map, pins, vcc, gnd) => {
  const out = {};
  for (let p = 1; p <= pins; p++) out[p] = map[p] || 'NC';
  out[vcc] = 'VCC';
  out[gnd] = 'GND';
  return out;
};

/* ---------- compuertas conmutadas (Schmitt) ----------
   Misma función que la compuerta normal; el 7414 y el 7419 son el
   7404, el 7418 es el 7413 y el 7424 es el 7400. */
const SCHMITT_7413 = {
  pins: 14, vcc: 14, gnd: 7,
  pinNames: names({
    1: '1A', 2: '1B', 3: '1C', 4: '1D', 5: '1Y', 6: '2Y',
    8: '2A', 9: '2B', 10: '2C', 11: '2D'
  }, 14, 14, 7),
  units: [
    { ins: [1, 2, 3, 4], out: 5 }, { ins: [8, 9, 10, 11], out: 6 }
  ],
  eval(v) {
    const nand4 = (a, c, d, e) => (b(v, a) && b(v, c) && b(v, d) && b(v, e) ? 0 : 1);
    return { 5: nand4(1, 2, 3, 4), 6: nand4(8, 9, 10, 11) };
  }
};

const HEX_INV = {
  pins: 14, vcc: 14, gnd: 7,
  pinNames: names({
    1: '1A', 2: '1Y', 3: '2A', 4: '2Y', 5: '3A', 6: '3Y',
    8: '4Y', 9: '4A', 10: '5Y', 11: '5A', 12: '6Y', 13: '6A'
  }, 14, 14, 7),
  units: [
    { ins: [1], out: 2 }, { ins: [3], out: 4 }, { ins: [5], out: 6 },
    { ins: [9], out: 8 }, { ins: [11], out: 10 }, { ins: [13], out: 12 }
  ],
  eval(v) {
    return { 2: b(v, 1) ? 0 : 1, 4: b(v, 3) ? 0 : 1, 6: b(v, 5) ? 0 : 1,
      8: b(v, 9) ? 0 : 1, 10: b(v, 11) ? 0 : 1, 12: b(v, 13) ? 0 : 1 };
  }
};

const QUAD2 = (fn) => ({
  pins: 14, vcc: 14, gnd: 7,
  pinNames: names({
    1: '1A', 2: '1B', 3: '1Y', 4: '2A', 5: '2B', 6: '2Y',
    8: '3Y', 9: '3A', 10: '3B', 11: '4Y', 12: '4A', 13: '4B'
  }, 14, 14, 7),
  units: [
    { ins: [1, 2], out: 3 }, { ins: [4, 5], out: 6 },
    { ins: [9, 10], out: 8 }, { ins: [12, 13], out: 11 }
  ],
  eval(v) {
    const f = (a, c) => fn(b(v, a), b(v, c));
    return { 3: f(1, 2), 6: f(4, 5), 8: f(9, 10), 11: f(12, 13) };
  }
});

/* La disposición del 74386: salidas en 3, 4, 10 y 11. Es la del 74LS266 y
   la del 74HC7266 según su datasheet. Logisim-evolution (`Ttl74266.java`,
   `outputPorts = {3, 6, 8, 11}`) los dibuja como un 7486, y eso se había
   heredado: montado en una placa de verdad, la «salida» de la pata 6 es
   una entrada. */
const QUAD2_386 = (fn) => ({
  pins: 14, vcc: 14, gnd: 7,
  pinNames: names({
    1: '1A', 2: '1B', 3: '1Y', 4: '2Y', 5: '2A', 6: '2B',
    8: '3A', 9: '3B', 10: '3Y', 11: '4Y', 12: '4A', 13: '4B'
  }, 14, 14, 7),
  units: [
    { ins: [1, 2], out: 3 }, { ins: [5, 6], out: 4 },
    { ins: [8, 9], out: 10 }, { ins: [12, 13], out: 11 }
  ],
  eval(v) {
    const f = (a, c) => fn(b(v, a), b(v, c));
    return { 3: f(1, 2), 4: f(5, 6), 10: f(8, 9), 11: f(12, 13) };
  }
});

/* NOR: la salida va delante de las entradas (patas 1, 4, 10, 13). */
const QUAD_NOR = {
  pins: 14, vcc: 14, gnd: 7,
  pinNames: names({
    1: '1Y', 2: '1A', 3: '1B', 4: '2Y', 5: '2A', 6: '2B',
    8: '3A', 9: '3B', 10: '3Y', 11: '4A', 12: '4B', 13: '4Y'
  }, 14, 14, 7),
  units: [
    { ins: [2, 3], out: 1 }, { ins: [5, 6], out: 4 },
    { ins: [8, 9], out: 10 }, { ins: [11, 12], out: 13 }
  ],
  eval(v) {
    const f = (a, c) => (b(v, a) || b(v, c) ? 0 : 1);
    return { 1: f(2, 3), 4: f(5, 6), 10: f(8, 9), 13: f(11, 12) };
  }
};

/* Búfer: la entrada y su salida van emparejadas 1-2, 3-4, 5-6, 9-8… */
const HEX_BUF = {
  pins: 14, vcc: 14, gnd: 7,
  pinNames: names({
    1: '1A', 2: '1Y', 3: '2A', 4: '2Y', 5: '3A', 6: '3Y',
    8: '4Y', 9: '4A', 10: '5Y', 11: '5A', 12: '6Y', 13: '6A'
  }, 14, 14, 7),
  units: [
    { ins: [1], out: 2 }, { ins: [3], out: 4 }, { ins: [5], out: 6 },
    { ins: [9], out: 8 }, { ins: [11], out: 10 }, { ins: [13], out: 12 }
  ],
  eval(v) {
    return { 2: b(v, 1), 4: b(v, 3), 6: b(v, 5),
      8: b(v, 9), 10: b(v, 11), 12: b(v, 13) };
  }
};

/* ---------- búferes octal de tres estados (DIP-20) ----------
   n1G manda la mitad de las patas 2-9 y n2G la otra, según el
   reparto del 240/241/244: 1G → 1Y1..1Y4, 2G → 2Y1..2Y4. */
const OCTAL_BUF = (invert) => ({
  pins: 20, vcc: 20, gnd: 10,
  pinNames: names({
    1: 'n1G', 2: '1A1', 3: '2Y4', 4: '1A2', 5: '2Y3', 6: '1A3', 7: '2Y2',
    8: '1A4', 9: '2Y1', 11: '2A1', 12: '1Y4', 13: '2A2', 14: '1Y3',
    15: '2A3', 16: '1Y2', 17: '2A4', 18: '1Y1', 19: 'n2G'
  }, 20, 20, 10),
  units: [
    { ins: [2, 4, 6, 8], out: 18 },
    { ins: [11, 13, 15, 17], out: 9 }
  ],
  eval(v) {
    const out = {};
    const f = x => (invert ? (x ? 0 : 1) : x);
    if (b(v, 1) === 0) {
      out[18] = f(b(v, 2)); out[16] = f(b(v, 4));
      out[14] = f(b(v, 6)); out[12] = f(b(v, 8));
    }
    if (b(v, 19) === 0) {
      out[9] = f(b(v, 11)); out[7] = f(b(v, 13));
      out[5] = f(b(v, 15)); out[3] = f(b(v, 17));
    }
    return out;
  }
});

/* 74245: transceptor octal. DIR alto = A→B; DIR bajo = B→A.
   Con nOE alto no conduce en ningún sentido. */
/* Sin `units`: en el 245 las patas A y B son bidireccionales, así que
   ninguna es «entrada» ni «salida» de forma fija. */
const OCTAL_XCVR = {
  pins: 20, vcc: 20, gnd: 10,
  pinNames: names({
    1: 'DIR', 2: 'A1', 3: 'A2', 4: 'A3', 5: 'A4', 6: 'A5', 7: 'A6', 8: 'A7', 9: 'A8',
    11: 'B8', 12: 'B7', 13: 'B6', 14: 'B5', 15: 'B4', 16: 'B3', 17: 'B2', 18: 'B1',
    19: 'nOE'
  }, 20, 20, 10),
  eval(v) {
    if (b(v, 19) !== 0) return {};
    const out = {};
    if (b(v, 1) === 1) {
      for (let i = 0; i < 8; i++) out[18 - i] = b(v, 2 + i);
    } else {
      for (let i = 0; i < 8; i++) out[2 + i] = b(v, 18 - i);
    }
    return out;
  }
};

/* 74541: octal de tres estados, con un habilitador por mitad. */
const OCTAL_541 = {
  pins: 20, vcc: 20, gnd: 10,
  pinNames: names({
    1: 'nOE1', 2: 'A1', 3: 'A2', 4: 'A3', 5: 'A4', 6: 'A5', 7: 'A6', 8: 'A7', 9: 'A8',
    11: 'Y8', 12: 'Y7', 13: 'Y6', 14: 'Y5', 15: 'Y4', 16: 'Y3', 17: 'Y2', 18: 'Y1',
    19: 'nOE2'
  }, 20, 20, 10),
  units: [{ ins: [2, 3, 4, 5, 6, 7, 8, 9], out: 11 }],
  eval(v) {
    const out = {};
    if (b(v, 1) === 0) {
      out[18] = b(v, 2); out[17] = b(v, 3);
      out[16] = b(v, 4); out[15] = b(v, 5);
    }
    if (b(v, 19) === 0) {
      out[14] = b(v, 6); out[13] = b(v, 7);
      out[12] = b(v, 8); out[11] = b(v, 9);
    }
    return out;
  }
};

/* 74125: cuatro búferes de tres estados, habilitados a 0. */
const QUAD_TRI = {
  pins: 14, vcc: 14, gnd: 7,
  pinNames: names({
    1: '1G', 2: '1A', 3: '1Y', 4: '2G', 5: '2A', 6: '2Y',
    8: '3Y', 9: '3A', 10: '3G', 11: '4Y', 12: '4A', 13: '4G'
  }, 14, 14, 7),
  units: [
    { ins: [2], out: 3 }, { ins: [5], out: 6 },
    { ins: [9], out: 8 }, { ins: [12], out: 11 }
  ],
  eval(v) {
    const out = {};
    if (b(v, 1) === 0) out[3] = b(v, 2);
    if (b(v, 4) === 0) out[6] = b(v, 5);
    if (b(v, 10) === 0) out[8] = b(v, 9);
    if (b(v, 13) === 0) out[11] = b(v, 12);
    return out;
  }
};

export const LOGISIM_CHIPS = {
  '7413': { name: '74LS13', title: 'Doble NAND de 4 entradas (Schmitt)', ...SCHMITT_7413 },
  '7418': { name: '74LS18', title: 'Doble NAND de 4 entradas (Schmitt)', ...SCHMITT_7413 },
  '7414': { name: '74LS14', title: 'Hex inversor (Schmitt)', ...HEX_INV },
  '7419': { name: '74LS19', title: 'Hex inversor (Schmitt)', ...HEX_INV },
  '7424': { name: '74LS24', title: 'Cuádruple NAND de 2 entradas (Schmitt)', ...QUAD2((a, c) => (a && c ? 0 : 1)) },
  '7438': { name: '74LS38', title: 'Cuádruple NAND de 2 entradas (colector abierto)', ...QUAD2((a, c) => (a && c ? 0 : 1)) },
  '7436': { name: '74LS36', title: 'Cuádruple NOR de 2 entradas', ...QUAD_NOR },
  '7434': { name: '74LS34', title: 'Hex búfer', ...HEX_BUF },
  '74266': { name: '74LS266', title: 'Cuádruple XNOR (colector abierto)', ...QUAD2_386((a, c) => (a ^ c ? 0 : 1)) },
  '747266': { name: '74LS7266', title: 'Cuádruple XNOR', ...QUAD2_386((a, c) => (a ^ c ? 0 : 1)) },
  '74240': { name: '74LS240', title: 'Búfer octal inversor de 3 estados', ...OCTAL_BUF(true) },
  '74241': { name: '74LS241', title: 'Búfer octal de 3 estados', ...OCTAL_BUF(false) },
  '74244': { name: '74LS244', title: 'Búfer octal de 3 estados', ...OCTAL_BUF(false) },
  '74245': { name: '74LS245', title: 'Transceptor octal de 3 estados', ...OCTAL_XCVR },
  '74541': { name: '74LS541', title: 'Búfer octal de 3 estados', ...OCTAL_541 },
  '74125': { name: '74LS125', title: 'Cuádruple búfer de 3 estados', ...QUAD_TRI }
};
