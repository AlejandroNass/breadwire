/* ============================================================
   Laboratorio digital · patillaje de los datasheets
   ------------------------------------------------------------
   El catálogo se escribió con el patillaje simplificado que traen los
   simuladores (todo con VCC en la última pata y GND en la mitad,
   entradas en orden), y algunas piezas vienen de la biblioteca TTL de
   la biblioteca ampliada, que hace lo mismo con la alimentación. Contrastado
   el 24 oct 2026 con los vectores de prueba de chips REALES (base
   `logicic.xml` del proyecto minipro, la que usan los probadores TL866
   para comprobar un 74xx de verdad), resultó que en muchos integrados
   las patas no están donde las pone el fabricante.

   En una protoboard eso no es un detalle: un 74LS73 alimentado por las
   patas 14 y 7 no funciona, porque su VCC es la 4 y su GND la 11.

   Aquí NO se reescribe la lógica de nadie. Para cada integrado se da el
   patillaje del datasheet con los MISMOS nombres de pata del catálogo, y
   `onDatasheet()` envuelve la definición: el modelo sigue recibiendo las
   patas con su numeración de siempre, y fuera —el plano, el 2D, el 3D,
   la guía, el cableado— se ve la del fabricante.

   Cada entrada dice de dónde sale. La prueba `tests/datasheet.test.js`
   monta cada integrado en el motor del laboratorio y le pasa los
   vectores del chip real: patillaje y lógica, a la vez.
   ============================================================ */

/* Patillaje del datasheet: pata → nombre de pata del CATÁLOGO. Las patas
   libres se escriben 'NC' (aunque haya varias). `rename` cambia sólo el
   rótulo que se enseña (p. ej. las patas de la red RC del 74123). */
