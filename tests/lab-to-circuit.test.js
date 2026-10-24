'use strict';

// Run: node tests/lab-to-circuit.test.js
//
// La placa como fuente: montar en el 2D/3D y que de ahí salgan el
// esquemático y la tabla. Se comprueba con el caso más pequeño que tiene
// todo lo que importa: un 7408, dos interruptores y un LED.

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
  const E = await at('js/digital/lab/engine.js');
  const C = await at('js/digital/circuit.js');
  const T = await at('js/digital/lab/tocircuit.js');

  /* Montaje mínimo: 7408 con A y B a las patas 1 y 2, y la 3 al LED. */
  function andLab() {
    const lab = E.createLab();
    const u = E.addChip(lab, '7408', 4, true);
    const a = E.addSwitch(lab);
    const b = E.addSwitch(lab);
    const led = E.addLed(lab);
    E.addWire(lab, { comp: a.id, pin: 1 }, { comp: u.id, pin: 1 });
    E.addWire(lab, { comp: b.id, pin: 1 }, { comp: u.id, pin: 2 });
    E.addWire(lab, { comp: u.id, pin: 3 }, { comp: led.id, pin: 1 });
    return { lab, u, a, b, led };
  }

  test('un 7408 cableado a mano se convierte en su esquemático', () => {
    const { lab, u } = andLab();
    const { circuit, notes } = T.labToCircuit(lab);
    const chips = circuit.comps.filter(c => c.kind === 'chip');
    const ins = circuit.comps.filter(c => c.kind === 'in');
    const outs = circuit.comps.filter(c => c.kind === 'out');
    assert.equal(chips.length, 1, 'un integrado en el plano');
    assert.equal(chips[0].chip, '7408', 'es el 7408');
    assert.equal(ins.length, 2, 'dos entradas');
    assert.deepEqual(ins.map(c => c.name).sort(), ['A', 'B'], 'se llaman A y B');
    assert.equal(outs.length, 1, 'una salida');
    assert.equal(outs[0].name, 'Y0');
    assert.deepEqual(notes, [], 'sin avisos');
    assert.equal(u.name, undefined === u.name ? u.name : u.name, '');
  });

  test('los interruptores y el LED quedan nombrados en la placa', () => {
    const { lab, a, b, led } = andLab();
    T.labToCircuit(lab);
    assert.equal(a.name, 'A', 'el primer interruptor es A');
    assert.equal(b.name, 'B', 'el segundo es B');
    assert.equal(led.name, 'Y0', 'el LED es Y0');
  });

  test('los cables de la placa son cables del plano, y la lógica es la del 7408', () => {
    const { lab } = andLab();
    const { circuit } = T.labToCircuit(lab);
    /* Tres redes con dos patas cada una: SW→1, SW→2 y 3→LED. */
    assert.equal(circuit.wires.length, 3, 'tres cables');
    const res = C.outputsOf(circuit, { A: 1, B: 1 });
    assert.equal(res.outputs.Y0, 1, '1 AND 1 = 1');
    assert.equal(C.outputsOf(circuit, { A: 1, B: 0 }).outputs.Y0, 0, '1 AND 0 = 0');
    assert.equal(C.outputsOf(circuit, { A: 0, B: 1 }).outputs.Y0, 0);
    assert.equal(C.outputsOf(circuit, { A: 0, B: 0 }).outputs.Y0, 0);
  });

  test('un NAND cableado da la tabla del NAND', () => {
    const lab = E.createLab();
    const u = E.addChip(lab, '7400', 4, true);
    const a = E.addSwitch(lab), b = E.addSwitch(lab), led = E.addLed(lab);
    E.addWire(lab, { comp: a.id, pin: 1 }, { comp: u.id, pin: 1 });
    E.addWire(lab, { comp: b.id, pin: 1 }, { comp: u.id, pin: 2 });
    E.addWire(lab, { comp: u.id, pin: 3 }, { comp: led.id, pin: 1 });
    const { circuit } = T.labToCircuit(lab);
    assert.equal(C.outputsOf(circuit, { A: 1, B: 1 }).outputs.Y0, 0, '1 NAND 1 = 0');
    assert.equal(C.outputsOf(circuit, { A: 1, B: 0 }).outputs.Y0, 1);
    assert.equal(C.outputsOf(circuit, { A: 0, B: 0 }).outputs.Y0, 1);
  });

  test('la salida del integrado también puede ir a dos sitios', () => {
    /* Una red con tres patas: la salida del 7408 y dos LED. `addWire` sólo
       une salida con entrada, así que tienen que salir dos cables en
       estrella desde la pata 3. */
    const lab = E.createLab();
    const u = E.addChip(lab, '7408', 4, true);
    const a = E.addSwitch(lab), b = E.addSwitch(lab);
    const l1 = E.addLed(lab), l2 = E.addLed(lab);
    E.addWire(lab, { comp: a.id, pin: 1 }, { comp: u.id, pin: 1 });
    E.addWire(lab, { comp: b.id, pin: 1 }, { comp: u.id, pin: 2 });
    E.addWire(lab, { comp: u.id, pin: 3 }, { comp: l1.id, pin: 1 });
    E.addWire(lab, { comp: l1.id, pin: 1 }, { comp: l2.id, pin: 1 });
    const { circuit, notes } = T.labToCircuit(lab);
    assert.deepEqual(notes, [], 'sin avisos');
    const outs = circuit.comps.filter(c => c.kind === 'out').map(c => c.name).sort();
    assert.deepEqual(outs, ['Y0', 'Y1'], 'dos salidas');
    const both = C.outputsOf(circuit, { A: 1, B: 1 }).outputs;
    assert.equal(both.Y0, 1, 'Y0 enciende');
    assert.equal(both.Y1, 1, 'Y1 enciende');
  });

  test('dos salidas peleando se avisan y no se dibujan', () => {
    const lab = E.createLab();
    const u1 = E.addChip(lab, '7408', 4, true);
    const u2 = E.addChip(lab, '7408', 20, true);
    const a = E.addSwitch(lab), led = E.addLed(lab);
    E.addWire(lab, { comp: a.id, pin: 1 }, { comp: u1.id, pin: 1 });
    E.addWire(lab, { comp: a.id, pin: 1 }, { comp: u2.id, pin: 1 });
    /* Las dos patas 3 (salidas) al mismo LED: cortocircuito. */
    E.addWire(lab, { comp: u1.id, pin: 3 }, { comp: led.id, pin: 1 });
    E.addWire(lab, { comp: u2.id, pin: 3 }, { comp: led.id, pin: 1 });
    const { notes } = T.labToCircuit(lab);
    assert.ok(notes.some(n => n.kind === 'short'), 'avisa del cortocircuito');
  });

  test('una red sin nadie que la mande no se dibuja (y se dice)', () => {
    /* Dos entradas cableadas entre sí: la red no la manda nadie, así que en
       el plano no hay cable que tender (allí sólo se une salida con entrada). */
    const lab = E.createLab();
    const u1 = E.addChip(lab, '7408', 4, true);
    const u2 = E.addChip(lab, '7408', 20, true);
    E.addWire(lab, { comp: u1.id, pin: 1 }, { comp: u2.id, pin: 1 });
    const { circuit, notes } = T.labToCircuit(lab);
    assert.ok(notes.some(n => n.kind === 'floating'), 'avisa de la red sin dueño');
    assert.equal(circuit.wires.length, 0, 'no se inventa un cable');
  });

  test('VCC y GND no se dibujan como cables', () => {
    const { lab, u } = andLab();
    const v = E.addVcc(lab), g = E.addGnd(lab);
    E.addWire(lab, { comp: v.id, pin: 1 }, { comp: u.id, pin: 14 });
    E.addWire(lab, { comp: g.id, pin: 1 }, { comp: u.id, pin: 7 });
    const { circuit } = T.labToCircuit(lab);
    /* Siguen siendo tres cables: la alimentación es implícita. */
    assert.equal(circuit.wires.length, 3, 'la alimentación no añade cables');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
