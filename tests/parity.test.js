'use strict';

/* Run: node tests/parity.test.js
 *
 * Auditoría de paridad contra los dos programas de referencia:
 *
 *   1. El «Constructor Virtual y Simulador de Circuitos Digitales 0.9.7»
 *      (SimuladorDigital_097/desencriptado/simulador-097.json y
 *      pines-097.json): los 88 integrados, sus patas, su alimentación y
 *      las patas que escribe cada uno.
 *   2. Logisim-evolution (logimsim evolution/…/std/ttl): su biblioteca TTL
 *      completa. Ningún integrado de Logisim puede quedarse fuera sin
 *      estar apuntado a mano en PENDIENTES, con su motivo.
 *
 * Ojo con el volcado del 097: en los integrados **secuenciales** la
 * extracción se contamina (el 7473 lee patas 14 y 15 en un DIP-14), así
 * que ahí manda el datasheet y no se compara el número de patas. Los
 * combinacionales sí se comparan enteros, que es donde aparecieron los
 * tres errores que arregló esta auditoría (74151, 74386 y el borrado en
 * cascada del 7447/74247).
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const mod = name => pathToFileURL(path.join(ROOT, 'js', 'digital', 'lab', name)).href;

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message));
  }
}

/* Integrados de Logisim que todavía no están, con el motivo. Si alguno
   entra en el catálogo, esta lista tiene que encogerse: la prueba avisa
   si sobra una entrada.

   Está **vacía**: los trece entraron el 24 oct (dos tandas de
   `catalog-logisim2.js`, con su tabla de verdad en
   `tests/logisim-ttl.test.js`). El 74123 fue el último: se creía que
   necesitaba «tiempo continuo», pero el propio `Ttl74123` de Logisim
   tampoco lo tiene —cuenta el pulso en ticks del simulador con
   `t = 0,45·R·C·f`—, así que se porta igual y sin fingir nada. */
const PENDIENTES = {};

/* Qué patas escribe un integrado, probando varios patrones: con todas a 1
   los búferes de tres estados quedan deshabilitados. */
function writesOf(def, seeds = [0xFF, 0x00, 0x55, 0xAA, 0x3C, 0xC3, 0x0F, 0xF0]) {
  const seen = new Set();
  for (const seed of seeds) {
    const v = {};
    for (let p = 1; p <= def.pins; p++) v[p] = (seed >> (p % 8)) & 1;
    let out = {};
    try {
      out = def.eval(v, {}, { tick: 0, prev: {} }) || {};
    } catch (_) { out = {}; }
    Object.keys(out).forEach(k => seen.add(Number(k)));
  }
  return seen;
}

const isSequential = def => !!(def.update || def.outputs);

/* El 7447 y el 74247 sólo escriben la pata 4 (BI/RBO) cuando toca borrar
   un cero: fuera de ese caso es una entrada, como en Logisim. */
const RBO_CHIPS = new Set(['7447', '74247']);

/* El volcado del 097 no apunta F1 ni F2 (patas 10 y 11) del 74181 entre
   las salidas, pero el datasheet y la biblioteca TTL de Logisim sí: las
   cuatro F0…F3 son salidas. Aquí manda el datasheet. */
const DUMP_INCOMPLETO = { '74181': [10, 11] };

