'use strict';

// Run: node tests/strips.test.js
// Las TIRAS de la protoboard: la protoboard no une patas, une agujeros.
// Cada columna tiene dos tiras de cinco (a–e arriba, f–j abajo, separadas
// por el canal) y cada riel es una tira corrida. Hasta el 25 oct el motor
// unía sólo los dos extremos de cada cable, así que dos puentes metidos en
// la misma columna no se enteraban el uno del otro.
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

/* Un pliegue con su agujero: es lo que lo hace eléctrico. La coordenada
   da igual para esta prueba; el agujero es lo que cuenta. */
const via = (col, row, band = 0) => ({ x: 0, y: 0, col, row, band });

async function run() {
  const eng = await import(ENGINE);

  /* Dos integrados lejos el uno del otro: sus patas no comparten tira. */
  const base = () => {
    const lab = eng.createLab();
    const a = eng.addChip(lab, '7400', 2, true);
    const b = eng.addChip(lab, '7400', 30, true);
    return { lab, a, b };
  };
  const nets = lab => eng.buildNets(lab);

  /* ---------- 1 · las tiras no rompen nada ---------- */
  test('las patas de un mismo integrado no comparten tira', () => {
    const { lab, a } = base();
    const { netOf } = nets(lab);
    /* Un DIP va a caballo del canal: cada pata cae en una columna
       distinta, así que ninguna comparte tira con otra. Si esto fallara,
       el integrado se cortocircuitaría solo. */
    const vistos = new Set();
    for (let p = 1; p <= 14; p++) vistos.add(netOf(a.id, p));
    assert.equal(vistos.size, 14, 'catorce patas, catorce redes distintas');
  });

  test('dos integrados en columnas distintas no se tocan', () => {
    const { lab, a, b } = base();
    const { netOf } = nets(lab);
    assert.notEqual(netOf(a.id, 1), netOf(b.id, 1), 'sin cable de por medio no hay unión');
  });

  /* ---------- 2 · dos puentes en la misma columna ---------- */
  test('dos cables que doblan por la misma columna se unen', () => {
    const { lab, a, b } = base();
    /* Cable 1: pata 1 del A → pata 3 del A, doblando por la columna 20
       arriba. Cable 2: pata 1 del B → pata 3 del B, por la MISMA columna
       y la misma mitad. Antes eran dos redes; ahora son una. */
    assert.ok(eng.addWire(lab, { comp: a.id, pin: 1 }, { comp: a.id, pin: 3 }, [via(20, 'c')]));
    assert.ok(eng.addWire(lab, { comp: b.id, pin: 1 }, { comp: b.id, pin: 3 }, [via(20, 'd')]));
    const { netOf } = nets(lab);
    assert.equal(netOf(a.id, 1), netOf(b.id, 1), 'la columna 20 los une');
    assert.equal(netOf(a.id, 3), netOf(b.id, 3), 'y de paso une las otras dos patas');
  });

  test('el canal separa: la misma columna, mitades distintas, no se unen', () => {
    const { lab, a, b } = base();
    assert.ok(eng.addWire(lab, { comp: a.id, pin: 1 }, { comp: a.id, pin: 3 }, [via(20, 'c')]));
    assert.ok(eng.addWire(lab, { comp: b.id, pin: 1 }, { comp: b.id, pin: 3 }, [via(20, 'h')]));
    const { netOf } = nets(lab);
    assert.notEqual(netOf(a.id, 1), netOf(b.id, 1),
      'la c está arriba y la h abajo: el canal las separa, como en la placa');
  });

  test('bandas distintas no comparten tira', () => {
    const { lab, a, b } = base();
    assert.ok(eng.addWire(lab, { comp: a.id, pin: 1 }, { comp: a.id, pin: 3 }, [via(20, 'c', 0)]));
    assert.ok(eng.addWire(lab, { comp: b.id, pin: 1 }, { comp: b.id, pin: 3 }, [via(20, 'c', 1)]));
    const { netOf } = nets(lab);
    assert.notEqual(netOf(a.id, 1), netOf(b.id, 1), 'cada matriz apilada es otra placa');
  });

  /* ---------- 3 · un puente en la tira de una pata ---------- */
  test('un cable en la tira de una pata queda unido a ella', () => {
    const { lab, a, b } = base();
    /* La pata 1 del A cae en (col 2, fila e). Un cable del B que dobla
       por la columna 2, fila c, entra en ESA tira. */
    assert.ok(eng.addWire(lab, { comp: b.id, pin: 1 }, { comp: b.id, pin: 3 }, [via(2, 'c')]));
    const { netOf } = nets(lab);
    assert.equal(netOf(b.id, 1), netOf(a.id, 1),
      'el puente entra en la tira del pin 1, así que lo alcanza sin cable directo');
  });

  test('un cable en la columna de al lado NO alcanza la pata', () => {
    const { lab, a, b } = base();
    assert.ok(eng.addWire(lab, { comp: b.id, pin: 1 }, { comp: b.id, pin: 3 }, [via(3, 'c')]));
    const { netOf } = nets(lab);
    assert.notEqual(netOf(b.id, 1), netOf(a.id, 1), 'una columna más allá ya es otra tira');
  });

  /* ---------- 4 · los rieles ---------- */
  test('el riel es una tira corrida: dos puentes en él se unen', () => {
    const { lab, a, b } = base();
    assert.ok(eng.addWire(lab, { comp: a.id, pin: 1 }, { comp: a.id, pin: 3 },
      [{ x: 0, y: 0, col: 10, row: '+', band: 0, rail: 'bottom' }]));
    assert.ok(eng.addWire(lab, { comp: b.id, pin: 1 }, { comp: b.id, pin: 3 },
      [{ x: 0, y: 0, col: 40, row: '+', band: 0, rail: 'bottom' }]));
    const { netOf } = nets(lab);
    assert.equal(netOf(a.id, 1), netOf(b.id, 1), 'el mismo riel une aunque estén lejos');
  });

  test('los dos rieles son tiras distintas', () => {
    const { lab, a, b } = base();
    assert.ok(eng.addWire(lab, { comp: a.id, pin: 1 }, { comp: a.id, pin: 3 },
      [{ x: 0, y: 0, col: 10, row: '+', band: 0, rail: 'bottom' }]));
    assert.ok(eng.addWire(lab, { comp: b.id, pin: 1 }, { comp: b.id, pin: 3 },
      [{ x: 0, y: 0, col: 10, row: '−', band: 0, rail: 'bottom' }]));
    const { netOf } = nets(lab);
    assert.notEqual(netOf(a.id, 1), netOf(b.id, 1), 'el + y el − no se tocan');
  });

  /* ---------- 5 · empalmar en un agujero libre ---------- */
  test('un cable puede terminar en un agujero libre', () => {
    const { lab, a } = base();
    /* La punta no va a una pata: se queda enchufada en la columna 40,
       fila c. Eso es un empalme, y el cable tiene que existir. */
    const w = eng.addWire(lab, { comp: a.id, pin: 1 }, { col: 40, row: 'c', band: 0 });
    assert.ok(w, 'el cable se crea');
    assert.equal(w.b.comp, undefined, 'la punta no es una pata');
    assert.equal(w.b.col, 40);
    const { netOf, netOfEnd } = nets(lab);
    assert.equal(netOfEnd(w.b), netOf(a.id, 1), 'la punta está en la red del cable');
  });

  test('dos cables empalmados en la misma columna se unen', () => {
    const { lab, a, b } = base();
    assert.ok(eng.addWire(lab, { comp: a.id, pin: 1 }, { col: 40, row: 'c', band: 0 }));
    assert.ok(eng.addWire(lab, { comp: b.id, pin: 1 }, { col: 40, row: 'a', band: 0 }));
    const { netOf } = nets(lab);
    assert.equal(netOf(a.id, 1), netOf(b.id, 1),
      'la a y la c son la misma tira: los dos empalmes se juntan');
  });

  test('empalmar en una columna no une la de al lado', () => {
    const { lab, a, b } = base();
    assert.ok(eng.addWire(lab, { comp: a.id, pin: 1 }, { col: 40, row: 'c', band: 0 }));
    assert.ok(eng.addWire(lab, { comp: b.id, pin: 1 }, { col: 41, row: 'c', band: 0 }));
    const { netOf } = nets(lab);
    assert.notEqual(netOf(a.id, 1), netOf(b.id, 1), 'columnas distintas, tiras distintas');
  });

  test('un cable empalmado en un riel se une al riel', () => {
    const { lab, a, b } = base();
    assert.ok(eng.addWire(lab, { comp: a.id, pin: 1 }, { rail: 'bottom', row: '+', col: 12, band: 0 }));
    assert.ok(eng.addWire(lab, { comp: b.id, pin: 1 }, { rail: 'bottom', row: '+', col: 50, band: 0 }));
    const { netOf } = nets(lab);
    assert.equal(netOf(a.id, 1), netOf(b.id, 1), 'el riel corre de punta a punta');
  });

  test('la vista recibe el empalme como agujero, no como pata', () => {
    const { lab, a } = base();
    const w = eng.addWire(lab, { comp: a.id, pin: 1 }, { col: 40, row: 'c', band: 0 });
    eng.settle(lab);
    const board = eng.labToBoard(lab, lab.values);
    const out = board.wires.find(x => x.id === w.id);
    assert.ok(out, 'el cable sale en el montaje');
    assert.equal(out.b.kind, 'hole', 'y su punta se dibuja como agujero');
    assert.equal(out.b.col, 40);
    assert.ok(out.net && out.net !== 'N0', 'con su red resuelta, no un N0 de relleno');
  });

  /* ---------- 6 · un pliegue sin agujero no une nada ---------- */
  test('un pliegue sin agujero es sólo un doblez', () => {
    const { lab, a, b } = base();
    assert.ok(eng.addWire(lab, { comp: a.id, pin: 1 }, { comp: a.id, pin: 3 }, [{ x: 300, y: 90 }]));
    assert.ok(eng.addWire(lab, { comp: b.id, pin: 1 }, { comp: b.id, pin: 3 }, [{ x: 300, y: 90 }]));
    const { netOf } = nets(lab);
    assert.notEqual(netOf(a.id, 1), netOf(b.id, 1),
      'dos pliegues en el mismo punto del aire no se tocan: no hay agujero');
  });

  /* ---------- 6 · las claves ---------- */
  test('las dos mitades de una columna tienen claves distintas', () => {
    assert.notEqual(eng.holeKey(5, 'a'), eng.holeKey(5, 'f'));
    assert.equal(eng.holeKey(5, 'a'), eng.holeKey(5, 'e'), 'la a y la e son la misma tira');
    assert.equal(eng.holeKey(5, 'f'), eng.holeKey(5, 'j'), 'la f y la j también');
    assert.notEqual(eng.holeKey(5, 'c'), eng.holeKey(6, 'c'), 'columnas distintas, tiras distintas');
    assert.notEqual(eng.holeKey(5, 'c', 0), eng.holeKey(5, 'c', 1), 'bandas distintas, tiras distintas');
  });

  test('`endKey` distingue pata, agujero y riel', () => {
    assert.equal(eng.endKey({ comp: 'U1', pin: 3 }), 'p:U1:3');
    assert.equal(eng.endKey({ col: 7, row: 'c', band: 0 }), 'h:7:c:0');
    assert.equal(eng.endKey({ rail: 'bottom', row: '+', col: 7, band: 0 }), 'r:bottom:+:0');
    assert.equal(eng.endKey(null), '?');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
