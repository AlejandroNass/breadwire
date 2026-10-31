/* ============================================================
   Revisión del diseño (ERC) · plan 03 §R1
   ============================================================
   Un comprobador de reglas eléctricas SIN IA: mira el netlist (o el
   montaje digital) y dice qué está mal, qué es dudoso y qué conviene
   saber, con las piezas implicadas para poder ir a ellas.

   Módulo puro: nada de DOM ni de `window`. Lo usan el panel de
   revisión (`panel.js`), la hoja del proyecto (`guide.js`) y, más
   adelante, el chatbot del plan 04, que tiene que verificar lo que
   propone antes de enseñarlo.

   Cada aviso:
     { level: 'error' | 'warning' | 'info', code, refs: ['D1', 'R1'],
       net?: 'N3', msg: 'clave de traducción', vars: { … }, fix?: {…} }
   `msg` es la frase española con huecos `{x}` (la clave del
   diccionario de `js/design/i18n.js`); quien pinta hace `T(msg, vars)`.

   Las reglas, cada una con prueba positiva y negativa en
   `tests/design-erc.test.js`:
     SHORT          + y − de la alimentación en la misma red      error
     LED_NO_R       LED entre + y − sin nada que limite           error
     LED_REVERSE    LED al revés (ánodo hacia el −)               aviso
     CAP_POLARITY   electrolítico al revés                         error
     IC_NO_POWER    integrado sin VCC o sin GND                    error
     REG_NO_CAPS    7805 sin condensador en la entrada o salida    aviso
     BJT_BASE_NO_R  base del transistor directa a la fuente        aviso
     FLOATING_PIN   pata sin conectar (o sola en su red)           aviso
     OPAMP_HALF     mitad del LM358 sin usar y al aire             info
     NO_SOURCE      no hay ninguna fuente                          info
     I_OVER         pasa más corriente de la que aguanta (con lo    error/aviso
                    que ha MEDIDO el Simulador; sin medidas no
                    existe)
     P_OVER         disipa más de lo que aguanta (ídem)             error/aviso
     D_CONFLICT     dos salidas sobre la misma red                  error
     D_OUTPUT_RAIL  una salida clavada a VCC o a GND                error
     D_INPUT_FLOAT  entrada al aire en una puerta que se usa        aviso
     D_SPARE_GATES  puertas sin usar con las entradas al aire       info
     D_FANOUT       una salida con más de 10 entradas               aviso

   Hoy tienen caso bueno y caso malo **once**: NO_SOURCE, SHORT, LED_NO_R,
   LED_REVERSE, CAP_POLARITY, FLOATING_PIN, IC_NO_POWER, REG_NO_CAPS,
   D_CONFLICT, D_INPUT_FLOAT y D_OUTPUT_RAIL. Faltan cuatro —BJT_BASE_NO_R,
   OPAMP_HALF, D_FANOUT y D_SPARE_GATES— y están nombradas en la salida de la
   prueba, no escondidas. La frase «cada una con prueba» fue durante meses una
   promesa sin archivo detrás; ahora dice lo que hay.
   ============================================================ */

import { checkLimits } from '../parts/catalog.js';

/* ---------- papel de cada pata ---------- */
/* Patas que ALIMENTAN (+) o son la referencia (−) del circuito. Un
   regulador entrega su salida: para lo que cuelga de él, OUT es el +. */
const POWER_POS = {
  battery: ['+'], vsource: ['+'], vsource_ac: ['+'],
  regulator: ['OUT'],
  mcu: ['5V', '3V3', 'VIN', 'ICSP-VCC']
};
const POWER_NEG = {
  battery: ['-'], vsource: ['-'], vsource_ac: ['-'],
  regulator: ['GND'],
  mcu: ['GND', 'GND1', 'GND2', 'ICSP-GND']
};

/* Patas de alimentación de cada integrado: qué tiene que llegar a + y
   qué a −. En el op-amp genérico VCC− puede ser una alimentación
   negativa: basta con que llegue a la referencia o a una fuente. */
const IC_SUPPLY = {
  lm358: { pos: ['VCC'], neg: ['GND'] },
  lm311: { pos: ['VCC+'], neg: ['GND', 'VCC-'] },
  opamp: { pos: ['VCC+'], neg: ['VCC-'] },
  acs712: { pos: ['VCC'], neg: ['GND'] },
  display: { pos: ['VDD'], neg: ['VSS'] }
};

