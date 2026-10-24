/* ============================================================
   Laboratorio digital · la segunda tanda de Logisim
   ------------------------------------------------------------
   `catalog-logisim.js` trajo los 16 integrados de la biblioteca TTL
   de Logisim-evolution que el 097 no tenía y que eran variantes de
   compuertas y búferes. Estos doce son los que faltaban de verdad:
   la lista se sacó contando las clases `Ttl*.java` del descompilado
   (69 integrados, descontando los generadores de HDL) y comparando
   con el catálogo, que tenía 102.

   De dónde sale cada pinout:

     · 74182, 74173, 74670, 74299, 74381, 744060 y 7487 traen sus
       patas como constantes `byte` en el `.java` de Logisim, así que
       se copian tal cual.
     · 7443 y 7444 son `Ttl7442(_ID, 1)` y `Ttl7442(_ID, 2)`: el
       mismo decodificador con otra codificación de entrada.
     · 7458 y 7464 sólo traen los nombres, en orden de pata. La
       convención de Logisim (`AbstractTtlGate`) asigna los nombres a
       las patas 1..N saltando VCC (N) y GND (N/2), y se comprobó
       contra el 7442 del datasheet: da O0..O6 en 1..7, O7..O9 en
       9..11, D=12, C=13, B=14, A=15. Coincide exacto.
     · 7476 es el 7476A que ya estaba: misma función, revisión A.

   Lo que **no** entra, y por qué:

     · **74123** (monoestable doble) — **entró el 24 oct, séptima
       tanda**, y el motivo por el que estaba fuera era falso. Decía
       aquí que Logisim calcula el ancho del pulso con un RC «contra un
       reloj de pared» que este motor no tiene. No es así: el propio
       `Ttl74123.java` dice que *«the simulator has no analog RC
       model»* y que el ancho se cuenta en **ticks** del simulador,
       `max(1, round(tW · frecuencia))`, con tW = 0,45·R·C. Es la misma
       discretización que hace este motor al asentar, así que se porta
       tal cual y no se finge nada. Ver `MONO_74123`, abajo.

   Criterio de las patas de tres estados: cuando la salida está
   deshabilitada, `outputs()` **no devuelve esas patas**. El motor las
   deja como están, que es lo que permite que dos integrados compartan
   un cable sin pelearse.
   ============================================================ */

const b = (v, p) => (v[p] ? 1 : 0);

/* Un DIP-14/16/20 con los nombres puestos y VCC/GND en su sitio. */
const names = (map, pins, vcc, gnd) => {
  const out = {};
  for (let p = 1; p <= pins; p++) out[p] = map[p] || 'NC';
  out[vcc] = 'VCC';
  out[gnd] = 'GND';
  return out;
};

/* ---------- 7443 · exceso-3 a decimal ----------
   El 7442 del catálogo es BCD a decimal. Estos dos son el mismo
   decodificador con la entrada codificada de otra manera, y Logisim
   los tiene como subclases del 7442 (`Ttl7442(_ID, 1|2)`), así que
   comparten patas y sólo cambia la cuenta. */
const DECODER_PINS = {
  1: '0', 2: '1', 3: '2', 4: '3', 5: '4', 6: '5', 7: '6',
  9: '7', 10: '8', 11: '9', 12: 'D', 13: 'C', 14: 'B', 15: 'A'
};
const DEC_OUT = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11];

/* Lee ABCD (A es el bit menos significativo) y devuelve 0..15. */
const bcdOf = (v) => b(v, 15) | (b(v, 14) << 1) | (b(v, 13) << 2) | (b(v, 12) << 3);

const decodeTo = (n) => {
  const out = {};
  DEC_OUT.forEach((p, i) => { out[p] = i === n ? 0 : 1; });
  return out;
};

const EXCESS3 = {
  pins: 16, vcc: 16, gnd: 8,
  pinNames: names(DECODER_PINS, 16, 16, 8),
  units: [],
  /* Exceso-3: el dígito d viaja como d+3, así que 0011 es el 0. */
  eval(v) {
    const d = bcdOf(v) - 3;
    return decodeTo(d >= 0 && d <= 9 ? d : -1);
  }
};

