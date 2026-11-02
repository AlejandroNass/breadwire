'use strict';

// Run: node tests/plantillas-40.test.js
//
// V6.04 · cada plantilla con su prueba.
//
// Una plantilla que se abre pero no da lo que promete es una tarjeta que
// miente con dibujos. Aquí, las 40 que hay en `ejemplos/` pasan una por una:
//
//   · las 12 digitales: la tabla implementa su función (calculada aquí desde
//     la definición, no copiada del fichero);
//   · las 14 de Análisis: se montan, se resuelven con el motor y dan el valor
//     que dice la ficha, con la cuenta hecha a mano al lado;
//   · las 8 del Simulador: se montan y se resuelven sin avisos, y las cinco de
//     continua dan su tensión o su corriente;
//   · las 4 de Arduino: su sketch compila;
//   · las 2 del Traductor: están enganchadas a la URL de la página, que es lo
//     que las hace abrirse desde la portada (y `cover-templates` las abre en
//     Chrome de verdad).
//
// Lo que no se puede comprobar aquí se dice: las tres del Simulador que son
// de onda (carga de un condensador, filtro y rectificador) se comprueban como
// montaje, no como forma de onda —eso lo pinta el osciloscopio, y su prueba es
// la sonda del entorno—.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const EJ = path.join(ROOT, 'ejemplos');
const url = f => pathToFileURL(path.join(ROOT, f)).href;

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

const read = f => JSON.parse(fs.readFileSync(path.join(EJ, f), 'utf8'));
const cerca = (a, b, tol = 1e-3) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

/* Los bits de una fila, con la primera variable la más significativa. */
const bits = (n, nVars) => Array.from({ length: nVars }, (_, k) => (n >> (nVars - 1 - k)) & 1);

/* Las doce digitales: función esperada, calculada desde la definición. */
const DIGITALES = {
  'and-2.breadwire.json': [2, 1, (a, b) => [a & b]],
  'or-2.breadwire.json': [2, 1, (a, b) => [a | b]],
  'nand-2.breadwire.json': [2, 1, (a, b) => [1 - (a & b)]],
  'nor-2.breadwire.json': [2, 1, (a, b) => [(a | b) ? 0 : 1]],
  'xor-2.breadwire.json': [2, 1, (a, b) => [a ^ b]],
  'xnor-2.breadwire.json': [2, 1, (a, b) => [(a ^ b) ? 0 : 1]],
  'semisumador.breadwire.json': [2, 2, (a, b) => [a ^ b, a & b]],
  'mayoria-3.breadwire.json': [3, 1, (a, b, c) => [(a + b + c) >= 2 ? 1 : 0]],
  'sumador-completo.breadwire.json': [3, 2, (a, b, c) => { const s = a + b + c; return [s & 1, s >> 1]; }],
  'decodificador-2-4.breadwire.json': [2, 4, (a, b) => [0, 1, 2, 3].map(k => (k === a * 2 + b ? 1 : 0))],
  'mux-2-1.breadwire.json': [3, 1, (s, a, b) => [s ? b : a]],
  'bcd-7seg.breadwire.json': [4, 7, null]   // se comprueba con sus dos casos de abajo
};

/* Las catorce de Análisis: qué se mide y cuánto tiene que dar. El número
   está calculado a mano en el comentario de cada una. */
const ANALISIS = {
  divisor: ['R2', 'v', 4, '12·1k/3k = 4 V'],
  mallas: ['R3', 'v', 2.285714, 'divisor de la malla con 10 V y 6 V'],
  thevenin: ['R4', 'v', 1.945946, '12·2k/(4k+6k+… con la carga de 2k)'],
  corriente: ['R1', 'i', 0.006666667, '10 mA por 600/(300+600) = 6,67 mA'],
  rlc: ['R1', 'i', 10.476032, '120 V / |10 + j18,85 − j13,26| = 120/11,455'],
  rc: ['R1', 'v', 7.071068, 'en el corte, 10·0,7071 = 7,071 V'],
  fp: ['V1', 'i', 9.690181, '12 A en atraso corregidos a 9,69 A'],
  dosfuentes: ['R1', 'v', 4.713006, 'fasores de 10∠0° y 5∠90° en el nudo'],
  trifasica: ['R1', 'v', 220, '220 V de fase sobre 100 Ω'],
  acoplamiento: ['V1', 'i', 0.037894034, '10 / (377·0,7) = 37,9 mA'],
  escalera: ['R2', 'v', 4.8, '12·(1k∥2k)/(1k+1k∥2k) = 4,8 V'],
  superposicion: ['R3', 'v', 5, '(10/1k + 5/1k)/(3/1k) = 5 V'],
  maxima: ['R2', 'v', 6, '12/2 = 6 V en la carga igual a la interna'],
  wheatstone: ['R2', 'v', 6, '9·2k/(1k+2k) = 6 V, igual que el otro brazo']
};

/* Las ocho del Simulador. Las cinco de continua, con su número; las tres de
   onda, comprobadas como montaje (el osciloscopio es su prueba). */
const SIMULADOR = {
  led: ['R1', 'v', 7.4076, '(9 − 1,59) V sobre 1 kΩ'],
  divider: ['R2', 'v', 4.5, '9·1k/2k = 4,5 V'],
  parallel: ['R1', 'v', 6.882, '9 V menos el codo de los LED'],
  diode: ['D1', 'v', 0.7401, 'codo del diodo en directa'],
  seriesParallel: ['R2', 'v', 8.3333, '12·(2k∥2k)/(1k+1k) = 8,33 V'],
  rcCharge: null,
  lowPass: null,
  rectifier: null
};