export const DATASHEET_PINS = {
  '7473': { src: 'TI SN74LS73A', pins: ['1CLK', '1CLR', '1K', 'VCC', '2CLK', '2CLR', '2J', '2Qb', '2Q', '2K', 'GND', '1Q', '1Qb', '1J'] },
  '7475': { src: 'TI SN74LS75', pins: ['1Qb', '1D', '2D', '3G', 'VCC', '3D', '4D', '4Qb', '4Q', '3Q', '3Qb', 'GND', '1G', '2Qb', '2Q', '1Q'] },
  '7476': { src: 'TI SN74LS76A', pins: ['CLK1', 'nPRE1', 'nCLR1', 'J1', 'VCC', 'CLK2', 'nPRE2', 'nCLR2', 'J2', 'nQ2', 'Q2', 'K2', 'GND', 'nQ1', 'Q1', 'K1'] },
  '7476A': { src: 'TI SN74LS76A', pins: ['1CLK', '1PRE', '1CLR', '1J', 'VCC', '2CLK', '2PRE', '2CLR', '2J', '2Qb', '2Q', '2K', 'GND', '1Qb', '1Q', '1K'] },
  '7483A': { src: 'TI SN74LS83A', pins: ['A4', 'S3', 'A3', 'B3', 'VCC', 'S2', 'B2', 'A2', 'S1', 'A1', 'B1', 'GND', 'C0', 'C4', 'S4', 'B4'] },
  '74107': { src: 'TI SN74LS107A', pins: ['1J', '1Qb', '1Q', '1K', '2Q', '2Qb', 'GND', '2J', '2CLK', '2CLR', '2K', '1CLK', '1CLR', 'VCC'] },
  '74112': { src: 'TI SN74LS112A', pins: ['1CLK', '1K', '1J', '1PRE', '1Q', '1Qb', '2Qb', 'GND', '2Q', '2PRE', '2J', '2K', '2CLK', '2CLR', '1CLR', 'VCC'] },
  '74147': { src: 'TI SN74LS147', pins: ['4', '5', '6', '7', '8', 'A2', 'A1', 'GND', 'A0', '9', '1', '2', '3', 'A3', 'NC', 'VCC'] },
  '74148': { src: 'TI SN74LS148', pins: ['4', '5', '6', '7', 'EI', 'A2', 'A1', 'GND', 'A0', '0', '1', '2', '3', 'GS', 'EO', 'VCC'] },
  '74153': { src: 'TI SN74LS153', pins: ['1G', 'B', '1C3', '1C2', '1C1', '1C0', '1Y', 'GND', '2Y', '2C0', '2C1', '2C2', '2C3', 'A', '2G', 'VCC'] },
  '74352': { src: 'TI SN74LS352 (patillaje del 74153)', pins: ['1G', 'B', '1C3', '1C2', '1C1', '1C0', '1Y', 'GND', '2Y', '2C0', '2C1', '2C2', '2C3', 'A', '2G', 'VCC'] },
  '74158': { src: 'TI SN74LS158 (patillaje del 74157)', pins: ['S', '1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3B', '3A', '4Y', '4B', '4A', 'E', 'VCC'] },
  '74165': { src: 'TI SN74LS165A', pins: ['SH/LD', 'CLK', 'E', 'F', 'G', 'H', 'QHb', 'GND', 'QH', 'SER', 'A', 'B', 'C', 'D', 'CLKINH', 'VCC'] },
  '74166': { src: 'TI SN74LS166A', pins: ['SER', 'A', 'B', 'C', 'D', 'CLKINH', 'CLK', 'GND', 'CLR', 'E', 'F', 'G', 'QH', 'H', 'SH/LD', 'VCC'] },
  '74175': { src: 'TI SN74LS175', pins: ['CLR', '1Q', '1Qb', '1D', '2D', '2Qb', '2Q', 'GND', 'CLK', '3Q', '3Qb', '3D', '4D', '4Qb', '4Q', 'VCC'] },
  '74194': { src: 'TI SN74LS194A', pins: ['CLR', 'SR', 'A', 'B', 'C', 'D', 'SL', 'GND', 'S0', 'S1', 'CLK', 'QD', 'QC', 'QB', 'QA', 'VCC'] },
  '74195': { src: 'TI SN74LS195A', pins: ['CLR', 'J', 'Kb', 'A', 'B', 'C', 'D', 'GND', 'SH/LD', 'CLK', 'QHb', 'QD', 'QC', 'QB', 'QA', 'VCC'] },
  '74290': { src: 'TI SN74LS290', pins: ['R91', 'NC', 'R92', 'QC', 'QB', 'NC', 'GND', 'QD', 'QA', 'CKA', 'CKB', 'R01', 'R02', 'VCC'] },
  '74293': { src: 'TI SN74LS293', pins: ['NC', 'NC', 'NC', 'QC', 'QB', 'NC', 'GND', 'QD', 'QA', 'CKA', 'CKB', 'R01', 'R02', 'VCC'] },
  '7487': { src: 'TI SN74H87 (B en la 8; 4 y 11 libres)', pins: ['C', 'A1', 'Y1', 'NC', 'A2', 'Y2', 'GND', 'B', 'Y3', 'A3', 'NC', 'Y4', 'A4', 'VCC'] },
  '74399': { src: 'TI SN74LS399 (CLK en la 9)', pins: ['S', '1Q', '1D0', '1D1', '2D1', '2D0', '2Q', 'GND', 'CLK', '3Q', '3D0', '3D1', '4D1', '4D0', '4Q', 'VCC'] },
  '74375': { src: 'TI SN74LS375 (Q̄ en la 2 y Q en la 3; vectores minipro)', pins: ['1D', '1Qb', '1Q', '1G', '2Q', '2Qb', '2D', 'GND', '3D', '3Qb', '3Q', '3G', '4Q', '4Qb', '4D', 'VCC'] },
  '74190': { src: 'TI SN74LS190', pins: ['B', 'QB', 'QA', 'CTEN', 'D/U', 'QC', 'QD', 'GND', 'D', 'C', 'LOAD', 'MAX/MIN', 'RCO', 'CLK', 'A', 'VCC'] },
  '74191': { src: 'TI SN74LS191', pins: ['B', 'QB', 'QA', 'CTEN', 'D/U', 'QC', 'QD', 'GND', 'D', 'C', 'LOAD', 'MAX/MIN', 'RCO', 'CLK', 'A', 'VCC'] },
  '74192': { src: 'TI SN74LS192 (D en la 9, C en la 10)', pins: ['B', 'QB', 'QA', 'DOWN', 'UP', 'QC', 'QD', 'GND', 'D', 'C', 'LOAD', 'CO', 'BO', 'CLR', 'A', 'VCC'] },
  '74193': { src: 'TI SN74LS193 (D en la 9, C en la 10)', pins: ['B', 'QB', 'QA', 'DOWN', 'UP', 'QC', 'QD', 'GND', 'D', 'C', 'LOAD', 'CO', 'BO', 'CLR', 'A', 'VCC'] },
  '7413': { src: 'TI SN74LS13 (patillaje del 7420: 3 y 11 libres)', pins: ['1A', '1B', 'NC', '1C', '1D', '1Y', 'GND', '2Y', '2A', '2B', 'NC', '2C', '2D', 'VCC'] },
  '7418': { src: 'TI SN74LS18 (patillaje del 7420: 3 y 11 libres)', pins: ['1A', '1B', 'NC', '1C', '1D', '1Y', 'GND', '2Y', '2A', '2B', 'NC', '2C', '2D', 'VCC'] },
  '74379': { src: 'TI SN74LS379', pins: ['G', '1Q', '1Qb', '1D', '2D', '2Qb', '2Q', 'GND', 'CLK', '3Q', '3Qb', '3D', '4D', '4Qb', '4Q', 'VCC'] }
};

