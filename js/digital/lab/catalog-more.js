/* ============================================================
   Laboratorio digital · catálogo, segunda tanda (los 88 del 097)
   ------------------------------------------------------------
   `catalog.js` tenía 44 integrados. Aquí están los 44 que faltaban
   para cubrir los 88 del «Constructor Virtual y Simulador de
   Circuitos Digitales 0.9.7».

   De dónde sale cada dato:
     · la lista de integrados, de `SimuladorDigital_097/desencriptado/
       pines-097.json` (los 88 modelos del binario);
     · el número de patas, de la tabla del propio 097 (el constructor
       de cada ChipNNNN llama a CircuitoElectronico(id, patas, …));
     · la lógica, del datasheet de la serie 74LS.

   Aviso importante sobre el 097: en varios secuenciales su modelo lee
   patas que no existen (el 7473 es DIP-14 y su `Funcion` lee la 14 y la
   15; el 74107 sale con 16 patas). Eso no se copia: aquí manda el DIP
   real. Un integrado que miente es peor que uno que no está.

   Todas las señales activas por nivel bajo se llaman CLR, PRE, LOAD,
   G, E… y valen 0 cuando actúan, igual que en `catalog.js`.
   ============================================================ */

const b = (v, p) => (v[p] ? 1 : 0);
const pin = (n, name) => ({ [n]: name });
const names = obj => obj;

/* ============================================================
   1 · Flip-flops JK
   ------------------------------------------------------------
   Dos flip-flops por integrado. `edge` es 'subida' o 'bajada'.
   CLR y PRE son asíncronos y activos a 0; si los dos actúan a la vez,
   las dos salidas van a 1, como en el datasheet.
   ============================================================ */

function jkPair(cfg) {
  const { pins, vcc, gnd, edge, ff, pinNames } = cfg;
  const step = (v, s, ctx, u) => {
    const q = s[u.key];
    const clr = u.clr !== undefined ? b(v, u.clr) : 1;
    const pre = u.pre !== undefined ? b(v, u.pre) : 1;
    if (clr === 0 && pre === 0) { s[u.both] = 1; return; }
    if (clr === 0) { s[u.key] = 0; return; }
    if (pre === 0) { s[u.key] = 1; return; }
    const now = b(v, u.clk), before = ctx.prev[u.clk];
    const fires = edge === 'subida' ? (before === 0 && now === 1) : (before === 1 && now === 0);
    if (!fires) return;
    const j = b(v, u.j), k = b(v, u.k);
    s[u.key] = j && k ? (q ? 0 : 1) : j ? 1 : k ? 0 : q;
  };
  return {
    pins, vcc, gnd, pinNames, units: [],
    init: () => ({ q1: 0, q2: 0, both: 0 }),
    update(v, s, ctx) {
      s.both = 0;
      step(v, s, ctx, ff[0]);
      step(v, s, ctx, ff[1]);
    },
    outputs(v, s) {
      const out = {};
      for (const u of ff) {
        const q = s[u.key] ? 1 : 0;
        out[u.q] = q;
        if (u.qb !== undefined) out[u.qb] = s.both ? 1 : (q ? 0 : 1);
      }
      return out;
    }
  };
}

const FF109 = jkPair({
  pins: 16, vcc: 16, gnd: 8, edge: 'subida',
  pinNames: names({
    1: '1CLR', 2: '1J', 3: '1K', 4: '1PRE', 5: '1CLK', 6: '1Q', 7: '1Qb', 8: 'GND',
    9: '2Qb', 10: '2Q', 11: '2CLK', 12: '2PRE', 13: '2K', 14: '2J', 15: '2CLR', 16: 'VCC'
  }),
  ff: [
    { key: 'q1', clk: 5, clr: 1, pre: 4, j: 2, k: 3, q: 6, qb: 7 },
    { key: 'q2', clk: 11, clr: 15, pre: 12, j: 14, k: 13, q: 10, qb: 9 }
  ]
});

const FF112 = jkPair({
  pins: 16, vcc: 16, gnd: 8, edge: 'bajada',
  pinNames: names({
    1: '1CLK', 2: '1K', 3: '1J', 4: '1PRE', 5: '1Q', 6: '1Qb', 7: '2Qb', 8: 'GND',
    9: '2Q', 10: '2J', 11: '2K', 12: '2CLK', 13: '2PRE', 14: '2CLR', 15: '1CLR', 16: 'VCC'
  }),
  ff: [
    { key: 'q1', clk: 1, clr: 15, pre: 4, j: 3, k: 2, q: 5, qb: 6 },
    { key: 'q2', clk: 12, clr: 14, pre: 13, j: 10, k: 11, q: 9, qb: 7 }
  ]
});

const FF113 = jkPair({
  pins: 14, vcc: 14, gnd: 7, edge: 'bajada',
  pinNames: names({
    1: '1CLK', 2: '1K', 3: '1J', 4: '1CLR', 5: '1Q', 6: '1Qb', 7: 'GND',
    8: '2Qb', 9: '2Q', 10: '2J', 11: '2K', 12: '2CLK', 13: '2CLR', 14: 'VCC'
  }),
  ff: [
    { key: 'q1', clk: 1, clr: 4, j: 3, k: 2, q: 5, qb: 6 },
    { key: 'q2', clk: 12, clr: 13, j: 10, k: 11, q: 9, qb: 8 }
  ]
});

const FF114 = jkPair({
  pins: 14, vcc: 14, gnd: 7, edge: 'bajada',
  pinNames: names({
    1: '1CLK', 2: '1K', 3: '1J', 4: '1PRE', 5: '1Q', 6: '1Qb', 7: 'GND',
    8: '2Qb', 9: '2Q', 10: '2J', 11: '2K', 12: '2CLK', 13: '2PRE', 14: 'VCC'
  }),
  ff: [
    { key: 'q1', clk: 1, pre: 4, j: 3, k: 2, q: 5, qb: 6 },
    { key: 'q2', clk: 12, pre: 13, j: 10, k: 11, q: 9, qb: 8 }
  ]
});

