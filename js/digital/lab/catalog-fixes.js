/* ============================================================
   Laboratorio digital · modelos corregidos contra el chip real
   ------------------------------------------------------------
   El 24 oct 2026 cada integrado del catálogo se montó en el motor del
   laboratorio y se le pasaron los vectores de prueba de chips reales
   (base `logicic.xml` del proyecto minipro, la que usa el probador
   TL866). Los que fallaban por patas cambiadas se arreglan en
   `datasheet.js` sin tocar su lógica. ESTOS fallaban por la lógica:
   el modelo hacía otra cosa que el integrado. Aquí van reescritos con
   el patillaje y la tabla de función del datasheet (TI), y los modelos
   viejos se quedan donde estaban, sin borrar, por si hay que comparar.

   Lo que se corrige, en una línea cada uno:

     74109  es un J-K̄ (la K entra negada), no un JK.
     74113  lleva PRESET, no CLEAR; patas 10-13 en su sitio.
     74114  CLR y CLK son COMUNES a los dos biestables (patas 1 y 13).
     74137  la pata 4 es GL̄: latch de dirección transparente a 0.
     74148  sin ninguna entrada activa, A2-A0 salen a 1 (no a 0).
     74155  A y B son comunes; 1C activa a 1, 2C activa a 0 (demux).
     74168/169/669  ENP̄, ENT̄ y RCŌ son activos a nivel BAJO.
     74195  desplaza QA → QD (entraba por QD) y la tabla J-K̄ estaba
            cambiada.
     74241  2G es activo a nivel ALTO (el 1Ḡ sí es bajo).
     74259  con CLR̄ = 0 y Ē = 0 es un demultiplexor, no borra.
     74279  los latches 1 y 3 tienen DOS entradas S̄; las patas 14-15
            no son NC sino 4R̄ y 4S̄.
     74299  S1S0 = 01 desplaza hacia QH (entra por SR), 10 hacia QA.
     7447   el 6 y el 9 sin «colita» (a y d apagados) y del 10 al 15
            los símbolos del datasheet.
     74247  igual que el 7447 pero con colitas en el 6 y el 9.
     7485   con A = B y las dos cascadas a 1, las salidas van a 0.
     74490  cuenta BCD por dentro (QA → ÷5) y tiene SET9; el modelo
            era el del 74390 con dos relojes.
     7492   el ÷6 va 0,1,2,4,5,6 (÷3 y luego ÷2), no en binario.
     7495   desplaza QA → QD (entraba por QD).
   ============================================================ */

const b = (v, p) => (v[p] ? 1 : 0);
const pinsOf = list => Object.fromEntries(list.map((n, i) => [i + 1, n]));

/* ---------- biestables JK ---------- */
/* Asíncronos CLR̄/PRË activos a 0 (los dos a la vez → Q = Q̄ = 1);
   `kb` = la K entra negada (74109). */
function jk(cfg) {
  const { names, edge, ff } = cfg;
  const step = (v, s, ctx, u) => {
    const clr = u.clr ? b(v, u.clr) : 1;
    const pre = u.pre ? b(v, u.pre) : 1;
    if (!clr && !pre) { s[u.key] = 1; s[u.key + 'b'] = 1; return; }
    s[u.key + 'b'] = null;
    if (!clr) { s[u.key] = 0; return; }
    if (!pre) { s[u.key] = 1; return; }
    const now = b(v, u.clk), before = ctx.prev[u.clk];
    const fires = edge === 'up' ? (before === 0 && now === 1) : (before === 1 && now === 0);
    if (!fires) return;
    const j = b(v, u.j);
    const k = u.kb ? 1 - b(v, u.k) : b(v, u.k);
    const q = s[u.key];
    s[u.key] = j && k ? 1 - q : j ? 1 : k ? 0 : q;
  };
  return {
    pins: names.length, vcc: names.indexOf('VCC') + 1, gnd: names.indexOf('GND') + 1,
    pinNames: pinsOf(names), units: [],
    init: () => ({ q1: 0, q2: 0, q1b: null, q2b: null }),
    update(v, s, ctx) { step(v, s, ctx, ff[0]); step(v, s, ctx, ff[1]); },
    outputs(v, s) {
      const out = {};
      for (const u of ff) {
        out[u.q] = s[u.key] ? 1 : 0;
        out[u.qb] = s[u.key + 'b'] === 1 ? 1 : (s[u.key] ? 0 : 1);
      }
      return out;
    }
  };
}

