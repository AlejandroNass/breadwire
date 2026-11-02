'use strict';

// Run: node tests/model-3d.test.js
//
// ¿La caja del integrado en el 3D mide lo que dice su hoja? (V8.03)
//
// El 3D no se puede importar en Node —arrastra three.js del CDN—, así que
// aquí se mide la caja que las dos vistas comparten, `chipBox` de
// `js/parts/packages.js`, contra la ficha mecánica de cada pieza. Que la
// escena use esa caja y no otra cosa lo comprueba la sonda
// `tools/t-model-dims.cjs` midiendo el `Box3` de la malla de verdad.
//
// Lo que el 2D no puede mirar es el **alto**: un DIP tiene 3,3 mm de
// plástico y no «unos 3 mm». Era el número que estaba escrito a mano.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);
const HOJAS = path.join(ROOT, 'tests', 'fixtures', 'hojas');

const TOL_MM = 0.2;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

async function run() {
  const { chipBox, PITCH_MM, packageOf, NO_ENTRA_EN_LA_PLACA } = await at('js/parts/packages.js');
  const { BOARD } = await at('js/digital/board.js');
  const { LAB_CHIPS } = await at('js/digital/lab/catalog.js');
  const { CHIP_BODY } = await at('js/parts/appearance.js');

  const u = BOARD.pitch / PITCH_MM;
  const leer = id => JSON.parse(fs.readFileSync(path.join(HOJAS, id + '.json'), 'utf8'));

  test('la caja del 3D y la del 2D son la misma tabla y la misma escala', () => {
    /* Las dos vistas usan `BOARD.pitch`, así que la caja tiene que salir
       idéntica en unidades. Si alguien cambia una y no la otra, aquí se ve. */
    const a = chipBox(LAB_CHIPS['7400'], BOARD.pitch);
    assert.equal(a.u, u);
    assert.ok(Math.abs(a.w / u - 19.3) < 1e-9);
    assert.ok(Math.abs(a.d / u - 6.35) < 1e-9);
  });

  const desvios = [];
  const medidas = [];
  let n = 0, excepciones = 0;

  for (const id of Object.keys(LAB_CHIPS).sort()) {
    const hoja = leer(id);
    const m = hoja.mecanica;
    if (!m) continue;
    const caja = chipBox(LAB_CHIPS[id], BOARD.pitch);
    const largo = caja.w / u;
    const ancho = caja.d / u;
    const alto = caja.h / u;

    if (NO_ENTRA_EN_LA_PLACA[id]) { excepciones++; continue; }
    n++;
    medidas.push({ id, largo, ancho, alto });

    if (Math.abs(largo - m.cuerpo.largo_mm) > TOL_MM) {
      desvios.push(`${id}: largo ${largo.toFixed(2)} ≠ ${m.cuerpo.largo_mm}`);
    }
    if (Math.abs(ancho - m.cuerpo.ancho_mm) > TOL_MM) {
      desvios.push(`${id}: ancho ${ancho.toFixed(2)} ≠ ${m.cuerpo.ancho_mm}`);
    }
    if (Math.abs(alto - m.cuerpo.alto_mm) > TOL_MM) {
      desvios.push(`${id}: alto ${alto.toFixed(2)} ≠ ${m.cuerpo.alto_mm}`);
    }
  }

  test('la caja de cada integrado mide lo que dice su ficha, alto incluido (±0,2 mm)', () => {
    assert.deepEqual(desvios, []);
  });

  test('el cuerpo se apoya en la placa y tiene alto de plástico, no de pegatina', () => {
    /* Un DIP no es una lámina: por debajo de 2 mm el integrado se ve plano
       y las patas parecen salir del aire. Y por encima de 6 sería un taco. */
    const malos = medidas.filter(m => m.alto < 2 || m.alto > 6).map(m => `${m.id}: alto ${m.alto.toFixed(2)}`);
    assert.deepEqual(malos, []);
  });

  test('las dos vistas miden lo mismo: 2D y 3D no pueden discrepar', () => {
    /* La misma caja, leída como la lee cada vista. Si el 2D empieza a usar
       otra tabla, esta comprobación no lo ve —para eso está la sonda—, pero
       sí ve que la tabla compartida no se ha duplicado. Se mira un DIP-20
       (el 74244), que es donde el largo cambia de verdad: 25,4 y no 19,3. */
    const caja = chipBox(LAB_CHIPS['74244'], BOARD.pitch);
    assert.equal(LAB_CHIPS['74244'].pins, 20);
    assert.equal(caja.pkg, packageOf(20));
    assert.ok(Math.abs(caja.w / u - 25.4) < 1e-9, 'el largo es el del DIP-20');
    assert.ok(Math.abs(caja.d / u - 6.35) < 1e-9, 'el fondo es el ancho del encapsulado');
  });

  /* La tabla puede estar bien y la escena no usarla. Como el 3D no se puede
     importar aquí, se lee su fuente: es la única forma en Node de saber que
     el cuerpo sale de `chipBody3d` y no de una cuenta propia. Lo que la malla
     mide de verdad lo comprueba la sonda, con el `Box3` de la escena. */
  test('el 3D saca el cuerpo de la tabla y no de una cuenta suya', () => {
    const src = fs.readFileSync(path.join(ROOT, 'js', 'digital', 'view3d.js'), 'utf8');
    assert.match(src, /import\s*\{[^}]*\bchipBox\b[^}]*\}\s*from\s*'\.\.\/parts\/packages\.js'/,
      'el 3D tiene que importar la tabla compartida');
    assert.match(src, /export function chipBody3d\(def\)\s*\{\s*return chipBox\(def, P\);/,
      '`chipBody3d` es la puerta por la que el 3D lee la tabla');
    /* `H = 16` era el alto inventado (2,71 mm); `P * 0.72` era el fondo
       estirado de fila a fila (9,35 mm). Ninguno de los dos puede volver. */
    assert.doesNotMatch(src, /\bH\s*=\s*16\b/, 'el alto del integrado no se escribe a mano');
    assert.doesNotMatch(src, /P\s*\*\s*0\.72/, 'la huella del integrado no se estira de fila a fila');
  });

  /* ---------- V8.06 · el color del plástico ---------- */
  test('el color que se pinta es el que dice la ficha de cada integrado', () => {
    /* Estaba en tres sitios y en tres tonos: `#1a1a1a` en las paletas,
       `#211f1c` en la hoja de estilos y `#1b1b1b` en la textura de la cara
       del 3D. La ficha dice uno. Ahora las dos vistas leen de
       `js/parts/appearance.js`, y esto comprueba que ese color es el de la
       ficha, no el que le apetezca a la paleta. */
    const malos = [];
    for (const id of Object.keys(LAB_CHIPS).sort()) {
      const m = leer(id).mecanica;
      if (!m || !m.color || !m.color.cuerpo) continue;
      if (m.color.cuerpo.toLowerCase() !== CHIP_BODY.toLowerCase()) {
        malos.push(`${id}: la ficha dice ${m.color.cuerpo} y se pinta ${CHIP_BODY}`);
      }
    }
    assert.deepEqual(malos, []);
  });

  test('ni la hoja de estilos ni la escena se inventan otro negro', () => {
    /* Los tres negros que había, y que no vuelvan por la puerta de atrás. */
    const css = fs.readFileSync(path.join(ROOT, 'css', 'digital.css'), 'utf8');
    assert.doesNotMatch(css, /\.d2-body\{[^}]*fill:/, 'el relleno del cuerpo no se pone en el CSS');
    const v3 = fs.readFileSync(path.join(ROOT, 'js', 'digital', 'view3d.js'), 'utf8');
    assert.doesNotMatch(v3, /#1b1b1b/, 'la textura de la cara usa el color de la tabla');
    const v2 = fs.readFileSync(path.join(ROOT, 'js', 'digital', 'view2d.js'), 'utf8');
    assert.doesNotMatch(v2, /chip:\s*'#/, 'la paleta del 2D lee el color de la tabla');
  });

  console.log(`        ${n} integrado(s) medidos en las tres cotas · ${excepciones} fuera de la placa · ±${TOL_MM} mm`);
  console.log(`        alto de plástico: ${[...new Set(medidas.map(m => m.alto.toFixed(2)))].join(' / ')} mm`);

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