/* Patas que se pueden dejar al aire sin que sea un fallo. */
const OPTIONAL_PINS = {
  lm311: ['BAL', 'STRB'],
  lm358: ['IN2+', 'IN2-', 'OUT2'],
  display: ['A', 'K', 'D4', 'D5', 'D6', 'D7', 'V0'],
  potentiometer: ['W'],
  pushbutton: ['1a', '1b', '2a', '2b'],
  transformer: [],
  acs712: ['OUT']
};
/* El Arduino trae decenas de patas: casi todas sin usar, y es normal. */
const ALL_OPTIONAL = new Set(['mcu']);

/* Piezas que conducen y LIMITAN la corriente: con una en el camino, el
   LED está protegido. */
const LIMITING = new Set(['resistor', 'potentiometer', 'thermistor', 'ldr', 'buzzer', 'motor']);
/* Piezas que conducen y NO limitan (o limitan tan poco que no cuentan). */
const PASS = {
  switch: [['1', '2']],
  pushbutton: [['1a', '2a'], ['1b', '2b'], ['1a', '1b'], ['2a', '2b']],
  fuse: [['1', '2']],
  inductor: [['1', '2']],
  diode: [['A', 'K']],
  zener: [['A', 'K']],
  led: [['A', 'K']],
  acs712: [['IP+', 'IP-']]
};

const SOURCE_TYPES = new Set(['battery', 'vsource', 'isource', 'vsource_ac', 'isource_ac']);
const TRANS = new Set(['npn', 'pnp', 'transistor']);

/* Orden natural: R2 antes que R10. */
export function refOrder(a, b) {
  const re = /^([A-Za-z]+)(\d+)$/;
  const ma = re.exec(String(a)), mb = re.exec(String(b));
  if (ma && mb && ma[1] === mb[1]) return Number(ma[2]) - Number(mb[2]);
  return String(a).localeCompare(String(b));
}

/* ---------- lectura del netlist ---------- */
function index(netlist) {
  const comps = (netlist && Array.isArray(netlist.components)) ? netlist.components : [];
  const nets = (netlist && netlist.nets) || {};
  const byRef = new Map(comps.map(c => [c.ref, c]));
  const netOf = (ref, pin) => {
    const c = byRef.get(ref);
    const n = c && c.pins ? c.pins[pin] : null;
    return n || null;
  };
  const members = id => (nets[id] || []).map(s => {
    const i = String(s).lastIndexOf('.');
    return { ref: String(s).slice(0, i), pin: String(s).slice(i + 1) };
  });
  const posNets = new Set(), negNets = new Set();
  for (const c of comps) {
    for (const p of POWER_POS[c.type] || []) { const n = netOf(c.ref, p); if (n) posNets.add(n); }
    for (const p of POWER_NEG[c.type] || []) { const n = netOf(c.ref, p); if (n) negNets.add(n); }
  }
  /* Las salidas digitales del Arduino también encienden un LED. */
  const mcuOut = new Set();
  for (const c of comps) {
    if (c.type !== 'mcu' || !c.pins) continue;
    for (const [p, n] of Object.entries(c.pins)) if (n && /^(D\d+|A\d)$/.test(p)) mcuOut.add(n);
  }
  return { comps, nets, byRef, netOf, members, posNets, negNets, mcuOut };
}

/* Redes alcanzables desde `start` pasando SOLO por piezas que no limitan.
   `skip` = la pieza que se está mirando (no cuenta como camino). */
function passReach(ix, start, skip) {
  const seen = new Set([start]);
  const q = [start];
  while (q.length) {
    const cur = q.pop();
    for (const c of ix.comps) {
      if (c.ref === skip) continue;
      const pairs = PASS[c.type];
      if (!pairs) continue;
      for (const [a, b] of pairs) {
        const na = ix.netOf(c.ref, a), nb = ix.netOf(c.ref, b);
        if (!na || !nb) continue;
        if (na === cur && !seen.has(nb)) { seen.add(nb); q.push(nb); }
        if (nb === cur && !seen.has(na)) { seen.add(na); q.push(na); }
      }
    }
  }
  return seen;
}