const FF109 = jk({
  edge: 'up',
  names: ['1CLR', '1J', '1Kb', '1CLK', '1PRE', '1Q', '1Qb', 'GND', '2Qb', '2Q', '2PRE', '2CLK', '2Kb', '2J', '2CLR', 'VCC'],
  ff: [
    { key: 'q1', clk: 4, clr: 1, pre: 5, j: 2, k: 3, kb: true, q: 6, qb: 7 },
    { key: 'q2', clk: 12, clr: 15, pre: 11, j: 14, k: 13, kb: true, q: 10, qb: 9 }
  ]
});

const FF113 = jk({
  edge: 'down',
  names: ['1CLK', '1K', '1J', '1PRE', '1Q', '1Qb', 'GND', '2Qb', '2Q', '2PRE', '2J', '2K', '2CLK', 'VCC'],
  ff: [
    { key: 'q1', clk: 1, pre: 4, j: 3, k: 2, q: 5, qb: 6 },
    { key: 'q2', clk: 13, pre: 10, j: 11, k: 12, q: 9, qb: 8 }
  ]
});

const FF114 = jk({
  edge: 'down',
  names: ['CLR', '1K', '1J', '1PRE', '1Q', '1Qb', 'GND', '2Qb', '2Q', '2PRE', '2J', '2K', 'CLK', 'VCC'],
  ff: [
    { key: 'q1', clk: 13, clr: 1, pre: 4, j: 3, k: 2, q: 5, qb: 6 },
    { key: 'q2', clk: 13, clr: 1, pre: 10, j: 11, k: 12, q: 9, qb: 8 }
  ]
});

/* ---------- 74137: 74138 con latch de dirección ---------- */
const D74137 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  /* GL̄ y G2̄ al aire valen 0: transparente y habilitado, como si
     estuvieran a masa (que es como se monta para usarlo de 74138). */
  pullDown: [4, 5],
  pinNames: pinsOf(['A', 'B', 'C', 'GL', 'G2', 'G1', 'Y7', 'GND', 'Y6', 'Y5', 'Y4', 'Y3', 'Y2', 'Y1', 'Y0', 'VCC']),
  init: () => ({ adr: 0 }),
  /* Es un latch: guarda estado, así que va por `update` (y la tabla de
     verdad no lo toma por combinacional). */
  update(v, s) {
    /* GL̄ a 0: la dirección pasa; a 1 se queda la última. */
    if (b(v, 4) === 0) s.adr = b(v, 1) | (b(v, 2) << 1) | (b(v, 3) << 2);
  },
  outputs(v, s) {
    const adr = b(v, 4) === 0 ? (b(v, 1) | (b(v, 2) << 1) | (b(v, 3) << 2)) : s.adr;
    const en = b(v, 6) === 1 && b(v, 5) === 0;
    const out = {};
    [15, 14, 13, 12, 11, 10, 9, 7].forEach((p, i) => { out[p] = en && i === adr ? 0 : 1; });
    return out;
  }
};

/* ---------- 74148 ---------- */
const E74148 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pinNames: pinsOf(['4', '5', '6', '7', 'EI', 'A2', 'A1', 'GND', 'A0', '0', '1', '2', '3', 'GS', 'EO', 'VCC']),
  eval(v) {
    const lines = { 0: 10, 1: 11, 2: 12, 3: 13, 4: 1, 5: 2, 6: 3, 7: 4 };
    const on = b(v, 5) === 0;
    let n = -1;
    for (let i = 7; i >= 0; i--) if (b(v, lines[i]) === 0) { n = i; break; }
    const act = on && n >= 0;
    return {
      6: act && (n & 4) ? 0 : 1,
      7: act && (n & 2) ? 0 : 1,
      9: act && (n & 1) ? 0 : 1,
      14: act ? 0 : 1,
      15: on && n < 0 ? 0 : 1
    };
  }
};

