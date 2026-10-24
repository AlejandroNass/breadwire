'use strict';

// Run: node tests/sub-layout.test.js
//
// La DISPOSICIÓN del símbolo de un subcircuito: qué pata va en cada lado
// y en qué orden («Proyecto → Editar la disposición» de Logisim).
//
// Lo que se comprueba, y por qué:
//
//   · sin disposición propia, el reparto es el de siempre —entradas a la
//     izquierda, salidas a la derecha—, que es lo que dibujaban las 117
//     piezas antes de que esto existiera;
//   · con disposición, las patas se van al lado que dice la lista y la
//     caja se mide con lo que de verdad ocupa cada lado;
//   · el ÍNDICE de la pata no cambia nunca: los cables guardan el índice,
//     no el sitio, así que mover una pata mueve el cable con ella y no
//     rompe ninguna red. Si esto se rompiera, un circuito con el símbolo
//     retocado se simularía mal en silencio;
//   · una lista a medias no pierde patas: las que no están se colocan al
//     final de su lado de siempre;
//   · la disposición viaja con la hoja (todas las instancias) y con el
//     archivo guardado.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', name)).href;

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

async function run() {
  const { newCircuit, addSub, libPinSlots, pinLocal, pinPoint, gateSize } =
    await import(mod('circuit.js'));

  /* Un subcircuito de tres entradas y una salida: el caso normal. */
  const def = (extra = {}) => ({
    name: 'SUM',
    inputs: [{ name: 'A', bits: 1 }, { name: 'B', bits: 1 }, { name: 'C', bits: 1 }],
    outputs: [{ name: 'S', bits: 1 }],
    circuit: newCircuit(),
    ...extra
  });

  const mk = extra => {
    const c = newCircuit();
    const comp = addSub(c, def(extra), 100, 100);
    return { c, comp };
  };

  /* ---------- sin disposición: lo de siempre ---------- */

  test('sin disposición, entradas a la izquierda y salidas a la derecha', () => {
    const { comp } = mk();
    const s = libPinSlots(comp);
    assert.deepEqual(s.left, ['A', 'B', 'C']);
    assert.deepEqual(s.right, ['S']);
    assert.equal(s.rows, 3, 'la caja tiene las filas del lado más largo');
  });

  test('el índice de la pata es el orden de la hoja: entradas y luego salidas', () => {
    const { comp } = mk();
    const s = libPinSlots(comp);
    assert.deepEqual(s.slot[0], { side: 'L', row: 0 });
    assert.deepEqual(s.slot[2], { side: 'L', row: 2 });
    assert.deepEqual(s.slot[3], { side: 'R', row: 0 }, 'la salida S es la pata 4');
  });

  test('sin disposición, la caja mide lo que medía', () => {
    const { comp } = mk();
    assert.deepEqual(gateSize(comp), gateSize({ ...comp, pinLayout: null }));
  });

  /* ---------- con disposición ---------- */

  test('la disposición mueve la pata al lado que dice', () => {
    const { comp } = mk({ pinLayout: { left: ['A', 'S'], right: ['B', 'C'] } });
    const s = libPinSlots(comp);
    assert.deepEqual(s.left, ['A', 'S']);
    assert.deepEqual(s.right, ['B', 'C']);
    assert.deepEqual(s.slot[3], { side: 'L', row: 1 }, 'la salida se ha ido a la izquierda');
    assert.deepEqual(s.slot[1], { side: 'R', row: 0 });
  });

  test('la caja se mide con el reparto, no con el número de entradas', () => {
    /* Tres patas a la izquierda y una a la derecha: 3 filas. Moviendo dos
       a la derecha quedan 2 y 2, y la caja ENCOGE: la altura es la del
       lado más largo, no la suma. */
    const alto = extra => gateSize(mk(extra).comp).h;
    const base = alto();
    assert.ok(alto({ pinLayout: { left: ['A', 'S'], right: ['B', 'C'] } }) < base,
      '2 y 2 tiene que medir menos que 3 y 1');
    const cuatro = alto({ pinLayout: { left: ['A', 'B', 'C', 'S'], right: [] } });
    assert.ok(cuatro > base, 'cuatro a un lado mide más que tres');
  });

  test('el punto de la pata sale del reparto', () => {
    const { comp } = mk({ pinLayout: { left: ['A'], right: ['B', 'C', 'S'] } });
    const a = pinLocal(comp, 0);
    const b = pinLocal(comp, 1);
    const s = pinLocal(comp, 3);
    assert.equal(a.x, 0, 'A sigue a la izquierda');
    assert.equal(b.x, gateSize(comp).w, 'B se ha ido a la derecha');
    assert.equal(s.x, gateSize(comp).w, 'S sigue a la derecha');
    assert.ok(b.y < s.y, 'y en el orden de la lista');
  });

  test('mover una pata NO cambia el índice: el cable la sigue', () => {
    /* El punto de la pata 1 se mueve de sitio, pero `pinPoint(comp, 1)`
       sigue siendo la pata 1. Es lo que hace que los cables dibujados
       antes del cambio sigan conectados al mismo pin. */
    const antes = mk();
    const despues = mk({ pinLayout: { left: ['A', 'C'], right: ['B', 'S'] } });
    const p1a = pinPoint(antes.comp, 1);
    const p1d = pinPoint(despues.comp, 1);
    assert.notDeepEqual(p1a, p1d, 'la pata 1 se ha movido de sitio');
    assert.equal(despues.comp.pins[1].name, 'B', 'y sigue siendo la pata B');
    assert.equal(p1d.x, despues.comp.x + gateSize(despues.comp).w, 'ahora está a la derecha');
  });

  test('una lista a medias no pierde patas', () => {
    const { comp } = mk({ pinLayout: { left: ['C'], right: [] } });
    const s = libPinSlots(comp);
    assert.deepEqual(s.left, ['C', 'A', 'B'], 'las que no están van al final de su lado');
    assert.deepEqual(s.right, ['S']);
    assert.equal(s.left.length + s.right.length, comp.pins.length);
  });

  test('un nombre que no existe se ignora sin romper nada', () => {
    const { comp } = mk({ pinLayout: { left: ['NOEXISTE', 'A'], right: ['TAMPOCO'] } });
    const s = libPinSlots(comp);
    assert.deepEqual(s.left, ['A', 'B', 'C']);
    assert.deepEqual(s.right, ['S']);
  });

  test('el mismo nombre dos veces no duplica la pata', () => {
    const { comp } = mk({ pinLayout: { left: ['A', 'A', 'A'], right: [] } });
    const s = libPinSlots(comp);
    assert.deepEqual(s.left, ['A', 'B', 'C']);
  });

  /* ---------- viaja con la hoja y con el archivo ---------- */

  test('la instancia se lleva la disposición de la hoja', () => {
    const { comp } = mk({ pinLayout: { left: ['A', 'S'], right: ['B', 'C'] } });
    assert.deepEqual(comp.pinLayout, { left: ['A', 'S'], right: ['B', 'C'] });
    /* Y es una copia: tocar la instancia no toca la definición. */
    const otra = mk().comp;
    assert.equal(otra.pinLayout, null);
  });

  test('la disposición pasa JSON.stringify (el guardado la necesita)', () => {
    const { comp } = mk({ pinLayout: { left: ['A', 'S'], right: ['B', 'C'] } });
    const vuelta = JSON.parse(JSON.stringify(comp));
    assert.deepEqual(libPinSlots(vuelta).left, ['A', 'S']);
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  if (failed) process.exitCode = 1;
}

run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