/* Redes alcanzables pasando por CUALQUIER pieza de dos patas que conduzca
   (las que limitan incluidas). Sirve para saber hacia dónde mira un LED. */
function anyReach(ix, start, skip) {
  const seen = new Set([start]);
  const q = [start];
  const two = c => {
    if (PASS[c.type]) return PASS[c.type];
    if (LIMITING.has(c.type)) return c.type === 'potentiometer' ? [['A', 'B'], ['A', 'W'], ['W', 'B']] : [['1', '2'], ['+', '-']];
    return null;
  };
  while (q.length) {
    const cur = q.pop();
    for (const c of ix.comps) {
      if (c.ref === skip) continue;
      const pairs = two(c);
      if (!pairs) continue;
      for (const [a, b] of pairs) {
        const na = ix.netOf(c.ref, a), nb = ix.netOf(c.ref, b);
        if (!na || !nb) continue;
        if (na === cur && !seen.has(nb)) { seen.add(nb); q.push(nb); }
        if (nb === cur && !seen.has(na)) { seen.add(na); q.push(na); }
      }
    }
  }
  return seen;
}

const hasAny = (set, list) => { for (const x of list) if (set.has(x)) return true; return false; };

/* ------------------------------------------------------------
   checkAnalog(netlist) → avisos
   ------------------------------------------------------------ */
/* ---------- catálogo de piezas (plan 03 · S3) ----------
   `checkAnalog` es síncrono y lo llaman cuatro sitios; el catálogo llega por
   `fetch`, así que se guarda aquí cuando está y el ERC lo usa si lo hay. Sin
   catálogo, el ERC funciona igual: sólo se pierde la comprobación de tensión
   de alimentación. */
let CATALOGO = [];
export function setCatalog(items) {
  CATALOGO = Array.isArray(items) ? items : [];
  return CATALOGO.length;
}