/* ---------- 74155 ---------- */
const D74155 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pinNames: pinsOf(['1C', '1G', 'B', '1Y3', '1Y2', '1Y1', '1Y0', 'GND', '2Y0', '2Y1', '2Y2', '2Y3', 'A', '2G', '2C', 'VCC']),
  eval(v) {
    const idx = b(v, 13) | (b(v, 3) << 1);
    const en1 = b(v, 1) === 1 && b(v, 2) === 0;
    const en2 = b(v, 15) === 0 && b(v, 14) === 0;
    const out = {};
    [7, 6, 5, 4].forEach((p, i) => { out[p] = en1 && i === idx ? 0 : 1; });
    [9, 10, 11, 12].forEach((p, i) => { out[p] = en2 && i === idx ? 0 : 1; });
    return out;
  }
};

/* ---------- 74168 / 74169 / 74669 ---------- */
/* Siguiente estado del 74168 desde los 16 estados, leído del chip real
   (vectores minipro): fuera de BCD (10–15) no salta a 0. */
const NEXT168_UP = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 11, 4, 13, 4, 15, 0];
const NEXT168_DOWN = [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 1, 10, 3, 12, 5, 14];

function udCounter(mod) {
  return {
    pins: 16, vcc: 16, gnd: 8, units: [],
    pinNames: pinsOf(['U/D', 'CLK', 'A', 'B', 'C', 'D', 'ENP', 'GND', 'LOAD', 'ENT', 'QD', 'QC', 'QB', 'QA', 'RCO', 'VCC']),
    /* ENP̄ y ENT̄ activos a 0: al aire tienen que contar, así que valen 0. */
    pullDown: [7, 10],
    init: () => ({ n: 0 }),
    update(v, s, ctx) {
      if (!(ctx.prev[2] === 0 && b(v, 2) === 1)) return;
      if (b(v, 9) === 0) {
        s.n = b(v, 3) | (b(v, 4) << 1) | (b(v, 5) << 2) | (b(v, 6) << 3);
        return;
      }
      if (b(v, 7) || b(v, 10)) return;
      if (mod === 10) s.n = (b(v, 1) ? NEXT168_UP : NEXT168_DOWN)[s.n & 15];
      else if (b(v, 1)) s.n = (s.n + 1) & 15;
      else s.n = (s.n + 15) & 15;
    },
    outputs(v, s) {
      const q = s.n;
      /* RCŌ: hacia arriba, en el último estado (en el 168 basta QA·QD,
         así que también baja en 11, 13 y 15); hacia abajo, en 0. */
      const end = b(v, 1) ? (mod === 10 ? (q & 9) === 9 : q === 15) : q === 0;
      return {
        14: q & 1, 13: (q >> 1) & 1, 12: (q >> 2) & 1, 11: (q >> 3) & 1,
        15: b(v, 10) === 0 && end ? 0 : 1
      };
    }
  };
}

/* ---------- 74195 ---------- */
const SR195 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pinNames: pinsOf(['CLR', 'J', 'Kb', 'A', 'B', 'C', 'D', 'GND', 'SH/LD', 'CLK', 'QHb', 'QD', 'QC', 'QB', 'QA', 'VCC']),
  init: () => ({ bits: 0 }),
  update(v, s, ctx) {
    if (b(v, 1) === 0) { s.bits = 0; return; }
    if (!(ctx.prev[10] === 0 && b(v, 10) === 1)) return;
    if (b(v, 9) === 0) {
      s.bits = b(v, 4) | (b(v, 5) << 1) | (b(v, 6) << 2) | (b(v, 7) << 3);
      return;
    }
    /* J-K̄ de la primera etapa: 00 → 0, 11 → 1, 01 → se queda, 10 → cambia. */
    const j = b(v, 2), kb = b(v, 3), qa = s.bits & 1;
    const next = j === kb ? j : (kb ? qa : 1 - qa);
    s.bits = ((s.bits << 1) | next) & 15;
  },
  outputs(v, s) {
    return {
      15: s.bits & 1, 14: (s.bits >> 1) & 1, 13: (s.bits >> 2) & 1, 12: (s.bits >> 3) & 1,
      11: (s.bits >> 3) & 1 ? 0 : 1
    };
  }
};

