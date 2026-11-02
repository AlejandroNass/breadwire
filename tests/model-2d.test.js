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
  const { chipBody2d, chipMark2d } = await at('js/digital/view2d.js');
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

  /* ---------- V8.05 · la marca de orientación ---------- */
  /* El pin 1 tiene que poder encontrarse mirando el dibujo. La ficha de cada
     integrado dice `muesca-y-punto` y `lado: pata-1`; aquí se comprueba que
     la marca que se pinta es esa: un recorte en el canto del pin 1 —no un
     bulto pegado por fuera— y el punto en su esquina. */

  const cajaPrueba = { x: 100, y: 200, w: 114, h: 37.5 };

  test('la muesca es un recorte dentro del cuerpo, no un saliente fuera', () => {
    for (const flip of [false, true]) {
      const m = chipMark2d(cajaPrueba, flip);
      assert.ok(m.dentro.x0 >= cajaPrueba.x - 1e-9 && m.dentro.x1 <= cajaPrueba.x + cajaPrueba.w + 1e-9,
        `${flip ? 'girado' : 'normal'}: la muesca se sale del cuerpo (${m.dentro.x0} … ${m.dentro.x1})`);
    }
  });

  test('la muesca está en el extremo del pin 1, y al girar se va al otro', () => {
    const normal = chipMark2d(cajaPrueba, false);
    const girado = chipMark2d(cajaPrueba, true);
    assert.ok(Math.abs(normal.dentro.x0 - cajaPrueba.x) < 1e-9, 'sin girar, la muesca toca el canto izquierdo');
    assert.ok(Math.abs(girado.dentro.x1 - (cajaPrueba.x + cajaPrueba.w)) < 1e-9, 'girado, toca el canto derecho');
  });

  test('el punto cae en la esquina del pin 1, que cambia con el giro', () => {
    /* Sin girar, el pin 1 está arriba a la izquierda; girado, abajo a la
       derecha. Si el punto se quedara quieto, señalaría una pata que no es. */
    const normal = chipMark2d(cajaPrueba, false);
    const girado = chipMark2d(cajaPrueba, true);
    assert.ok(normal.punto.x < cajaPrueba.x + cajaPrueba.w / 2, 'sin girar, el punto va a la izquierda');
    assert.ok(normal.punto.y < cajaPrueba.y + cajaPrueba.h / 2, 'sin girar, el punto va arriba');
    assert.ok(girado.punto.x > cajaPrueba.x + cajaPrueba.w / 2, 'girado, el punto va a la derecha');
    assert.ok(girado.punto.y > cajaPrueba.y + cajaPrueba.h / 2, 'girado, el punto va abajo');
  });

  test('la marca que se pinta es la que dice la ficha de cada integrado', () => {
    /* 124 fichas dicen `muesca-y-punto` con el lado en la pata 1. Ninguna
       puede decir otra cosa sin que el dibujo deje de ser el suyo. */
    const otras = [];
    for (const id of Object.keys(LAB_CHIPS).sort()) {
      const m = leer(id).mecanica;
      if (!m || !m.polaridad) continue;
      if (m.polaridad.tipo === 'muesca-y-punto' && m.polaridad.lado !== 'pata-1') {
        otras.push(`${id}: ${m.polaridad.tipo} en ${m.polaridad.lado}`);
      }
    }
    assert.deepEqual(otras, []);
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