const FF73 = jkPair({
  pins: 14, vcc: 14, gnd: 7, edge: 'bajada',
  pinNames: names({
    1: '1CLK', 2: '1CLR', 3: '1J', 4: '1K', 5: '1Q', 6: '1Qb', 7: 'GND',
    8: '2Qb', 9: '2Q', 10: '2K', 11: '2J', 12: '2CLK', 13: '2CLR', 14: 'VCC'
  }),
  ff: [
    { key: 'q1', clk: 1, clr: 2, j: 3, k: 4, q: 5, qb: 6 },
    { key: 'q2', clk: 12, clr: 13, j: 11, k: 10, q: 9, qb: 8 }
  ]
});

const FF76 = jkPair({
  pins: 16, vcc: 16, gnd: 8, edge: 'bajada',
  pinNames: names({
    1: '1CLK', 2: '1CLR', 3: '1PRE', 4: '1J', 5: '1K', 6: '1Q', 7: '1Qb', 8: 'GND',
    9: '2Qb', 10: '2Q', 11: '2K', 12: '2J', 13: '2PRE', 14: '2CLR', 15: '2CLK', 16: 'VCC'
  }),
  ff: [
    { key: 'q1', clk: 1, clr: 2, pre: 3, j: 4, k: 5, q: 6, qb: 7 },
    { key: 'q2', clk: 15, clr: 14, pre: 13, j: 12, k: 11, q: 10, qb: 9 }
  ]
});

/* ============================================================
   2 · Contadores sincrónicos (la familia del 74161)
   ------------------------------------------------------------
   Mismas patas que el 74161: CLR, CLK, A-D, ENP, LOAD, ENT, QA-QD,
   RCO. Cambia el módulo y si el borrado es síncrono o asíncrono:
     74160 módulo 10, borrado asíncrono
     74162 módulo 10, borrado síncrono
     74163 módulo 16, borrado síncrono
     74168 módulo 10, arriba/abajo, borrado síncrono
     74169 módulo 16, arriba/abajo, borrado síncrono
   ============================================================ */

function syncCounter(cfg) {
  const { pins, vcc, gnd, mod, asyncClear, updown, pinNames } = cfg;
  return {
    pins, vcc, gnd, pinNames, units: [],
    init: () => ({ n: 0 }),
    update(v, s, ctx) {
      const clk = b(v, 2);
      const rising = ctx.prev[2] === 0 && clk === 1;
      /* En los 74168/169 la pata 1 es U/D, no CLR: no hay borrado. */
      if (!updown && asyncClear && b(v, 1) === 0) { s.n = 0; return; }
      if (!rising) return;
      if (!updown && !asyncClear && b(v, 1) === 0) { s.n = 0; return; }
      if (b(v, 9) === 0) {
        s.n = b(v, 3) | (b(v, 4) << 1) | (b(v, 5) << 2) | (b(v, 6) << 3);
        return;
      }
      if (!b(v, 7) || !b(v, 10)) return;
      /* 74168/169: U/D alto cuenta arriba, bajo cuenta abajo. */
      if (updown && b(v, 1) === 0) s.n = s.n === 0 ? mod - 1 : s.n - 1;
      else s.n = s.n >= mod - 1 ? 0 : s.n + 1;
    },
    outputs(v, s) {
      const q = s.n;
      const top = mod - 1;
      return {
        14: q & 1, 13: (q >> 1) & 1, 12: (q >> 2) & 1, 11: (q >> 3) & 1,
        15: b(v, 10) && q === top ? 1 : 0
      };
    }
  };
}

const CTR_PINS = names({
  1: 'CLR', 2: 'CLK', 3: 'A', 4: 'B', 5: 'C', 6: 'D', 7: 'ENP', 8: 'GND',
  9: 'LOAD', 10: 'ENT', 11: 'QD', 12: 'QC', 13: 'QB', 14: 'QA', 15: 'RCO', 16: 'VCC'
});
const CTR_UD_PINS = names({ ...CTR_PINS, 1: 'U/D' });

const C160 = syncCounter({ pins: 16, vcc: 16, gnd: 8, mod: 10, asyncClear: true, pinNames: CTR_PINS });
const C162 = syncCounter({ pins: 16, vcc: 16, gnd: 8, mod: 10, asyncClear: false, pinNames: CTR_PINS });
const C163 = syncCounter({ pins: 16, vcc: 16, gnd: 8, mod: 16, asyncClear: false, pinNames: CTR_PINS });
const C168 = syncCounter({ pins: 16, vcc: 16, gnd: 8, mod: 10, asyncClear: false, updown: true, pinNames: CTR_UD_PINS });
const C169 = syncCounter({ pins: 16, vcc: 16, gnd: 8, mod: 16, asyncClear: false, updown: true, pinNames: CTR_UD_PINS });

/* ============================================================
   3 · Contadores arriba/abajo con carga (74190 / 74191)
   ------------------------------------------------------------
   Una sola señal D/U manda el sentido, CTEN habilita la cuenta y
   LOAD carga A-D. RCO y MAX/MIN avisan del final de la cuenta.
   ============================================================ */

function upDownCounter(mod) {
  return {
    pins: 16, vcc: 16, gnd: 8, units: [],
    /* CTEN al aire se da por bajo: el contador cuenta sin cablearlo. */
    pullDown: [4],
    pinNames: names({
      1: 'CLK', 2: 'QA', 3: 'QB', 4: 'CTEN', 5: 'D/U', 6: 'QC', 7: 'QD', 8: 'GND',
      9: 'LOAD', 10: 'A', 11: 'B', 12: 'RCO', 13: 'MAX/MIN', 14: 'C', 15: 'D', 16: 'VCC'
    }),
    init: () => ({ n: 0 }),
    update(v, s, ctx) {
      if (b(v, 9) === 0) {
        s.n = b(v, 10) | (b(v, 11) << 1) | (b(v, 14) << 2) | (b(v, 15) << 3);
        return;
      }
      if (b(v, 4) !== 0) return;                    /* CTEN activo a 0 */
      if (!(ctx.prev[1] === 0 && b(v, 1) === 1)) return;
      /* 74190/191: D/U alto cuenta abajo, bajo cuenta arriba. */
      if (b(v, 5)) s.n = s.n === 0 ? mod - 1 : s.n - 1;
      else s.n = s.n >= mod - 1 ? 0 : s.n + 1;
    },
    outputs(v, s) {
      const q = s.n;
      return {
        2: q & 1, 3: (q >> 1) & 1, 6: (q >> 2) & 1, 7: (q >> 3) & 1,
        12: (b(v, 5) ? q === 0 : q === mod - 1) ? 0 : 1,
        13: q === mod - 1 ? 1 : 0
      };
    }
  };
}