export function checkAnalog(netlist, opts = {}) {
  const ix = index(netlist);  const out = [];
  const push = (level, code, refs, msg, vars = {}, extra = {}) =>
    out.push({ level, code, refs: [...refs].sort(refOrder), msg, vars, ...extra });

  if (!ix.comps.length) return out;

  /* NO_SOURCE */
  const sources = ix.comps.filter(c => SOURCE_TYPES.has(c.type) || c.type === 'mcu');
  if (!sources.length) {
    push('info', 'NO_SOURCE', [], 'No hay ninguna fuente: el circuito no tiene de dónde sacar energía.');
  }

  /* SHORT: una red que es a la vez + y − de la alimentación. */
  for (const n of ix.posNets) {
    if (!ix.negNets.has(n)) continue;
    const refs = new Set(ix.members(n).filter(m => {
      const c = ix.byRef.get(m.ref);
      return c && ((POWER_POS[c.type] || []).includes(m.pin) || (POWER_NEG[c.type] || []).includes(m.pin));
    }).map(m => m.ref));
    push('error', 'SHORT', refs, 'Cortocircuito: el + y el − de la alimentación están unidos en la red {net}.', { net: n }, { net: n });
  }
  for (const c of ix.comps) {
    if (!SOURCE_TYPES.has(c.type)) continue;
    const p = ix.netOf(c.ref, '+'), m = ix.netOf(c.ref, '-');
    if (p && p === m && !ix.negNets.has(p)) {
      push('error', 'SHORT', [c.ref], 'Cortocircuito: el + y el − de {ref} están en la misma red.', { ref: c.ref }, { net: p });
    }
  }

  /* LED_NO_R y LED_REVERSE */
  for (const d of ix.comps.filter(c => c.type === 'led')) {
    const a = ix.netOf(d.ref, 'A'), k = ix.netOf(d.ref, 'K');
    if (!a || !k || a === k) continue;
    const fromA = passReach(ix, a, d.ref);
    const fromK = passReach(ix, k, d.ref);
    const aPos = hasAny(fromA, ix.posNets), kNeg = hasAny(fromK, ix.negNets);
    const aMcu = hasAny(fromA, ix.mcuOut);
    if (aPos && kNeg) {
      push('error', 'LED_NO_R', [d.ref], '{ref} va directo a la fuente, sin resistencia: se quema. Pon una de 220–330 Ω en serie.',
        { ref: d.ref }, { fix: { kind: 'series-resistor', ref: d.ref, ohms: 330 } });
      continue;
    }
    if (aMcu && kNeg) {
      push('warning', 'LED_NO_R', [d.ref], '{ref} cuelga de una pata del Arduino sin resistencia: la pata entrega hasta 40 mA y el LED se fuerza. Pon 220 Ω en serie.',
        { ref: d.ref }, { fix: { kind: 'series-resistor', ref: d.ref, ohms: 220 } });
      continue;
    }
    const allA = anyReach(ix, a, d.ref), allK = anyReach(ix, k, d.ref);
    if (hasAny(allA, ix.negNets) && hasAny(allK, ix.posNets) && !hasAny(allA, ix.posNets)) {
      push('warning', 'LED_REVERSE', [d.ref], '{ref} está al revés: el ánodo mira al − y no encenderá.', { ref: d.ref });
    }
  }

  /* CAP_POLARITY */
  for (const c of ix.comps.filter(x => x.type === 'capacitor_el')) {
    const p = ix.netOf(c.ref, '+'), m = ix.netOf(c.ref, '-');
    if (p && m && ix.negNets.has(p) && ix.posNets.has(m)) {
      push('error', 'CAP_POLARITY', [c.ref], '{ref} está al revés: su + va al − de la alimentación. Un electrolítico al revés se calienta y puede reventar.', { ref: c.ref });
    }
  }

  /* IC_NO_POWER */
  for (const c of ix.comps) {
    const sup = IC_SUPPLY[c.type];
    if (!sup) continue;
    const pos = sup.pos.map(p => ix.netOf(c.ref, p)).filter(Boolean);
    const neg = sup.neg.map(p => ix.netOf(c.ref, p)).filter(Boolean);
    const posOk = pos.some(n => ix.posNets.has(n));
    /* La pata negativa vale si va a la referencia o a otra fuente
       (alimentación simétrica con dos pilas). */
    const negOk = neg.some(n => ix.negNets.has(n) || ix.posNets.has(n));
    if (!posOk) push('error', 'IC_NO_POWER', [c.ref], '{ref} no recibe alimentación: su pata {pin} no llega al + de ninguna fuente.', { ref: c.ref, pin: sup.pos[0] });
    if (!negOk) push('error', 'IC_NO_POWER', [c.ref], '{ref} no tiene referencia: su pata {pin} no llega al − (GND).', { ref: c.ref, pin: sup.neg[0] });
  }

  /* REG_NO_CAPS */
  for (const r of ix.comps.filter(x => x.type === 'regulator')) {
    const nin = ix.netOf(r.ref, 'IN'), ngnd = ix.netOf(r.ref, 'GND'), nout = ix.netOf(r.ref, 'OUT');
    if (!ngnd) continue;
    const capBetween = (x, y) => ix.comps.some(c => {
      if (c.type !== 'capacitor' && c.type !== 'capacitor_el') return false;
      const ps = Object.values(c.pins || {});
      return ps.includes(x) && ps.includes(y);
    });
    const missing = [];
    if (nin && !capBetween(nin, ngnd)) missing.push('IN');
    if (nout && !capBetween(nout, ngnd)) missing.push('OUT');
    /* El datasheet pide los 0,33 µF de entrada cuando el regulador está
       lejos del filtro de la fuente. Con una pila pegada a la entrada no
       hay cable largo que filtrar: falta solo ese, es una nota. */
    const inFromBattery = !!nin && ix.members(nin).some(m => {
      const c = ix.byRef.get(m.ref);
      return c && c.type === 'battery' && m.pin === '+';
    });
    if (missing.length === 1 && missing[0] === 'IN' && inFromBattery) {
      push('info', 'REG_NO_CAPS', [r.ref], '{ref} no lleva condensador de entrada. Con la pila al lado basta, pero si la alimentación llega por un cable largo pon 0,33 µF de IN a GND.',
        { ref: r.ref }, { fix: { kind: 'decoupling', ref: r.ref, pins: missing } });
    } else if (missing.length) {
      push('warning', 'REG_NO_CAPS', [r.ref], '{ref} sin condensador en {pins}: el 7805 puede oscilar. Pon 0,33 µF en la entrada y 0,1 µF en la salida, a GND.',
        { ref: r.ref, pins: missing.join(' y ') }, { fix: { kind: 'decoupling', ref: r.ref, pins: missing } });
    }
  }

  /* BJT_BASE_NO_R */
  for (const q of ix.comps.filter(x => TRANS.has(x.type))) {
    const b = ix.netOf(q.ref, 'B');
    if (!b) continue;
    if (ix.posNets.has(b) || ix.mcuOut.has(b)) {
      const viaMcu = !ix.posNets.has(b);
      push('warning', 'BJT_BASE_NO_R', [q.ref], viaMcu
        ? 'La base de {ref} va directa a una pata del Arduino: sin resistencia de base la pata se sobrecarga. Pon 1 kΩ.'
        : 'La base de {ref} va directa a la alimentación: sin resistencia de base el transistor se quema. Pon 1–10 kΩ.', { ref: q.ref });
    }
  }

  /* FLOATING_PIN: por pieza, todas sus patas sueltas juntas. */
  for (const c of ix.comps) {
    if (ALL_OPTIONAL.has(c.type) || !c.pins) continue;
    const optional = new Set(OPTIONAL_PINS[c.type] || []);
    const loose = [];
    for (const [p, n] of Object.entries(c.pins)) {
      if (optional.has(p)) continue;
      const alone = !n || (ix.nets[n] || []).length < 2;
      if (alone) loose.push(p);
    }
    /* El pulsador: cada lado tiene dos patas unidas por dentro; basta con
       que se use una de cada lado. */
    if (c.type === 'pushbutton') {
      const used = side => ['a', 'b'].some(s => {
        const n = c.pins[side + s];
        return n && (ix.nets[n] || []).length >= 2;
      });
      if (!used('1')) loose.push('1');
      if (!used('2')) loose.push('2');
    }
    if (loose.length) {
      push('warning', 'FLOATING_PIN', [c.ref], loose.length === 1
        ? '{ref}: la pata {pins} no está conectada.'
        : '{ref}: las patas {pins} no están conectadas.', { ref: c.ref, pins: loose.join(', ') });
    }
  }

  /* OPAMP_HALF */
  for (const c of ix.comps.filter(x => x.type === 'lm358')) {
    const half = ['IN2+', 'IN2-', 'OUT2'];
    const loose = half.filter(p => !c.pins || !c.pins[p] || (ix.nets[c.pins[p]] || []).length < 2);
    if (loose.length === half.length) {
      push('info', 'OPAMP_HALF', [c.ref], 'La segunda mitad de {ref} está al aire. Lo correcto es montarla como seguidor (OUT2 a IN2−) con IN2+ a GND, para que no oscile.', { ref: c.ref });
    }
  }

  /* V_SUPPLY: pieza que no aguanta la tensión de la fuente (plan 03 · S3).
     El ERC no resuelve el circuito, así que no puede mirar corrientes; lo
     que sí sabe es la tensión de las fuentes y lo que aguanta cada pieza
     según su hoja de datos (`js/parts/catalog.json`). El caso típico: un
     74HC alimentado con 9 V, que aguanta 6. */
  if (CATALOGO.length) {
    const vs = ix.comps.reduce((m, c) => {
      if (!SOURCE_TYPES.has(c.type)) return m;
      return Math.max(m, Number(c.value) || 0);
    }, 0);
    if (vs > 0) {
      for (const c of ix.comps) {
        const id = String(c.type || '').toLowerCase();
        const p = CATALOGO.find(x => x && x.vccmax && String(x.id).toLowerCase() === id);
        if (p && vs > p.vccmax) {
          push('error', 'V_SUPPLY', [c.ref],
            '{ref}: la fuente da {v} V y {name} aguanta {max} V como mucho.',
            { ref: c.ref, v: vs, name: p.name, max: p.vccmax });
        }
      }
    }
  }

  /* I_OVER y P_OVER: lo que ha MEDIDO el solver (PLAN 2.3).
     Sin `measured` estas dos reglas no existen y el ERC hace exactamente lo
     de siempre: no resuelve el circuito, así que no puede saber qué corriente
     pasa por una pieza. Con `measured` —`Map(ref → { i, v, p })`, que arma
     `measuredOf()` en `js/sim/limits.js`— se compara con la ficha usando el
     **mismo juicio que el Simulador** (`checkLimits`), para que la revisión y
     el panel de la pieza no digan cosas distintas. */
  const measured = opts.measured || null;
  if (measured && CATALOGO.length) {
    const leer = ref => (typeof measured.get === 'function' ? measured.get(ref) : measured[ref]) || null;
    const num = (v, dec) => Number(Number(v).toFixed(dec));
    for (const c of ix.comps) {
      const m = leer(c.ref);
      if (!m) continue;
      const part = CATALOGO.find(x => x && x.type === c.type);
      if (!part) continue;
      for (const a of checkLimits(part, { i: m.i, v: m.v, p: m.p })) {
        if (a.code === 'I_ABS' || a.code === 'I_MAX' || a.code === 'IC_MAX') {
          const error = a.level === 'error';
          push(error ? 'error' : 'warning', 'I_OVER', [c.ref],
            error
              ? '{ref}: por {name} pasan {i} A, más del máximo absoluto ({max} A). Se quema.'
              : '{ref}: por {name} pasan {i} A, más de los {max} A recomendados. Se calienta.',
            { ref: c.ref, name: part.name, i: num(m.i, 3), max: a.vars.max });
        } else if (a.code === 'P_MAX' || a.code === 'P_HALF') {
          const error = a.code === 'P_MAX';
          push(error ? 'error' : 'warning', 'P_OVER', [c.ref],
            error
              ? '{ref}: {name} disipa {p} W, más de los {max} W que aguanta. Se va a quemar: pon otra pieza o un disipador.'
              : '{ref}: {name} disipa {p} W, más de la mitad de los {max} W que aguanta. Se calentará: deja margen.',
            { ref: c.ref, name: part.name, p: num(m.p, 2), max: a.vars.max });
        }
      }
    }
  }

  return sortIssues(out);
}