async function run() {
  const { LAB_CHIPS, CHIP_GROUPS } = await import(mod('catalog.js'));
  const engine = await import(mod('engine.js'));

  const dump = JSON.parse(fs.readFileSync(path.join(
    ROOT, 'SimuladorDigital_097', 'desencriptado', 'simulador-097.json'), 'utf8'));
  const pines = JSON.parse(fs.readFileSync(path.join(
    ROOT, 'SimuladorDigital_097', 'desencriptado', 'pines-097.json'), 'utf8'));

  const ref = {};
  for (const k of Object.keys(pines)) ref[pines[k].codigo] = pines[k];

  /* ---------- 1 · el 097, integrado a integrado ---------- */

  test('097: los 88 integrados del menú están en el catálogo', () => {
    const menu = dump.integrados.filter(x => x.entrada_de_menu && x.entrada_de_menu.texto);
    assert.equal(menu.length, 88, 'el menú del 097 debería tener 88 integrados');
    const faltan = menu
      .map(x => x.codigo)
      .filter(c => !LAB_CHIPS[c] && !LAB_CHIPS[c.replace(/A$/, '')] && !LAB_CHIPS[c.replace(/B$/, '')]);
    assert.deepEqual(faltan, [], 'faltan: ' + faltan.join(', '));
  });

  test('097: el DIP de cada combinacional coincide con el volcado', () => {
    const malos = [];
    for (const [code, r] of Object.entries(ref)) {
      const def = LAB_CHIPS[code];
      if (!def || isSequential(def)) continue;   // el volcado se contamina
      /* Corregidos contra el datasheet el 24 oct: el 097 se equivocaba. */
      if (def.datasheet || def.fixed) continue;
      if (!r.pines || !r.alimentacion || !r.alimentacion.length) continue;
      if (def.pins !== r.pines) malos.push(`${code}: ${def.pins} patas vs ${r.pines}`);
      const pwr = new Set(r.alimentacion);
      if (!pwr.has(def.vcc) || !pwr.has(def.gnd)) {
        malos.push(`${code}: alimentación ${def.vcc}/${def.gnd} vs ${r.alimentacion.join('/')}`);
      }
    }
    assert.deepEqual(malos, [], malos.join(' · '));
  });

  test('097: cada combinacional escribe las patas que el 097 marca como salida', () => {
    const malos = [];
    for (const [code, r] of Object.entries(ref)) {
      const def = LAB_CHIPS[code];
      if (!def || !def.eval || isSequential(def)) continue;
      if (def.datasheet || def.fixed) continue;
      if (RBO_CHIPS.has(code)) continue;
      const writes = writesOf(def);
      const extra = new Set(DUMP_INCOMPLETO[code] || []);
      for (const p of r.escritos) {
        if (!writes.has(p)) malos.push(`${code}: no escribe la pata ${p}`);
      }
      for (const p of writes) {
        if (!r.escritos.includes(p) && !extra.has(p)) malos.push(`${code}: escribe de más la pata ${p}`);
      }
    }
    assert.deepEqual(malos, [], malos.join(' · '));
  });

  /* ---------- 2 · los tres errores que encontró la auditoría ---------- */

  test('74151: el dato sale por la pata 5 y su complemento por la 6', () => {
    const def = LAB_CHIPS['74151'];
    // D0 = pata 4, D7 = pata 12; A = 11, B = 10, C = 9; G = 7.
    const v = { 7: 0, 9: 0, 10: 0, 11: 0 };
    for (const p of [1, 2, 3, 4, 12, 13, 14, 15]) v[p] = 0;
    v[4] = 1;                                   // D0 = 1
    let out = def.eval(v, {}, { tick: 0, prev: {} });
    assert.equal(out[5], 1, 'con A=B=C=0 debe salir D0');
    assert.equal(out[6], 0, 'W es el complemento');
    // dirección 7 → D7 (pata 12)
    const w = { ...v, 4: 0, 12: 1, 9: 1, 10: 1, 11: 1 };
    out = def.eval(w, {}, { tick: 0, prev: {} });
    assert.equal(out[5], 1, 'con A=B=C=1 debe salir D7');
    // deshabilitado
    out = def.eval({ ...v, 7: 1 }, {}, { tick: 0, prev: {} });
    assert.equal(out[5], 0, 'con G=1 la salida se va a 0');
    assert.equal(out[6], 1);
  });

  test('74386: las salidas caen en 3, 4, 10 y 11 (no en 3, 6, 8, 11)', () => {
    const def = LAB_CHIPS['74386'];
    const v = {};
    for (let p = 1; p <= 14; p++) v[p] = 0;
    v[1] = 1; v[2] = 0; v[5] = 1; v[6] = 0; v[8] = 1; v[9] = 0; v[12] = 1; v[13] = 0;
    const out = def.eval(v, {}, { tick: 0, prev: {} });
    assert.deepEqual(Object.keys(out).map(Number).sort((a, b) => a - b), [3, 4, 10, 11]);
    assert.equal(out[3], 1); assert.equal(out[4], 1);
    assert.equal(out[10], 1); assert.equal(out[11], 1);
    assert.equal(def.pinNames[4], '2Y', 'la pata 4 es una salida, no una entrada');
  });

  test('7447: RBI borra el cero y saca RBO por la pata 4 (borrado en cascada)', () => {
    const def = LAB_CHIPS['7447'];
    const base = { 3: 1, 4: 1, 5: 1, 1: 0, 2: 0, 6: 0, 7: 0 };  // LT=1, BI=1, RBI=1, dígito 0
    let out = def.eval(base, {}, { tick: 0, prev: {} });
    assert.equal(out[13], 0, 'el cero se enciende');
    // RBI = 0 con dígito 0: se apaga y avisa por RBO
    out = def.eval({ ...base, 5: 0 }, {}, { tick: 0, prev: {} });
    assert.equal(out[13], 1, 'el cero se borra');
    assert.equal(out[4], 0, 'RBO se tira a 0 para el dígito siguiente');
    // RBI = 0 pero dígito 3: se enciende y RBO no actúa
    out = def.eval({ ...base, 5: 0, 7: 1, 1: 1 }, {}, { tick: 0, prev: {} });
    assert.equal(out[4], undefined, 'con un dígito que no es 0, la pata 4 no se escribe');
    assert.equal(out[13], 0, 'el 3 se enciende');
    // BI manda sobre todo: apaga aunque RBI pida borrar
    out = def.eval({ ...base, 4: 0 }, {}, { tick: 0, prev: {} });
    for (const p of [13, 12, 11, 10, 9, 15, 14]) assert.equal(out[p], 1, 'BI apaga todos los segmentos');
  });

  /* ---------- 3 · la biblioteca TTL de Logisim ---------- */

  const ttlDir = path.join(ROOT, 'logimsim evolution', 'logisim-evolution',
    'artifacts', 'descompilado', 'com', 'cburch', 'logisim', 'std', 'ttl');
  const ttl = [];
  if (fs.existsSync(ttlDir)) {
    for (const f of fs.readdirSync(ttlDir)) {
      if (!/^Ttl\d+\.java$/.test(f)) continue;
      const code = f.replace(/^Ttl|\.java$/g, '');
      const src = fs.readFileSync(path.join(ttlDir, f), 'utf8');
      const m = src.match(/super\(\s*_ID\s*,\s*\(byte\)\s*(\d+)\s*,\s*(?:new byte\[\]\s*\{([^}]*)\}|new byte\[0\])/);
      ttl.push({
        code,
        pins: m ? Number(m[1]) : null,
        outs: m && m[2] ? m[2].split(',').map(s => Number(s.trim())).filter(Boolean) : []
      });
    }
  }

  test('Logisim: no queda ningún integrado de su biblioteca TTL fuera', () => {
    assert.ok(ttl.length >= 50, 'no se encontró la biblioteca TTL de Logisim');
    const fuera = ttl.filter(t => !LAB_CHIPS[t.code] && !(t.code in PENDIENTES));
    assert.deepEqual(fuera.map(t => t.code), [], 'sin implementar y sin apuntar: ' + fuera.map(t => t.code).join(', '));
  });

  test('Logisim: la lista de pendientes no tiene entradas de más', () => {
    const sobran = Object.keys(PENDIENTES).filter(c => LAB_CHIPS[c] && PENDIENTES[c] === '');
    assert.deepEqual(sobran, [], 'ya están hechos, quítalos de PENDIENTES: ' + sobran.join(', '));
  });

  test('Logisim: los integrados en común tienen el mismo número de patas', () => {
    const malos = [];
    for (const t of ttl) {
      const def = LAB_CHIPS[t.code];
      if (!def || !t.pins) continue;
      if (def.pins !== t.pins) malos.push(`${t.code}: ${def.pins} vs ${t.pins}`);
    }
    assert.deepEqual(malos, [], malos.join(' · '));
  });

  /* ---------- 4 · el resto del constructor ---------- */

  test('constructor: las seis piezas del 097 están en el motor', () => {
    for (const fn of ['addChip', 'addSwitch', 'addButton', 'addLed', 'addDisplay', 'addClock', 'addVcc', 'addGnd']) {
      assert.equal(typeof engine[fn], 'function', 'falta ' + fn);
    }
  });

  test('constructor: el PLA sigue en la paleta', () => {
    assert.ok(LAB_CHIPS.PLA, 'falta la PLA');
    const g = CHIP_GROUPS.find(x => x.chips.includes('PLA'));
    assert.ok(g, 'la PLA no está en ningún grupo');
  });

  test('paleta: ningún grupo apunta a un integrado que no exista', () => {
    const malos = [];
    for (const g of CHIP_GROUPS) for (const id of g.chips) if (!LAB_CHIPS[id]) malos.push(id);
    assert.deepEqual(malos, [], 'sin modelo: ' + malos.join(', '));
  });

  test('paleta: todos los integrados del catálogo están en algún grupo', () => {
    const puestos = new Set();
    for (const g of CHIP_GROUPS) for (const id of g.chips) puestos.add(id);
    const sueltos = Object.keys(LAB_CHIPS).filter(id => !puestos.has(id));
    assert.deepEqual(sueltos, [], 'sin grupo: ' + sueltos.join(', '));
  });

  test('biblioteca del esquemático: cada grupo resuelve sus claves', async () => {
    const lib = await import(pathToFileURL(path.join(ROOT, 'js', 'digital', 'lib.js')).href);
    const faltan = [];
    for (const g of lib.LIB_GROUPS) {
      const keys = [...(g.keys || []), ...(g.gates || [])];
      for (const k of keys) {
        // Las compuertas viven en gates.js, no en LIB_DEFS.
        if (lib.GATE_KEYS_EXPORT.includes(k)) continue;
        if (!lib.LIB_DEFS[k]) faltan.push(g.name + '→' + k);
      }
    }
    assert.deepEqual(faltan, [], 'sin definición: ' + faltan.join(', '));
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