/* ============================================================
   4 · Contadores de rizado (7490, 7492, 7493 y compañía)
   ------------------------------------------------------------
   Dos secciones: A divide entre 2 y B,C,D cuentan la otra mitad.
   No comparten reloj: QA cambia con CKA y el resto con CKB. Por eso
   sirven para dividir por 2 y por 5 (o 6, o 8) por separado.
   ============================================================ */

function rippleCounter(cfg) {
  const { pins, vcc, gnd, mod, resetTo, pinNames } = cfg;
  const state = () => ({ a: 0, n: 0 });
  return {
    pins, vcc, gnd, pinNames, units: [], init: state,
    /* R0 y R9 son activos a nivel ALTO: al aire tienen que valer 0 o el
       contador se quedaría borrado para siempre. */
    pullDown: cfg.pullDown || [],
    update(v, s, ctx) {
      /* Borrado: R01 y R02 a 1. El 7490 y el 7492 además ponen 9 o 6
         con R91 y R92. */
      if (b(v, 2) && b(v, 3)) { s.a = 0; s.n = 0; return; }
      if (resetTo && b(v, 6) && b(v, 7)) { s.a = resetTo.a; s.n = resetTo.n; return; }
      if (ctx.prev[14] === 1 && b(v, 14) === 0) s.a ^= 1;
      if (ctx.prev[1] === 1 && b(v, 1) === 0) s.n = s.n >= mod - 1 ? 0 : s.n + 1;
    },
    outputs(v, s) {
      return {
        12: s.a, 9: s.n & 1, 8: (s.n >> 1) & 1, 11: (s.n >> 2) & 1
      };
    }
  };
}

const RC_PINS = names({
  1: 'CKB', 2: 'R01', 3: 'R02', 4: 'NC', 5: 'VCC', 6: 'R91', 7: 'R92', 8: 'QC',
  9: 'QB', 10: 'GND', 11: 'QD', 12: 'QA', 13: 'NC', 14: 'CKA'
});

/* 74390 / 74490: dos contadores de décadas independientes, con
   borrado común por mitad. Cada mitad tiene su CKA, su CKB y su CLR. */
function dualDecade() {
  const half = (s, v, ctx, u) => {
    if (b(v, u.clr)) { s[u.a] = 0; s[u.n] = 0; return; }
    if (ctx.prev[u.cka] === 1 && b(v, u.cka) === 0) s[u.a] ^= 1;
    if (ctx.prev[u.ckb] === 1 && b(v, u.ckb) === 0) s[u.n] = s[u.n] >= 4 ? 0 : s[u.n] + 1;
  };
  return {
    pins: 16, vcc: 16, gnd: 8, units: [],
    pullDown: [2, 14],
    pinNames: names({
      1: '1CKA', 2: '1CLR', 3: '1QA', 4: '1CKB', 5: '1QB', 6: '1QC', 7: '1QD', 8: 'GND',
      9: '2QD', 10: '2QC', 11: '2QB', 12: '2CKB', 13: '2QA', 14: '2CLR', 15: '2CKA', 16: 'VCC'
    }),
    init: () => ({ a1: 0, n1: 0, a2: 0, n2: 0 }),
    update(v, s, ctx) {
      half(s, v, ctx, { clr: 2, cka: 1, ckb: 4, a: 'a1', n: 'n1' });
      half(s, v, ctx, { clr: 14, cka: 15, ckb: 12, a: 'a2', n: 'n2' });
    },
    outputs(v, s) {
      return {
        3: s.a1, 5: s.n1 & 1, 6: (s.n1 >> 1) & 1, 7: (s.n1 >> 2) & 1,
        13: s.a2, 11: s.n2 & 1, 10: (s.n2 >> 1) & 1, 9: (s.n2 >> 2) & 1
      };
    }
  };
}

/* 74393: dos contadores binarios de 4 bits, con borrado asíncrono. */
function dualBinary4() {
  return {
    pins: 14, vcc: 14, gnd: 7, units: [],
    pullDown: [2, 12],
    pinNames: names({
      1: '1CLK', 2: '1CLR', 3: '1QA', 4: '1QB', 5: '1QC', 6: '1QD', 7: 'GND',
      8: '2QD', 9: '2QC', 10: '2QB', 11: '2QA', 12: '2CLR', 13: '2CLK', 14: 'VCC'
    }),
    init: () => ({ n1: 0, n2: 0 }),
    update(v, s, ctx) {
      if (b(v, 2)) s.n1 = 0;
      else if (ctx.prev[1] === 1 && b(v, 1) === 0) s.n1 = (s.n1 + 1) & 15;
      if (b(v, 12)) s.n2 = 0;
      else if (ctx.prev[13] === 1 && b(v, 13) === 0) s.n2 = (s.n2 + 1) & 15;
    },
    outputs(v, s) {
      return {
        3: s.n1 & 1, 4: (s.n1 >> 1) & 1, 5: (s.n1 >> 2) & 1, 6: (s.n1 >> 3) & 1,
        11: s.n2 & 1, 10: (s.n2 >> 1) & 1, 9: (s.n2 >> 2) & 1, 8: (s.n2 >> 3) & 1
      };
    }
  };
}

/* ============================================================
   5 · Registros de desplazamiento
   ============================================================ */

/* 74165: paralelo → serie. Con SH/LD a 0 carga A-H; con SH/LD a 1
   desplaza hacia QH en cada subida de CLK (si CLK INH está a 0). */