const EXCESS3_GRAY = {
  pins: 16, vcc: 16, gnd: 8,
  pinNames: names(DECODER_PINS, 16, 16, 8),
  units: [],
  /* Exceso-3 en Gray: primero se pasa de Gray a binario (XOR de los
     bits altos) y después se le quitan los 3 del exceso. */
  eval(v) {
    const g = bcdOf(v);
    const bin = g ^ (g >> 1) ^ (g >> 2) ^ (g >> 3);
    const d = bin - 3;
    return decodeTo(d >= 0 && d <= 9 ? d : -1);
  }
};

/* ---------- 7458 · doble AND-OR ----------
   Sección 0: dos AND de tres entradas (A0·B0·C0) + (D0·E0·F0) → Y0.
   Sección 1: dos AND de dos entradas (A1·B1) + (C1·D1) → Y1.
   Es la «AND-OR de 2+2 y 3+3» que decía la lista de pendientes. */
const AO_7458 = {
  pins: 14, vcc: 14, gnd: 7,
  pinNames: names({
    1: 'A0', 2: 'A1', 3: 'B1', 4: 'C1', 5: 'D1', 6: 'Y1',
    8: 'Y0', 9: 'D0', 10: 'E0', 11: 'F0', 12: 'B0', 13: 'C0'
  }, 14, 14, 7),
  units: [],
  eval(v) {
    const y0 = (b(v, 1) && b(v, 12) && b(v, 13)) || (b(v, 9) && b(v, 10) && b(v, 11)) ? 1 : 0;
    const y1 = (b(v, 2) && b(v, 3)) || (b(v, 4) && b(v, 5)) ? 1 : 0;
    return { 8: y0, 6: y1 };
  }
};

/* ---------- 7464 · AND-OR-Invert de 4-2-3-2 ----------
   Cuatro AND (de 4, 2, 3 y 2 entradas) que entran en un OR negado.
   El grupo de cuatro es A en la pata 1 y B, C, D en las 11, 12 y 13:
   el descompilado lista los nombres en orden de pata, y A sale suelto
   en la 1 justo porque sus compañeros están al otro lado. */
const AOI_7464 = {
  pins: 14, vcc: 14, gnd: 7,
  pinNames: names({
    1: 'A', 2: 'E', 3: 'F', 4: 'G', 5: 'H', 6: 'I',
    8: 'Y', 9: 'J', 10: 'K', 11: 'B', 12: 'C', 13: 'D'
  }, 14, 14, 7),
  units: [],
  eval(v) {
    const a4 = b(v, 1) && b(v, 11) && b(v, 12) && b(v, 13);
    const a2 = b(v, 2) && b(v, 3);
    const a3 = b(v, 4) && b(v, 5) && b(v, 6);
    const a2b = b(v, 9) && b(v, 10);
    return { 8: a4 || a2 || a3 || a2b ? 0 : 1 };
  }
};

/* ---------- 74182 · generador de acarreo anticipado ----------
   Las entradas P y G llegan negadas (de ahí las `n`), y las salidas
   nP y nG también salen negadas; los acarreos Cnx, Cny y Cnz salen
   en positivo. Es la lógica literal de `Ttl74182.propagate()`. */
