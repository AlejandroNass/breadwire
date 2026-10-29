'use strict';

// Run: node tests/digital-history.test.js
//
// Deshacer y rehacer del entorno digital (169 líneas que no ejecutaba ninguna
// suite: `createHistory` sólo se monta desde la página). Es la clase de código
// que casi nunca revienta y casi siempre se equivoca en los bordes: el paso de
// más, la pila que no se vacía, el rehacer que sobrevive a un cambio nuevo.
//
// El módulo es inyectable —le entran `capture()` y `apply()`—, así que aquí se
// monta con un modelo de mentira y se comprueba el comportamiento, no el DOM:
//
//   · un cambio de verdad apila **el estado anterior**; un clic que no cambia
//     nada, no apila;
//   · deshacer aplica la foto anterior y la deja disponible para rehacer, y
//     rehacer la deshace;
//   · **un cambio nuevo tira lo que había para rehacer**, como en cualquier
//     editor;
//   · `limit` olvida lo más viejo, no lo más nuevo;
//   · los cambios seguidos de la misma clase se funden en uno (arrastrar una
//     pieza no genera cien pasos), pero sólo dentro de la ventana de tiempo;
//   · `undoSteps`/`redoSteps` no se pasan del tamaño de la pila;
//   · `entries()` devuelve copias y `silently()` no apunta nada.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const H = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'digital', 'history.js')).href);
  const { createHistory } = H;

  /* Un modelo de mentira: el historial no sabe qué guarda. */
  function montar(limit = 80) {
    const estado = { n: 0 };
    const aplicados = [];
    const h = createHistory({
      capture: () => ({ sig: String(estado.n), data: { n: estado.n } }),
      apply: d => { estado.n = d.n; aplicados.push(d.n); },
      limit
    });
    return { h, estado, aplicados };
  }

  /* `commit` funde por tiempo con `Date.now()`; para probarlo se falsea. */
  const conReloj = (t, fn) => {
    const real = Date.now;
    Date.now = () => t;
    try { return fn(); } finally { Date.now = real; }
  };

  console.log('Deshacer y rehacer del digital');

  await test('al empezar no hay nada que deshacer ni rehacer', () => {
    const { h } = montar();
    h.reset();
    assert.deepStrictEqual(h.depth(), { undo: 0, redo: 0 });
    assert.strictEqual(h.canUndo(), false);
    assert.strictEqual(h.undo(), false, 'deshacer sin nada devolvió true');
    assert.strictEqual(h.redo(), false, 'rehacer sin nada devolvió true');
  });

  await test('un cambio de verdad apila el estado anterior', () => {
    const { h, estado } = montar();
    h.reset();
    estado.n = 1;
    assert.strictEqual(h.commit('place'), true);
    assert.strictEqual(h.canUndo(), true);
    assert.deepStrictEqual(h.depth(), { undo: 1, redo: 0 });
  });

  await test('un clic que no cambia nada no apila', () => {
    const { h, estado } = montar();
    h.reset();
    estado.n = 1;
    h.commit('place');
    const antes = h.depth().undo;
    assert.strictEqual(h.commit('place'), false, 'apiló un estado idéntico');
    assert.strictEqual(h.depth().undo, antes);
  });

  await test('deshacer vuelve al estado anterior y se puede rehacer', () => {
    const { h, estado, aplicados } = montar();
    h.reset();
    estado.n = 1; h.commit('place');
    estado.n = 2; h.commit('cable');

    assert.strictEqual(h.undo(), true);
    assert.strictEqual(estado.n, 1, 'deshacer no volvió al estado anterior');
    assert.strictEqual(h.canRedo(), true);

    assert.strictEqual(h.redo(), true);
    assert.strictEqual(estado.n, 2, 'rehacer no volvió al estado de después');
    assert.deepStrictEqual(aplicados, [1, 2], 'no se aplicó cada foto una vez');
  });

  await test('un cambio nuevo tira lo que había para rehacer', () => {
    const { h, estado } = montar();
    h.reset();
    estado.n = 1; h.commit('a');
    estado.n = 2; h.commit('b');
    h.undo();
    assert.strictEqual(h.canRedo(), true);
    estado.n = 9; h.commit('c');
    assert.strictEqual(h.canRedo(), false, 'el rehacer sobrevivió a un cambio nuevo');
  });

  await test('el límite olvida lo más viejo, no lo más nuevo', () => {
    const { h, estado } = montar(2);
    h.reset();
    for (let i = 1; i <= 5; i++) { estado.n = i; h.commit('paso' + i); }
    assert.deepStrictEqual(h.depth(), { undo: 2, redo: 0 });
    /* Los dos pasos que quedan son los de 4→5 y 3→4: deshacer dos veces deja
       el modelo en 3, no en 0. */
    h.undo(); h.undo();
    assert.strictEqual(estado.n, 3, 'el límite se llevó por delante lo nuevo');
  });

  await test('los cambios seguidos de la misma clase se funden en uno', () => {
    conReloj(1000, () => {
      const { h, estado } = montar();
      h.reset();
      estado.n = 1; h.commit('mover');
      estado.n = 2; h.commit('mover');
      estado.n = 3; h.commit('mover');
      assert.strictEqual(h.depth().undo, 1, 'un arrastre generó ' + h.depth().undo + ' pasos');
      h.undo();
      assert.strictEqual(estado.n, 0, 'deshacer un arrastre no volvió al principio del gesto');
    });
  });

  await test('pero no se funden si pasa el tiempo o cambia la clase', () => {
    const { h, estado } = montar();
    h.reset();
    conReloj(1000, () => { estado.n = 1; h.commit('mover'); });
    conReloj(2000, () => { estado.n = 2; h.commit('mover'); });
    assert.strictEqual(h.depth().undo, 2, 'fundió dos gestos separados por un segundo');
    conReloj(2000, () => { estado.n = 3; h.commit('cable'); });
    assert.strictEqual(h.depth().undo, 3, 'fundió dos clases distintas');
  });

  await test('deshacer varios pasos de golpe se para en el tamaño de la pila', () => {
    const { h, estado } = montar();
    h.reset();
    estado.n = 1; h.commit('a');
    estado.n = 2; h.commit('b');
    assert.strictEqual(h.undoSteps(10), 2, 'no se paró al acabar la pila');
    assert.strictEqual(estado.n, 0);
    assert.strictEqual(h.undoSteps(10), 0, 'siguió deshaciendo sin nada');
    assert.strictEqual(h.redoSteps(1), 1);
    assert.strictEqual(estado.n, 1);
    assert.strictEqual(h.redoSteps(-3), 0, 'un número negativo deshizo algo');
  });

  await test('`entries()` son copias, y la etiqueta es la acción que se deshace', () => {
    const { h, estado } = montar();
    h.reset();
    estado.n = 1; h.commit('cable');
    estado.n = 2; h.commit('place');
    const e = h.entries();
    /* La entrada guarda el estado de ANTES y se etiqueta con la acción que
       llevó de ahí al siguiente: es lo que tiene que decir «Deshacer cable». */
    assert.deepStrictEqual(e.undo, ['cable', 'place'], 'las etiquetas no son las de las acciones');
    e.undo.push('inventada');
    assert.strictEqual(h.depth().undo, 2, 'modificar lo devuelto tocó la pila');
  });

  await test('`silently()` no apunta nada', () => {
    const { h, estado } = montar();
    h.reset();
    const r = h.silently(() => { estado.n = 7; h.commit('cargar'); return 'hecho'; });
    assert.strictEqual(r, 'hecho', 'no devolvió lo que devolvió la función');
    assert.strictEqual(h.depth().undo, 0, 'apuntó un cambio silencioso');
  });

  await test('`clear()` tira el historial pero no el circuito', () => {
    const { h, estado } = montar();
    h.reset();
    estado.n = 1; h.commit('a');
    estado.n = 2; h.commit('b');
    assert.strictEqual(h.clear(), true);
    assert.deepStrictEqual(h.depth(), { undo: 0, redo: 0 });
    assert.strictEqual(estado.n, 2, 'clear() tocó el modelo');
    estado.n = 3; h.commit('c');
    h.undo();
    assert.strictEqual(estado.n, 2, 'después de clear, deshacer no volvió al estado de clear');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
