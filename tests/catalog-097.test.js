'use strict';

/* Run: node tests/catalog-097.test.js
 *
 * Comprueba el catálogo completo del laboratorio: los 88 integrados que
 * tenía el «Constructor Virtual y Simulador de Circuitos Digitales 0.9.7».
 *
 * Hay dos clases de prueba:
 *
 *   1. ESTRUCTURA — están los 88, cada uno declara sus patas, sus salidas
 *      caben en el DIP y no pisan alimentación.
 *   2. LÓGICA — cada familia se comporta como el datasheet: flancos de los
 *      JK, módulos de los contadores, carga en paralelo de los registros,
 *      prioridad de los codificadores, suma del 74181…
 *
 * Lo que se busca es que un integrado que aparezca en la placa no mienta.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', 'lab', name)).href;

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

/* Un banco de pruebas mínimo: estado propio, valores por pata y la
   pasada anterior. Todo empieza a 0; cada prueba pone a 1 lo que en TTL
   tiene que estar a 1 (CLR, LOAD, ENP…). */
function bench(def) {
  return {
    def,
    s: def.init ? def.init() : null,
    v: {},
    prev: {},
    run(changes = {}) {
      this.prev = { ...this.v };
      Object.assign(this.v, changes);
      if (this.def.update) this.def.update(this.v, this.s, { prev: this.prev, tick: 1 });
      return this.def.outputs
        ? this.def.outputs(this.v, this.s)
        : this.def.eval(this.v, this.s, { prev: this.prev, tick: 1 });
    },
    /* Flanco de bajada en `p` (1 → 0). */
    fall(p) {
      this.prev = { ...this.v, [p]: 1 };
      this.v[p] = 0;
      if (this.def.update) this.def.update(this.v, this.s, { prev: this.prev, tick: 1 });
      return this.def.outputs ? this.def.outputs(this.v, this.s) : {};
    },
    /* Flanco de subida en `p` (0 → 1). */
    rise(p) {
      this.prev = { ...this.v, [p]: 0 };
      this.v[p] = 1;
      if (this.def.update) this.def.update(this.v, this.s, { prev: this.prev, tick: 1 });
      return this.def.outputs ? this.def.outputs(this.v, this.s) : {};
    },
    bits(pins) {
      const o = this.def.outputs
        ? this.def.outputs(this.v, this.s)
        : this.def.eval(this.v, this.s, { prev: this.prev, tick: 1 });
      return pins.reduce((n, p, i) => n | ((o[p] ? 1 : 0) << i), 0);
    }
  };
}

/* Qué patas escribe un integrado. No basta con poner todas las patas a 1:
   los búferes de tres estados se habilitan con 0, así que se prueban
   varios patrones y se une lo que sale. */
const outPins = def => {
  const s = def.init ? def.init() : null;
  const seen = new Set();
  for (const seed of [0xFF, 0x00, 0x55, 0xAA]) {
    const v = {};
    for (let p = 1; p <= def.pins; p++) v[p] = (seed >> (p % 8)) & 1;
    let out = {};
    try {
      out = (def.outputs ? def.outputs(v, s) : def.eval(v, s, { tick: 0, prev: {} })) || {};
    } catch (_) { out = {}; }
    Object.keys(out).forEach(k => seen.add(Number(k)));
  }
  return [...seen];
};