const CLA_74182 = {
  pins: 16, vcc: 16, gnd: 8,
  pinNames: names({
    1: 'nG1', 2: 'nP1', 3: 'nG0', 4: 'nP0', 5: 'nG3', 6: 'nP3',
    7: 'nP', 9: 'Cnz', 10: 'nG', 11: 'Cny', 12: 'Cnx', 13: 'Cn',
    14: 'nG2', 15: 'nP2'
  }, 16, 16, 8),
  units: [],
  eval(v) {
    const p = [b(v, 4) ? 0 : 1, b(v, 2) ? 0 : 1, b(v, 15) ? 0 : 1, b(v, 6) ? 0 : 1];
    const g = [b(v, 3) ? 0 : 1, b(v, 1) ? 0 : 1, b(v, 14) ? 0 : 1, b(v, 5) ? 0 : 1];
    const ci = b(v, 13);
    const po = p[3] && p[2] && p[1] && p[0];
    const go = g[3] || (p[3] && g[2]) || (p[3] && p[2] && g[1]) || (p[3] && p[2] && p[1] && g[0]);
    const cx = g[0] || (p[0] && ci);
    const cy = g[1] || (p[1] && g[0]) || (p[1] && p[0] && ci);
    const cz = g[2] || (p[2] && g[1]) || (p[2] && p[1] && g[0]) || (p[2] && p[1] && p[0] && ci);
    return { 7: po ? 0 : 1, 10: go ? 0 : 1, 12: cx ? 1 : 0, 11: cy ? 1 : 0, 9: cz ? 1 : 0 };
  }
};

/* ---------- 74173 · registro D de 4 bits, salida de 3 estados ----------
   M y N (patas 1 y 2) son la habilitación de SALIDA, activas a 0: con
   las dos a 0 se ven los Q; si no, el integrado suelta el cable.
   G1 y G2 (9 y 10) son la de ENTRADA: con las dos a 0, el flanco de
   subida de CLK carga D1..D4. CLR (15) borra a 1, sin reloj. */
const REG_74173 = {
  pins: 16, vcc: 16, gnd: 8,
  pinNames: names({
    1: 'nM', 2: 'nN', 3: 'Q1', 4: 'Q2', 5: 'Q3', 6: 'Q4',
    7: 'CLK', 9: 'nG1', 10: 'nG2', 11: 'D4', 12: 'D3', 13: 'D2', 14: 'D1', 15: 'CLR'
  }, 16, 16, 8),
  units: [],
  init: () => ({ q: 0 }),
  update(v, s, ctx) {
    if (b(v, 15)) { s.q = 0; return; }
    const carga = b(v, 9) === 0 && b(v, 10) === 0;
    if (!carga) return;
    if (ctx.prev[7] === 0 && b(v, 7)) {
      s.q = b(v, 14) | (b(v, 13) << 1) | (b(v, 12) << 2) | (b(v, 11) << 3);
    }
  },
  outputs(v, s) {
    if (b(v, 1) !== 0 || b(v, 2) !== 0) return {};
    return { 3: s.q & 1, 4: (s.q >> 1) & 1, 5: (s.q >> 2) & 1, 6: (s.q >> 3) & 1 };
  }
};

/* ---------- 74670 · fichero de registros de 4 × 4 ----------
   Cuatro palabras de cuatro bits. Se escribe en la dirección de WA
   con el flanco de BAJADA de nWE y se lee en la de RA mientras nOE
   esté a 0. D1 es el bit 0 de la palabra y D4 el 3. */
const RF_74670 = {
  pins: 16, vcc: 16, gnd: 8,
  pinNames: names({
    1: 'D2', 2: 'D3', 3: 'D4', 4: 'RA1', 5: 'RA0', 6: 'Q4', 7: 'Q3',
    9: 'Q2', 10: 'Q1', 11: 'nOE', 12: 'nWE', 13: 'WA1', 14: 'WA0', 15: 'D1'
  }, 16, 16, 8),
  units: [],
  init: () => ({ r: [0, 0, 0, 0] }),
  update(v, s, ctx) {
    const wa = b(v, 14) | (b(v, 13) << 1);
    if (ctx.prev[12] === 1 && b(v, 12) === 0) {
      s.r[wa] = b(v, 15) | (b(v, 1) << 1) | (b(v, 2) << 2) | (b(v, 3) << 3);
    }
  },
  outputs(v, s) {
    if (b(v, 11) !== 0) return {};
    const w = s.r[b(v, 5) | (b(v, 4) << 1)] || 0;
    return { 10: w & 1, 9: (w >> 1) & 1, 7: (w >> 2) & 1, 6: (w >> 3) & 1 };
  }
};