/* ---------- 74241 ---------- */
const BUF241 = {
  pins: 20, vcc: 20, gnd: 10,
  pinNames: pinsOf(['n1G', '1A1', '2Y4', '1A2', '2Y3', '1A3', '2Y2', '1A4', '2Y1', 'GND',
    '2A1', '1Y4', '2A2', '1Y3', '2A3', '1Y2', '2A4', '1Y1', '2G', 'VCC']),
  units: [{ ins: [2, 4, 6, 8], out: 18 }, { ins: [11, 13, 15, 17], out: 9 }],
  eval(v) {
    const out = {};
    if (b(v, 1) === 0) { out[18] = b(v, 2); out[16] = b(v, 4); out[14] = b(v, 6); out[12] = b(v, 8); }
    if (b(v, 19) === 1) { out[9] = b(v, 11); out[7] = b(v, 13); out[5] = b(v, 15); out[3] = b(v, 17); }
    return out;
  }
};

/* ---------- 74259 ---------- */
const L74259 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pinNames: pinsOf(['A0', 'A1', 'A2', 'Q0', 'Q1', 'Q2', 'Q3', 'GND', 'Q4', 'Q5', 'Q6', 'Q7', 'D', 'E', 'CLR', 'VCC']),
  init: () => ({ q: 0 }),
  update(v, s) {
    const clr = b(v, 15), en = b(v, 14);
    const idx = b(v, 1) | (b(v, 2) << 1) | (b(v, 3) << 2);
    if (clr === 0) s.q = 0;
    else if (en === 0) s.q = b(v, 13) ? (s.q | (1 << idx)) : (s.q & ~(1 << idx));
  },
  outputs(v, s) {
    const clr = b(v, 15), en = b(v, 14);
    const idx = b(v, 1) | (b(v, 2) << 1) | (b(v, 3) << 2);
    const d = b(v, 13);
    let q;
    if (clr === 0 && en === 0) q = d ? (1 << idx) : 0;            /* demultiplexor */
    else if (clr === 0) q = 0;                                      /* borrar */
    else if (en === 0) q = d ? (s.q | (1 << idx)) : (s.q & ~(1 << idx));
    else q = s.q;                                                   /* memoria */
    const out = {};
    [4, 5, 6, 7, 9, 10, 11, 12].forEach((p, i) => { out[p] = (q >> i) & 1; });
    return out;
  }
};

/* ---------- 74279 ---------- */
function L279next(v, q) {
  const latch = (bit, sLow, rLow) => {
    if (sLow) q |= 1 << bit;
    else if (rLow) q &= ~(1 << bit);
  };
  latch(0, !b(v, 2) || !b(v, 3), !b(v, 1));
  latch(1, !b(v, 6), !b(v, 5));
  latch(2, !b(v, 11) || !b(v, 12), !b(v, 10));
  latch(3, !b(v, 15), !b(v, 14));
  return q;
}
const L74279 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pinNames: pinsOf(['1R', '1S1', '1S2', '1Q', '2R', '2S', '2Q', 'GND', '3Q', '3R', '3S1', '3S2', '4Q', '4R', '4S', 'VCC']),
  init: () => ({ q: 0 }),
  /* S̄ y R̄ activos a 0; con S̄ y R̄ a 0 a la vez, Q = 1 (datasheet). */
  update(v, s) { s.q = L279next(v, s.q); },
  outputs(v, s) {
    const q = L279next(v, s.q);
    return { 4: q & 1, 7: (q >> 1) & 1, 9: (q >> 2) & 1, 13: (q >> 3) & 1 };
  }
};