/* Une el patillaje del datasheet a una definición del catálogo. */
export function onDatasheet(id, def, spec) {
  const names = spec.pins;
  if (!def || names.length !== def.pins) throw new Error(`datasheet de ${id}: ${names.length} patas para un DIP-${def && def.pins}`);
  /* nombre del catálogo → patas viejas (las NC pueden ser varias) */
  const oldOf = new Map();
  for (let p = 1; p <= def.pins; p++) {
    const n = (def.pinNames && def.pinNames[p]) || 'NC';
    if (!oldOf.has(n)) oldOf.set(n, []);
    oldOf.get(n).push(p);
  }
  const toOld = {};      /* pata nueva → pata vieja */
  const toNew = {};      /* pata vieja → pata nueva */
  names.forEach((n, i) => {
    const list = oldOf.get(n);
    if (!list || !list.length) throw new Error(`datasheet de ${id}: «${n}» no es una pata del catálogo`);
    const old = list.shift();
    toOld[i + 1] = old;
    toNew[old] = i + 1;
  });
  const fromNew = v => {
    if (!v) return v;
    const o = {};
    for (const k of Object.keys(v)) { const old = toOld[k]; if (old) o[old] = v[k]; }
    return o;
  };
  const toNewOut = o => {
    if (!o) return o;
    const n = {};
    for (const k of Object.keys(o)) { const p = toNew[k]; if (p) n[p] = o[k]; }
    return n;
  };
  const ctxOf = ctx => (ctx ? { ...ctx, prev: fromNew(ctx.prev || {}) } : ctx);
  const mapList = list => (Array.isArray(list) ? list.map(p => toNew[p]).filter(Boolean) : list);
  const pinNames = {};
  names.forEach((n, i) => { pinNames[i + 1] = (spec.rename && spec.rename[n]) || n; });
  const out = {
    ...def,
    pinNames,
    vcc: names.indexOf('VCC') + 1,
    gnd: names.indexOf('GND') + 1,
    datasheet: spec.src,
    /* Para migrar montajes guardados con la numeración vieja. */
    oldPin: toOld,
    newPin: toNew,
    /* La definición de siempre, con sus números de pata: la usan las
       pruebas de lógica, que comprueban el comportamiento y no el
       patillaje. */
    legacy: def
  };
  if (def.eval) out.eval = (v, s, ctx) => toNewOut(def.eval(fromNew(v), s, ctxOf(ctx)));
  if (def.outputs) out.outputs = (v, s) => toNewOut(def.outputs(fromNew(v), s));
  if (def.update) out.update = (v, s, ctx) => def.update(fromNew(v), s, ctxOf(ctx));
  if (def.pullDown) out.pullDown = mapList(def.pullDown);
  if (def.bidi) out.bidi = mapList(def.bidi);
  if (Array.isArray(def.units)) {
    out.units = def.units.map(u => ({ ...u, ins: mapList(u.ins), out: toNew[u.out] }));
  }
  delete out._outPins;
  delete out._symDirs;
  delete out.legacy._outPins;
  return out;
}

/* Aplica el patillaje a todo el catálogo. Devuelve un catálogo nuevo. */
export function applyDatasheet(chips) {
  const out = { ...chips };
  for (const [id, spec] of Object.entries(DATASHEET_PINS)) {
    if (out[id]) out[id] = onDatasheet(id, out[id], spec);
  }
  return out;
}