/* ---------- 74299 · registro universal de 8 bits ----------
   S1 S0: 00 se queda, 01 desplaza a la derecha (entra SR por QH),
   10 a la izquierda (entra SL por QA), 11 carga en paralelo desde
   IOA..IOH. nCLR a 0 borra. Las ocho IO son bidireccionales: aquí se
   leen como entradas al cargar y se escriben como salidas cuando
   nOE1 y nOE2 están a 0, que es lo que hace el integrado de verdad. */
const SR_74299 = {
  pins: 20, vcc: 20, gnd: 10,
  pinNames: names({
    1: 'S0', 2: 'nOE1', 3: 'nOE2', 4: 'IOG', 5: 'IOE', 6: 'IOC', 7: 'IOA',
    8: 'QA', 9: 'nCLR', 11: 'SR', 12: 'CLK', 13: 'IOB', 14: 'IOD', 15: 'IOF',
    16: 'IOH', 17: 'QH', 18: 'SL', 19: 'S1'
  }, 20, 20, 10),
  units: [],
  init: () => ({ q: 0 }),
  update(v, s, ctx) {
    if (b(v, 9) === 0) { s.q = 0; return; }
    if (!(ctx.prev[12] === 0 && b(v, 12))) return;
    const modo = (b(v, 19) << 1) | b(v, 1);
    if (modo === 3) {
      s.q = b(v, 7) | (b(v, 13) << 1) | (b(v, 6) << 2) | (b(v, 14) << 3) |
            (b(v, 5) << 4) | (b(v, 15) << 5) | (b(v, 4) << 6) | (b(v, 16) << 7);
    } else if (modo === 2) {
      s.q = ((s.q << 1) | b(v, 18)) & 0xff;
    } else if (modo === 1) {
      s.q = ((s.q >> 1) | (b(v, 11) << 7)) & 0xff;
    }
  },
  outputs(v, s) {
    const out = { 8: s.q & 1, 17: (s.q >> 7) & 1 };
    if (b(v, 2) !== 0 || b(v, 3) !== 0) return out;
    const io = [7, 13, 6, 14, 5, 15, 4, 16];
    io.forEach((p, i) => { out[p] = (s.q >> i) & 1; });
    return out;
  }
};

/* ---------- 74381 · ALU de 4 bits ----------
   La tabla de función es la del datasheet, con Ci como acarreo de
   entrada en las tres operaciones aritméticas:

     000 borrar          100 A XOR B
     001 B menos A       101 A OR  B
     010 A menos B       110 A AND B
     011 A más B         111 todo a 1

   Pn y Gn salen negados (activos a 0), como en el integrado. */
const ALU_74381 = {
  pins: 20, vcc: 20, gnd: 10,
  pinNames: names({
    1: 'A1', 2: 'B1', 3: 'A0', 4: 'B0', 5: 'S0', 6: 'S1', 7: 'S2',
    8: 'F0', 9: 'F1', 11: 'F2', 12: 'F3', 13: 'Gn', 14: 'Pn', 15: 'Ci',
    16: 'B3', 17: 'A3', 18: 'B2', 19: 'A2'
  }, 20, 20, 10),
  units: [],
  eval(v) {
    const a = b(v, 3) | (b(v, 1) << 1) | (b(v, 19) << 2) | (b(v, 17) << 3);
    const bb = b(v, 4) | (b(v, 2) << 1) | (b(v, 18) << 2) | (b(v, 16) << 3);
    const sel = b(v, 5) | (b(v, 6) << 1) | (b(v, 7) << 2);
    const ci = b(v, 15);
    let f = 0;
    switch (sel) {
      case 0: f = 0; break;
      case 1: f = bb + (~a & 15) + ci; break;
      case 2: f = a + (~bb & 15) + ci; break;
      case 3: f = a + bb + ci; break;
      case 4: f = a ^ bb; break;
      case 5: f = a | bb; break;
      case 6: f = a & bb; break;
      default: f = 15; break;
    }
    f &= 15;
    /* Acarreo anticipado: p = A|B, g = A&B por bit. */
    const p = [], g = [];
    for (let i = 0; i < 4; i++) {
      p.push(((a >> i) & 1) | ((bb >> i) & 1));
      g.push(((a >> i) & 1) & ((bb >> i) & 1));
    }
    const po = p[0] && p[1] && p[2] && p[3];
    const go = g[3] || (p[3] && g[2]) || (p[3] && p[2] && g[1]) || (p[3] && p[2] && p[1] && g[0]);
    return {
      8: f & 1, 9: (f >> 1) & 1, 11: (f >> 2) & 1, 12: (f >> 3) & 1,
      14: po ? 0 : 1, 13: go ? 0 : 1
    };
  }
};

