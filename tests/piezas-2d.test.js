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

/* Las cinco piezas que todavía se dibujan por su huella y no por su cuerpo.
   Están aquí a propósito y con su motivo: son módulos enchufados, su cuerpo
   de verdad es mucho mayor que la huella de sus patas, y su ficha no dice
   dónde caen las patas dentro de él. La sonda las tiene declaradas una a
   una; si esta lista y la suya dejan de coincidir, algo se movió sin
   decirlo. */
const MODULOS_SIN_ANCLAJE = ['acs712', 'bridge', 'display', 'mcu', 'transformer'];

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

  test('los cinco módulos están declarados en la sonda, uno a uno', () => {
    const sonda = fs.readFileSync(path.join(ROOT, 'tools', 't-model-dims-piezas.cjs'), 'utf8');
    const m = /const DECLARADAS = new Set\(\[([^\]]*)\]\)/.exec(sonda);
    assert.ok(m, 'la sonda no declara su deuda con una lista literal');
    const enSonda = (m[1].match(/'([^']+)'/g) || []).map(s => s.replace(/'/g, '')).sort();
    assert.deepEqual(enSonda, MODULOS_SIN_ANCLAJE);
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
      const m = /^\s*(\w+):\s*\{\s*largo:\s*([\d.]+),\s*ancho:\s*([\d.]+)\s*\}/.exec(ln);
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
