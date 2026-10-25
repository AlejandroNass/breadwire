'use strict';

// Run: node tests/wire-via.test.js
// El cable de varios tramos: los `wirePoints` del `WiringTool` de CRUMB.
// Comprueba que el modelo guarda los pliegues, que los sanea (un punto
// NaN o dos seguidos en el mismo sitio rompen la curva de three.js) y
// que llegan hasta la vista por `labToBoard`, que es por donde pasan el
// 2D y el 3D.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ENGINE = pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', 'lab', 'engine.js')).href;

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
  const eng = await import(ENGINE);

  /* ---------- 1 · sin pliegues el cable es el de siempre ---------- */
  test('un cable sin pliegues no lleva `via`', () => {
    const lab = eng.createLab();
    const w = eng.addWire(lab, { comp: 'U1', pin: 1 }, { comp: 'U1', pin: 3 });
    assert.ok(w, 'el cable se crea');
    assert.equal('via' in w, false, 'no aparece la clave si no hay pliegues');
  });

  /* ---------- 2 · los pliegues se guardan en orden ---------- */
  test('los pliegues se guardan tal cual, en orden', () => {
    const lab = eng.createLab();
    const via = [{ x: 100, y: 200 }, { x: 160, y: 200 }, { x: 160, y: 260 }];
    const w = eng.addWire(lab, { comp: 'U1', pin: 1 }, { comp: 'U1', pin: 3 }, via);
    assert.ok(w, 'el cable se crea');
    assert.equal(w.via.length, 3, 'tres pliegues');
    assert.deepEqual(w.via, via, 'mismos puntos y mismo orden');
    assert.notEqual(w.via, via, 'y son una copia: editar el original no toca el cable');
  });

  /* ---------- 3 · saneado ---------- */
  test('un pliegue con NaN se descarta y no rompe nada', () => {
    const lab = eng.createLab();
    const w = eng.addWire(lab, { comp: 'U1', pin: 1 }, { comp: 'U1', pin: 3 }, [
      { x: 10, y: 10 }, { x: NaN, y: 20 }, { x: 30, y: Infinity }, { x: 40, y: 40 }
    ]);
    assert.equal(w.via.length, 2, 'quedan los dos puntos con número');
    assert.deepEqual(w.via, [{ x: 10, y: 10 }, { x: 40, y: 40 }]);
  });

  test('dos pliegues en el mismo sitio no dejan un tramo de longitud cero', () => {
    const lab = eng.createLab();
    const w = eng.addWire(lab, { comp: 'U1', pin: 1 }, { comp: 'U1', pin: 3 }, [
      { x: 10, y: 10 }, { x: 10, y: 10 }, { x: 20, y: 10 }
    ]);
    assert.equal(w.via.length, 2, 'el repetido se cae');
  });

  test('los pliegues se redondean a dos decimales', () => {
    const lab = eng.createLab();
    const w = eng.addWire(lab, { comp: 'U1', pin: 1 }, { comp: 'U1', pin: 3 }, [{ x: 10.123456, y: 20.987654 }]);
    assert.deepEqual(w.via, [{ x: 10.12, y: 20.99 }]);
  });

  test('`cleanVia` no explota con basura', () => {
    assert.deepEqual(eng.cleanVia(null), []);
    assert.deepEqual(eng.cleanVia(undefined), []);
    assert.deepEqual(eng.cleanVia([]), []);
    assert.deepEqual(eng.cleanVia([null, undefined, 5, 'x']), []);
  });

  /* ---------- 4 · el cable duplicado sigue sin crearse ---------- */
  test('el duplicado se rechaza aunque los pliegues sean otros', () => {
    const lab = eng.createLab();
    const a = { comp: 'U1', pin: 1 };
    const b = { comp: 'U1', pin: 3 };
    assert.ok(eng.addWire(lab, a, b, [{ x: 5, y: 5 }]), 'el primero entra');
    assert.equal(eng.addWire(lab, a, b, [{ x: 9, y: 9 }]), null,
      'el segundo es el mismo par de patas: no entra');
    assert.equal(lab.wires.length, 1);
  });

  /* ---------- 5 · llegan a la vista ---------- */
  test('`labToBoard` pasa los pliegues a la vista', () => {
    const lab = eng.createLab();
    const c1 = eng.addChip(lab, '7400', 2, true);
    const c2 = eng.addChip(lab, '7400', 12, true);
    const via = [{ x: 120, y: 180 }, { x: 200, y: 180 }];
    const w = eng.addWire(lab, { comp: c1.id, pin: 1 }, { comp: c2.id, pin: 1 }, via);
    assert.ok(w, 'el cable entre dos integrados se crea');
    const board = eng.labToBoard(lab);
    const out = board.wires.find(x => x.id === w.id);
    assert.ok(out, 'el cable sale en el montaje');
    assert.ok(Array.isArray(out.via), 'con su lista de pliegues');
    assert.deepEqual(out.via, via, 'y son los mismos puntos');
  });

  test('sin pliegues la vista recibe `null`, no una lista vacía', () => {
    const lab = eng.createLab();
    const c1 = eng.addChip(lab, '7400', 2, true);
    const c2 = eng.addChip(lab, '7400', 12, true);
    const w = eng.addWire(lab, { comp: c1.id, pin: 1 }, { comp: c2.id, pin: 1 });
    const board = eng.labToBoard(lab);
    const out = board.wires.find(x => x.id === w.id);
    assert.equal(out.via, null, 'la vista no tiene que mirar si la lista está vacía');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