/* ---------- 74299 ---------- */
const SR299 = {
  pins: 20, vcc: 20, gnd: 10, units: [],
  pinNames: pinsOf(['S0', 'nOE1', 'nOE2', 'IOG', 'IOE', 'IOC', 'IOA', 'QA', 'nCLR', 'GND',
    'SR', 'CLK', 'IOB', 'IOD', 'IOF', 'IOH', 'QH', 'SL', 'S1', 'VCC']),
  init: () => ({ q: 0 }),
  update(v, s, ctx) {
    if (b(v, 9) === 0) { s.q = 0; return; }
    if (!(ctx.prev[12] === 0 && b(v, 12))) return;
    const modo = (b(v, 19) << 1) | b(v, 1);
    if (modo === 3) {
      s.q = b(v, 7) | (b(v, 13) << 1) | (b(v, 6) << 2) | (b(v, 14) << 3) |
            (b(v, 5) << 4) | (b(v, 15) << 5) | (b(v, 4) << 6) | (b(v, 16) << 7);
    } else if (modo === 1) {
      s.q = ((s.q << 1) | b(v, 11)) & 0xff;          /* hacia QH, entra por SR */
    } else if (modo === 2) {
      s.q = ((s.q >> 1) | (b(v, 18) << 7)) & 0xff;   /* hacia QA, entra por SL */
    }
  },
  outputs(v, s) {
    const out = { 8: s.q & 1, 17: (s.q >> 7) & 1 };
    /* Con S0 = S1 = 1 las IO son entradas (carga en paralelo). */
    if (b(v, 2) !== 0 || b(v, 3) !== 0 || (b(v, 1) && b(v, 19))) return out;
    [7, 13, 6, 14, 5, 15, 4, 16].forEach((p, i) => { out[p] = (s.q >> i) & 1; });
    return out;
  }
};

/* ---------- 7447 / 74247 ---------- */
/* Segmentos a b c d e f g encendidos para 0..15 (datasheet TI). El 7447
   dibuja el 6 sin «a» y el 9 sin «d»; el 74247 con ellos. 10–15 son los
   símbolos raros del datasheet (el 15 apaga todo). */
const SEG7447 = [
  [1, 1, 1, 1, 1, 1, 0], [0, 1, 1, 0, 0, 0, 0], [1, 1, 0, 1, 1, 0, 1], [1, 1, 1, 1, 0, 0, 1],
  [0, 1, 1, 0, 0, 1, 1], [1, 0, 1, 1, 0, 1, 1], [0, 0, 1, 1, 1, 1, 1], [1, 1, 1, 0, 0, 0, 0],
  [1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 0, 0, 1, 1], [0, 0, 0, 1, 1, 0, 1], [0, 0, 1, 1, 0, 0, 1],
  [0, 1, 0, 0, 0, 1, 1], [1, 0, 0, 1, 0, 1, 1], [0, 0, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 0, 0]
];
const SEG74247 = SEG7447.map((s, n) => (n === 6 ? [1, 0, 1, 1, 1, 1, 1] : n === 9 ? [1, 1, 1, 1, 0, 1, 1] : s));

function bcd7(table, title, name) {
  return {
    name, title,
    pins: 16, vcc: 16, gnd: 8, units: [],
    pinNames: pinsOf(['B', 'C', 'LT', 'BI', 'RBI', 'D', 'A', 'GND', 'e', 'd', 'c', 'b', 'a', 'g', 'f', 'VCC']),
    /* BI/RBO es bidireccional (colector abierto con resistencia interna). */
    bidi: [4],
    eval(v) {
      const n = b(v, 7) | (b(v, 1) << 1) | (b(v, 2) << 2) | (b(v, 6) << 3);
      const lt = b(v, 3) === 0, bi = b(v, 4) === 0, rbi = b(v, 5) === 0;
      const rbo = rbi && !lt && n === 0;
      const off = (bi || rbo) && !lt ? true : false;
      const seg = table[n];
      const out = {};
      [13, 12, 11, 10, 9, 15, 14].forEach((p, i) => { out[p] = off ? 1 : (lt || seg[i] ? 0 : 1); });
      if (rbo) out[4] = 0;
      return out;
    }
  };
}

/* ---------- 7485 ---------- */
const C7485 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pinNames: pinsOf(['B3', 'A<B', 'A=B', 'A>B', 'O(A>B)', 'O(A=B)', 'O(A<B)', 'GND', 'B0', 'A0', 'B1', 'A1', 'A2', 'B2', 'A3', 'VCC']),
  eval(v) {
    const a = b(v, 10) | (b(v, 12) << 1) | (b(v, 13) << 2) | (b(v, 15) << 3);
    const bb = b(v, 9) | (b(v, 11) << 1) | (b(v, 14) << 2) | (b(v, 1) << 3);
    if (a > bb) return { 5: 1, 6: 0, 7: 0 };
    if (a < bb) return { 5: 0, 6: 0, 7: 1 };
    /* Palabras iguales: manda la cascada (tabla de función del 74LS85). */
    const gt = b(v, 4), eq = b(v, 3), lt = b(v, 2);
    return { 5: !eq && !lt ? 1 : 0, 6: eq, 7: !eq && !gt ? 1 : 0 };
  }
};