const SR165 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pullDown: [3],
  pinNames: names({
    1: 'SH/LD', 2: 'CLK', 3: 'CLKINH', 4: 'A', 5: 'B', 6: 'C', 7: 'D', 8: 'GND',
    9: 'E', 10: 'F', 11: 'G', 12: 'H', 13: 'QH', 14: 'QHb', 15: 'SER', 16: 'VCC'
  }),
  init: () => ({ bits: 0 }),
  update(v, s, ctx) {
    if (b(v, 1) === 0) {
      s.bits = b(v, 4) | (b(v, 5) << 1) | (b(v, 6) << 2) | (b(v, 7) << 3) |
        (b(v, 9) << 4) | (b(v, 10) << 5) | (b(v, 11) << 6) | (b(v, 12) << 7);
      return;
    }
    if (b(v, 3) !== 0) return;
    if (ctx.prev[2] === 0 && b(v, 2) === 1) {
      s.bits = ((s.bits << 1) | b(v, 15)) & 0xFF;
    }
  },
  outputs(v, s) {
    return { 13: (s.bits >> 7) & 1, 14: (s.bits >> 7) & 1 ? 0 : 1 };
  }
};

/* 74166: 8 bits paralelo → serie, con borrado. SH/LD está en la pata
   15 (el 097 lo lee como entrada, y sólo publica QH en la 13): con
   SH/LD a 0 carga A-H en el flanco; con SH/LD a 1 desplaza SER. */
const SR166 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pullDown: [3],
  pinNames: names({
    1: 'CLR', 2: 'CLK', 3: 'CLKINH', 4: 'SER', 5: 'A', 6: 'B', 7: 'C', 8: 'GND',
    9: 'D', 10: 'E', 11: 'F', 12: 'G', 13: 'QH', 14: 'H', 15: 'SH/LD', 16: 'VCC'
  }),
  init: () => ({ bits: 0 }),
  update(v, s, ctx) {
    if (b(v, 1) === 0) { s.bits = 0; return; }
    if (b(v, 3) !== 0) return;
    if (!(ctx.prev[2] === 0 && b(v, 2) === 1)) return;
    if (b(v, 15) === 0) {
      s.bits = b(v, 5) | (b(v, 6) << 1) | (b(v, 7) << 2) | (b(v, 9) << 3) |
        (b(v, 10) << 4) | (b(v, 11) << 5) | (b(v, 12) << 6) | (b(v, 14) << 7);
      return;
    }
    s.bits = ((s.bits << 1) | b(v, 4)) & 0xFF;
  },
  outputs(v, s) {
    return { 13: (s.bits >> 7) & 1 };
  }
};

/* 7495: registro de 4 bits con dos relojes, uno para desplazar y otro
   para cargar en paralelo. MODE a 0 desplaza, a 1 carga. */
const SR95 = {
  pins: 14, vcc: 14, gnd: 7, units: [],
  pinNames: names({
    1: 'SER', 2: 'CLK', 3: 'A', 4: 'B', 5: 'C', 6: 'D', 7: 'GND',
    8: 'CLK2', 9: 'MODE', 10: 'QA', 11: 'QB', 12: 'QC', 13: 'QD', 14: 'VCC'
  }),
  init: () => ({ bits: 0 }),
  update(v, s, ctx) {
    if (b(v, 9)) {
      if (ctx.prev[8] === 0 && b(v, 8) === 1) {
        s.bits = b(v, 3) | (b(v, 4) << 1) | (b(v, 5) << 2) | (b(v, 6) << 3);
      }
      return;
    }
    if (ctx.prev[2] === 0 && b(v, 2) === 1) {
      s.bits = ((s.bits >> 1) | (b(v, 1) << 3)) & 15;
    }
  },
  outputs(v, s) {
    return { 10: s.bits & 1, 11: (s.bits >> 1) & 1, 12: (s.bits >> 2) & 1, 13: (s.bits >> 3) & 1 };
  }
};

/* ============================================================
   6 · Latches y registros D
   ============================================================ */

/* 7475 / 74375: cuatro latches D con dos habilitaciones (1-2 y 3-4). */
function quadLatch(cfg) {
  const { pins, vcc, gnd, pinNames, qb } = cfg;
  return {
    pins, vcc, gnd, pinNames, units: [],
    init: () => ({ q: 0 }),
    update(v, s) {
      if (b(v, 4)) {
        if (b(v, 3)) s.q |= 1; else s.q &= ~1;
        if (b(v, 7)) s.q |= 2; else s.q &= ~2;
      }
      if (b(v, 12)) {
        if (b(v, 11)) s.q |= 4; else s.q &= ~4;
        if (b(v, 15)) s.q |= 8; else s.q &= ~8;
      }
    },
    outputs(v, s) {
      const out = {};
      const qs = [1, 5, 9, 13];
      const qbs = [2, 6, 10, 14];
      qs.forEach((p, i) => {
        const q = (s.q >> i) & 1;
        out[p] = q;
        if (qb) out[qbs[i]] = q ? 0 : 1;
      });
      return out;
    }
  };
}

/* 7477: cuatro latches D sin salida negada. Dos habilitaciones. */
const L7477 = {
  pins: 14, vcc: 14, gnd: 7, units: [],
  pinNames: names({
    1: '1Q', 2: '1D', 3: '2D', 4: '2Q', 5: 'G12', 6: '3Q', 7: 'GND',
    8: '4Q', 9: '4D', 10: '3D', 11: 'G34', 12: 'NC', 13: 'NC', 14: 'VCC'
  }),
  init: () => ({ q: 0 }),
  update(v, s) {
    if (b(v, 5)) {
      if (b(v, 2)) s.q |= 1; else s.q &= ~1;
      if (b(v, 3)) s.q |= 2; else s.q &= ~2;
    }
    if (b(v, 11)) {
      if (b(v, 10)) s.q |= 4; else s.q &= ~4;
      if (b(v, 9)) s.q |= 8; else s.q &= ~8;
    }
  },
  outputs(v, s) {
    return { 1: s.q & 1, 4: (s.q >> 1) & 1, 6: (s.q >> 2) & 1, 8: (s.q >> 3) & 1 };
  }
};

/* 74377 / 74378 / 74379: registros D con habilitación y flanco de
   subida. 377 es de 8 bits, 378 de 6 y 379 de 4 con Q y Q negada. */
