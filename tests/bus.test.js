'use strict';

// Run: node tests/bus.test.js
//
// El BUS de la placa: ocho cables que van juntos y se dibujan como una
// sola línea gruesa con derivaciones, en vez de ocho cables sueltos.
//
// Lo que se comprueba, y por qué:
//
//   · qué cables forman un bus (mismos dos componentes, mismo
//     desplazamiento de pata en los dos extremos, racha contigua). Si
//     esta regla se equivocara, un bus se llevaría cables que no son del
//     puerto y el montaje mentiría;
//   · que agrupar **no cambia ni una red**: el bus es dibujo, no
//     electricidad. Se compara el reparto de patas en redes antes y
//     después, y tiene que ser idéntico;
//   · que el bus se encoge y desaparece cuando se quitan sus cables, en
//     vez de quedarse como una línea que no va a ninguna parte;
//   · que se borra y se deshace como es debido (borrar se lleva los
//     cables; deshacer deja los cables sueltos);
//   · que sobrevive al guardado, que es donde se pierden las cosas que
//     no se acuerdan de viajar.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = file => import(pathToFileURL(path.join(ROOT, file)).href);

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

(async () => {
  const E = await at('js/digital/lab/engine.js');

  /* Dos integrados con seis cables en paralelo entre las patas 1..6 de
     uno y las 1..6 del otro. Es el caso real: un puerto de 6 bits de un
     registro a otro integrado. (Las patas 7 y 14 son GND y VCC en un
     DIP-14 y se quedan fuera para que cada bit tenga su red.) */
  function par(extra = {}) {
    const lab = E.createLab();
    const u1 = E.addChip(lab, '7400', 2, true);
    const u2 = E.addChip(lab, '7400', 20, true);
    const ws = [];
    for (let p = 1; p <= 6; p++) {
      ws.push(E.addWire(lab, { comp: u1.id, pin: p }, { comp: u2.id, pin: p }));
    }
    for (const [k, v] of Object.entries(extra)) lab[k] = v;
    return { lab, u1, u2, ws };
  }

  const reparto = lab => {
    const { netOf } = E.buildNets(lab);
    const out = [];
    for (const c of lab.comps) {
      for (const p of E.pinsOf(c)) out.push(c.id + ':' + p + '=' + netOf(c.id, p));
    }
    return out.sort().join(',');
  };

  /* ---------- 1 · qué cables forman el bus ---------- */

  test('el bus coge la racha entera: seis cables', () => {
    const { lab, ws } = par();
    const run = E.busRun(lab, ws[3].id);
    assert.equal(run.length, 6, 'la racha tiene seis cables');
    assert.deepEqual(run.map(w => w.id), ws.map(w => w.id), 'y son esos seis, en orden');
  });

  test('un cable suelto no entra en el bus de otro puerto', () => {
    const { lab, u1, u2, ws } = par();
    /* Un cable más, del mismo u1 a un tercer integrado. */
    const u3 = E.addChip(lab, '7400', 40, true);
    E.addWire(lab, { comp: u1.id, pin: 5 }, { comp: u3.id, pin: 5 });
    const run = E.busRun(lab, ws[0].id);
    assert.equal(run.length, 6, 'siguen siendo seis: el de u3 no va con ellos');
    assert.ok(!run.some(w => w.a.comp === u3.id || w.b.comp === u3.id), 'u3 no aparece');
  });

  test('un cable cruzado sí se reconoce como paralelo', () => {
    /* Los mismos seis cables, pero dibujados del u2 al u1. */
    const lab = E.createLab();
    const u1 = E.addChip(lab, '7400', 2, true);
    const u2 = E.addChip(lab, '7400', 20, true);
    const ws = [];
    for (let p = 1; p <= 6; p++) {
      ws.push(E.addWire(lab, { comp: u2.id, pin: p }, { comp: u1.id, pin: p }));
    }
    const run = E.busRun(lab, ws[3].id);
    assert.equal(run.length, 6, 'el bus se reconoce aunque el cable esté dibujado al revés');
    assert.ok(run.includes(ws[3]), 'el cable pulsado está en su propio bus');
  });

  test('el bus se corta en el hueco y no se lleva lo que hay al otro lado', () => {
    const lab = E.createLab();
    const u1 = E.addChip(lab, '7400', 2, true);
    const u2 = E.addChip(lab, '7400', 20, true);
    E.addWire(lab, { comp: u1.id, pin: 1 }, { comp: u2.id, pin: 1 });
    E.addWire(lab, { comp: u1.id, pin: 2 }, { comp: u2.id, pin: 2 });
    /* Hueco: la pata 3 no está cableada. */
    const lejos = E.addWire(lab, { comp: u1.id, pin: 4 }, { comp: u2.id, pin: 4 });
    const run = E.busRun(lab, lejos.id);
    assert.equal(run.length, 1, 'el cable al otro lado del hueco va solo');
  });

  test('ocho es el tope de anchura', () => {
    const lab = E.createLab();
    const u1 = E.addChip(lab, '7400', 2, true);
    const u2 = E.addChip(lab, '7400', 20, true);
    /* Doce en racha: las patas 1..12 de un DIP-14, sin huecos. */
    let last = null;
    for (let p = 1; p <= 12; p++) last = E.addWire(lab, { comp: u1.id, pin: p }, { comp: u2.id, pin: p });
    assert.equal(E.busRun(lab, last.id, 8).length, 8, 'un bus de 12 se queda en 8');
    assert.ok(E.busRun(lab, last.id, 8).includes(last), 'y el cable pulsado sigue dentro');
  });

  /* ---------- 2 · agrupar no toca la electricidad ---------- */

  test('agrupar deja las redes exactamente igual', () => {
    const { lab, ws } = par();
    const antes = reparto(lab);
    const bus = E.addBus(lab, ws.map(w => w.id));
    assert.ok(bus, 'se creó el bus');
    assert.equal(bus.wires.length, 6);
    assert.equal(reparto(lab), antes, 'las redes no cambiaron ni una pata');
  });

  test('no se agrupa un cable solo ni cables de sitios distintos', () => {
    const { lab, u1, u2, ws } = par();
    assert.equal(E.addBus(lab, [ws[0].id]), null, 'uno solo no es un bus');
    const u3 = E.addChip(lab, '7400', 40, true);
    const otro = E.addWire(lab, { comp: u1.id, pin: 6 }, { comp: u3.id, pin: 6 });
    assert.equal(E.addBus(lab, [ws[0].id, otro.id]), null, 'de u1 a dos integrados distintos no es un bus');
    assert.equal(lab.buses.length, 0, 'no quedó nada a medias');
  });

  test('un cable no puede estar en dos buses', () => {
    const { lab, ws } = par();
    E.addBus(lab, [ws[0].id, ws[1].id]);
    assert.equal(E.addBus(lab, [ws[1].id, ws[2].id]), null, 'el segundo bus se rechaza');
    assert.equal(E.busOfWire(lab, ws[1].id).wires.length, 2, 'y sigue en el primero');
  });

  /* ---------- 3 · encogerse, borrarse y deshacerse ---------- */

  test('quitar un cable encoge el bus; quitar cinco lo deshace', () => {
    const { lab, ws } = par();
    E.addBus(lab, ws.map(w => w.id));
    E.removeWire(lab, ws[0].id);
    assert.equal(lab.buses[0].wires.length, 5, 'con cinco cables el bus sigue');
    for (const w of ws.slice(1, 4)) E.removeWire(lab, w.id);
    assert.equal(lab.buses.length, 1, 'con dos cables todavía es un bus');
    E.removeWire(lab, ws[5].id);
    assert.equal(lab.buses.length, 0, 'con uno solo se deshace');
  });

  test('Supr sobre un bus se lleva sus cables; deshacer los deja sueltos', () => {
    const a = par();
    E.addBus(a.lab, a.ws.map(w => w.id));
    const id = a.lab.buses[0].id;
    assert.equal(E.removeBus(a.lab, id), true);
    assert.equal(a.lab.wires.length, 0, 'borrar el bus borra sus cables');
    assert.equal(a.lab.buses.length, 0);

    const b = par();
    E.addBus(b.lab, b.ws.map(w => w.id));
    const id2 = b.lab.buses[0].id;
    assert.equal(E.ungroupBus(b.lab, id2), true);
    assert.equal(b.lab.wires.length, 6, 'deshacer el grupo no borra ni un cable');
    assert.equal(b.lab.buses.length, 0);
  });

  /* ---------- 4 · llegar a las vistas y sobrevivir al guardado ---------- */

  test('la vista recibe el bus con sus puntos y sus redes', () => {
    const { lab, ws } = par();
    E.settle(lab);
    E.addBus(lab, ws.map(w => w.id));
    const board = E.labToBoard(lab, new Map());
    assert.equal(board.buses.length, 1);
    const bus = board.buses[0];
    assert.equal(bus.bits, 6);
    assert.equal(bus.from.length, 6, 'seis puntos de origen');
    assert.equal(bus.to.length, 6, 'seis de destino');
    assert.equal(bus.wires.length, 6);
    assert.ok(bus.nets.every(n => n != null), 'cada bit tiene su red');
    assert.equal(new Set(bus.nets).size, 6, 'y las seis son distintas');
    assert.ok(bus.from.every(p => p && typeof p === 'object'), 'los puntos viajan resueltos');
  });

  test('el bus sobrevive al guardado y a la recarga', () => {
    const { lab, ws } = par();
    E.addBus(lab, ws.map(w => w.id));
    const guardado = JSON.parse(JSON.stringify({
      comps: lab.comps, wires: lab.wires, buses: lab.buses, counters: lab.counters, seq: lab.seq
    }));
    const otro = E.createLab();
    otro.comps = guardado.comps;
    otro.wires = guardado.wires;
    otro.buses = guardado.buses || [];
    otro.counters = guardado.counters;
    otro.seq = guardado.seq;
    assert.equal(otro.buses.length, 1, 'el bus volvió');
    assert.equal(E.busOfWire(otro, ws[2].id).wires.length, 6, 'y con sus seis cables');
    assert.equal(E.labToBoard(otro, new Map()).buses.length, 1, 'y llega a la vista');
  });

  test('un laboratorio viejo, sin buses, sigue funcionando', () => {
    const { lab, ws } = par();
    delete lab.buses;
    assert.deepEqual(E.busRun(lab, ws[0].id).map(w => w.id), ws.map(w => w.id));
    assert.equal(E.busOfWire(lab, ws[0].id), null);
    assert.equal(E.labToBoard(lab, new Map()).buses.length, 0);
    E.removeWire(lab, ws[0].id);
    assert.deepEqual(lab.buses, [], 'quitar un cable crea la lista vacía, no revienta');
  });

  console.log('');
  console.log(passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