/* ---------- 744060 · contador de rizado de 14 etapas ----------
   Es el 4060 con nombre de 74: Q4..Q14 son bits del contador, no
   salidas de un decodificador. MR (12) borra a 1 y RS (11) cuenta
   con el flanco de bajada, que es como lo hace el integrado. */
const RIP_744060 = {
  pins: 16, vcc: 16, gnd: 8,
  pinNames: names({
    1: 'Q12', 2: 'Q13', 3: 'Q14', 4: 'Q6', 5: 'Q5', 6: 'Q7', 7: 'Q4',
    9: 'NC', 10: 'NC', 11: 'RS', 12: 'MR', 13: 'Q9', 14: 'Q8', 15: 'Q10'
  }, 16, 16, 8),
  units: [],
  init: () => ({ n: 0 }),
  update(v, s, ctx) {
    if (b(v, 12)) { s.n = 0; return; }
    if (ctx.prev[11] === 1 && b(v, 11) === 0) s.n = (s.n + 1) & 0x3fff;
  },
  outputs(v, s) {
    const bit = (k) => (s.n >> k) & 1;
    return { 7: bit(4), 5: bit(5), 4: bit(6), 6: bit(7), 14: bit(8), 13: bit(9), 15: bit(10), 1: bit(12), 2: bit(13), 3: bit(14) };
  }
};

/* ---------- 7487 · verdadero/complemento, cero/uno ----------
   C (pata 1) elige entre la entrada y su negada; B (pata 6) anula y
   saca todo a 1 o todo a 0 según C. Las patas 12 y 13 no se usan.
   El descompilado traía los números de pata hechos un lío (A3 en la 7,
   que es GND); el orden de `portNames` sí es coherente y es el que se
   usa: los diez nombres van a las patas 1..11 saltando la 7. */
const TC_7487 = {
  pins: 14, vcc: 14, gnd: 7,
  pinNames: names({
    1: 'C', 2: 'A1', 3: 'Y1', 4: 'A2', 5: 'Y2', 6: 'B',
    8: 'Y3', 9: 'A3', 10: 'Y4', 11: 'A4'
  }, 14, 14, 7),
  units: [],
  eval(v) {
    const c = b(v, 1);
    const anula = b(v, 6);
    const y = (p) => {
      if (anula) return c ? 0 : 1;
      return c ? b(v, p) : (b(v, p) ? 0 : 1);
    };
    return { 3: y(2), 5: y(4), 8: y(9), 10: y(11) };
  }
};

/* ---------- 7476 · doble JK con preajuste y borrado ----------
   Ojo: Logisim lo dibuja como DIP-16 con las patas repartidas de otra
   manera que el 7476A que ya traía el catálogo (que viene del 097).
   El integrado de verdad es DIP-14, así que ninguno de los dos es el
   datasheet; aquí manda Logisim, que es lo que se está clonando, y por
   eso van los dos por separado en vez de con una definición prestada:
   el 7476A conserva el pinout del 097 y el 7476 el de Logisim. */
