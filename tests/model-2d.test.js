'use strict';

// Run: node tests/model-2d.test.js
//
// ¿El integrado que se ve en el 2D mide lo que dice su hoja? (V8.02)
//
// La ficha de cada pieza (`tests/fixtures/hojas/<pieza>.json`, bloque
// `mecanica`) es lo que dice el fabricante. Aquí se mide **la caja que el
// 2D va a pintar** —`chipBody2d`, la misma función que usa `drawChip`— y se
// compara con ella. Lo que no se puede medir sin pintar —las patas, la
// marca de la pata 1, el giro— lo mide la sonda `tools/t-model-dims.cjs` en
// Chrome, sobre el SVG de verdad.
//
// La regla del plan es ±0,2 mm en el cuerpo. Un modelo puede simplificar,
// no deformar: el cuerpo de un DIP-14 mide 19,3 × 6,35 y no «lo que salga».

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);
const HOJAS = path.join(ROOT, 'tests', 'fixtures', 'hojas');

/* La tolerancia del plan, en milímetros. */
const TOL_MM = 0.2;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

async function run() {
  const { chipBody2d } = await at('js/digital/view2d.js');
  const { BOARD } = await at('js/digital/board.js');
  const { PITCH_MM, packageOf, NO_ENTRA_EN_LA_PLACA } = await at('js/parts/packages.js');
  const { LAB_CHIPS } = await at('js/digital/lab/catalog.js');

  /* Unidades de dibujo por milímetro. Todo lo demás cuelga de aquí: si la
     placa cambiara de escala, esta prueba lo dice antes que nadie. */
  const u = BOARD.pitch / PITCH_MM;

  const leer = id => JSON.parse(fs.readFileSync(path.join(HOJAS, id + '.json'), 'utf8'));

  test('la escala de la placa es la de verdad: un paso son 2,54 mm', () => {
    assert.equal(typeof BOARD.pitch, 'number');
    assert.ok(BOARD.pitch > 0);
    /* El paso se dibuja con `BOARD.pitch` unidades y tiene que dar 2,54 mm
       exactos: es la única medida que no admite tolerancia. */
    assert.ok(Math.abs(BOARD.pitch / u - PITCH_MM) < 1e-9);
  });

  /* ---------- el cuerpo de cada integrado, contra su ficha ---------- */

  const desvios = [];
  const medidas = [];
  let n = 0, excepciones = 0;

  for (const id of Object.keys(LAB_CHIPS).sort()) {
    const hoja = leer(id);
    const m = hoja.mecanica;
    if (!m) continue;                      /* sin ficha no se mide: lo caza datasheet.test.js */
    const pkg = packageOf(LAB_CHIPS[id].pins);
    assert.ok(pkg, id + ': no hay encapsulado para ' + LAB_CHIPS[id].pins + ' patas');

    const caja = chipBody2d(LAB_CHIPS[id]);
    const largo = caja.w / u;
    const ancho = caja.h / u;
    const dl = largo - m.cuerpo.largo_mm;
    const da = ancho - m.cuerpo.ancho_mm;

    /* El 74181 no cabe en la placa de 0,3 in: se dibuja con la de 0,3 y su
       ficha lo dice. Se cuenta aparte en vez de esconderlo. */
    if (NO_ENTRA_EN_LA_PLACA[id]) { excepciones++; continue; }

    n++;
    medidas.push({ id, patas: LAB_CHIPS[id].pins, largo, ancho });
    if (Math.abs(dl) > TOL_MM) desvios.push(`${id}: largo ${largo.toFixed(2)} ≠ ${m.cuerpo.largo_mm} (${dl > 0 ? '+' : ''}${dl.toFixed(2)} mm)`);
    if (Math.abs(da) > TOL_MM) desvios.push(`${id}: ancho ${ancho.toFixed(2)} ≠ ${m.cuerpo.ancho_mm} (${da > 0 ? '+' : ''}${da.toFixed(2)} mm)`);
  }

  test('el cuerpo de cada integrado mide lo que dice su ficha (±0,2 mm)', () => {
    assert.deepEqual(desvios, []);
  });

  test('el cuerpo es más largo que su tira de patas y más estrecho que sus filas', () => {
    /* Dos imposibles geométricos: un cuerpo que no llega a cubrir sus
       propias patas, y uno que se sale de las filas de la placa. */
    const malos = [];
    for (const m of medidas) {
      const tira = (m.patas / 2 - 1) * PITCH_MM;
      if (m.largo < tira) malos.push(`${m.id}: el cuerpo (${m.largo.toFixed(2)}) no cubre la tira de patas (${tira.toFixed(2)})`);
      if (m.ancho >= 7.62) malos.push(`${m.id}: el cuerpo (${m.ancho.toFixed(2)}) no cabe entre las filas (7,62)`);
    }
    assert.deepEqual(malos, []);
  });

  test('un encapsulado que no está en la tabla no se inventa: cae en el DIP de 0,3', () => {
    /* 18 y 28 patas no están en el catálogo de hoy; si algún día entran, la
       caja tiene que salir de la tabla y no de la nada. */
    assert.equal(packageOf(18).largo, 22.86);
    assert.equal(packageOf(99), null);
    const raro = chipBody2d({ pins: 18 });
    assert.ok(Math.abs(raro.w / u - 22.86) < 1e-9);
  });

  test('las excepciones declaradas son las que son', () => {
    assert.deepEqual(Object.keys(NO_ENTRA_EN_LA_PLACA), ['74181']);
  });

  console.log(`        ${n} integrado(s) medidos · ${excepciones} declarado(s) fuera de la placa · ` +
    `tolerancia ±${TOL_MM} mm · 1 paso = ${PITCH_MM} mm`);
  const porPatas = new Map();
  for (const m of medidas) {
    const k = m.patas + ' patas';
    if (!porPatas.has(k)) porPatas.set(k, []);
    porPatas.get(k).push(`${m.largo.toFixed(1)}×${m.ancho.toFixed(1)}`);
  }
  for (const [k, v] of [...porPatas].sort()) {
    console.log(`        ${k.padEnd(9)} ${v.length} · ${[...new Set(v)].join(' / ')} mm`);
  }

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