function dRegister(cfg) {
  const { pins, vcc, gnd, n, qb, pinNames } = cfg;
  const ds = cfg.ds;
  const qs = cfg.qs;
  const qbs = cfg.qbs || [];
  return {
    pins, vcc, gnd, pinNames, units: [],
    pullDown: [1],
    init: () => ({ q: 0 }),
    update(v, s, ctx) {
      if (b(v, 1) !== 0) return;                 /* G activo a 0 */
      if (!(ctx.prev[cfg.clk] === 0 && b(v, cfg.clk) === 1)) return;
      let q = 0;
      for (let i = 0; i < n; i++) if (b(v, ds[i])) q |= 1 << i;
      s.q = q;
    },
    outputs(v, s) {
      const out = {};
      for (let i = 0; i < n; i++) {
        const q = (s.q >> i) & 1;
        out[qs[i]] = q;
        if (qb) out[qbs[i]] = q ? 0 : 1;
      }
      return out;
    }
  };
}

/* ============================================================
   7 · Latch direccionable y multiplexor con registro
   ============================================================ */

/* 74256: dos latches direccionables de 4 bits que comparten A0/A1.
   Con E a 0 se escribe SÓLO la salida direccionada. */
const L74256 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pullDown: [14],
  pinNames: names({
    1: '1D', 2: 'A0', 3: 'A1', 4: '1Q0', 5: '1Q1', 6: '1Q2', 7: '1Q3', 8: 'GND',
    9: '2Q3', 10: '2Q2', 11: '2Q1', 12: '2Q0', 13: '2D', 14: 'E', 15: 'CLR', 16: 'VCC'
  }),
  init: () => ({ q1: 0, q2: 0 }),
  update(v, s) {
    if (b(v, 15) === 0) { s.q1 = 0; s.q2 = 0; return; }
    if (b(v, 14) !== 0) return;
    const i = b(v, 2) | (b(v, 3) << 1);
    if (b(v, 1)) s.q1 |= 1 << i; else s.q1 &= ~(1 << i);
    if (b(v, 13)) s.q2 |= 1 << i; else s.q2 &= ~(1 << i);
  },
  outputs(v, s) {
    return {
      4: s.q1 & 1, 5: (s.q1 >> 1) & 1, 6: (s.q1 >> 2) & 1, 7: (s.q1 >> 3) & 1,
      12: s.q2 & 1, 11: (s.q2 >> 1) & 1, 10: (s.q2 >> 2) & 1, 9: (s.q2 >> 3) & 1
    };
  }
};

/* 74298: cuatro registros de 2 entradas con multiplexor 2 a 1. S elige
   D0 o D1 y el reloj lo guarda. */
function muxRegister(cfg) {
  const { pins, vcc, gnd, pinNames, ds, qs, qbs, clk, sel } = cfg;
  const n = qs.length;
  return {
    pins, vcc, gnd, pinNames, units: [],
    init: () => ({ q: 0 }),
    update(v, s, ctx) {
      if (!(ctx.prev[clk] === 0 && b(v, clk) === 1)) return;
      let q = 0;
      const pick = b(v, sel);
      for (let i = 0; i < n; i++) {
        const d = pick ? ds[i][1] : ds[i][0];
        if (b(v, d)) q |= 1 << i;
      }
      s.q = q;
    },
    outputs(v, s) {
      const out = {};
      for (let i = 0; i < n; i++) {
        const q = (s.q >> i) & 1;
        out[qs[i]] = q;
        if (qbs) out[qbs[i]] = q ? 0 : 1;
      }
      return out;
    }
  };
}

const MR298 = muxRegister({
  pins: 16, vcc: 16, gnd: 8, clk: 2, sel: 1,
  pinNames: names({
    1: 'S', 2: 'CLK', 3: '1D0', 4: '1D1', 5: '2D0', 6: '2D1', 7: '3D0', 8: 'GND',
    9: '3D1', 10: '4D0', 11: '4D1', 12: '1Q', 13: '2Q', 14: '3Q', 15: '4Q', 16: 'VCC'
  }),
  ds: [[3, 4], [5, 6], [7, 9], [10, 11]],
  qs: [12, 13, 14, 15]
});

const MR398 = muxRegister({
  pins: 20, vcc: 20, gnd: 10, clk: 11, sel: 1,
  pinNames: names({
    1: 'S', 2: '1Q', 3: '1Qb', 4: '1D0', 5: '1D1', 6: '2D0', 7: '2D1', 8: '2Q', 9: '2Qb', 10: 'GND',
    11: 'CLK', 12: '3Q', 13: '3Qb', 14: '3D0', 15: '3D1', 16: '4D0', 17: '4D1', 18: '4Q', 19: '4Qb', 20: 'VCC'
  }),
  ds: [[4, 5], [6, 7], [14, 15], [16, 17]],
  qs: [2, 8, 12, 18], qbs: [3, 9, 13, 19]
});

const MR399 = muxRegister({
  pins: 16, vcc: 16, gnd: 8, clk: 14, sel: 1,
  pinNames: names({
    1: 'S', 2: '1Q', 3: '1D0', 4: '1D1', 5: '2D0', 6: '2D1', 7: '2Q', 8: 'GND',
    9: '3D0', 10: '3Q', 11: '3D1', 12: '4D0', 13: '4D1', 14: 'CLK', 15: '4Q', 16: 'VCC'
  }),
  ds: [[3, 4], [5, 6], [9, 11], [12, 13]],
  qs: [2, 7, 10, 15]
});

/* ============================================================
   8 · Latches S-R (74279)
   ============================================================ */

const L74279 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pinNames: names({
    1: '1S', 2: '1R', 3: '2S', 4: '1Q', 5: '2R', 6: '3S', 7: '2Q', 8: 'GND',
    9: '3Q', 10: '3R', 11: '4S', 12: '4R', 13: '4Q', 14: 'NC', 15: 'NC', 16: 'VCC'
  }),
  init: () => ({ q: 0 }),
  update(v, s) {
    /* S y R activos a 0. S manda; con los dos a 1 se conserva. */
    if (b(v, 1) === 0) s.q |= 1;
    else if (b(v, 2) === 0) s.q &= ~1;
    if (b(v, 3) === 0) s.q |= 2;
    else if (b(v, 5) === 0) s.q &= ~2;
    if (b(v, 6) === 0) s.q |= 4;
    else if (b(v, 10) === 0) s.q &= ~4;
    if (b(v, 11) === 0) s.q |= 8;
    else if (b(v, 12) === 0) s.q &= ~8;
  },
  outputs(v, s) {
    return { 4: s.q & 1, 7: (s.q >> 1) & 1, 9: (s.q >> 2) & 1, 13: (s.q >> 3) & 1 };
  }
};