/* ------------------------------------------------------------
   checkDigital(lab, helpers) → avisos
   ------------------------------------------------------------
   `helpers` trae lo que este módulo no importa para seguir siendo
   puro y ligero: `{ buildNets, settle, chipMeta, chipDef, libPins, netLoad }`
   (los del laboratorio digital). Así las pruebas pasan sus funciones
   reales y el panel, las mismas. */
export const FANOUT_MAX = 10;

export function checkDigital(lab, h) {
  const out = [];
  if (!lab || !Array.isArray(lab.comps) || !lab.comps.length || !h) return out;
  const push = (level, code, refs, msg, vars = {}, extra = {}) =>
    out.push({ level, code, refs: [...refs].sort(refOrder), msg, vars, ...extra });

  const { nets, netOf } = h.buildNets(lab);
  const byId = new Map(lab.comps.map(c => [c.id, c]));
  const DRIVER_KINDS = new Set(['switch', 'button', 'clock', 'vcc', 'gnd', 'mcu']);

  const dirOf = (comp, pin) => {
    if (comp.kind === 'chip') {
      const meta = h.chipMeta ? h.chipMeta(comp.type) : null;
      return meta && meta.dirs ? meta.dirs[pin] || null : null;
    }
    if (comp.kind === 'module' && h.libPins) {
      try { const ps = h.libPins(comp) || []; return ps[pin - 1] ? ps[pin - 1].dir : null; } catch (_) { return null; }
    }
    if (DRIVER_KINDS.has(comp.kind)) return 'out';
    if (comp.kind === 'led' || comp.kind === 'display') return 'in';
    return null;
  };
  const isDriver = m => {
    const c = byId.get(m.comp);
    return !!c && (DRIVER_KINDS.has(c.kind) || dirOf(c, m.pin) === 'out');
  };

  /* D_CONFLICT: el motor ya los encuentra al resolver. */
  let res = null;
  try { res = h.settle(lab); } catch (_) { res = null; }
  const errors = (res && res.errors) || lab.errors || [];
  for (const e of errors) {
    if (e.kind !== 'conflict') continue;
    const refs = new Set((e.pins || []).map(p => String(p).split(':')[0]).filter(r => byId.has(r)));
    push('error', 'D_CONFLICT', refs, 'Dos salidas mandan sobre la misma red ({net}): se pelean y el valor no es fiable.', { net: e.net }, { net: e.net });
  }

  for (const c of lab.comps) {
    if (c.kind !== 'chip') continue;
    const meta = h.chipMeta ? h.chipMeta(c.type) : null;
    const def = h.chipDef ? h.chipDef(c.type) : null;
    if (!meta || !meta.dirs) continue;
    const n = meta.pins || (def && def.pins) || 0;
    const floating = [];
    const shorted = [];
    for (let p = 1; p <= n; p++) {
      if (def && (p === def.vcc || p === def.gnd)) continue;
      const d = meta.dirs[p];
      const net = netOf(c.id, p);
      if (d === 'out' && (net === 'VCC' || net === 'GND')) shorted.push(p);
      if (d !== 'in') continue;
      if (def && def.pullDown && def.pullDown.indexOf(p) !== -1) continue;
      if (net === 'VCC' || net === 'GND') continue;
      const list = net ? nets.get(net) || [] : [];
      if (!list.some(m => !(m.comp === c.id && m.pin === p) && isDriver(m))) floating.push(p);
    }
    /* Una puerta SIN USAR (su salida no va a ninguna parte) con las
       entradas al aire es lo normal en un montaje a medias: nota. Una
       puerta en uso con una entrada al aire es un fallo: aviso. */
    const units = meta.def && Array.isArray(meta.def.units) ? meta.def.units : [];
    const used = u => {
      const outs = [].concat(u.out == null ? [] : u.out).concat(u.outs || []);
      return outs.some(o => (nets.get(netOf(c.id, o)) || []).length > 1);
    };
    const spare = new Set();
    for (const u of units) if (!used(u)) for (const p of u.ins || []) spare.add(p);
    const live = floating.filter(p => !spare.has(p));
    const idle = floating.filter(p => spare.has(p));
    if (live.length) {
      push('warning', 'D_INPUT_FLOAT', [c.id], live.length === 1
        ? '{ref}: la entrada {pins} está al aire. En TTL se lee como 1, pero cualquier ruido la cambia: llévala a VCC o a GND.'
        : '{ref}: las entradas {pins} están al aire. En TTL se leen como 1, pero cualquier ruido las cambia: llévalas a VCC o a GND.',
        { ref: c.id, pins: live.join(', ') });
    }
    if (idle.length) {
      push('info', 'D_SPARE_GATES', [c.id], '{ref}: las puertas sin usar tienen las entradas al aire (patas {pins}). Funciona, pero lo correcto es llevarlas a GND para que no consuman ni metan ruido.',
        { ref: c.id, pins: idle.join(', ') });
    }
    if (shorted.length) {
      push('error', 'D_OUTPUT_RAIL', [c.id], '{ref}: la salida {pins} está unida a VCC o a GND. Cuando la salida cambie, será un cortocircuito.',
        { ref: c.id, pins: shorted.join(', ') });
    }
  }

  /* D_FANOUT: con la misma cuenta que el modo «Corriente» del 3D. */
  if (h.netLoad) {
    let load = null;
    try { load = h.netLoad({ ...lab, netOf }, res && res.values); } catch (_) { load = null; }
    if (load) {
      for (const [net, e] of load) {
        if (net === 'VCC' || net === 'GND') continue;
        if (e.ins > FANOUT_MAX && e.outs >= 1) {
          const refs = new Set((nets.get(net) || []).map(m => m.comp));
          push('warning', 'D_FANOUT', refs, 'La red {net} reparte una salida entre {n} entradas: una salida TTL solo aguanta 10. Usa un búfer (74LS244).',
            { net, n: e.ins }, { net });
        }
      }
    }
  }

  return sortIssues(out);
}

const RANK = { error: 0, warning: 1, info: 2 };
export function sortIssues(list) {
  return list.sort((a, b) => (RANK[a.level] - RANK[b.level]) ||
    refOrder(a.refs[0] || '', b.refs[0] || '') || a.code.localeCompare(b.code));
}

/* Recuento para la pastilla: { error, warning, info }. */
export function countIssues(list) {
  const n = { error: 0, warning: 0, info: 0 };
  for (const i of list || []) n[i.level] = (n[i.level] || 0) + 1;
  return n;
}