/* ---------- 74490 ---------- */
const DEC490 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pinNames: pinsOf(['1CLK', '1CLR', '1QA', '1SET9', '1QB', '1QC', '1QD', 'GND',
    '2QD', '2QC', '2QB', '2SET9', '2QA', '2CLR', '2CLK', 'VCC']),
  /* CLR y SET9 activos a 1: al aire valen 0. */
  pullDown: [2, 4, 12, 14],
  init: () => ({ n1: 0, n2: 0 }),
  update(v, s, ctx) {
    const half = (key, clk, clr, set9) => {
      if (b(v, clr)) { s[key] = 0; return; }
      if (b(v, set9)) { s[key] = 9; return; }
      if (ctx.prev[clk] === 1 && b(v, clk) === 0) s[key] = s[key] >= 9 ? 0 : s[key] + 1;
    };
    half('n1', 1, 2, 4);
    half('n2', 15, 14, 12);
  },
  outputs(v, s) {
    const o = (n, qa, qb, qc, qd) => ({ [qa]: n & 1, [qb]: (n >> 1) & 1, [qc]: (n >> 2) & 1, [qd]: (n >> 3) & 1 });
    return { ...o(s.n1, 3, 5, 6, 7), ...o(s.n2, 13, 11, 10, 9) };
  }
};

/* ---------- 7492 ---------- */
const DIV7492 = {
  pins: 14, vcc: 5, gnd: 10, units: [],
  pinNames: pinsOf(['CKB', 'NC', 'NC', 'NC', 'VCC', 'R01', 'R02', 'QD', 'QC', 'GND', 'QB', 'QA', 'NC', 'CKA']),
  pullDown: [6, 7],
  init: () => ({ a: 0, n: 0 }),
  update(v, s, ctx) {
    if (b(v, 6) && b(v, 7)) { s.a = 0; s.n = 0; return; }
    if (ctx.prev[14] === 1 && b(v, 14) === 0) s.a ^= 1;
    if (ctx.prev[1] === 1 && b(v, 1) === 0) s.n = s.n >= 5 ? 0 : s.n + 1;
  },
  outputs(v, s) {
    /* QD QC QB = 000 001 010 100 101 110: un ÷3 (QB, QC) y un ÷2 (QD). */
    const code = [0, 1, 2, 4, 5, 6][s.n];
    return { 12: s.a, 11: code & 1, 9: (code >> 1) & 1, 8: (code >> 2) & 1 };
  }
};

/* ---------- 7495 ---------- */
const SR95 = {
  pins: 14, vcc: 14, gnd: 7, units: [],
  pinNames: pinsOf(['SER', 'A', 'B', 'C', 'D', 'MODE', 'GND', 'CLK2', 'CLK', 'QD', 'QC', 'QB', 'QA', 'VCC']),
  init: () => ({ bits: 0 }),
  update(v, s, ctx) {
    if (b(v, 6)) {
      /* MODE a 1: carga en paralelo con CLK2 (bajada). */
      if (ctx.prev[8] === 1 && b(v, 8) === 0) s.bits = b(v, 2) | (b(v, 3) << 1) | (b(v, 4) << 2) | (b(v, 5) << 3);
      return;
    }
    /* MODE a 0: desplaza QA → QD con CLK1 (bajada), entra SER en QA. */
    if (ctx.prev[9] === 1 && b(v, 9) === 0) s.bits = ((s.bits << 1) | b(v, 1)) & 15;
  },
  outputs(v, s) {
    return { 13: s.bits & 1, 12: (s.bits >> 1) & 1, 11: (s.bits >> 2) & 1, 10: (s.bits >> 3) & 1 };
  }
};


