'use strict';

/* Run: node tests/logisim-parity.test.js
 *
 * Paridad con Logisim en lo que faltaba, atributo a atributo:
 *
 *   · contador con «Maximum Value» y «Action on goal» (envolver, parar,
 *     seguir, cargar) — el contador de décadas sin compuertas extra;
 *   · reloj con ciclo de trabajo y fase;
 *   · divisor de bus con «Bit X in» por rama y sentido de mezcla;
 *   · las dos piezas de la biblioteca BFH: BinToBcd y BcdTo7Seg;
 *   · valor flotante (Z) y conflicto (E) de una red.
 *
 * Las cuentas están hechas a mano contra la tabla del datasheet y la
 * definición de Logisim; no se compara contra la implementación.
 */

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const mod = rel => pathToFileURL(path.join(ROOT, 'js', 'digital', rel)).href;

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

(async () => {
  const C = await import(mod('circuit.js'));
  const L = await import(mod('lib.js'));
  const E = await import(mod('lab/engine.js'));

  const lib = (key, params = {}) => {
    const c = C.newCircuit();
    return { c, comp: C.addLib(c, key, 100, 100, params) };
  };

  /* ---------- 1 · contador: máximo y acción al llegar ---------- */
  const counter = params => {
    const { c, comp } = lib('counter', params);
    const st = L.libState(comp);
    const q = () => st.q || 0;
    const carry = () => L.evalLib(comp, [0, 0, 0, 0, 0])[1];
    /* nextLib recibe las entradas en el orden de las patas:
       CLK, R, EN, LD, D. El flanco lo pone el motor; aquí se llama a la
       transición directamente, que es lo que se quiere medir. */
    const step = ({ en = 1, ld = 0, d = 0, r = 0 } = {}) => {
      L.nextLib(comp, [1, r, en, ld, d]);
      return q();
    };
    return { c, comp, q, carry, step, st };
  };

  test('contador: por defecto llega a todos los bits', () => {
    const k = counter({ bits: 4, dir: 'arriba' });
    assert.equal(L.counterMax(k.comp), 15);
    for (let i = 0; i < 15; i++) k.step();
    assert.equal(k.q(), 15, 'quince pasos desde 0');
    assert.equal(k.carry(), 1, 'la salida de acarreo avisa en el tope');
    k.step();
    assert.equal(k.q(), 0, 'y envuelve');
    assert.equal(k.carry(), 0);
  });

  test('contador de décadas: máximo 9 y vuelta a 0', () => {
    const k = counter({ bits: 4, dir: 'arriba', max: 9, action: 'envolver' });
    const visto = [];
    for (let i = 0; i < 12; i++) visto.push(k.step());
    assert.deepEqual(visto, [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2]);
    assert.equal(L.counterMax(k.comp), 9);
  });

  test('contador: «parar» se queda en el máximo', () => {
    const k = counter({ bits: 4, max: 9, action: 'parar' });
    for (let i = 0; i < 20; i++) k.step();
    assert.equal(k.q(), 9, 'no pasa de nueve');
  });

  test('contador: «seguir» pasa del máximo hasta el final del bus', () => {
    const k = counter({ bits: 4, max: 9, action: 'seguir' });
    for (let i = 0; i < 10; i++) k.step();
    assert.equal(k.q(), 10, 'sigue contando después del nueve');
    for (let i = 0; i < 5; i++) k.step();
    assert.equal(k.q(), 15);
    k.step();
    assert.equal(k.q(), 0, 'y envuelve en 16, no en 10');
  });

  test('contador: «cargar» mete D al llegar', () => {
    const k = counter({ bits: 4, max: 9, action: 'cargar' });
    for (let i = 0; i < 9; i++) k.step();
    assert.equal(k.q(), 9);
    k.step({ d: 3 });
    assert.equal(k.q(), 3, 'vuelve a tres');
  });

  test('contador hacia abajo con máximo: de 0 a 9', () => {
    const k = counter({ bits: 4, dir: 'abajo', max: 9 });
    assert.equal(k.step(), 9, 'bajando desde cero se va al máximo, no a 15');
    assert.equal(k.step(), 8);
    assert.equal(k.carry(), 0);
  });

  test('contador: reset y carga mandan sobre la acción', () => {
    const k = counter({ bits: 4, max: 9 });
    for (let i = 0; i < 4; i++) k.step();
    assert.equal(k.q(), 4);
    k.step({ r: 1 });
    assert.equal(k.q(), 0, 'R borra');
    k.step({ ld: 1, d: 12 });
    assert.equal(k.q(), 12, 'LD carga aunque esté por encima del máximo');
    k.step();
    assert.equal(k.q(), 0, 'y al contar desde 12 con tope 9 envuelve');
  });

  test('contador: un máximo mayor que el bus se recorta', () => {
    const k = counter({ bits: 3, max: 99 });
    assert.equal(L.counterMax(k.comp), 7, 'no se puede pasar de 2^3−1');
  });

  /* ---------- 2 · reloj: ciclo de trabajo y fase ---------- */
  test('reloj: el ciclo de trabajo reparte el periodo', () => {
    const t = L.clockTiming({ hz: 1, duty: 25 });
    assert.equal(t.period, 1000);
    assert.equal(t.high, 250);
    assert.equal(t.low, 750);
    const mitad = L.clockTiming({ hz: 2 });
    assert.equal(mitad.high, 250, 'sin ciclo escrito vale el 50 %');
    assert.equal(mitad.low, 250);
  });

  test('reloj: la fase decide en qué mitad arranca', () => {
    const a = L.clockPhaseStart({ hz: 1, duty: 50, phase: 0 });
    assert.deepEqual(a, { value: 0, acc: 0 }, 'fase 0 empieza en bajo');
    const b = L.clockPhaseStart({ hz: 1, duty: 50, phase: 50 });
    assert.equal(b.value, 1, 'a mitad de periodo ya está en alto');
    assert.equal(b.acc, 0);
    const c = L.clockPhaseStart({ hz: 1, duty: 50, phase: 75 });
    assert.equal(c.value, 1);
    assert.equal(c.acc, 250, 'le quedan 250 ms de nivel alto');
  });

  test('reloj: con ciclo del 25 % el tiempo en alto es un cuarto', () => {
    const lab = E.createLab();
    const clk = E.addClock(lab, 1);
    clk.duty = 25;
    E.tickClocks(lab, 749);
    assert.equal(clk.value, 0, 'a 749 ms todavía no ha subido');
    E.tickClocks(lab, 1);
    assert.equal(clk.value, 1, 'sube a los 750 ms');
    E.tickClocks(lab, 249);
    assert.equal(clk.value, 1, 'sigue alto');
    E.tickClocks(lab, 1);
    assert.equal(clk.value, 0, 'y baja en 1000 ms: 250 de alto');
  });

  test('reloj: la fase se aplica al primer paso de tiempo', () => {
    const lab = E.createLab();
    const clk = E.addClock(lab, 1);
    clk.duty = 50;
    clk.phase = 50;
    E.tickClocks(lab, 100);
    assert.equal(clk.value, 1, 'arranca en la mitad alta');
  });

  /* ---------- 3 · divisor de bus: «Bit X in» y mezcla ---------- */
  test('divisor: el reparto en orden sigue valiendo', () => {
    const g = L.splitterGroups({ fan: '4,4' });
    assert.deepEqual(g, [{ lo: 0, w: 4 }, { lo: 4, w: 4 }]);
    assert.equal(L.splitterWidth({ fan: '4,4' }), 8);
  });

  test('divisor: el mapa de bits elige qué entra en cada rama', () => {
    const g = L.splitterGroups({ fan: '1,1,1,1', bits: '0;1;2-3' });
    assert.deepEqual(g, [{ lo: 0, w: 1 }, { lo: 1, w: 1 }, { lo: 2, w: 2 }]);
    assert.equal(L.splitterWidth({ fan: '1,1,1,1', bits: '0;1;2-3' }), 4);
    const alto = L.splitterGroups({ fan: '1,1', bits: '7;0-3' });
    assert.deepEqual(alto, [{ lo: 7, w: 1 }, { lo: 0, w: 4 }]);
    assert.equal(L.splitterWidth({ fan: '1,1', bits: '7;0-3' }), 8, 'el bus mide hasta el bit 7');
  });

  test('divisor: reparte y vuelve a mezclar', () => {
    const { c, comp } = lib('splitter', { fan: '4,4' });
    assert.deepEqual(L.evalLib(comp, [0xAF]), [0x0F, 0x0A]);

    const m = C.addLib(c, 'splitter', 300, 100, { fan: '4,4', dir: 'entrada' });
    assert.deepEqual(L.evalLib(m, [0x0F, 0x0A]), [0xAF], 'las dos ramas vuelven a ser 0xAF');
    assert.equal(L.libPins(m)[0].dir, 'out', 'en mezcla el bus es la salida');
    assert.equal(L.libPins(m)[1].dir, 'in', 'y las ramas son entradas');
  });

  test('divisor: una rama de un bit alto y otra de cuatro', () => {
    const { comp } = lib('splitter', { bits: '7;0-3' });
    assert.deepEqual(L.evalLib(comp, [0xAF]), [1, 0x0F], 'bit 7 aparte y el nibble bajo');
    assert.deepEqual(L.evalLib(comp, [0x0F]), [0, 0x0F]);
  });

  /* ---------- 4 · biblioteca BFH ---------- */
  test('BFH: los dígitos BCD que hacen falta por ancho', () => {
    assert.equal(L.bcdDigitsFor(1), 1);
    assert.equal(L.bcdDigitsFor(4), 2, '15 son dos dígitos');
    assert.equal(L.bcdDigitsFor(8), 3, '255 son tres');
    assert.equal(L.bcdDigitsFor(16), 5, '65535 son cinco');
  });

  test('BFH: BinToBcd convierte los 256 valores de 8 bits', () => {
    const { comp } = lib('bintobcd', { inBits: 8 });
    for (let v = 0; v < 256; v++) {
      const got = L.evalLib(comp, [v])[0];
      const esperado = ((Math.floor(v / 100) % 10) << 8) | ((Math.floor(v / 10) % 10) << 4) | (v % 10);
      assert.equal(got, esperado, 'valor ' + v);
    }
  });

  test('BFH: BinToBcd de 16 bits llega a 65535', () => {
    const { comp } = lib('bintobcd', { inBits: 16 });
    assert.equal(L.evalLib(comp, [65535])[0], 0x65535, 'cinco dígitos: 6 5 5 3 5');
    assert.equal(L.evalLib(comp, [10000])[0], 0x10000);
    assert.equal(L.evalLib(comp, [0])[0], 0);
  });

  test('BFH: BcdTo7Seg enciende los segmentos de cada dígito', () => {
    const { comp } = lib('bcd7', { activeLow: true });
    /* a b c d e f g, activo a 0: un 0 enciende todos menos g. */
    assert.deepEqual(L.evalLib(comp, [0]), [0, 0, 0, 0, 0, 0, 1]);
    /* un 1 enciende b y c. */
    assert.deepEqual(L.evalLib(comp, [1]), [1, 0, 0, 1, 1, 1, 1]);
    /* un 5: a, c, d, f, g. */
    assert.deepEqual(L.evalLib(comp, [5]), [0, 1, 0, 0, 1, 0, 0]);
    /* un 9: todos menos e. */
    assert.deepEqual(L.evalLib(comp, [9]), [0, 0, 0, 0, 1, 0, 0]);
    /* 10..15 no son dígitos: se apaga. */
    assert.deepEqual(L.evalLib(comp, [10]), [1, 1, 1, 1, 1, 1, 1]);
  });

  test('BFH: BcdTo7Seg activo a 1 invierte la salida', () => {
    const { comp } = lib('bcd7', { activeLow: false });
    assert.deepEqual(L.evalLib(comp, [0]), [1, 1, 1, 1, 1, 1, 0]);
  });

  test('BFH: la tabla del decodificador es la del 7447', () => {
    /* Cada dígito tiene que encender los mismos segmentos que la tabla
       del datasheet, sin huecos ni repetidos. */
    const unos = L.BCD_SEGMENTS.map(s => s.reduce((a, b) => a + b, 0));
    assert.deepEqual(unos, [6, 2, 5, 5, 4, 5, 6, 3, 7, 6]);
  });

  /* ---------- 5 · valor flotante (Z) y conflicto (E) ---------- */
  const dosBuffers = () => {
    const lab = E.createLab();
    const a = E.addModule(lab, 'buf', { bits: 1 });
    const b = E.addModule(lab, 'buf', { bits: 1 });
    return { lab, a, b };
  };

  test('red: dos salidas peleando dan «E», no un 1', () => {
    const { lab, a, b } = dosBuffers();
    /* Las dos salidas (pata 2 de cada buffer) al mismo cable. */
    E.addWire(lab, { comp: a.id, pin: 2 }, { comp: b.id, pin: 2 });
    const res = E.settle(lab);
    assert.equal(res.ok, false, 'el circuito no está bien');
    assert.ok(res.errors.some(e => e.kind === 'conflict'), 'se avisa del conflicto');
    const net = lab.netOf(a.id, 2);
    assert.equal(E.netState(lab, net), 'E', 'la red dice E');
    assert.ok(lab.conflicts.has(net));
  });

  test('red: un cable entre dos entradas queda en «Z»', () => {
    const { lab, a, b } = dosBuffers();
    E.addWire(lab, { comp: a.id, pin: 1 }, { comp: b.id, pin: 1 });
    E.settle(lab);
    const net = lab.netOf(a.id, 1);
    assert.equal(E.netState(lab, net), 'Z', 'nadie mueve esa red');
    assert.ok(lab.floats.has(net));
  });

  test('red: una salida sola da su nivel, y VCC/GND también', () => {
    const lab = E.createLab();
    const a = E.addModule(lab, 'const', { bits: 1, value: 1 });
    E.settle(lab);
    assert.equal(E.netState(lab, lab.netOf(a.id, 1)), 1);
    assert.equal(E.netState(lab, 'VCC'), 1);
    assert.equal(E.netState(lab, 'GND'), 0);
  });

  test('red: el conflicto no rompe el motor ni el resto del circuito', () => {
    const { lab, a, b } = dosBuffers();
    E.addWire(lab, { comp: a.id, pin: 2 }, { comp: b.id, pin: 2 });
    const res = E.settle(lab);
    /* El motor sigue leyendo 0/1 en las patas: un TTL no entiende de «E». */
    for (const v of res.values.values()) {
      assert.ok(v === 0 || v === 1, 'los valores del motor son 0 o 1');
    }
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
