'use strict';

// Run: node tests/board-geometry.test.js
//
// ¿La placa mide lo que mide una protoboard? (V8.04)
//
// La placa de 830 puntos no tiene hoja de datos —es un molde, no un
// componente—, así que lo que se comprueba aquí no es una cota de catálogo
// sino la consecuencia de dos cosas que sí son norma:
//
//   · el paso entre agujeros es 0,1 in = 2,54 mm, que es lo que hace que un
//     DIP entre en la placa;
//   · un DIP de 0,3 in tiene sus dos filas de patas a 7,62 mm (JEDEC
//     MS-001, que está en la ficha de cada integrado). Como el integrado se
//     monta a caballo del canal, con una fila en `e` y otra en `f`, la
//     distancia entre `e` y `f` **tiene** que ser 7,62 mm. Si no lo es, las
//     patas del integrado no caen en los agujeros.
//
// Lo que no se comprueba, porque no hay dónde: el largo y el ancho del
// plástico de la placa y el margen. Eso es del molde, y el árbol no tiene
// ninguna hoja que lo diga.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);
const HOJAS = path.join(ROOT, 'tests', 'fixtures', 'hojas');

const PITCH_MM = 2.54;
const TOL = 0.05;                 /* lo que pide V8.04 */

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

const mm = (unidades, U) => unidades / U;

