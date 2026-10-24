'use strict';

// Run: node tests/table-to-board.test.js
//
// El camino de ida, que es el que el usuario pide como ejemplo: la tabla de
// una AND → esquemático con la compuerta → placa con un 7408 y sus tres
// patas en su sitio (1 y 2 entradas, 3 salida), no un dibujo cualquiera.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}
async function at(file) { return import(pathToFileURL(path.join(ROOT, file)).href); }

async function run() {
  const C = await at('js/digital/circuit.js');
  const B = await at('js/digital/board.js');
  const G = await at('js/digital/gates.js');

  /* Un circuito de compuertas como el que genera la tabla. */
  function gateCircuit(type, nIns = 2) {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 40, 60);
    const b = C.addInput(c, 'B', 40, 140);
    const g = C.addGate(c, type, nIns, 240, 100);
    const y = C.addOutput(c, 'Y0', 460, 100);
    for (let i = 0; i < nIns; i++) C.addWire(c, { comp: i ? b.id : a.id, pin: 0 }, { comp: g.id, pin: i });
    /* La salida de una compuerta es la pata nIns: las de entrada son 0..nIns−1. */
    C.addWire(c, { comp: g.id, pin: nIns }, { comp: y.id, pin: 0 });
    return { c, a, b, g, y };
  }

  test('una AND llega a la placa como un 7408', () => {
    const { c } = gateCircuit('and');
    const board = B.buildBoard(C.toNetlist(c));
    assert.equal(board.chips.length, 1, 'un solo integrado');
    assert.equal(board.chips[0].chip, '7408', 'y es el 7408');
    assert.equal(board.chips[0].units.length, 1, 'una compuerta usada del integrado');
  });

  test('el 7408 queda con A y B en las patas 1 y 2, y la salida en la 3', () => {
    const { c } = gateCircuit('and');
    const board = B.buildBoard(C.toNetlist(c));
    const chip = board.chips[0];
    const unit = chip.units[0];
    assert.deepEqual(unit.ins, [1, 2], 'las entradas van a 1 y 2');
    assert.equal(unit.out, 3, 'la salida va a la 3');

    /* Y cada pata, en la red que le toca: la de A, la de B y la de Y0. */
    const netDePata = pin => {
      for (const [net, list] of board.points) {
        if (list.some(p => p.kind === 'pin' && p.chip === chip && p.pin === pin)) return net;
      }
      return null;
    };
    const netDeSwitch = name => {
      for (const [net, list] of board.points) {
        if (list.some(p => p.kind === 'switch' && p.sw && p.sw.name === name)) return net;
      }
      return null;
    };
    assert.equal(netDePata(1), netDeSwitch('A'), 'la pata 1 es la red de A');
    assert.equal(netDePata(2), netDeSwitch('B'), 'la pata 2 es la red de B');
    const netY = [...board.points.keys()].find(n => (board.points.get(n) || [])
      .some(p => p.kind === 'led' && p.led && p.led.name === 'Y0'));
    assert.equal(netDePata(3), netY, 'la pata 3 es la red de Y0');
  });

  test('cada compuerta va al integrado que la tiene de verdad', () => {
    assert.equal(G.chipForGate('and', 2), '7408', 'AND de 2 → 7408');
    assert.equal(G.chipForGate('or', 2), '7432', 'OR de 2 → 7432');
    assert.equal(G.chipForGate('not', 1), '7404', 'NOT → 7404');
    assert.equal(G.chipForGate('nand', 2), '7400', 'NAND de 2 → 7400');
    assert.equal(G.chipForGate('nand', 3), '7410', 'NAND de 3 → 7410');
    assert.equal(G.chipForGate('xor', 2), '7486', 'XOR → 7486');
  });

  test('la NOR de 2 va al 7402 y la de 3 se monta con OR + inversora', () => {
    const { c } = gateCircuit('nor', 2);
    const board = B.buildBoard(C.toNetlist(c));
    assert.deepEqual(board.chips.map(x => x.chip), ['7402'], 'NOR de 2 → 7402');

    const c3 = C.newCircuit();
    const a = C.addInput(c3, 'A', 40, 60), b = C.addInput(c3, 'B', 40, 140), d = C.addInput(c3, 'C', 40, 220);
    const g = C.addGate(c3, 'nor', 3, 240, 140);
    const y = C.addOutput(c3, 'Y0', 460, 140);
    C.addWire(c3, { comp: a.id, pin: 0 }, { comp: g.id, pin: 0 });
    C.addWire(c3, { comp: b.id, pin: 0 }, { comp: g.id, pin: 1 });
    C.addWire(c3, { comp: d.id, pin: 0 }, { comp: g.id, pin: 2 });
    C.addWire(c3, { comp: g.id, pin: 3 }, { comp: y.id, pin: 0 });
    const board3 = B.buildBoard(C.toNetlist(c3));
    const tipos = board3.chips.map(x => x.chip).sort();
    assert.ok(tipos.includes('7432'), 'hay un 7432 (la OR)');
    assert.ok(tipos.includes('7404'), 'y un 7404 (la inversora)');
  });

  test('dos AND distintas comparten un solo 7408', () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 40, 40), b = C.addInput(c, 'B', 40, 120);
    const g1 = C.addGate(c, 'and', 2, 240, 40);
    const g2 = C.addGate(c, 'and', 2, 240, 160);
    const y0 = C.addOutput(c, 'Y0', 460, 40), y1 = C.addOutput(c, 'Y1', 460, 160);
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: g1.id, pin: 0 });
    C.addWire(c, { comp: b.id, pin: 0 }, { comp: g1.id, pin: 1 });
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: g2.id, pin: 0 });
    C.addWire(c, { comp: b.id, pin: 0 }, { comp: g2.id, pin: 1 });
    C.addWire(c, { comp: g1.id, pin: 2 }, { comp: y0.id, pin: 0 });
    C.addWire(c, { comp: g2.id, pin: 2 }, { comp: y1.id, pin: 0 });
    const board = B.buildBoard(C.toNetlist(c));
    assert.equal(board.chips.length, 1, 'un 7408 para las dos');
    assert.equal(board.chips[0].units.length, 2, 'con dos compuertas usadas');
    const ins = board.chips[0].units.map(u => u.ins).flat().sort((x, y) => x - y);
    assert.deepEqual(ins, [1, 2, 4, 5], 'las cuatro entradas del 7408: 1, 2, 4 y 5');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