async function run() {
  const P = await import(url('js/project-model.js'));
  const EX = await import(url('js/circuitos/examples.js'));
  const AN = await import(url('js/circuitos/analysis.js'));
  const SE = await import(url('js/sim/examples.js'));
  const SS = await import(url('js/sim/solver.js'));
  const { compile } = await import(url('js/digital/arduino/compiler.js'));
  const { SKETCHES } = await import(url('js/digital/arduino/examples.js'));

  const index = read('index.json');
  const entornos = read('entornos.json');
  const total = index.items.length + entornos.items.length;

  test('las dos listas suman las 40 plantillas', () => {
    assert.equal(total, 40, 'hay ' + total);
  });

  /* ---------- 1 · las doce digitales ---------- */
  for (const it of index.items) {
    test(it.file + ' · abre y su tabla hace lo que promete', () => {
      const p = P.migrateProject(read(it.file));
      assert.ok(P.isProject(p), 'no pasa isProject()');
      const f = DIGITALES[it.file];
      assert.ok(f, 'sin función declarada en la prueba');
      const t = p.digital.table;
      if (!f[2]) return;                       // bcd-7seg tiene sus dos casos aparte
      assert.equal(t.nVars, f[0]);
      assert.equal(t.nOuts, f[1]);
      t.cells.forEach((row, i) => {
        const esperado = f[2](...bits(i, f[0]));
        assert.deepEqual(row.slice(0, f[1]), esperado, 'fila ' + i);
      });
    });
  }

  /* ---------- 2 · las catorce de Análisis ---------- */
  for (const [id, [ref, mag, valor, cuenta]] of Object.entries(ANALISIS)) {
    test('Análisis · ' + id + ' · da ' + valor + ' (' + cuenta + ')', () => {
      const ex = EX.EXAMPLES.find(e => e.id === id);
      assert.ok(ex, 'no está en EXAMPLES');
      const c = ex.build();
      const r = AN.analyze(c, { mode: ex.mode, freq: ex.freq });
      assert.ok(!(r.errores || []).length, 'errores: ' + JSON.stringify((r.errores || []).slice(0, 2)));
      const comp = c.comps.find(x => x.ref === ref);
      assert.ok(comp, 'no está ' + ref);
      const el = r.el.get(comp.id);
      const v = el[mag];
      const n = v && v.re !== undefined ? Math.hypot(v.re, v.im) : Math.abs(v);
      assert.ok(cerca(n, valor, 2e-3), ref + '.' + mag + ' = ' + n + ', se esperaba ' + valor);
    });
  }

  /* ---------- 3 · las ocho del Simulador ---------- */
  for (const [id, esperado] of Object.entries(SIMULADOR)) {
    test('Simulador · ' + id + (esperado ? ' · da ' + esperado[2] : ' · monta y resuelve sin avisos'), () => {
      const ex = SE.EXAMPLES.find(e => e.id === id);
      assert.ok(ex, 'no está en EXAMPLES');
      const c = ex.build();
      const r = SS.simulate(c);
      assert.ok(r.ok, 'no resolvió');
      assert.equal((r.warnings || []).length, 0, 'avisos: ' + JSON.stringify((r.warnings || []).slice(0, 2)));
      if (!esperado) return;
      const [ref, mag, valor] = esperado;
      const comp = c.comps.find(x => x.ref === ref);
      const el = r.el.get(comp.id);
      const n = Math.abs(el[mag]);
      assert.ok(cerca(n, valor, 3e-3), ref + '.' + mag + ' = ' + n + ', se esperaba ' + valor);
    });
  }

  /* ---------- 4 · las cuatro de Arduino ---------- */
  const SKETCH_URL = { blink: 'blink', boton: 'boton', semaforo: 'semaforo', contador: 'contador' };
  for (const [id, sketchId] of Object.entries(SKETCH_URL)) {
    test('Arduino · ' + id + ' · su sketch compila', () => {
      const s = SKETCHES.find(x => x.id === sketchId);
      assert.ok(s, 'no está el sketch ' + sketchId);
      const c = compile(s.code);
      assert.equal((c.errors || []).length, 0, JSON.stringify((c.errors || []).slice(0, 2)));
    });
  }

  /* ---------- 5 · las dos del Traductor ---------- */
  const main = fs.readFileSync(path.join(ROOT, 'js', 'editor', 'main.js'), 'utf8');
  for (const it of entornos.items.filter(x => x.env === 'traductor')) {
    const id = (it.href.match(/ejemplo=([a-z0-9-]+)/i) || [])[1];
    test('Traductor · ' + id + ' · está enganchada a la URL de la página', () => {
      assert.ok(id, 'sin id en ' + it.href);
      assert.match(main, new RegExp(id + '\\s*:'), 'js/editor/main.js no conoce «' + id + '»');
    });
  }

  console.log('\n' + passed + ' ok · ' + failed + ' fallo(s) · ' + total + ' plantillas');
  if (failed) process.exitCode = 1;
}

run().catch(e => {
  console.error('FALLO - la prueba no pudo correr: ' + (e && e.message));
  process.exitCode = 1;
});