async function run() {
  const { LAB_CHIPS, CHIP_GROUPS, plaTable } = await import(mod('catalog.js'));
  const L = await import(mod('engine.js'));
  const pines = JSON.parse(fs.readFileSync(
    path.resolve(__dirname, '..', 'SimuladorDigital_097', 'desencriptado', 'pines-097.json'), 'utf8'));

  /* ---------- 1 · estructura ---------- */
  test('catálogo: están los 88 integrados del 097', () => {
    const faltan = Object.values(pines).map(c => c.codigo).filter(c => !LAB_CHIPS[c]);
    assert.deepEqual(faltan, [], 'faltan: ' + faltan.join(', '));
  });

  test('catálogo: todos los grupos de la paleta apuntan a integrados que existen', () => {
    const malos = [];
    for (const g of CHIP_GROUPS) for (const id of g.chips) if (!LAB_CHIPS[id]) malos.push(id);
    assert.deepEqual(malos, [], 'sin modelo: ' + malos.join(', '));
  });

  test('catálogo: cada integrado declara patas, alimentación y nombre de pata', () => {
    for (const [id, def] of Object.entries(LAB_CHIPS)) {
      assert.ok(def.pins >= 14 && def.pins % 2 === 0, `${id}: patas ${def.pins}`);
      assert.ok(def.vcc >= 1 && def.vcc <= def.pins, `${id}: VCC fuera del DIP`);
      assert.ok(def.gnd >= 1 && def.gnd <= def.pins, `${id}: GND fuera del DIP`);
      assert.notEqual(def.vcc, def.gnd, `${id}: VCC y GND en la misma pata`);
      for (let p = 1; p <= def.pins; p++) {
        assert.ok(def.pinNames && def.pinNames[p], `${id}: la pata ${p} no tiene nombre`);
      }
      assert.ok(def.eval || (def.update && def.outputs), `${id}: no sabe calcular nada`);
    }
  });

  test('catálogo: ninguna salida cae en alimentación ni fuera del DIP', () => {
    for (const [id, def] of Object.entries(LAB_CHIPS)) {
      const outs = outPins(def);
      assert.ok(outs.length > 0, `${id}: no declara ninguna salida`);
      for (const p of outs) {
        assert.ok(p >= 1 && p <= def.pins, `${id}: salida en la pata ${p}, fuera del DIP`);
        assert.notEqual(p, def.vcc, `${id}: salida en VCC`);
        assert.notEqual(p, def.gnd, `${id}: salida en GND`);
      }
    }
  });

  test('catálogo: ninguna salida se declara también como entrada', () => {
    for (const [id, def] of Object.entries(LAB_CHIPS)) {
      if (!def.units || !def.units.length) continue;
      const outs = new Set(outPins(def));
      for (const u of def.units) {
        for (const p of u.ins) assert.ok(!outs.has(p), `${id}: la pata ${p} es entrada y salida`);
      }
    }
  });

  /* ---------- 2 · flip-flops JK ---------- */
  test('74109: flanco de subida, CLR y PRE asíncronos', () => {
    const t = bench(LAB_CHIPS['74109']);
    t.v = { 1: 1, 2: 1, 3: 0, 4: 1, 5: 0, 15: 1, 14: 0, 13: 1, 12: 1, 11: 0 };
    t.rise(5);
    assert.equal(t.v[5] === 1 && t.def.outputs(t.v, t.s)[6], 1, 'J=1, K=0 → Q=1');
    t.v[2] = 0; t.v[3] = 1; t.rise(5);
    assert.equal(t.def.outputs(t.v, t.s)[6], 0, 'J=0, K=1 → Q=0');
    t.v[2] = 1; t.v[3] = 1; t.rise(5);
    assert.equal(t.def.outputs(t.v, t.s)[6], 1, 'J=K=1 → conmuta a 1');
    t.rise(5);
    assert.equal(t.def.outputs(t.v, t.s)[6], 0, 'J=K=1 → conmuta a 0');
    t.v[1] = 0;
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[6], 0, 'CLR a 0 borra sin reloj');
    t.v[1] = 1; t.v[4] = 0;
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[6], 1, 'PRE a 0 pone a 1 sin reloj');
  });

  test('74112: flanco de bajada', () => {
    const t = bench(LAB_CHIPS['74112']);
    t.v = { 15: 1, 3: 1, 2: 0, 4: 1, 1: 1, 14: 1, 10: 0, 11: 1, 13: 1, 12: 1 };
    t.rise(1);
    assert.equal(t.def.outputs(t.v, t.s)[5], 0, 'con el flanco de subida no pasa nada');
    t.fall(1);
    assert.equal(t.def.outputs(t.v, t.s)[5], 1, 'con el de bajada carga J=1');
  });

  test('7473: CLR activo a 0 y flanco de bajada', () => {
    const t = bench(LAB_CHIPS['7473']);
    t.v = { 2: 1, 3: 1, 4: 0, 1: 1, 13: 1, 11: 0, 10: 0, 12: 1 };
    t.fall(1);
    assert.equal(t.def.outputs(t.v, t.s)[5], 1, 'J=1, K=0 → Q=1');
    t.v[2] = 0;
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[5], 0, 'CLR borra');
  });

  /* ---------- 3 · contadores sincrónicos ---------- */
  test('74160: cuenta de 0 a 9 y vuelve, con borrado asíncrono', () => {
    const def = LAB_CHIPS['74160'];
    const t = bench(def);
    t.v = { 1: 1, 2: 0, 7: 1, 9: 1, 10: 1 };
    for (let i = 0; i < 10; i++) {
      t.rise(2); t.v[2] = 0;
    }
    assert.equal(t.bits([14, 13, 12, 11]), 0, 'después de 10 pulsos vuelve a 0');
    t.rise(2); t.v[2] = 0;
    assert.equal(t.bits([14, 13, 12, 11]), 1, 'y sigue contando');
    t.v[1] = 0;
    t.run();
    assert.equal(t.bits([14, 13, 12, 11]), 0, 'CLR a 0 borra en el acto');
  });

  test('74162: el borrado es síncrono', () => {
    const t = bench(LAB_CHIPS['74162']);
    t.v = { 1: 1, 2: 0, 7: 1, 9: 1, 10: 1 };
    t.rise(2); t.v[2] = 0;
    t.rise(2); t.v[2] = 0;
    assert.equal(t.bits([14, 13, 12, 11]), 2);
    t.v[1] = 0;
    assert.equal(t.bits([14, 13, 12, 11]), 2, 'sin reloj no borra');
    t.rise(2); t.v[2] = 0;
    assert.equal(t.bits([14, 13, 12, 11]), 0, 'con el reloj sí');
  });

  test('74163: módulo 16', () => {
    const t = bench(LAB_CHIPS['74163']);
    t.v = { 1: 1, 2: 0, 7: 1, 9: 1, 10: 1 };
    for (let i = 0; i < 16; i++) { t.rise(2); t.v[2] = 0; }
    assert.equal(t.bits([14, 13, 12, 11]), 0);
    t.rise(2); t.v[2] = 0;
    assert.equal(t.bits([14, 13, 12, 11]), 1);
  });

  test('74168: cuenta arriba y abajo (U/D alto = arriba)', () => {
    const t = bench(LAB_CHIPS['74168']);
    t.v = { 1: 1, 2: 0, 7: 1, 9: 1, 10: 1 };
    t.rise(2); t.v[2] = 0;
    t.rise(2); t.v[2] = 0;
    assert.equal(t.bits([14, 13, 12, 11]), 2, 'arriba: 2');
    t.v[1] = 0;
    t.rise(2); t.v[2] = 0;
    assert.equal(t.bits([14, 13, 12, 11]), 1, 'abajo: 1');
    t.v[1] = 1;
    t.v[9] = 0;                        /* LOAD */
    t.v[3] = 1; t.v[4] = 1;            /* A=B=1 → carga 3 */
    t.rise(2); t.v[2] = 0;
    assert.equal(t.bits([14, 13, 12, 11]), 3, 'carga en paralelo');
  });

  test('74190: arriba/abajo con carga y habilitación', () => {
    const t = bench(LAB_CHIPS['74190']);
    t.v = { 1: 0, 4: 0, 5: 0, 9: 1, 10: 1, 11: 1, 14: 1, 15: 1 };
    t.rise(1); t.v[1] = 0;
    assert.equal(t.bits([2, 3, 6, 7]), 1, 'D/U bajo cuenta arriba');
    t.v[5] = 1;
    t.rise(1); t.v[1] = 0;
    assert.equal(t.bits([2, 3, 6, 7]), 0, 'D/U alto cuenta abajo');
    t.v[9] = 0;
    t.v[10] = 1; t.v[11] = 1; t.v[14] = 1; t.v[15] = 1;
    t.rise(1); t.v[1] = 0;
    assert.equal(t.bits([2, 3, 6, 7]), 15, 'carga 15 con LOAD');
  });

  /* ---------- 4 · contadores de rizado ---------- */
  test('7490: divide entre 2 y entre 5 por separado', () => {
    const t = bench(LAB_CHIPS['7490']);
    t.v = { 2: 0, 3: 0 };
    t.fall(14);
    assert.equal(t.def.outputs(t.v, t.s)[12], 1, 'QA conmuta con CKA');
    for (let i = 0; i < 5; i++) t.fall(1);
    assert.equal(t.def.outputs(t.v, t.s)[9], 0, 'la sección de 5 vuelve a 0');
    assert.equal(t.def.outputs(t.v, t.s)[11], 0, 'QD a 0');
  });

  test('7490: R91 y R92 ponen 9', () => {
    const t = bench(LAB_CHIPS['7490']);
    t.v = { 2: 0, 3: 0 };
    t.fall(14);
    t.v[6] = 1; t.v[7] = 1;
    t.run();
    const o = t.def.outputs(t.v, t.s);
    assert.equal(o[12], 1, 'QA=1');
    assert.equal(o[11], 1, 'QD=1');
    assert.equal(o[8], 0, 'QC=0');
    assert.equal(o[9], 0, 'QB=0');
  });

  test('74393: dos contadores de 4 bits independientes', () => {
    const t = bench(LAB_CHIPS['74393']);
    t.v = { 2: 0, 12: 0 };
    for (let i = 0; i < 16; i++) t.fall(1);
    assert.equal(t.bits([3, 4, 5, 6]), 0, 'el primero da la vuelta');
    for (let i = 0; i < 3; i++) t.fall(13);
    assert.equal(t.bits([11, 10, 9, 8]), 3, 'el segundo cuenta por su cuenta');
  });

  test('74390: dos décadas con borrado', () => {
    const t = bench(LAB_CHIPS['74390']);
    t.v = { 2: 0, 14: 0 };
    for (let i = 0; i < 4; i++) t.fall(4);
    assert.equal(t.bits([5, 6, 7]), 4, 'la mitad de 5 llega a 4');
    t.fall(4);
    assert.equal(t.bits([5, 6, 7]), 0, 'y da la vuelta');
    t.v[2] = 1;
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[3], 0, 'CLR borra QA');
  });

  /* ---------- 5 · registros de desplazamiento ---------- */
  test('74165: carga en paralelo y desplaza hacia QH', () => {
    const t = bench(LAB_CHIPS['74165']);
    t.v = { 1: 0, 2: 0, 3: 0, 4: 1, 5: 0, 6: 0, 7: 0, 9: 0, 10: 0, 11: 0, 12: 0, 15: 0 };
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[13], 0, 'carga A=1 en el bit bajo');
    t.v[1] = 1;
    for (let i = 0; i < 7; i++) { t.rise(2); t.v[2] = 0; }
    assert.equal(t.def.outputs(t.v, t.s)[13], 1, 'a los 7 pulsos A llega a QH');
  });

  test('74166: SH/LD a 0 carga, a 1 desplaza', () => {
    const t = bench(LAB_CHIPS['74166']);
    t.v = { 1: 1, 2: 0, 3: 0, 15: 0, 5: 1, 6: 0, 7: 0, 9: 0, 10: 0, 11: 0, 12: 0, 14: 0 };
    t.rise(2); t.v[2] = 0;
    assert.equal(t.def.outputs(t.v, t.s)[13], 0, 'carga H=0 en QH');
    t.v[15] = 1;
    t.v[4] = 1;                       /* SER */
    t.rise(2); t.v[2] = 0;
    assert.equal(t.def.outputs(t.v, t.s)[13], 0, 'el primer pulso saca la H cargada');
    for (let i = 0; i < 7; i++) { t.rise(2); t.v[2] = 0; }
    assert.equal(t.def.outputs(t.v, t.s)[13], 1, 'a los 8 pulsos sale el SER');
  });

  test('7495: MODE a 0 desplaza, a 1 carga', () => {
    const t = bench(LAB_CHIPS['7495']);
    t.v = { 9: 1, 8: 0, 3: 1, 4: 0, 5: 1, 6: 0 };
    t.rise(8); t.v[8] = 0;
    assert.equal(t.bits([10, 11, 12, 13]), 5, 'carga 0101');
    t.v[9] = 0;
    t.v[1] = 1;
    t.rise(2); t.v[2] = 0;
    assert.equal(t.bits([10, 11, 12, 13]), 10, 'desplaza y entra el 1');
  });

  /* ---------- 6 · latches y registros D ---------- */
  test('7475: el latch sigue a D sólo con su habilitación', () => {
    const t = bench(LAB_CHIPS['7475']);
    t.v = { 4: 1, 3: 1 };
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[1], 1, 'G a 1 carga D=1');
    t.v[3] = 0;
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[1], 0, 'con G a 1 sigue a D');
    t.v[4] = 0;
    t.v[3] = 1;
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[1], 0, 'con G a 0 conserva');
    assert.equal(t.def.outputs(t.v, t.s)[2], 1, 'y Q negada va al revés');
  });

  test('74377: ocho bits con habilitación y flanco', () => {
    const t = bench(LAB_CHIPS['74377']);
    t.v = { 1: 0, 11: 0, 3: 1, 4: 0, 7: 1, 8: 0, 13: 1, 14: 0, 17: 1, 18: 0 };
    t.rise(11); t.v[11] = 0;
    assert.equal(t.bits([2, 5, 6, 9, 12, 15, 16, 19]), 0b01010101, 'carga el patrón');
    t.v[3] = 0;
    assert.equal(t.bits([2, 5, 6, 9, 12, 15, 16, 19]), 0b01010101, 'sin reloj no cambia');
    t.v[3] = 1;
    t.rise(11); t.v[11] = 0;
    assert.equal(t.bits([2, 5, 6, 9, 12, 15, 16, 19]), 0b01010101, 'con el reloj carga el nuevo D0=1');
    t.v[1] = 1;
    t.v[3] = 0;
    t.rise(11); t.v[11] = 0;
    assert.equal(t.bits([2, 5, 6, 9, 12, 15, 16, 19]), 0b01010101, 'con G a 1 no carga');
  });

  test('74256: escribe sólo la salida direccionada', () => {
    const t = bench(LAB_CHIPS['74256']);
    t.v = { 15: 1, 14: 0, 2: 1, 3: 0, 1: 1, 13: 0 };
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[5], 1, 'Q1 de la mitad 1');
    assert.equal(t.def.outputs(t.v, t.s)[4], 0, 'Q0 no se toca');
    t.v[14] = 1;
    t.v[1] = 0;
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[5], 1, 'con E a 1 no escribe');
  });

  test('74298: multiplexor 2 a 1 con registro', () => {
    const t = bench(LAB_CHIPS['74298']);
    t.v = { 1: 0, 2: 0, 3: 1, 4: 0 };
    t.rise(2); t.v[2] = 0;
    assert.equal(t.def.outputs(t.v, t.s)[12], 1, 'S=0 elige D0');
    t.v[1] = 1;
    t.v[4] = 1;
    t.rise(2); t.v[2] = 0;
    assert.equal(t.def.outputs(t.v, t.s)[12], 1, 'S=1 elige D1');
  });

  test('74279: latch S-R con entradas activas a 0', () => {
    const t = bench(LAB_CHIPS['74279']);
    t.v = { 1: 1, 2: 1, 3: 1, 5: 1, 6: 1, 10: 1, 11: 1, 12: 1 };
    t.v[1] = 0;
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[4], 1, 'S pone a 1');
    t.v[1] = 1; t.v[2] = 0;
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[4], 0, 'R pone a 0');
    t.v[2] = 1;
    t.run();
    assert.equal(t.def.outputs(t.v, t.s)[4], 0, 'sin S ni R conserva');
  });

  /* ---------- 7 · combinacionales ---------- */
  test('7454 y 7455: AND-OR-Invert', () => {
    const a = bench(LAB_CHIPS['7454']);
    a.v = { 1: 1, 2: 1, 3: 1 };
    assert.equal(a.run()[6], 0, 'el primer término de 3 enciende la salida');
    a.v = { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 };
    assert.equal(a.run()[6], 0, 'el término de 2 también');
    a.v = { 4: 1, 5: 0 };
    assert.equal(a.run()[6], 1, 'sin término, salida a 1');

    const b = bench(LAB_CHIPS['7455']);
    b.v = { 1: 1, 2: 1, 3: 1, 4: 1 };
    assert.equal(b.run()[8], 0, 'cuatro unos en el primer AND');
    b.v = { 1: 0 };
    assert.equal(b.run()[8], 1, 'con un 0, a 1');
  });

  test('74280: paridad par e impar de 9 bits', () => {
    const t = bench(LAB_CHIPS['74280']);
    t.v = { 1: 1, 2: 1 };
    const o = t.run();
    assert.equal(o[5], 1, 'dos unos → paridad par');
    assert.equal(o[6], 0, 'y no impar');
    t.v[3] = 1;
    const o2 = t.run();
    assert.equal(o2[5], 0, 'tres unos → no par');
    assert.equal(o2[6], 1, 'sí impar');
  });

  test('74181: suma 3 + 5 con acarreo', () => {
    const t = bench(LAB_CHIPS['74181']);
    /* S=1001 (suma), M=0, Cn=1 (sin acarreo de entrada). */
    t.v = {
      6: 1, 5: 0, 4: 0, 3: 1, 8: 0, 7: 1,
      2: 1, 23: 1, 21: 0, 19: 0,      /* A = 0011 = 3 */
      1: 1, 22: 0, 20: 1, 18: 0       /* B = 0101 = 5 */
    };
    const o = t.run();
    const f = o[9] | (o[10] << 1) | (o[11] << 2) | (o[13] << 3);
    assert.equal(f, 8, '3 + 5 = 8');
    assert.equal(o[16], 1, 'sin acarreo de salida (activo a 0)');
  });

  test('74137: la dirección se queda latcheada', () => {
    const t = bench(LAB_CHIPS['74137']);
    t.v = { 4: 0, 5: 0, 6: 0, 1: 1, 2: 0, 3: 0 };
    t.rise(6);
    assert.equal(t.def.outputs(t.v, t.s)[14], 0, 'Y1 con A=1');
    t.v[1] = 0;
    assert.equal(t.def.outputs(t.v, t.s)[14], 0, 'cambiar A no mueve la salida');
    t.fall(6); t.rise(6);
    assert.equal(t.def.outputs(t.v, t.s)[15], 0, 'con un flanco nuevo, Y0');
  });

  test('74170: escribe y lee palabras de 4 bits', () => {
    const t = bench(LAB_CHIPS['74170']);
    t.v = { 1: 0, 4: 1, 5: 0, 11: 1, 12: 0, 13: 1, 14: 0 };
    t.rise(1);                        /* escribe 0101 en la palabra 1 */
    t.v[2] = 1; t.v[3] = 0;           /* lee la palabra 1 */
    const o = t.def.outputs(t.v, t.s);
    assert.equal(o[6] | (o[7] << 1) | (o[9] << 2) | (o[10] << 3), 5, 'lee lo escrito');
    t.v[2] = 0;
    assert.equal(t.def.outputs(t.v, t.s)[6], 0, 'la palabra 0 sigue a 0');
  });

  test('74196: cuenta de décadas, carga y borrado (DIP-14)', () => {
    /* Patas del 74196 de verdad: CLR 1, QA..QD 2..5, A 6, LOAD 8, B..D 9..11,
       CP 12, CEP 13. Sale del binario del 097 (0xe patas) y del datasheet. */
    const def = LAB_CHIPS['74196'];
    assert.equal(def.pins, 14, 'DIP-14, no 16');
    assert.equal(def.pinNames[7], 'GND');
    assert.equal(def.pinNames[14], 'VCC');
    const t = bench(def);
    t.v = { 1: 1, 8: 1, 12: 0, 13: 1, 14: 1 };
    for (let i = 0; i < 10; i++) { t.rise(12); t.v[12] = 0; }
    assert.equal(t.bits([2, 3, 4, 5]), 0, 'diez pulsos → 0');
    t.v[8] = 0;
    t.v[6] = 1; t.v[9] = 0; t.v[10] = 0; t.v[11] = 0;
    t.rise(12); t.v[12] = 0;
    assert.equal(t.bits([2, 3, 4, 5]), 1, 'carga A=1');
    t.v[8] = 1;
    t.v[1] = 0;
    t.run();
    assert.equal(t.bits([2, 3, 4, 5]), 0, 'CLR borra');
  });

  test('los 88 integrados del 097 tienen las patas que dice el binario', () => {
    /* `pines-097-verificado.json` sale de los constructores descompilados con
       Ghidra: la clase pasa a la base (recurso, número de patas). Antes de
       esto, `pines-097.json` decía 16 patas para media docena de
       secuenciales, y el catálogo copió dos de esos errores (74196 y 74197). */
    const fs = require('node:fs');
    const path = require('node:path');
    const file = path.resolve(__dirname, '..', 'SimuladorDigital_097', 'desencriptado',
      'codigo', 'pines-097-verificado.json');
    if (!fs.existsSync(file)) return;          /* sin el volcado, no se comprueba */
    const verdad = new Map(JSON.parse(fs.readFileSync(file, 'utf8'))
      .map(c => [String(c.codigo), c.pines]));
    const malos = [];
    for (const [id, def] of Object.entries(LAB_CHIPS)) {
      const code = String(def.code || id.replace(/^74LS/, '74').replace(/^74LS0/, '74'));
      const n = verdad.get(code) || verdad.get(id) || verdad.get(id.replace('74LS', '74'));
      if (n && n !== def.pins) malos.push(id + ': binario ' + n + ' · catálogo ' + def.pins);
    }
    assert.deepEqual(malos, [], 'integrados con las patas mal://n        ' + malos.join('\n        '));
  });

  /* ---------- 7b · la PLA 4x8x4 ----------
     El único «tablero» del 097 que no es un 74LS: una matriz que se
     programa desde el panel. Lo que hay que probar es que los términos
     producto se combinan como una SOP de verdad. */
  test('PLA: ocho términos, cuatro entradas y cuatro salidas', () => {
    const def = LAB_CHIPS.PLA;
    assert.ok(def, 'la PLA está en el catálogo');
    assert.equal(def.pins, 14, 'DIP-14');
    assert.equal(def.pinNames[14], 'VCC');
    assert.equal(def.pinNames[7], 'GND');
    const st = def.init();
    assert.equal(st.terms.length, 8, 'ocho filas');
    const out = def.eval({ 1: 1, 2: 0, 3: 1, 4: 0 }, st);
    assert.deepEqual(out, { 8: 0, 9: 0, 10: 0, 11: 0 }, 'recién puesta, todo a 0');
  });

  test('PLA: un término con entradas negadas acierta sólo en su fila', () => {
    const def = LAB_CHIPS.PLA;
    const st = def.init();
    st.terms[0] = { p: [1, 0, -1, -1], o: 0b0001 };  /* A · /B → F0 */
    const f0 = (a, c, d, e) => def.eval({ 1: a, 2: c, 3: d, 4: e }, st)[8];
    assert.equal(f0(1, 0, 0, 0), 1, 'A=1 B=0 enciende');
    assert.equal(f0(1, 0, 1, 1), 1, 'C y D no importan');
    assert.equal(f0(1, 1, 0, 0), 0, 'B=1 no enciende');
    assert.equal(f0(0, 0, 0, 0), 0, 'A=0 no enciende');
  });

  test('PLA: las salidas son la OR de los términos que las marcan', () => {
    const def = LAB_CHIPS.PLA;
    const st = def.init();
    st.terms[0] = { p: [1, -1, -1, -1], o: 0b0011 };  /* A → F0 y F1 */
    st.terms[1] = { p: [0, -1, -1, -1], o: 0b0110 };  /* /A → F1 y F2 */
    const out = a => def.eval({ 1: a, 2: 0, 3: 0, 4: 0 }, st);
    assert.deepEqual(out(1), { 8: 1, 9: 1, 10: 0, 11: 0 }, 'A=1: F0 y F1');
    assert.deepEqual(out(0), { 8: 0, 9: 1, 10: 1, 11: 0 }, 'A=0: F1 y F2');
  });

  test('PLA: dos términos iguales no se estorban (la OR absorbe)', () => {
    const def = LAB_CHIPS.PLA;
    const st = def.init();
    st.terms[0] = { p: [1, 1, -1, -1], o: 0b0001 };
    st.terms[1] = { p: [1, 1, -1, -1], o: 0b0001 };
    assert.equal(def.eval({ 1: 1, 2: 1, 3: 0, 4: 0 }, st)[8], 1);
    assert.equal(def.eval({ 1: 1, 2: 0, 3: 0, 4: 0 }, st)[8], 0);
  });

  test('PLA: la tabla de verdad que enseña el panel coincide con eval', () => {
    const def = LAB_CHIPS.PLA;
    const st = def.init();
    st.terms[0] = { p: [1, 0, -1, -1], o: 0b0101 };
    const rows = plaTable(st);
    assert.equal(rows.length, 16, 'cuatro variables, dieciséis filas');
    for (const r of rows) {
      const v = { 1: r.inp[0], 2: r.inp[1], 3: r.inp[2], 4: r.inp[3] };
      const out = def.eval(v, st);
      assert.deepEqual([out[8], out[9], out[10], out[11]], r.out,
        'fila ' + r.inp.join(''));
    }
  });

  /* ---------- 8 · integración con el laboratorio ---------- */
  test('laboratorio: un 7490 cableado a un reloj cuenta de verdad', () => {
    const lab = L.createLab();
    const ctr = L.addChip(lab, '7490', 2, true, 0);
    const clk = L.addClock(lab, 1);
    const led = L.addLed(lab, 'QA');
    L.addWire(lab, { comp: clk.id, pin: 1 }, { comp: ctr.id, pin: 14 });  /* CKA */
    L.addWire(lab, { comp: ctr.id, pin: 12 }, { comp: led.id, pin: 1 });  /* QA */
    L.settle(lab);
    const qa = () => (lab.values.get(lab.netOf(led.id, 1)) ? 1 : 0);
    assert.equal(qa(), 0, 'arranca en 0');
    L.tick(lab);
    assert.equal(qa(), 0, 'con la subida no cambia');
    L.tick(lab);
    assert.equal(qa(), 1, 'con la bajada conmuta');
    L.tick(lab);
    assert.equal(qa(), 1, 'subida: se queda');
    L.tick(lab);
    assert.equal(qa(), 0, 'bajada: vuelve');
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(e => { console.error(e); process.exitCode = 1; });
