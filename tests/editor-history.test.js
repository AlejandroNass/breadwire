'use strict';

/* ============================================================
   breadwire · V2.18: deshacer y rehacer, de verdad
   ------------------------------------------------------------
   Uso:  node tests/editor-history.test.js

   La ficha pide un número exacto: **50 acciones, 50 deshacer, estado
   idéntico**. Se cumple al pie de la letra, y además se comprueba la
   vuelta entera —50 rehacer devuelven el estado final— y los dos bordes
   que hacen que un historial sirva o no:

     · deshacer de más devuelve `false` y **no toca nada** (un historial
       que se come el esquema al llegar al fondo es peor que no tenerlo);
     · una acción que no cambia nada **no se apila** (si no, hay que
       pulsar Deshacer dos veces para ver algo, y eso enseña a no fiarse).

   Se prueba el módulo, no la interfaz: `history.js` no toca el DOM ni el
   almacenamiento, y `state.js` es sólo un objeto. Lo que la interfaz hace
   con él —refrescar, guardar, encender los botones— lo prueba
   `t-traductor-botones` en Chrome.

   Las 50 acciones son de las cinco clases que de verdad ocurren: colocar
   una pieza, moverla, girarla, tender un cable y cambiar las bandas de
   una resistencia. Todas terminan en `commit()`, que es lo que llama a
   `record()`.
   ============================================================ */

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(RAIZ, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const { state } = await at('js/editor/state.js');
  const H = await at('js/editor/history.js');

  console.log('Deshacer y rehacer del editor (V2.18)');

  /* El esquema de partida: pila, resistencia y LED. */
  const INICIAL = {
    comps: [
      { id: 'c1', type: 'battery', ref: 'BT1', x: 10, y: 12, rot: 1 },
      { id: 'c2', type: 'resistor', ref: 'R1', x: 18, y: 6, rot: 0, bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' } },
      { id: 'c3', type: 'led', ref: 'D1', x: 28, y: 6, rot: 0 }
    ],
    wires: [
      { id: 'w1', pts: [{ x: 10, y: 10 }, { x: 10, y: 6 }, { x: 16, y: 6 }] }
    ],
    uid: 3
  };
  const cargar = () => {
    state.comps = JSON.parse(JSON.stringify(INICIAL.comps));
    state.wires = JSON.parse(JSON.stringify(INICIAL.wires));
    state.uid = INICIAL.uid;
    state.sel = null;
    H.initHistory();
  };
  const foto = () => JSON.stringify({ comps: state.comps, wires: state.wires, uid: state.uid });

  /* Las 50 acciones, una detrás de otra. Cada una muta el estado y
     después llama a `record()`, que es el orden de `commit()`. */
  function cincuenta() {
    for (let i = 0; i < 50; i++) {
      const clase = i % 5;
      if (clase === 0) {
        /* colocar una pieza nueva */
        state.uid += 1;
        state.comps.push({ id: 'c' + state.uid, type: 'resistor', ref: 'R' + (state.uid + 1), x: 40 + (i % 7), y: 20 + (i % 5), rot: 0 });
      } else if (clase === 1) {
        /* moverla */
        const c = state.comps[state.comps.length - 1];
        c.x += 1; c.y += 1;
      } else if (clase === 2) {
        /* girarla */
        const c = state.comps[state.comps.length - 1];
        c.rot = (c.rot + 1) % 4;
      } else if (clase === 3) {
        /* tender un cable */
        const n = state.wires.length + 1;
        state.wires.push({ id: 'w' + n, pts: [{ x: 2 + i, y: 2 }, { x: 3 + i, y: 2 }] });
      } else {
        /* cambiar las bandas de una resistencia */
        const r = state.comps.find(c => c.type === 'resistor');
        if (r) r.bands = { d1: i % 2 ? 'naranja' : 'rojo', d2: 'negro', mult: 'rojo', tol: 'oro' };
      }
      H.record();
    }
  }

  await test('50 acciones dejan 50 pasos en el historial', () => {
    cargar();
    cincuenta();
    const d = H.historyDepth();
    assert.strictEqual(d.undo, 50, `el historial dice ${d.undo}`);
    assert.strictEqual(d.redo, 0, `rehacer tiene ${d.redo}`);
  });

  await test('50 deshacer devuelven exactamente el estado inicial', () => {
    cargar();
    const antes = foto();
    cincuenta();
    const despues = foto();
    assert.notStrictEqual(despues, antes, 'las 50 acciones no cambiaron nada: la prueba no mira');
    for (let i = 0; i < 50; i++) {
      assert.strictEqual(H.undoState(), true, `deshacer ${i + 1} devolvió false`);
    }
    assert.strictEqual(foto(), antes, 'el estado tras 50 deshacer no es el inicial');
    assert.strictEqual(H.historyDepth().undo, 0, 'quedan pasos por deshacer');
    assert.strictEqual(H.historyDepth().redo, 50, 'rehacer no tiene los 50');
  });

  await test('50 rehacer devuelven exactamente el estado final', () => {
    cargar();
    cincuenta();
    const final = foto();
    for (let i = 0; i < 50; i++) H.undoState();
    for (let i = 0; i < 50; i++) {
      assert.strictEqual(H.redoState(), true, `rehacer ${i + 1} devolvió false`);
    }
    assert.strictEqual(foto(), final, 'el estado tras 50 rehacer no es el final');
    assert.strictEqual(H.historyDepth().redo, 0, 'queda algo por rehacer');
  });

  await test('deshacer de más devuelve false y no toca el esquema', () => {
    cargar();
    cincuenta();
    for (let i = 0; i < 50; i++) H.undoState();
    const enElFondo = foto();
    assert.strictEqual(H.undoState(), false, 'deshacer en el fondo devolvió true');
    assert.strictEqual(foto(), enElFondo, 'deshacer de más cambió el esquema');
  });

  await test('una acción que no cambia nada no se apila', () => {
    cargar();
    H.record();                       // sin tocar nada
    assert.strictEqual(H.historyDepth().undo, 0, 'se apiló una acción vacía');
    state.comps[0].x += 1; H.record();  // cambio real
    assert.strictEqual(H.historyDepth().undo, 1, 'el cambio real no se apiló');
    state.comps[0].x -= 1; H.record();  // volver al sitio también es un cambio
    assert.strictEqual(H.historyDepth().undo, 2, 'volver al sitio no se apiló');
    H.record();                       // y ahora sí, nada
    assert.strictEqual(H.historyDepth().undo, 2, 'se apiló una acción vacía al final');
  });

  await test('un cambio nuevo borra lo que había para rehacer', () => {
    cargar();
    state.comps[0].x += 1; H.record();
    state.comps[0].x += 1; H.record();
    H.undoState();
    assert.strictEqual(H.historyDepth().redo, 1, 'no hay nada que rehacer tras deshacer');
    state.comps[0].y += 1; H.record();
    assert.strictEqual(H.historyDepth().redo, 0, 'un cambio nuevo dejó rehacer vivo');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