/* ============================================================
   9 · Decodificador con latches de dirección (74137)
   ------------------------------------------------------------
   Igual que el 74138, pero A, B y C se guardan en el flanco de subida
   de G1: después se puede cambiar la dirección sin que la salida se
   mueva hasta el siguiente flanco.
   ============================================================ */

const D74137 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pullDown: [4, 5],
  pinNames: names({
    1: 'A', 2: 'B', 3: 'C', 4: 'G2A', 5: 'G2B', 6: 'G1', 7: 'Y7', 8: 'GND',
    9: 'Y6', 10: 'Y5', 11: 'Y4', 12: 'Y3', 13: 'Y2', 14: 'Y1', 15: 'Y0', 16: 'VCC'
  }),
  init: () => ({ a: 0, b: 0, c: 0 }),
  update(v, s, ctx) {
    if (ctx.prev[6] === 0 && b(v, 6) === 1) {
      s.a = b(v, 1); s.b = b(v, 2); s.c = b(v, 3);
    }
  },
  outputs(v, s) {
    const en = b(v, 6) === 1 && b(v, 4) === 0 && b(v, 5) === 0;
    const idx = s.a | (s.b << 1) | (s.c << 2);
    const pins = [15, 14, 13, 12, 11, 10, 9, 7];
    const out = {};
    pins.forEach((p, i) => { out[p] = en && i === idx ? 0 : 1; });
    return out;
  }
};

/* ============================================================
   10 · Aritmética y paridad
   ============================================================ */

/* 7454: AND-OR-Invert de 3-2-2-3 entradas.
   7455: AND-OR-Invert de 4-4 entradas. */
const A7454 = {
  pins: 14, vcc: 14, gnd: 7, units: [],
  pinNames: names({
    1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'E', 6: 'Y', 7: 'GND',
    8: 'NC', 9: 'F', 10: 'G', 11: 'H', 12: 'I', 13: 'J', 14: 'VCC'
  }),
  eval(v) {
    const t = (b(v, 1) && b(v, 2) && b(v, 3)) || (b(v, 4) && b(v, 5)) ||
      (b(v, 9) && b(v, 10)) || (b(v, 11) && b(v, 12) && b(v, 13));
    return { 6: t ? 0 : 1 };
  }
};

const A7455 = {
  pins: 14, vcc: 14, gnd: 7, units: [],
  pinNames: names({
    1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'NC', 6: 'NC', 7: 'GND',
    8: 'Y', 9: 'NC', 10: 'E', 11: 'F', 12: 'G', 13: 'H', 14: 'VCC'
  }),
  eval(v) {
    const t = (b(v, 1) && b(v, 2) && b(v, 3) && b(v, 4)) ||
      (b(v, 10) && b(v, 11) && b(v, 12) && b(v, 13));
    return { 8: t ? 0 : 1 };
  }
};

/* 74280: generador/comprobador de paridad de 9 bits. La pata 5 da
   paridad par y la 6 impar. */
const P74280 = {
  pins: 14, vcc: 14, gnd: 7, units: [],
  pinNames: names({
    1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'EVEN', 6: 'ODD', 7: 'GND',
    8: 'E', 9: 'F', 10: 'G', 11: 'H', 12: 'I', 13: 'J', 14: 'VCC'
  }),
  eval(v) {
    let n = 0;
    for (const p of [1, 2, 3, 4, 8, 9, 10, 11, 12, 13]) n += b(v, p);
    return { 5: n % 2 ? 0 : 1, 6: n % 2 ? 1 : 0 };
  }
};

/* 74181: ALU de 4 bits. S3..S0 eligen la operación, M distingue lógica
   (1) de aritmética (0) y Cn es el acarreo de entrada activo a 0. */
const ALU74181 = {
  pins: 24, vcc: 24, gnd: 12, units: [],
  pinNames: names({
    1: 'B0', 2: 'A0', 3: 'S3', 4: 'S2', 5: 'S1', 6: 'S0', 7: 'Cn', 8: 'M',
    9: 'F0', 10: 'F1', 11: 'F2', 12: 'GND', 13: 'F3', 14: 'A=B', 15: 'P', 16: 'Cn+4',
    17: 'G', 18: 'B3', 19: 'A3', 20: 'B2', 21: 'A2', 22: 'B1', 23: 'A1', 24: 'VCC'
  }),
  eval(v) {
    const A = b(v, 2) | (b(v, 23) << 1) | (b(v, 21) << 2) | (b(v, 19) << 3);
    const B = b(v, 1) | (b(v, 22) << 1) | (b(v, 20) << 2) | (b(v, 18) << 3);
    const S = b(v, 6) | (b(v, 5) << 1) | (b(v, 4) << 2) | (b(v, 3) << 3);
    const M = b(v, 8);
    const cin = b(v, 7) ? 0 : 1;
    let F = 0, cout = 0;
    if (M) {
      switch (S) {
        case 0: F = ~A; break;
        case 1: F = ~(A | B); break;
        case 2: F = ~A & B; break;
        case 3: F = 0; break;
        case 4: F = ~(A & B); break;
        case 5: F = ~B; break;
        case 6: F = A ^ B; break;
        case 7: F = A & ~B; break;
        case 8: F = ~A | B; break;
        case 9: F = ~(A ^ B); break;
        case 10: F = B; break;
        case 11: F = A & B; break;
        case 12: F = 0xF; break;
        case 13: F = A | ~B; break;
        case 14: F = A | B; break;
        default: F = A; break;
      }
      F &= 15;
    } else {
      let r = 0;
      switch (S) {
        case 0: r = A; break;
        case 1: r = A | B; break;
        case 2: r = A | (~B & 15); break;
        case 3: r = 15; break;
        case 4: r = A + (A & ~B & 15); break;
        case 5: r = (A | B) + (A & ~B & 15); break;
        case 6: r = A - B - 1; break;
        case 7: r = (A & ~B & 15) - 1; break;
        case 8: r = A + (A & B); break;
        case 9: r = A + B; break;
        case 10: r = (A | (~B & 15)) + (A & B); break;
        case 11: r = (A & B) - 1; break;
        case 12: r = A + A; break;
        case 13: r = (A | B) + A; break;
        case 14: r = (A | (~B & 15)) + A; break;
        default: r = A - 1; break;
      }
      const total = r + cin;
      F = total & 15;
      cout = total > 15 ? 1 : 0;
    }
    return {
      9: F & 1, 10: (F >> 1) & 1, 11: (F >> 2) & 1, 13: (F >> 3) & 1,
      16: cout ? 0 : 1,
      14: A === B ? 0 : 1,
      15: 0, 17: 0
    };
  }
};