const FF_7476 = {
  pins: 16, vcc: 16, gnd: 8,
  pinNames: names({
    1: 'CLK1', 2: 'nPRE1', 3: 'nCLR1', 4: 'J1', 5: 'CLK2', 6: 'nPRE2',
    7: 'nCLR2', 9: 'J2', 10: 'nQ2', 11: 'Q2', 12: 'K2', 13: 'nQ1',
    14: 'Q1', 15: 'K1'
  }, 16, 16, 8),
  units: [],
  init: () => ({ q1: 0, q2: 0 }),
  update(v, s, ctx) {
    const ff = (key, clk, pre, clr, j, k) => {
      if (b(v, pre) === 0 && b(v, clr) === 0) { s[key] = 1; return; }
      if (b(v, clr) === 0) { s[key] = 0; return; }
      if (b(v, pre) === 0) { s[key] = 1; return; }
      if (ctx.prev[clk] === 1 && b(v, clk) === 0) {
        const jj = b(v, j), kk = b(v, k);
        if (jj && kk) s[key] = s[key] ? 0 : 1;
        else if (jj) s[key] = 1;
        else if (kk) s[key] = 0;
      }
    };
    ff('q1', 1, 2, 3, 4, 15);
    ff('q2', 5, 6, 7, 9, 12);
  },
  outputs(v, s) {
    return { 14: s.q1, 13: s.q1 ? 0 : 1, 11: s.q2, 10: s.q2 ? 0 : 1 };
  }
};

/* ---------- 74123 · monoestable doble redisparable ----------
   El último que faltaba, y el único que no se podía copiar de un
   datasheet sin decidir antes qué es un «tick» aquí.

   El modelo es el de Logisim, literal (`Ttl74123.java`): el ancho del
   pulso sale de la fórmula del datasheet a 5 V, `tW = 0,45 · R · C`
   (R en kΩ, C en pF, tW en nanosegundos), y se cuenta en ticks del
   simulador: `max(1, round(tW · f))`. Logisim tampoco tiene modelo RC
   analógico —lo dice su propio comentario—, así que esto no es una
   aproximación nuestra: es la misma cuenta. Un tick aquí es un «Paso»
   (un asentamiento), y con los valores por defecto de Logisim
   (10 kΩ, 100 nF) el pulso dura 450 µs, que a cualquier frecuencia de
   paso razonable es UN tick, igual que allí.

   Disparo, tabla del datasheet: flanco de bajada en A con B a 0, o de
   subida en B con A a 1, o subida de RD con A a 0 y B a 1. RD a 0
   cancela el pulso. Es redisparable: un disparo nuevo reinicia la
   cuenta.

   Patas: las de Logisim, que no son las del datasheet — allí la 4 es
   1Q̄ y la 13 es 1Q, y las patas 6, 7, 14 y 15 no se usan. */
const RC_DEFECTO = { r1: 10, c1: 100000, r2: 10, c2: 100000 };

/* Ancho del pulso en ticks. Se exporta porque la prueba y el panel lo
   necesitan y no puede haber dos fórmulas.

   Es literalmente `Ttl74123.widthTicks` del descompilado: factor
   4,5·10⁻¹⁰ s (o sea t = 0,45·R·C con R en ohmios y C en faradios),
   mínimo un tick y tope en `Integer.MAX_VALUE`, que es el mismo tope que
   pone Logisim. Con los valores por defecto (10 kΩ y 100 nF) sale un tick
   a cualquier frecuencia razonable: los defectos de Logisim tampoco dan
   para más, y el panel lo dice en vez de disimularlo. */
export function widthTicks(rextKOhm, cextPf, tickHz) {
  const f = Number(tickHz);
  if (!(f > 0)) return 1;
  const t = Math.round(4.5e-10 * (Number(rextKOhm) || 0) * (Number(cextPf) || 0) * f);
  if (!(t >= 1)) return 1;
  return Math.min(t, 2147483647);
}