/* ---------- 7451 (TI SN74LS51) ---------- */
/* Dos AND-OR-Invert: la de la pata 6 es de 2 × 2 entradas (2-3 y 4-5) y
   la de la 8 de 2 × 3 (1-12-13 y 9-10-11). El modelo del 097 era
   ¬(A·B + C·D·E) en cinco patas seguidas, que no es ningún 7451. */
const AOI51 = {
  pins: 14, vcc: 14, gnd: 7,
  pinNames: pinsOf(['1A', '2A', '2B', '2C', '2D', '2Y', 'GND', '1Y', '1F', '1E', '1D', '1C', '1B', 'VCC']),
  units: [{ ins: [2, 3, 4, 5], out: 6 }, { ins: [1, 13, 12, 11, 10, 9], out: 8 }],
  eval(v) {
    return {
      6: (b(v, 2) && b(v, 3)) || (b(v, 4) && b(v, 5)) ? 0 : 1,
      8: (b(v, 1) && b(v, 13) && b(v, 12)) || (b(v, 11) && b(v, 10) && b(v, 9)) ? 0 : 1
    };
  }
};

/* ---------- 74298 (hoja de ON Semiconductor) ---------- */
/* Cuatro multiplexores 2 a 1 con registro, por flanco de BAJADA del
   reloj (pata 11); S (pata 10) elige la palabra 1 (I1x) a 1. */
const MR298 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pinNames: pinsOf(['2D1', '1D1', '1D0', '2D0', '3D1', '4D1', '4D0', 'GND', '3D0', 'S', 'CLK', '4Q', '3Q', '2Q', '1Q', 'VCC']),
  init: () => ({ q: 0 }),
  update(v, s, ctx) {
    if (!(ctx.prev[11] === 1 && b(v, 11) === 0)) return;
    const w = b(v, 10);
    const bit = (d0, d1) => (w ? b(v, d1) : b(v, d0));
    s.q = bit(3, 2) | (bit(4, 1) << 1) | (bit(9, 5) << 2) | (bit(7, 6) << 3);
  },
  outputs(v, s) {
    return { 15: s.q & 1, 14: (s.q >> 1) & 1, 13: (s.q >> 2) & 1, 12: (s.q >> 3) & 1 };
  }
};

/* ---------- 74196 / 74197 ---------- */
/* Contadores de rizado presettables, como el 7490/7493 pero con carga:
   CP0 (pata 8) mueve QA (÷2) y CP1 (pata 6) el resto (÷5 en el 196, ÷8
   en el 197), los dos por flanco de bajada; PL̄ (1) carga A–D al momento
   y MR̄ (13) borra. Patillaje: Motorola/TI 74LS196/197. El del 097 era
   el de un 74161 encogido (un solo reloj y CEP), que no es este chip. */
function presetRipple(highMod) {
  return {
    pins: 14, vcc: 14, gnd: 7, units: [],
    pinNames: pinsOf(['LOAD', 'QC', 'C', 'A', 'QA', 'CLK2', 'GND', 'CLK1', 'QB', 'B', 'D', 'QD', 'CLR', 'VCC']),
    init: () => ({ a: 0, n: 0 }),
    update(v, s, ctx) {
      if (b(v, 13) === 0) { s.a = 0; s.n = 0; return; }
      if (b(v, 1) === 0) {
        s.a = b(v, 4);
        s.n = (b(v, 10) | (b(v, 3) << 1) | (b(v, 11) << 2)) % highMod;
        return;
      }
      if (ctx.prev[8] === 1 && b(v, 8) === 0) s.a ^= 1;
      if (ctx.prev[6] === 1 && b(v, 6) === 0) s.n = (s.n + 1) % highMod;
    },
    outputs(v, s) {
      return { 5: s.a, 9: s.n & 1, 2: (s.n >> 1) & 1, 12: (s.n >> 2) & 1 };
    }
  };
}

/* ---------- 74170 ---------- */
/* Fichero de registros 4 × 4 de colector abierto. Mismo patillaje que el
   74670 (que es su versión de tres estados): escribe mientras GW̄ (12)
   está a 0 en la palabra WA/WB, lee la palabra RA/RB mientras GR̄ (11)
   está a 0; con GR̄ a 1 las salidas quedan sueltas. */