/* 74170: fichero de registros de 4 × 4. Se escribe la palabra
   direccionada por WA en el flanco de WE y se lee la de RA. */
const RF74170 = {
  pins: 16, vcc: 16, gnd: 8, units: [],
  pinNames: names({
    1: 'WE', 2: 'RA0', 3: 'RA1', 4: 'WA0', 5: 'WA1', 6: 'Q0', 7: 'Q1', 8: 'GND',
    9: 'Q2', 10: 'Q3', 11: 'D0', 12: 'D1', 13: 'D2', 14: 'D3', 15: 'NC', 16: 'VCC'
  }),
  init: () => ({ w: [0, 0, 0, 0] }),
  update(v, s, ctx) {
    if (ctx.prev[1] === 0 && b(v, 1) === 1) {
      const a = b(v, 4) | (b(v, 5) << 1);
      s.w[a] = b(v, 11) | (b(v, 12) << 1) | (b(v, 13) << 2) | (b(v, 14) << 3);
    }
  },
  outputs(v, s) {
    const a = b(v, 2) | (b(v, 3) << 1);
    const q = s.w[a] || 0;
    return { 6: q & 1, 7: (q >> 1) & 1, 9: (q >> 2) & 1, 10: (q >> 3) & 1 };
  }
};

/* 74196 / 74197: contadores programables de décadas y de 16, con carga en
   paralelo y borrado. Es un DIP-14 (lo dice el propio binario del 097: la
   clase Chip74196 llama a la base con 0xe = 14 patas, y el datasheet lo
   confirma), así que las patas son las del 74196 de verdad:

     1 CLR · 2..5 QA..QD · 6 A · 7 GND · 8 LOAD · 9..11 B..D · 12 CP · 13 CEP · 14 VCC

   Antes estaban repartidas en 16 patas, copiando el 74161 (con ENT y RCO):
   eso no existe en este integrado. La tabla verificada contra el binario está
   en SimuladorDigital_097/desencriptado/codigo/pines-097-verificado.json. */
function progCounter(mod) {
  return {
    pins: 14, vcc: 14, gnd: 7, units: [],
    pinNames: names({
      1: 'CLR', 2: 'QA', 3: 'QB', 4: 'QC', 5: 'QD', 6: 'A', 7: 'GND',
      8: 'LOAD', 9: 'B', 10: 'C', 11: 'D', 12: 'CP', 13: 'CEP', 14: 'VCC'
    }),
    init: () => ({ n: 0 }),
    update(v, s, ctx) {
      if (b(v, 1) === 0) { s.n = 0; return; }              /* CLR asíncrono */
      if (!(ctx.prev[12] === 0 && b(v, 12) === 1)) return; /* flanco de CP */
      if (b(v, 8) === 0) {                                  /* LOAD en paralelo */
        s.n = b(v, 6) | (b(v, 9) << 1) | (b(v, 10) << 2) | (b(v, 11) << 3);
        return;
      }
      if (b(v, 13)) s.n = s.n >= mod - 1 ? 0 : s.n + 1;      /* CEP */
    },
    outputs(v, s) {
      const q = s.n;
      return { 2: q & 1, 3: (q >> 1) & 1, 4: (q >> 2) & 1, 5: (q >> 3) & 1 };
    }
  };
}

/* ============================================================
   11 · El catálogo que se suma
   ============================================================ */

