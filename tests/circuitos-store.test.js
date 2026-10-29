'use strict';

// Run: node tests/circuitos-store.test.js
//
// El guardado del entorno de Análisis de circuitos: 98 líneas que deciden si
// un circuito sobrevive a recargar la página. No tenía prueba, y es de las
// cosas que fallan callando —se guarda «algo» y al volver ya no está—.
//
// `sane()` es el filtro: lo que entra de `localStorage` viene de un JSON que
// pudo escribir cualquier versión anterior, así que se limpia pieza a pieza.
// Se comprueba:
//   · lo que no tiene forma de circuito se rechaza entero (null), no a medias;
//   · se caen los tipos desconocidos, los ids repetidos y los cables que
//     apuntan a una pieza que no está;
//   · los campos se normalizan: `rot` sólo 0/90/180/270, números donde toca, y
//     `phase`, `reac` y `closed` **sólo** en las piezas que los tienen;
//   · `seq` sale de las referencias, para que la pieza siguiente no repita
//     número (R1 y R3 → R:3);
//   · ida y vuelta: lo guardado se puede volver a leer igual;
//   · sin almacén —o con uno que lanza, como el modo privado— no se rompe:
//     `save` dice que no y `load` devuelve null.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const S = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'store.js')).href);

  /* Un `localStorage` de mentira: un Map con la misma cara. */
  function almacenFalso({ lanza = false } = {}) {
    const m = new Map();
    return {
      getItem: k => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { if (lanza) throw new Error('sin permiso'); m.set(k, String(v)); },
      removeItem: k => { if (lanza) throw new Error('sin permiso'); m.delete(k); },
      _mapa: m
    };
  }
  const sinAlmacen = () => { delete globalThis.localStorage; };

  const resistor = (id, ref, extra = {}) => ({ id, type: 'resistor', x: 10, y: 20, ref, value: 1000, ...extra });
  const cable = (a, ap, b, bp) => ({ a: { comp: a, pin: ap }, b: { comp: b, pin: bp } });

  console.log('Guardado de circuitos (cuarto entorno)');

  await test('lo que no tiene forma de circuito se rechaza entero', () => {
    assert.strictEqual(S.sane(null), null);
    assert.strictEqual(S.sane(undefined), null);
    assert.strictEqual(S.sane('texto'), null);
    assert.strictEqual(S.sane({}), null);
    assert.strictEqual(S.sane({ comps: [] }), null, 'sin cables no es un circuito');
    assert.strictEqual(S.sane({ wires: [] }), null, 'sin piezas no es un circuito');
    assert.deepStrictEqual(S.sane({ comps: [], wires: [] }).comps, [], 'uno vacío sí es válido');
  });

  await test('se caen los tipos desconocidos y los ids repetidos', () => {
    const c = S.sane({
      comps: [resistor('r1', 'R1'), { id: 'x1', type: 'inventada' }, resistor('r1', 'R2'), resistor('r2', 'R3')],
      wires: []
    });
    assert.deepStrictEqual(c.comps.map(x => x.id), ['r1', 'r2'], 'no se filtró como debía');
  });

  await test('los cables que apuntan a una pieza que no está se caen', () => {
    const c = S.sane({
      comps: [resistor('r1', 'R1'), resistor('r2', 'R2')],
      wires: [cable('r1', 0, 'r2', 1), cable('r1', 0, 'fantasma', 1), { a: null, b: null }]
    });
    assert.strictEqual(c.wires.length, 1);
    assert.deepStrictEqual(c.wires[0].a, { comp: 'r1', pin: 0 });
    assert.deepStrictEqual(c.wires[0].b, { comp: 'r2', pin: 1 });
  });

  await test('los campos se normalizan: rotación, números y referencia', () => {
    const c = S.sane({
      comps: [{ id: 'r1', type: 'resistor', rot: 45, x: '7', y: null, value: 'no', ref: 12 }],
      wires: []
    });
    const p = c.comps[0];
    assert.strictEqual(p.rot, 0, 'una rotación imposible no vuelve a 0');
    assert.strictEqual(p.x, 7, 'la x no se convirtió a número');
    assert.strictEqual(p.y, 0, 'la y nula no cayó a 0');
    assert.strictEqual(p.value, 0, 'un valor no numérico no cayó a 0');
    assert.strictEqual(p.ref, '', 'una referencia que no es texto no cayó a vacío');
  });

  await test('`phase`, `reac` y `closed` sólo existen en las piezas que los tienen', () => {
    const c = S.sane({
      comps: [
        { id: 'v1', type: 'vac', value: 10, phase: 90 },
        { id: 'z1', type: 'impedance', value: 3, reac: -4 },
        { id: 's1', type: 'switch' },
        { id: 's2', type: 'switch', closed: false },
        { id: 'r1', type: 'resistor', value: 1, phase: 45, reac: 9 }
      ],
      wires: []
    });
    const porId = Object.fromEntries(c.comps.map(x => [x.id, x]));
    assert.strictEqual(porId.v1.phase, 90);
    assert.strictEqual(porId.z1.reac, -4);
    assert.strictEqual(porId.s1.closed, true, 'un interruptor sin dato debería estar cerrado');
    assert.strictEqual(porId.s2.closed, false);
    assert.ok(!('phase' in porId.r1) && !('reac' in porId.r1), 'una resistencia con phase o reac');
  });

  await test('`seq` sale de las referencias para no repetir número', () => {
    const c = S.sane({
      comps: [resistor('a', 'R1'), resistor('b', 'R3'), resistor('c', 'C7'), resistor('d', 'sin-numero')],
      wires: []
    });
    assert.deepStrictEqual(c.seq, { R: 3, C: 7 });
  });

  await test('sin almacén, guardar dice que no y cargar devuelve null', () => {
    sinAlmacen();
    assert.strictEqual(S.save({ comps: [resistor('r1', 'R1')], wires: [] }), false);
    assert.strictEqual(S.load(), null);
  });

  await test('con un almacén que lanza (modo privado), tampoco se rompe', () => {
    globalThis.localStorage = almacenFalso({ lanza: true });
    assert.strictEqual(S.save({ comps: [resistor('r1', 'R1')], wires: [] }), false, 'guardó sin poder escribir');
    assert.strictEqual(S.load(), null);
    sinAlmacen();
  });

  await test('un circuito inválido no se guarda', () => {
    globalThis.localStorage = almacenFalso();
    assert.strictEqual(S.save({ comps: 'no' }), false);
    assert.strictEqual(globalThis.localStorage.getItem(S.CLAVE), null, 'escribió algo inválido');
    sinAlmacen();
  });

  await test('ida y vuelta: lo guardado se lee igual, con sus ajustes', () => {
    globalThis.localStorage = almacenFalso();
    const circuito = {
      comps: [resistor('r1', 'R1'), { id: 'v1', type: 'vac', value: 10, phase: 0 }],
      wires: [cable('v1', 0, 'r1', 0)]
    };
    assert.strictEqual(S.save(circuito, { mode: 'ac', freq: 60, peak: true }), true);

    const leido = S.load();
    assert.ok(leido, 'no se pudo volver a leer');
    assert.strictEqual(leido.mode, 'ac');
    assert.strictEqual(leido.freq, 60);
    assert.strictEqual(leido.peak, true);
    assert.strictEqual(leido.circuit.comps.length, 2);
    assert.strictEqual(leido.circuit.wires.length, 1);
    sinAlmacen();
  });

  await test('los ajustes se corrigen: frecuencia 0 o negativa cae a 60, modo raro a CC', () => {
    globalThis.localStorage = almacenFalso();
    S.save({ comps: [resistor('r1', 'R1')], wires: [] }, { mode: 'otro', freq: 0 });
    const leido = S.load();
    assert.strictEqual(leido.mode, 'dc');
    assert.strictEqual(leido.freq, 60);
    sinAlmacen();
  });

  await test('de una versión anterior no se carga nada, y basura tampoco', () => {
    const a = almacenFalso();
    globalThis.localStorage = a;
    a.setItem(S.CLAVE, JSON.stringify({ v: 99, circuit: { comps: [], wires: [] } }));
    assert.strictEqual(S.load(), null, 'cargó algo de otra versión');
    a.setItem(S.CLAVE, '{roto');
    assert.strictEqual(S.load(), null, 'un JSON roto no devolvió null');
    a.setItem(S.CLAVE, JSON.stringify({ v: S.VERSION, circuit: { comps: 'no' } }));
    assert.strictEqual(S.load(), null, 'un circuito sin forma no devolvió null');
    sinAlmacen();
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
