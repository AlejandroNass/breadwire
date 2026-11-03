'use strict';

// Run: node tests/piezas-2d.test.js
//
// ¿El cuerpo de cada pieza suelta del Traductor mide lo que dice su ficha, y
// lo dibuja el montaje con esa medida? (V8.13)
//
// Tres eslabones, y los tres se comprueban aquí porque romper cualquiera deja
// el dibujo mintiendo:
//
//   1. la tabla (`CUERPO_PIEZA`, en `js/parts/packages.js`) dice lo mismo que
//      la ficha (`tests/fixtures/hojas/<pieza>.json`, `mecanica.cuerpo`);
//   2. el montaje (`js/protoboard/placements.js`) pide la caja a esa tabla en
//      vez de llevar números escritos a mano;
//   3. la conversión a unidades de dibujo usa el paso de la vista (26 en el
//      montaje), no otro.
//
// Lo que se pinta de verdad lo mide la sonda `tools/t-model-dims-piezas.cjs`
// en Chrome, sobre el SVG: aquí no hay navegador.
//
// La regla del plan es ±0,2 mm en el cuerpo. Un modelo puede simplificar, no
// deformar: una resistencia axial de ¼ W mide 6,30 × 2,30 mm y no «lo que
// salga».

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);
const HOJAS = path.join(ROOT, 'tests', 'fixtures', 'hojas');

const TOL_MM = 0.2;

/* El paso del montaje del Traductor (`js/protoboard/config.js`, `P`). */
const P_MONTAJE = 26;

/* Las piezas que todavía se dibujan por su huella y no por su cuerpo. Están
   aquí a propósito y con su motivo: son módulos enchufados, su cuerpo de
   verdad es mucho mayor que la huella de sus patas, y su ficha no dice
   dónde caen las patas dentro de él. La sonda las tiene declaradas una a
   una; si esta lista y la suya dejan de coincidir, algo se movió sin
   decirlo.
   V8.13 fue vaciando la lista: el LCD (patas en un borde de 36 mm de
   fondo), el Arduino y el ACS712 (entre dos hileras) y el puente ya traen
   `mecanica.anclaje` y se dibujan por su cuerpo. Queda el transformador,
   porque su nota no dice dónde caen sus patas. */
const MODULOS_SIN_ANCLAJE = ['transformer'];

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