export const MORE_CHIPS = {
  '74109': { name: '74LS109', title: 'Doble JK (flanco de subida) con CLR y PRE', ...FF109 },
  '74112': { name: '74LS112', title: 'Doble JK (flanco de bajada) con CLR y PRE', ...FF112 },
  '74113': { name: '74LS113', title: 'Doble JK (flanco de bajada) con CLR', ...FF113 },
  '74114': { name: '74LS114', title: 'Doble JK (flanco de bajada) con PRE', ...FF114 },
  '7473': { name: '74LS73', title: 'Doble JK (flanco de bajada) con CLR', ...FF73 },
  '7476A': { name: '74LS76A', title: 'Doble JK (flanco de bajada) con CLR y PRE', ...FF76 },

  '74160': { name: '74LS160', title: 'Contador de décadas (reset asíncrono)', ...C160 },
  '74162': { name: '74LS162', title: 'Contador de décadas (reset síncrono)', ...C162 },
  '74163': { name: '74LS163', title: 'Contador binario de 4 bits (reset síncrono)', ...C163 },
  '74168': { name: '74LS168', title: 'Contador arriba/abajo de décadas', ...C168 },
  '74169': { name: '74LS169', title: 'Contador arriba/abajo de 4 bits', ...C169 },
  '74669': { name: '74LS669', title: 'Contador arriba/abajo de 4 bits', ...C169 },

  '74190': { name: '74LS190', title: 'Contador arriba/abajo de décadas con carga', ...upDownCounter(10) },
  '74191': { name: '74LS191', title: 'Contador arriba/abajo de 4 bits con carga', ...upDownCounter(16) },

  '7490': { name: '74LS90', title: 'Contador de décadas (÷2 y ÷5)', ...rippleCounter({ pins: 14, vcc: 5, gnd: 10, mod: 5, resetTo: { a: 1, n: 4 }, pullDown: [2, 3, 6, 7], pinNames: RC_PINS }) },
  '7492': { name: '74LS92', title: 'Contador ÷2 y ÷6', ...rippleCounter({ pins: 14, vcc: 5, gnd: 10, mod: 6, resetTo: { a: 0, n: 3 }, pullDown: [2, 3, 6, 7], pinNames: RC_PINS }) },
  '7493': { name: '74LS93', title: 'Contador binario ÷2 y ÷8', ...rippleCounter({ pins: 14, vcc: 5, gnd: 10, mod: 8, pullDown: [2, 3], pinNames: names({ ...RC_PINS, 6: 'NC', 7: 'NC' }) }) },
  '74290': { name: '74LS290', title: 'Contador de décadas (÷2 y ÷5)', ...rippleCounter({ pins: 14, vcc: 5, gnd: 10, mod: 5, resetTo: { a: 1, n: 4 }, pullDown: [2, 3, 6, 7], pinNames: RC_PINS }) },
  '74293': { name: '74LS293', title: 'Contador binario ÷2 y ÷8', ...rippleCounter({ pins: 14, vcc: 5, gnd: 10, mod: 8, pullDown: [2, 3], pinNames: names({ ...RC_PINS, 6: 'NC', 7: 'NC' }) }) },
  '74390': { name: '74LS390', title: 'Doble contador de décadas (÷2 y ÷5)', ...dualDecade() },
  '74490': { name: '74LS490', title: 'Doble contador de décadas (÷2 y ÷5)', ...dualDecade() },
  '74393': { name: '74LS393', title: 'Doble contador binario de 4 bits', ...dualBinary4() },

  '74165': { name: '74LS165', title: 'Registro 8 bits paralelo → serie', ...SR165 },
  '74166': { name: '74LS166', title: 'Registro 8 bits serie → paralelo', ...SR166 },
  '7495': { name: '74LS95', title: 'Registro de 4 bits con carga en paralelo', ...SR95 },

  '7475': {
    name: '74LS75', title: 'Cuádruple latch D (Q y Q negada)',
    ...quadLatch({
      pins: 16, vcc: 16, gnd: 8, qb: true,
      pinNames: names({
        1: '1Q', 2: '1Qb', 3: '1D', 4: '1G', 5: '2Q', 6: '2Qb', 7: '2D', 8: 'GND',
        9: '3Q', 10: '3Qb', 11: '3D', 12: '3G', 13: '4Q', 14: '4Qb', 15: '4D', 16: 'VCC'
      })
    })
  },
  '7477': { name: '74LS77', title: 'Cuádruple latch D', ...L7477 },
  '74375': {
    name: '74LS375', title: 'Cuádruple latch D (Q y Q negada)',
    ...quadLatch({
      pins: 16, vcc: 16, gnd: 8, qb: true,
      pinNames: names({
        1: '1Q', 2: '1Qb', 3: '1D', 4: '1G', 5: '2Q', 6: '2Qb', 7: '2D', 8: 'GND',
        9: '3Q', 10: '3Qb', 11: '3D', 12: '3G', 13: '4Q', 14: '4Qb', 15: '4D', 16: 'VCC'
      })
    })
  },
  '74377': {
    name: '74LS377', title: 'Octal flip-flop D con habilitación',
    ...dRegister({
      pins: 20, vcc: 20, gnd: 10, n: 8, clk: 11,
      ds: [3, 4, 7, 8, 13, 14, 17, 18], qs: [2, 5, 6, 9, 12, 15, 16, 19],
      pinNames: names({
        1: 'G', 2: '1Q', 3: '1D', 4: '2D', 5: '2Q', 6: '3Q', 7: '3D', 8: '4D', 9: '4Q', 10: 'GND',
        11: 'CLK', 12: '5Q', 13: '5D', 14: '6D', 15: '6Q', 16: '7Q', 17: '7D', 18: '8D', 19: '8Q', 20: 'VCC'
      })
    })
  },
  '74378': {
    name: '74LS378', title: 'Séxtuple flip-flop D con habilitación',
    ...dRegister({
      pins: 16, vcc: 16, gnd: 8, n: 6, clk: 9,
      ds: [3, 4, 6, 11, 13, 14], qs: [2, 5, 7, 10, 12, 15],
      pinNames: names({
        1: 'G', 2: '1Q', 3: '1D', 4: '2D', 5: '2Q', 6: '3D', 7: '3Q', 8: 'GND',
        9: 'CLK', 10: '4Q', 11: '4D', 12: '5Q', 13: '5D', 14: '6D', 15: '6Q', 16: 'VCC'
      })
    })
  },
  '74379': {
    name: '74LS379', title: 'Cuádruple flip-flop D con habilitación (Q y Q negada)',
    ...dRegister({
      pins: 16, vcc: 16, gnd: 8, n: 4, clk: 9, qb: true,
      ds: [4, 5, 12, 13], qs: [2, 6, 10, 14], qbs: [3, 7, 11, 15],
      pinNames: names({
        1: 'G', 2: '1Q', 3: '1Qb', 4: '1D', 5: '2D', 6: '2Q', 7: '2Qb', 8: 'GND',
        9: 'CLK', 10: '3Q', 11: '3Qb', 12: '3D', 13: '4D', 14: '4Q', 15: '4Qb', 16: 'VCC'
      })
    })
  },

  '74256': { name: '74LS256', title: 'Doble latch direccionable de 4 bits', ...L74256 },
  '74298': { name: '74LS298', title: 'Cuádruple multiplexor 2 a 1 con registro', ...MR298 },
  '74398': { name: '74LS398', title: 'Cuádruple multiplexor 2 a 1 con registro (Q y Q negada)', ...MR398 },
  '74399': { name: '74LS399', title: 'Cuádruple multiplexor 2 a 1 con registro', ...MR399 },

  '74279': { name: '74LS279', title: 'Cuádruple latch S-R', ...L74279 },
  '74137': { name: '74LS137', title: 'Decodificador 3 a 8 con latches de dirección', ...D74137 },

  '7454': { name: '74LS54', title: 'AND-OR-Invert de 3-2-2-3 entradas', ...A7454 },
  '7455': { name: '74LS55', title: 'AND-OR-Invert de 4-4 entradas', ...A7455 },
  '74280': { name: '74LS280', title: 'Paridad par/impar de 9 bits', ...P74280 },
  '74181': { name: '74LS181', title: 'ALU de 4 bits', ...ALU74181 },
  '74170': { name: '74LS170', title: 'Fichero de registros 4 × 4', ...RF74170 },
  '74196': { name: '74LS196', title: 'Contador programable de décadas', ...progCounter(10) },
  '74197': { name: '74LS197', title: 'Contador programable de 4 bits', ...progCounter(16) }
};
