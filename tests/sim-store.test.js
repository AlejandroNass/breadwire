'use strict';

// Run: node tests/sim-store.test.js
//
// El guardado del simulador analógico es lo único del programa que toca
// `localStorage`, y por eso lo único que puede dejar la página en blanco
// al día siguiente: un JSON a medias, una versión vieja o un cable que
// apunta a una pieza que ya no está. Aquí se prueba la parte que se puede
// probar sin navegador (el saneado) y el camino completo con un
// `localStorage` de mentira.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');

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
    console.log('        ' + (e && e.message ? e.message.split('\n')[0] : e));
  }
}

/* Un localStorage de mentira: lo justo para que `store.js` no sepa que no
   hay navegador. */
function almacenFalso(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    getItem: k => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => { datos.set(k, String(v)); },
    removeItem: k => { datos.delete(k); },
    clear: () => datos.clear()
  };
}

async function run() {
  const M = await import(pathToFileURL(path.join(ROOT, 'js', 'sim', 'model.js')).href);

  /* El módulo lee `globalThis.localStorage` en cada llamada, así que se
     puede cambiar entre pruebas. */
  let falso = almacenFalso();
  globalThis.localStorage = falso;
  const S = await import(pathToFileURL(path.join(ROOT, 'js', 'sim', 'store.js')).href);

  test('un circuito recién montado va y vuelve igual', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 10, 10);
    const r = M.addComp(c, 'resistor', 60, 10);
    const led = M.addComp(c, 'led', 120, 10);
    M.addWire(c, { comp: v.id, pin: 0 }, { comp: r.id, pin: 0 });
    M.addWire(c, { comp: r.id, pin: 1 }, { comp: led.id, pin: 0 });
    assert.equal(S.save(c), true, 'no se guardó');
    const vuelta = S.load();
    assert.ok(vuelta, 'no se leyó');
    assert.equal(vuelta.comps.length, 3, 'piezas');
    assert.equal(vuelta.wires.length, 2, 'cables');
    assert.deepEqual(vuelta.comps.map(x => x.ref), ['V1', 'R1', 'D1'], 'referencias');
  });

  test('los valores de las piezas sobreviven al viaje', () => {
    const c = M.newCircuit();
    const r = M.addComp(c, 'resistor', 0, 0);
    r.value = 4700;
    r.rot = 90;
    const led = M.addComp(c, 'led', 40, 0);
    led.color = 'blue';
    const sw = M.addComp(c, 'switch', 80, 0);
    sw.closed = false;
    S.save(c);
    const v = S.load();
    assert.equal(v.comps.find(x => x.type === 'resistor').value, 4700);
    assert.equal(v.comps.find(x => x.type === 'resistor').rot, 90);
    assert.equal(v.comps.find(x => x.type === 'led').color, 'blue');
    assert.equal(v.comps.find(x => x.type === 'switch').closed, false);
  });

  test('no se guarda el resultado de la simulación', () => {
    const c = M.newCircuit();
    M.addComp(c, 'resistor', 0, 0);
    c.result = { ok: true, tensiones: { a: 1 } };
    S.save(c);
    const bruto = JSON.parse(globalThis.localStorage.getItem(S.CLAVE));
    assert.equal(bruto.circuit.result, undefined, 'se coló el resultado');
    assert.ok(bruto.at > 0, 'no se apunta cuándo se guardó');
  });

  test('un cable que apunta a una pieza que no existe se descarta', () => {
    const c = M.newCircuit();
    const r = M.addComp(c, 'resistor', 0, 0);
    c.wires.push({ id: 'w1', a: { comp: r.id, pin: 0 }, b: { comp: 'fantasma', pin: 1 } });
    const limpio = S.sane(c);
    assert.equal(limpio.comps.length, 1);
    assert.equal(limpio.wires.length, 0, 'el cable huérfano debería caer');
  });

  test('una pieza de un tipo que no existe se descarta', () => {
    const limpio = S.sane({ comps: [{ id: 'x', type: 'transbordador' }], wires: [] });
    assert.equal(limpio.comps.length, 0);
  });

  test('lo que no es un circuito devuelve null en vez de romper', () => {
    for (const basura of [null, undefined, 42, 'hola', {}, { comps: 'no' }, { comps: [], wires: 'no' }]) {
      assert.equal(S.sane(basura), null, 'debería rechazar ' + JSON.stringify(basura));
    }
  });

  test('un JSON roto en el almacén no rompe la carga', () => {
    globalThis.localStorage.setItem(S.CLAVE, '{"v":1,"circuit":{');
    assert.equal(S.load(), null);
  });

  test('una versión vieja se MIGRA; una del futuro se rechaza', () => {
    /* Antes se tiraba: un circuito guardado antes de que existiera el campo
       `v` desaparecía al recargar sin decir nada. Ahora se pasa por `sane()`,
       que rellena lo que falta. Uno del futuro no se toca: leerlo a medias
       es peor que no leerlo. */
    globalThis.localStorage.setItem(S.CLAVE, JSON.stringify({
      v: 0, circuit: { comps: [{ id: 'r1', type: 'resistor', value: 2200 }], wires: [], seq: {} }
    }));
    const viejo = S.load();
    assert.ok(viejo, 'la versión 0 debería migrarse, no tirarse');
    assert.equal(viejo.comps.length, 1, 'la pieza se perdió en la migración');
    assert.equal(viejo.comps[0].value, 2200, 'el valor se perdió en la migración');

    /* Sin campo `v`, como los guardados anteriores al campo. */
    globalThis.localStorage.setItem(S.CLAVE, JSON.stringify({
      circuit: { comps: [{ id: 'r2', type: 'resistor', value: 1000 }], wires: [], seq: {} }
    }));
    assert.ok(S.load(), 'un guardado sin versión debería migrarse');

    /* Del futuro: no. */
    globalThis.localStorage.setItem(S.CLAVE, JSON.stringify({
      v: S.VERSION + 1, circuit: { comps: [], wires: [], seq: {} }
    }));
    assert.equal(S.load(), null, 'una versión del futuro no se debe leer');
  });

  test('sin almacén (modo privado) guardar no revienta', () => {
    const antes = globalThis.localStorage;
    globalThis.localStorage = {
      getItem: () => { throw new Error('bloqueado'); },
      setItem: () => { throw new Error('bloqueado'); },
      removeItem: () => { throw new Error('bloqueado'); }
    };
    assert.equal(S.save(M.newCircuit()), false, 'debería decir que no guardó');
    assert.equal(S.load(), null, 'debería devolver null');
    assert.equal(S.savedAt(), 0);
    globalThis.localStorage = antes;
  });

  test('«olvidar» deja el almacén sin el circuito', () => {
    S.save(M.newCircuit());
    assert.ok(globalThis.localStorage.getItem(S.CLAVE), 'debería haber algo guardado');
    S.forget();
    assert.equal(globalThis.localStorage.getItem(S.CLAVE), null);
    assert.equal(S.load(), null);
  });

  test('las referencias se renumeran desde lo guardado, no desde cero', () => {
    const c = M.newCircuit();
    const r1 = M.addComp(c, 'resistor', 0, 0);
    const r2 = M.addComp(c, 'resistor', 0, 40);
    assert.deepEqual([r1.ref, r2.ref], ['R1', 'R2']);
    S.save(c);
    const v = S.load();
    assert.equal(v.seq.R, 2, 'el contador de resistencias debería ir por 2');
    /* Y al seguir montando sobre lo cargado, la siguiente es R3. */
    const r3 = M.addComp(v, 'resistor', 0, 80);
    assert.equal(r3.ref, 'R3');
  });

  test('un circuito vacío es un circuito válido, no un error', () => {
    const limpio = S.sane({ comps: [], wires: [], seq: {} });
    assert.deepEqual(limpio, { comps: [], wires: [], seq: {} });
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