async function run() {
  const { CUERPO_PIEZA, cuerpoPieza, cajaDibujada, PITCH_MM } = await at('js/parts/packages.js');
  const { NO_FUENTES } = require('../tools/_tipos-traductor.cjs');
  const montaje = fs.readFileSync(path.join(ROOT, 'js', 'protoboard', 'placements.js'), 'utf8');

  const leer = id => JSON.parse(fs.readFileSync(path.join(HOJAS, id + '.json'), 'utf8'));

  /* ---------- 1 · la tabla y la ficha dicen lo mismo ---------- */

  test('la tabla tiene una fila por cada pieza suelta del Traductor, y ninguna de más', () => {
    const enTabla = Object.keys(CUERPO_PIEZA).sort();
    const delMotor = NO_FUENTES.slice().sort();
    assert.deepEqual(enTabla, delMotor,
      `la tabla y el motor no coinciden: sobran ${enTabla.filter(t => !delMotor.includes(t)).join(', ') || '—'}` +
      ` · faltan ${delMotor.filter(t => !enTabla.includes(t)).join(', ') || '—'}`);
  });

  test('el cuerpo de cada pieza mide lo que dice su ficha (±0,2 mm)', () => {
    const desvios = [];
    for (const tipo of Object.keys(CUERPO_PIEZA).sort()) {
      const hoja = leer(tipo);
      const c = hoja.mecanica && hoja.mecanica.cuerpo;
      assert.ok(c, `${tipo}: su ficha no trae cuerpo mecánico`);
      const fila = CUERPO_PIEZA[tipo];
      const dl = fila.largo - c.largo_mm;
      const da = fila.ancho - c.ancho_mm;
      if (Math.abs(dl) > TOL_MM) desvios.push(`${tipo}: largo ${fila.largo} ≠ ${c.largo_mm} (${dl > 0 ? '+' : ''}${dl.toFixed(2)} mm)`);
      if (Math.abs(da) > TOL_MM) desvios.push(`${tipo}: ancho ${fila.ancho} ≠ ${c.ancho_mm} (${da > 0 ? '+' : ''}${da.toFixed(2)} mm)`);
    }
    assert.deepEqual(desvios, []);
  });

  test('la tabla nombra el encapsulado que nombra la ficha', () => {
    /* El nombre no es adorno: es lo que permite encontrar la pieza en un
       catálogo cuando la ficha se cierre con la hoja del fabricante (V9.02). */
    const malos = [];
    for (const tipo of Object.keys(CUERPO_PIEZA).sort()) {
      const hoja = leer(tipo);
      const enc = hoja.mecanica && hoja.mecanica.encapsulado;
      if (!enc) { malos.push(`${tipo}: la ficha no nombra encapsulado`); continue; }
      if (!fila(enc, CUERPO_PIEZA[tipo].encapsulado)) malos.push(`${tipo}: la ficha dice «${enc}» y la tabla «${CUERPO_PIEZA[tipo].encapsulado}»`);
    }
    assert.deepEqual(malos, []);
  });

  /* Compara encapsulados sin exigir el mismo texto: la ficha escribe
     «Axial ¼ W (DIN 0207)» y la tabla «Axial ¼ W». Vale si una contiene a la
     otra. */
  function fila(a, b) {
    const limpia = s => String(s).toLowerCase().replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
    const x = limpia(a), y = limpia(b);
    return x.includes(y) || y.includes(x);
  }

  /* ---------- 2 · el montaje pide la caja a la tabla ---------- */

  test('el montaje pide la caja a un solo sitio, y no la lleva escrita', () => {
    /* Esto no demuestra que el dibujo sea el bueno —eso lo mide la sonda
       `t-model-dims-piezas.cjs` sobre el SVG—: demuestra que el dibujo
       pregunta, que es la condición para que la tabla sirva de algo. */
    assert.ok(/import \{ cajaDibujada \} from '\.\.\/parts\/packages\.js'/.test(montaje),
      'placements.js no importa `cajaDibujada`');
    const llamadas = (montaje.match(/cajaDibujada\(/g) || []).length;
    assert.ok(llamadas >= 15, `sólo ${llamadas} llamadas a cajaDibujada en el montaje`);
    const cables = fs.readFileSync(path.join(ROOT, 'js', 'protoboard', 'routing.js'), 'utf8');
    assert.ok(/import \{ cajaDibujada \}/.test(cables),
      'routing.js no pregunta por la misma caja: los cables pasarían por dentro de la pieza');
  });

  test('las cinco que se dibujan por su huella son exactamente las declaradas', () => {
    const porHuella = Object.keys(CUERPO_PIEZA)
      .filter(t => cajaDibujada(t, P_MONTAJE) === null)
      .sort();
    assert.deepEqual(porHuella, MODULOS_SIN_ANCLAJE,
      'la lista de módulos sin anclaje y lo que devuelve `cajaDibujada` no coinciden');
    const conCaja = Object.keys(CUERPO_PIEZA).filter(t => cajaDibujada(t, P_MONTAJE));
    assert.equal(conCaja.length, Object.keys(CUERPO_PIEZA).length - MODULOS_SIN_ANCLAJE.length);
  });

  test('los módulos que quedan por su huella están declarados en la sonda, uno a uno', () => {
    const sonda = fs.readFileSync(path.join(ROOT, 'tools', 't-model-dims-piezas.cjs'), 'utf8');
    const m = /const DECLARADAS = new Set\(\[([^\]]*)\]\)/.exec(sonda);
    assert.ok(m, 'la sonda no declara su deuda con una lista literal');
    const enSonda = (m[1].match(/'([^']+)'/g) || []).map(s => s.replace(/'/g, '')).sort();
    assert.deepEqual(enSonda, MODULOS_SIN_ANCLAJE);
  });

  /* ---------- 2 bis · el anclaje (V8.13) ---------- */

  test('el anclaje de cada ficha es el mismo número que dibuja el montaje', () => {
    /* La ficha dice dónde caen las patas dentro del cuerpo; la tabla es la
       copia que el dibujo puede leer. Si una cambia y la otra no, el montaje
       pinta el cuerpo en un sitio y la sonda mide en otro. Se cruzan todas
       las piezas que declaran anclaje. */
    const malas = [];
    for (const tipo of Object.keys(CUERPO_PIEZA)) {
      const hoja = leer(tipo);
      const a = hoja.mecanica && hoja.mecanica.anclaje;
      const enTabla = CUERPO_PIEZA[tipo].anclaje || 0;
      if (!a) {
        if (enTabla !== 0) malas.push(`${tipo}: la tabla desplaza ${enTabla} mm y la ficha no lo declara`);
        continue;
      }
      if (typeof a.desde_hueso_mm !== 'number') { malas.push(`${tipo}: su anclaje no trae un número`); continue; }
      if (!a.nota || a.nota.length < 40) malas.push(`${tipo}: su anclaje no explica de dónde sale el número`);
      if (Math.abs(a.desde_hueso_mm - enTabla) > 1e-9) {
        malas.push(`${tipo}: la ficha dice ${a.desde_hueso_mm} mm y la tabla ${enTabla}`);
      }
    }
    assert.deepEqual(malas, []);
  });

  test('el LCD se dibuja con su cuerpo y desplazado de sus patas', () => {
    /* Lo que cierra V8.13 para el LCD: no es que la caja mida 80 × 36 (eso ya
       lo decía la tabla) sino que caiga **donde cae la pieza**. Con las 16
       patas en un borde de 36 mm, el centro del cuerpo está 18 mm hacia
       dentro; centrarlo en las patas dibujaría media pantalla por encima de
       los agujeros. Se mide en unidades de dibujo, que es lo que el montaje
       aplica. */
    const caja = cajaDibujada('display', P_MONTAJE);
    assert.ok(caja, 'el LCD sigue dibujándose por su huella');
    const u = P_MONTAJE / PITCH_MM;
    assert.ok(Math.abs(caja.w - 80 * u) < 1e-9, `largo ${(caja.w / u).toFixed(2)} mm`);
    assert.ok(Math.abs(caja.h - 36 * u) < 1e-9, `ancho ${(caja.h / u).toFixed(2)} mm`);
    assert.ok(Math.abs(caja.dy - 18 * u) < 1e-9, `desplazamiento ${((caja.dy || 0) / u).toFixed(2)} mm`);
    /* Y el montaje tiene que aplicarlo: si se queda en `cy`, el dibujo
       vuelve a centrar la caja. */
    assert.ok(/const bodyCY = cy \+ \(cajaD && cajaD\.dy \? cajaD\.dy : 0\)/.test(montaje),
      'placements.js no aplica el desplazamiento del anclaje');
  });

  test('el motor reserva el cuerpo donde lo dibuja, anclaje incluido', () => {
    /* `translator.js` crece la caja alrededor del centro de la huella; con el
       anclaje tiene que crecerla alrededor del centro del **cuerpo**. Se lee
       su tabla por texto, como las sondas, y se comprueba que el anclaje del
       motor es el mismo número que el del dibujo. */
    const motor = fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8');
    const bloque = /const CUERPO_MM = \{([\s\S]*?)\n\};/.exec(motor);
    assert.ok(bloque, 'no se encuentra `CUERPO_MM` en translator.js');
    const enMotor = {};
    for (const ln of bloque[1].split('\n')) {
      const m = /^\s*(\w+):\s*\{[^}]*?largo:\s*([\d.]+),\s*ancho:\s*([\d.]+)(?:,\s*anclaje:\s*(-?[\d.]+))?\s*\}/.exec(ln);
      if (m) enMotor[m[1]] = { largo: +m[2], ancho: +m[3], anclaje: m[4] === undefined ? 0 : +m[4] };
    }
    const malas = [];
    for (const tipo of Object.keys(enMotor)) {
      const dibujo = CUERPO_PIEZA[tipo].anclaje || 0;
      if (Math.abs(enMotor[tipo].anclaje - dibujo) > 1e-9) {
        malas.push(`${tipo}: el motor ancla en ${enMotor[tipo].anclaje} mm y se dibuja en ${dibujo}`);
      }
    }
    assert.deepEqual(malas, []);
    assert.ok(/const ccy = cy \+ cel\.anclaje/.test(motor),
      'el motor no usa el anclaje al crecer la caja: reservaría el cuerpo donde no está');
  });

  test('el Arduino se dibuja con la caja de su ficha y cabe en el lienzo', () => {
    /* V8.13. `mcu-rendering.js` dibujaba el Arduino con `BW = 210, BH = 140`
       unidades escritas a mano —20,52 × 13,68 mm, un tercio de lo que mide—
       y la franja de la izquierda era fija en 250, justo el ancho de aquel
       dibujo. Con la caja de la ficha (68,6 × 53,4 mm = 702 × 547 unidades)
       el Arduino se salía del `viewBox` por la izquierda y se recortaba media
       placa. La sonda `t-canvas.cjs` lo mide en Chrome; aquí se vigila la
       causa, que es lo que se puede leer sin abrir un navegador: que el
       tamaño salga de la tabla y que el sitio se calcule con él. */
    const mcu = fs.readFileSync(path.join(ROOT, 'js/protoboard/mcu-rendering.js'), 'utf8');
    assert.ok(/cajaDibujada\('mcu',\s*P\)/.test(mcu),
      'el Arduino no pide su caja a la tabla: vuelve a llevar el tamaño escrito a mano');
    assert.ok(!/const BW = 210/.test(mcu),
      'el Arduino sigue con el ancho de 210 unidades escrito a mano');

    const ext = fs.readFileSync(path.join(ROOT, 'js/protoboard/external-components.js'), 'utf8');
    /* La franja tiene que cubrir el ancho entero del Arduino más el aire:
       el Arduino se centra en ella, así que su borde izquierdo queda a
       `franja/2 − ancho/2`. Con `ancho/2 + 2·AIRE` se quedaba corta. */
    assert.ok(/mcuBox\(\)\.w \+ 2 \* AIRE/.test(ext),
      'la franja de la izquierda no cuenta el ancho entero del Arduino');
    assert.ok(/mcuBox\(\)\.h \/ 2 \+ AIRE/.test(ext),
      'el alto del lienzo no cuenta el alto del Arduino, que va centrado en la placa');
    assert.ok(/const bxLeft = Math\.floor\(bounds\.left \/ 2\)/.test(ext),
      'la posición del Arduino no se mide: vuelve a estar clavada en 120');
  });

  /* ---------- 3 · la conversión a unidades ---------- */

  test('el motor reserva el mismo cuerpo que se dibuja, pieza a pieza', () => {
    /* V8.14. `translator.js` es un script clásico y no puede importar
       `js/parts/packages.js`, así que la tabla de cuerpos está **dos veces**:
       en milímetros, aquí y allí. Lo que impide que se separen es esto. Si
       alguien cambia la ficha de una pieza y toca una sola tabla, la prueba
       se pone roja antes de que el reparto reserve una caja que no es.
       Se lee el texto del motor, que es como se lee su tabla en las sondas
       (`tools/_tipos-traductor.cjs`): no hay otra forma sin importarlo. */
    const motor = fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8');
    const bloque = /const CUERPO_MM = \{([\s\S]*?)\n\};/.exec(motor);
    assert.ok(bloque, 'no se encuentra `CUERPO_MM` en translator.js');
    const enMotor = {};
    for (const ln of bloque[1].split('\n')) {
      const m = /^\s*(\w+):\s*\{[^}]*?largo:\s*([\d.]+),\s*ancho:\s*([\d.]+)(?:,\s*anclaje:\s*(-?[\d.]+))?\s*\}/.exec(ln);
      if (m) enMotor[m[1]] = { largo: +m[2], ancho: +m[3] };
    }
    const dibujadas = Object.keys(CUERPO_PIEZA).filter(t => MODULOS_SIN_ANCLAJE.indexOf(t) < 0).sort();
    assert.deepEqual(Object.keys(enMotor).sort(), dibujadas,
      'el motor reserva un juego de piezas distinto del que se dibuja por su cuerpo');
    const malas = [];
    for (const tipo of dibujadas) {
      const a = enMotor[tipo], b = CUERPO_PIEZA[tipo];
      if (a.largo !== b.largo || a.ancho !== b.ancho) {
        malas.push(`${tipo}: el motor reserva ${a.largo}×${a.ancho} y se dibuja ${b.largo}×${b.ancho}`);
      }
    }
    assert.deepEqual(malas, []);
  });

  test('un paso son 2,54 mm: la caja en unidades sale de la medida en mm', () => {
    const caja = cuerpoPieza('resistor', P_MONTAJE);
    assert.ok(Math.abs(caja.w - 6.3 * P_MONTAJE / PITCH_MM) < 1e-9);
    assert.ok(Math.abs(caja.h - 2.3 * P_MONTAJE / PITCH_MM) < 1e-9);
    assert.ok(Math.abs(caja.u - P_MONTAJE / PITCH_MM) < 1e-9);
  });

  test('sin paso no hay caja: no se supone una escala', () => {
    /* El error que esto cierra: la sonda medía el montaje del Traductor con
       el paso del tablero digital (15 en vez de 26) y daba por buenas
       piezas que no lo estaban. Una escala supuesta es una medida falsa. */
    assert.equal(cuerpoPieza('resistor', 0), null);
    assert.equal(cuerpoPieza('resistor', undefined), null);
    assert.equal(cuerpoPieza('no-existe', P_MONTAJE), null);
  });

  test('la resistencia que se dibuja sin decir su caja también es la de la ficha', async () => {
    /* `resistorBodySVG` se llama desde las pruebas sin caja: si el valor por
       defecto se quedara en las 30 unidades de antes, esa llamada dibujaría
       una resistencia de 2,93 mm y nadie lo vería. */
    const { resistorBodySVG } = await at('js/protoboard/component-shapes.js');
    const svg = resistorBodySVG(100, 100, true, { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' });
    const m = /class="res-body"[^>]*width="([\d.]+)" height="([\d.]+)"/.exec(svg);
    assert.ok(m, 'no se encuentra el cuerpo de la resistencia en el SVG');
    const u = PITCH_MM / P_MONTAJE;
    assert.ok(Math.abs(+m[1] * u - 6.3) < TOL_MM, `largo dibujado ${(+m[1] * u).toFixed(2)} mm`);
    assert.ok(Math.abs(+m[2] * u - 2.3) < TOL_MM, `ancho dibujado ${(+m[2] * u).toFixed(2)} mm`);
  });

  console.log(`\n        ${Object.keys(CUERPO_PIEZA).length} piezas en la tabla · ` +
    `${Object.keys(CUERPO_PIEZA).length - MODULOS_SIN_ANCLAJE.length} dibujadas por su cuerpo · ` +
    `${MODULOS_SIN_ANCLAJE.length} por su huella (declaradas) · tolerancia ±${TOL_MM} mm`);
  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