const MONO_74123 = {
  pins: 16, vcc: 16, gnd: 8,
  /* Los nombres van a las patas de Logisim: 1A, 1B, 1RD, 1Q̄, 2Q y
     luego 2A, 2B, 2RD, 2Q̄, 1Q. La `n` de `1nQ` es la barra de negado
     (la misma convención que `nOE`), y es lo que pinta la burbuja. */
  pinNames: names({
    1: '1A', 2: '1B', 3: '1RD', 4: '1nQ', 5: '2Q',
    9: '2A', 10: '2B', 11: '2RD', 12: '2nQ', 13: '1Q'
  }, 16, 16, 8),
  units: [],
  /* `rc` lo lee el panel lateral para ofrecer los cuatro valores; si no
     se ha tocado, valen los de Logisim. */
  rc: true,
  init: () => ({
    h: [{ on: 0, start: 0, w: 1 }, { on: 0, start: 0, w: 1 }],
    rc: { ...RC_DEFECTO }
  }),
  update(v, s, ctx) {
    if (!s.h) { s.h = [{ on: 0, start: 0, w: 1 }, { on: 0, start: 0, w: 1 }]; }
    const rc = s.rc || RC_DEFECTO;
    const tick = Number(ctx && ctx.tick) || 0;
    const hz = Number(ctx && ctx.tickHz) || 1;
    const prev = (ctx && ctx.prev) || {};
    const mitades = [
      { a: 1, b: 2, rd: 3, r: 'r1', c: 'c1' },
      { a: 9, b: 10, rd: 11, r: 'r2', c: 'c2' }
    ];
    mitades.forEach((p, i) => {
      const st = s.h[i];
      const A = b(v, p.a), B = b(v, p.b), RD = b(v, p.rd);
      /* Sin valor anterior (primer asentamiento) no hay flanco: se toma
         el de ahora, o el circuito dispararía solo al arrancar. */
      const pA = prev[p.a] === undefined ? A : prev[p.a];
      const pB = prev[p.b] === undefined ? B : prev[p.b];
      const pRD = prev[p.rd] === undefined ? RD : prev[p.rd];

      /* 1 · el pulso que ya corría se apaga al cumplirse su ancho. */
      if (st.on && tick - st.start >= st.w) st.on = 0;
      /* 2 · RD a 0 lo cancela. */
      if (!RD) { st.on = 0; return; }

      const subeB = pB === 0 && B === 1 && A === 0;
      const bajaA = pA === 1 && A === 0 && B === 1;
      const subeRD = pRD === 0 && RD === 1 && A === 0 && B === 1;
      if (subeB || bajaA || subeRD) {
        st.on = 1;
        st.start = tick;
        st.w = widthTicks(rc[p.r], rc[p.c], hz);
      }
    });
  },
  outputs(v, s) {
    const h = (s && s.h) || [{ on: 0 }, { on: 0 }];
    const q1 = h[0].on ? 1 : 0;
    const q2 = h[1].on ? 1 : 0;
    return { 13: q1, 4: q1 ? 0 : 1, 5: q2, 12: q2 ? 0 : 1 };
  }
};

export const LOGISIM2_CHIPS = {
  '7443': { name: '74LS43', title: 'Decodificador exceso-3 a decimal (activo a 0)', ...EXCESS3 },
  '7444': { name: '74LS44', title: 'Decodificador exceso-3 Gray a decimal (activo a 0)', ...EXCESS3_GRAY },
  '7458': { name: '74LS58', title: 'Doble AND-OR (3+3 y 2+2)', ...AO_7458 },
  '7464': { name: '74LS64', title: 'AND-OR-Invert de 4-2-3-2', ...AOI_7464 },
  '7487': { name: '74LS87', title: 'Verdadero/complemento, cero/uno de 4 bits', ...TC_7487 },
  '7476': { name: '74LS76', title: 'Doble JK con preajuste y borrado (pinout de Logisim)', ...FF_7476 },
  '74173': { name: '74LS173', title: 'Registro D de 4 bits con salida de 3 estados', ...REG_74173 },
  '74182': { name: '74LS182', title: 'Generador de acarreo anticipado', ...CLA_74182 },
  '74299': { name: '74LS299', title: 'Registro universal de 8 bits', ...SR_74299 },
  '74381': { name: '74LS381', title: 'ALU de 4 bits', ...ALU_74381 },
  '744060': { name: '74LS4060', title: 'Contador de rizado de 14 etapas', ...RIP_744060 },
  '74670': { name: '74LS670', title: 'Fichero de registros de 4 × 4', ...RF_74670 },
  '74123': { name: '74LS123', title: 'Monoestable doble redisparable (RC en ticks)', ...MONO_74123 }
};