const RF170 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pinNames: pinsOf(['D2', 'D3', 'D4', 'RB', 'RA', 'Q4', 'Q3', 'GND', 'Q2', 'Q1', 'GR', 'GW', 'WB', 'WA', 'D1', 'VCC']),
  init: () => ({ r: [0, 0, 0, 0] }),
  update(v, s) {
    if (b(v, 12) === 0) {
      s.r[b(v, 14) | (b(v, 13) << 1)] = b(v, 15) | (b(v, 1) << 1) | (b(v, 2) << 2) | (b(v, 3) << 3);
    }
  },
  outputs(v, s) {
    if (b(v, 11) !== 0) return {};
    const r = s.r.slice();
    if (b(v, 12) === 0) r[b(v, 14) | (b(v, 13) << 1)] = b(v, 15) | (b(v, 1) << 1) | (b(v, 2) << 2) | (b(v, 3) << 3);
    const w = r[b(v, 5) | (b(v, 4) << 1)] || 0;
    return { 10: w & 1, 9: (w >> 1) & 1, 7: (w >> 2) & 1, 6: (w >> 3) & 1 };
  }
};

/* Cada corrección lleva la marca `fixed`: las pruebas que comparan con
   el volcado del 097 la usan para no exigirle el error de vuelta. */
const mark = chips => {
  for (const def of Object.values(chips)) def.fixed = 'corregido contra el chip real (vectores minipro) y el datasheet';
  return chips;
};

export const FIXED_CHIPS = mark({
  '74109': { name: '74LS109', title: 'Doble J-K̄ (flanco de subida) con CLR y PRE', ...FF109 },
  '74113': { name: '74LS113', title: 'Doble JK (flanco de bajada) con PRE', ...FF113 },
  '74114': { name: '74LS114', title: 'Doble JK (flanco de bajada) con PRE, CLR y reloj comunes', ...FF114 },
  '74137': { name: '74LS137', title: 'Decodificador 3 a 8 con latches de dirección', ...D74137 },
  '74148': { name: '74LS148', title: 'Codificador de prioridad 8 a 3 (activo a 0)', ...E74148 },
  '74155': { name: '74LS155', title: 'Doble decodificador/demultiplexor 2 a 4', ...D74155 },
  '74168': { name: '74LS168', title: 'Contador arriba/abajo de décadas', ...udCounter(10) },
  '74169': { name: '74LS169', title: 'Contador arriba/abajo de 4 bits', ...udCounter(16) },
  '74669': { name: '74LS669', title: 'Contador arriba/abajo de 4 bits', ...udCounter(16) },
  '74195': { name: '74LS195', title: 'Registro de desplazamiento de 4 bits', ...SR195 },
  '74241': { name: '74LS241', title: 'Búfer octal de 3 estados', ...BUF241 },
  '74259': { name: '74LS259', title: 'Latch direccionable de 8 bits', ...L74259 },
  '74279': { name: '74LS279', title: 'Cuádruple latch S-R', ...L74279 },
  '74299': { name: '74LS299', title: 'Registro universal de 8 bits', ...SR299 },
  '7447': bcd7(SEG7447, 'BCD a 7 segmentos (activo a 0)', '74LS47'),
  '74247': bcd7(SEG74247, 'BCD a 7 segmentos (activo a 0)', '74LS247'),
  '7485': { name: '74LS85', title: 'Comparador de magnitud de 4 bits', ...C7485 },
  '74490': { name: '74LS490', title: 'Doble contador de décadas (÷2 y ÷5)', ...DEC490 },
  '7492': { name: '74LS92', title: 'Contador ÷2 y ÷6', ...DIV7492 },
  '7451': { name: '74LS51', title: 'Doble AND-OR-Invert (2 y 3 entradas)', ...AOI51 },
  '74298': { name: '74LS298', title: 'Cuádruple multiplexor 2 a 1 con registro', ...MR298 },
  '74196': { name: '74LS196', title: 'Contador programable de décadas', ...presetRipple(5) },
  '74197': { name: '74LS197', title: 'Contador programable de 4 bits', ...presetRipple(8) },
  '74170': { name: '74LS170', title: 'Fichero de registros 4 × 4', ...RF170 },
  '7495': { name: '74LS95', title: 'Registro de 4 bits con carga en paralelo', ...SR95 }
});