async function run() {
  const { BOARD, holeXY, railXY, boardSize } = await at('js/digital/board.js');
  const paquetes = await at('js/parts/packages.js');

  const U = BOARD.pitch / PITCH_MM;      /* unidades de dibujo por milímetro */
  const cerca = (a, b, tol = TOL) => Math.abs(a - b) <= tol;

  /* Un agujero de la matriz, por columna y fila. */
  const h = (col, row) => holeXY(col, row, 0);

  test('el paso entre agujeros es 2,54 mm, en las dos direcciones', () => {
    const a = h(1, 'a');
    const der = h(2, 'a');
    const abajo = h(1, 'b');
    assert.ok(cerca(mm(der.x - a.x, U), PITCH_MM), `horizontal ${mm(der.x - a.x, U).toFixed(3)} mm`);
    assert.ok(cerca(mm(abajo.y - a.y, U), PITCH_MM), `vertical ${mm(abajo.y - a.y, U).toFixed(3)} mm`);
  });

  test('las filas interiores e y f están a 7,62 mm: un DIP de 0,3 in las cruza', () => {
    /* Éste es el número que hace que el integrado entre. Si `e` y `f` están
       más cerca, el cuerpo del DIP tapa sus propios agujeros y las patas
       salen de dentro del plástico. */
    const e = h(1, 'e');
    const f = h(1, 'f');
    const d = mm(f.y - e.y, U);
    assert.ok(cerca(d, 7.62), `e→f mide ${d.toFixed(3)} mm y un DIP de 0,3 in pide 7,62`);
  });

  test('cada bloque tiene cinco filas a 2,54: de a a e y de f a j son 10,16 mm', () => {
    const a = h(1, 'a'), e = h(1, 'e');
    const f = h(1, 'f'), j = h(1, 'j');
    assert.ok(cerca(mm(e.y - a.y, U), 10.16), `a→e ${mm(e.y - a.y, U).toFixed(3)} mm`);
    assert.ok(cerca(mm(j.y - f.y, U), 10.16), `f→j ${mm(j.y - f.y, U).toFixed(3)} mm`);
  });

  test('la matriz tiene 63 columnas y 62 pasos de largo (157,48 mm)', () => {
    assert.equal(BOARD.cols, 63);
    assert.equal(BOARD.rows.length, 10);
    const primera = h(1, 'a'), ultima = h(BOARD.cols, 'a');
    assert.ok(cerca(mm(ultima.x - primera.x, U), (BOARD.cols - 1) * PITCH_MM),
      `${mm(ultima.x - primera.x, U).toFixed(2)} mm`);
  });

  test('el cuerpo del DIP cabe entre sus filas de patas, sin tapar los agujeros', () => {
    /* El cuerpo de un DIP de 0,3 in mide 6,35 mm y sus patas están a 7,62:
       sobresalen 0,635 mm por cada lado. Con la placa bien medida, el cuerpo
       queda dentro de la fila de agujeros; si la placa está mal, el cuerpo
       los tapa y las patas parecen salir de dentro. */
    const e = h(1, 'e'), f = h(1, 'f');
    const filas = mm(f.y - e.y, U);
    const cuerpo = 6.35;                 /* ficha de cualquier DIP de 0,3 in */
    assert.ok(filas > cuerpo, `las filas (${filas.toFixed(2)}) tienen que estar más separadas que el cuerpo (${cuerpo})`);
    assert.ok(cerca((filas - cuerpo) / 2, 0.635), `sobra ${((filas - cuerpo) / 2).toFixed(3)} mm por lado`);
  });

  test('todas las fichas que van en la rejilla de 2,54 cruzan la placa en e y f', () => {
    /* El dato no se escribe aquí: sale de las fichas. Un DIP tiene paso de
       2,54 mm y filas a 7,62, así que sus dos filas de patas caen en `e` y
       en `f`. Si una pieza dice otra separación de filas, o la placa o la
       ficha están mal, y esta comprobación no deja pasar la una por la otra:
       o el encapsulado es de 0,6 in y hay que declararlo fuera de la placa,
       o hay un error.
       Quedan fuera las piezas que no van en la rejilla (el táctil de 6 × 6,
       con las patas a 6,5 × 4,5 mm, que no es múltiplo de 2,54 y no entra en
       agujeros): ésas no se montan en el canal. */
    const { NO_ENTRA_EN_LA_PLACA } = paquetes;
    const e = h(1, 'e'), f = h(1, 'f');
    const filas = mm(f.y - e.y, U);
    const malas = [];
    let miradas = 0;
    for (const fichero of fs.readdirSync(HOJAS)) {
      const hoja = JSON.parse(fs.readFileSync(path.join(HOJAS, fichero), 'utf8'));
      const m = hoja.mecanica;
      if (!m || m.filas_mm == null) continue;
      if (m.paso_mm !== PITCH_MM) continue;         /* no va en la rejilla */
      miradas++;
      const id = fichero.replace(/\.json$/, '');
      if (NO_ENTRA_EN_LA_PLACA[id]) continue;       /* declarada fuera */
      if (Math.abs(m.filas_mm - filas) > TOL) malas.push(`${id}: filas ${m.filas_mm} ≠ ${filas.toFixed(2)}`);
    }
    assert.ok(miradas > 100, `sólo ${miradas} fichas en la rejilla: algo se está saltando`);
    assert.deepEqual(malas, []);
  });

  test('los rieles van por pares, corren a lo largo y están en la misma rejilla', () => {
    /* Un riel es una tira, no un punto: su altura no cambia de una columna a
       otra. Y sus agujeros están en la MISMA rejilla de 2,54 que la matriz
       —una placa tiene una sola rejilla, no dos—, así que la distancia de un
       riel a la fila `a` es un número entero de pasos. */
    const a = h(1, 'a'), j = h(1, 'j');
    for (const lado of ['top', 'bot']) {
      const mas = railXY(lado, '+', 1, 0);
      const menos = railXY(lado, '-', 1, 0);
      const masLejos = railXY(lado, '+', BOARD.cols, 0);
      assert.notEqual(mas.y, menos.y, `${lado}: los rieles + y − no pueden estar a la misma altura`);
      assert.ok(Math.abs(mas.y - menos.y) > 0.01, `${lado}: los dos rieles se pisan`);
      assert.equal(mas.y, masLejos.y, `${lado}: el riel tiene que correr a lo largo de la placa`);
      assert.equal(mas.x, a.x, `${lado}: el riel empieza en la primera columna`);
      /* En la rejilla: un número entero de pasos hasta la fila de al lado. */
      const ref = lado === 'top' ? a : j;
      for (const r of [mas, menos]) {
        const pasos = (r.y - ref.y) / BOARD.pitch;
        assert.ok(Math.abs(pasos - Math.round(pasos)) < 1e-9,
          `${lado}: el riel está a ${pasos.toFixed(2)} pasos de la fila ${lado === 'top' ? 'a' : 'j'}, y la rejilla es de 1`);
      }
      if (lado === 'top') assert.ok(mas.y < a.y && menos.y < a.y, 'los rieles de arriba van por encima de la fila a');
      else assert.ok(mas.y > j.y && menos.y > j.y, 'los rieles de abajo van por debajo de la fila j');
    }
  });

  test('el lienzo de la placa envuelve la matriz con su margen', () => {
    const { w, h: alto } = boardSize(1);
    const ultima = h(BOARD.cols, 'j');
    assert.ok(w > ultima.x, 'el lienzo no puede quedarse antes de la última columna');
    assert.ok(alto > ultima.y, 'el lienzo no puede quedarse antes de la última fila');
  });

  console.log(`        paso ${PITCH_MM} mm · e→f ${mm(h(1, 'f').y - h(1, 'e').y, U).toFixed(2)} mm · `
    + `${BOARD.cols} columnas × ${BOARD.rows.length} filas · ±${TOL} mm`);
  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
