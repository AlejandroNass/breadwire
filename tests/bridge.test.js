'use strict';

// Run: node --experimental-vm-modules tests/bridge.test.js
//
// El puente entre las cuatro vistas: una pieza de BIBLIOTECA dibujada en
// el esquemático (un multiplexor, una RAM, un contador, un 74LS…) tiene
// que bajar a la placa como un módulo con patas, simular con el MISMO
// `evalLib` que usa el plano y dibujarse igual en 2D y en 3D.
//
// Lo que se comprueba aquí es justo lo que no se ve en una captura:
//
//   1. `syncModules` crea un módulo por pieza y no duplica al repetir.
//   2. El módulo tiene las patas de su definición, contadas como un DIP.
//   3. `settle` resuelve el módulo: lo que entra por sus patas sale por
//      su salida, con la misma tabla que en el esquemático.
//   4. Al borrar la pieza del plano, el módulo desaparece de la placa.
//   5. `labToBoard` entrega el módulo con forma de integrado, que es lo
//      que comen las vistas 2D y 3D.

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
  const C = await import(mod('circuit.js'));
  const L = await import(mod('lab/engine.js'));
  const B = await import(mod('board.js'));
  const T = await import(mod('table.js'));
  const LB = await import(mod('lib.js'));
  const K = await import(mod('lab/links.js'));

  const val = (lab, id, pin) => {
    const net = lab.netOf(id, pin);
    return lab.values.get(net) ? 1 : 0;
  };

  /* Un multiplexor de 2 canales y 1 bit: E0, E1, SEL, S. Es la pieza más
     pequeña que ya tiene patas de entrada y de salida a la vez. */
  function fixture() {
    const c = C.newCircuit();
    const mux = C.addLib(c, 'mux', 200, 120, { bits: 1, selBits: 1 });
    const lab = L.createLab();
    const added = L.syncModules(lab, c);
    const module = lab.comps.find(x => x.kind === 'module');
    return { c, mux, lab, module, added };
  }

  /* ---------- 1 · el puente crea y no duplica ---------- */
  test('syncModules: una pieza de biblioteca baja a la placa como módulo', () => {
    const { lab, module, added } = fixture();
    assert.equal(added.added, 1, 'se añade un módulo');
    assert.ok(module, 'hay un módulo en el laboratorio');
    assert.equal(module.lib, 'mux', 'conserva el tipo de la pieza');
    assert.equal(L.pinsOf(module).length, 4, 'el DIP del mux tiene 4 patas');
  });

  test('syncModules: repetir la sincronización no duplica el módulo', () => {
    const { c, lab } = fixture();
    const again = L.syncModules(lab, c);
    assert.equal(again.added, 0, 'no añade ninguno nuevo');
    assert.equal(again.removed, 0, 'no quita ninguno');
    assert.equal(lab.comps.filter(x => x.kind === 'module').length, 1, 'sigue habiendo uno');
  });

  test('syncModules: los parámetros del plano viajan al módulo', () => {
    const { c, mux, lab } = fixture();
    mux.bits = 4;
    L.syncModules(lab, c);
    const module = lab.comps.find(x => x.kind === 'module');
    assert.equal(module.bits, 4, 'el módulo pasa a 4 bits de datos');
    assert.equal(L.pinsOf(module).length, 4, 'las patas no cambian al ensanchar los datos');
  });

  /* ---------- 2 · el módulo simula como el esquemático ---------- */
  test('settle: el módulo conmuta con sus patas, como en el plano', () => {
    const { lab, module } = fixture();
    const vcc = L.addVcc(lab);
    const gnd = L.addGnd(lab);
    const sel = L.addSwitch(lab, 'SEL');
    const led = L.addLed(lab, 'Y');

    /* E0 = 1, E1 = 0, SEL = interruptor, S = LED */
    L.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: module.id, pin: 1 });
    L.addWire(lab, { comp: gnd.id, pin: 1 }, { comp: module.id, pin: 2 });
    L.addWire(lab, { comp: sel.id, pin: 1 }, { comp: module.id, pin: 3 });
    L.addWire(lab, { comp: module.id, pin: 4 }, { comp: led.id, pin: 1 });

    L.settle(lab);
    assert.equal(val(lab, led.id, 1), 1, 'con SEL=0 se ve E0 = 1');

    sel.closed = true;
    L.settle(lab);
    assert.equal(val(lab, led.id, 1), 0, 'con SEL=1 se ve E1 = 0');

    /* La misma conmutación resuelta por el motor del esquemático. */
    const c = C.newCircuit();
    const mux = C.addLib(c, 'mux', 200, 120, { bits: 1, selBits: 1 });
    const a = C.addInput(c, 'A', 120, 80);
    const b = C.addInput(c, 'B', 120, 160);
    const selIn = C.addInput(c, 'C', 120, 240);
    const pins = LB.libPins(mux);
    const in0 = pins.findIndex(p => p.name === 'E0');
    const in1 = pins.findIndex(p => p.name === 'E1');
    const inSel = pins.findIndex(p => p.name === 'SEL');
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: mux.id, pin: in0 });
    C.addWire(c, { comp: b.id, pin: 0 }, { comp: mux.id, pin: in1 });
    C.addWire(c, { comp: selIn.id, pin: 0 }, { comp: mux.id, pin: inSel });
    const sPin = pins.findIndex(p => p.name === 'S');
    const nets = C.buildNets(c);
    const row = env => C.valueAtPin(c, nets, C.evaluate(c, env, nets).values, mux, sPin);
    assert.equal(row({ A: 0, B: 1, C: 0 }), 0, 'con SEL=0 el plano ve E0 = 0');
    assert.equal(row({ A: 0, B: 1, C: 1 }), 1, 'con SEL=1 el plano ve E1 = 1');
  });

  test('settle: un módulo secuencial captura en el flanco de CLK', () => {
    const c = C.newCircuit();
    C.addLib(c, 'dff', 200, 120, { bits: 1 });
    const lab = L.createLab();
    L.syncModules(lab, c);
    const ff = lab.comps.find(x => x.kind === 'module');

    /* D = 1, CLK = interruptor, R = GND, Q = LED */
    const vcc = L.addVcc(lab);
    const gnd = L.addGnd(lab);
    const clk = L.addSwitch(lab, 'CLK');
    const led = L.addLed(lab, 'Q');
    L.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: ff.id, pin: 1 });
    L.addWire(lab, { comp: clk.id, pin: 1 }, { comp: ff.id, pin: 2 });
    L.addWire(lab, { comp: gnd.id, pin: 1 }, { comp: ff.id, pin: 3 });
    L.addWire(lab, { comp: ff.id, pin: 4 }, { comp: led.id, pin: 1 });

    L.settle(lab);
    assert.equal(val(lab, led.id, 1), 0, 'sin flanco todavía no hay nada capturado');

    clk.closed = true;                      // flanco de subida
    L.settle(lab);
    assert.equal(val(lab, led.id, 1), 1, 'en el flanco captura D = 1');

    clk.closed = false;
    L.settle(lab);
    assert.equal(val(lab, led.id, 1), 1, 'y lo conserva al bajar el reloj');
  });

  /* ---------- 3 · ida y vuelta con el borrado ---------- */
  test('syncModules: al borrar la pieza del plano se desmonta el módulo', () => {
    const { c, mux, lab, module } = fixture();
    const led = L.addLed(lab, 'Y');
    L.addWire(lab, { comp: module.id, pin: 4 }, { comp: led.id, pin: 1 });
    c.comps = c.comps.filter(x => x.id !== mux.id);
    const res = L.syncModules(lab, c);
    assert.equal(res.removed, 1, 'se quita el módulo');
    assert.equal(lab.comps.filter(x => x.kind === 'module').length, 0, 'no queda ninguno');
    assert.equal(lab.wires.length, 0, 'sus cables también se van');
  });

  /* ---------- 4 · la placa lo ve como un integrado ---------- */
  test('labToBoard: el módulo llega a 2D y 3D con forma de integrado', () => {
    const { lab } = fixture();
    L.settle(lab);
    const board = L.labToBoard(lab, lab.values);
    const item = board.chips.find(x => x.module);
    assert.ok(item, 'el módulo está entre los integrados de la placa');
    assert.equal(item.def.pins, 4, 'la vista sabe cuántas patas tiene');
    assert.equal(item.def.pinNames[3], 'SEL', 'y cómo se llama cada pata');
    assert.equal(item.title, 'Multiplexor', 'con el nombre de la pieza');

    /* La geometría de agujeros funciona igual que con un DIP de verdad. */
    const h1 = B.pinHole(item, 1);
    const h4 = B.pinHole(item, 4);
    assert.equal(h1.row, 'e', 'la pata 1 cae en la fila e');
    assert.equal(h4.row, 'f', 'la pata 4 cae en la fila f');
    assert.equal(h4.col, item.col + 0, 'y en la primera columna del cuerpo');
  });

  /* ---------- 5 · nada de esto rompe el puente de siempre ---------- */
  test('labFromNetlist + syncModules: compuertas y módulos conviven', () => {
    const cells = T.makeCells(2, 1);
    cells[3][0] = 1;                       // A·B
    const c = C.fromTable(cells, 2, 1, 'sop');
    const board = B.buildBoard(C.toNetlist(c));
    const lab = L.labFromBoard(board);
    const before = lab.comps.filter(x => x.kind === 'chip').length;
    C.addLib(c, 'mux', 400, 60, { bits: 1, selBits: 1 });
    L.syncModules(lab, c);
    assert.equal(lab.comps.filter(x => x.kind === 'chip').length, before, 'los integrados siguen');
    assert.equal(lab.comps.filter(x => x.kind === 'module').length, 1, 'y el módulo se suma');
    L.settle(lab);
    assert.ok(lab.errors.length === 0, 'sin conflictos de patas');
  });

  /* ---------- el camino de vuelta: placa → esquemático ---------- */
  // Sin esto, un cable tendido a mano en el 2D se queda en el 2D y las
  // cuatro vistas dejan de ser el mismo circuito.
  function conPlaca() {
    const cells = T.makeCells(3, 1);
    for (const m of [3, 5, 6, 7]) cells[m][0] = 1;
    const c = C.fromTable(cells, 3, 1, 'sop');
    const board = B.buildBoard(C.toNetlist(c));
    const lab = L.labFromBoard(board);
    K.linkLabToCircuit(c, lab);
    return { c, lab, board };
  }

  test('vuelta: cada pata de la placa sabe de qué red del circuito viene', () => {
    const { lab } = conPlaca();
    const chips = lab.comps.filter(x => x.kind === 'chip');
    assert.ok(chips.length >= 2, 'el montaje tiene integrados');
    for (const chip of chips) {
      assert.ok(chip.pinNet, chip.id + ' trae pinNet');
      assert.ok(Object.keys(chip.pinNet).length > 0, chip.id + ' tiene patas con red');
      for (const pin of Object.keys(chip.pinNet)) {
        assert.ok(chip.pinSide[pin] === 'in' || chip.pinSide[pin] === 'out',
          chip.id + ' pata ' + pin + ' sabe de qué lado está');
      }
    }
  });

  test('vuelta: con compuertas de dos entradas, todas las patas mapean', () => {
    /* A·B: una sola compuerta de dos entradas, sin nada que partir. */
    const cells = T.makeCells(2, 1);
    cells[3][0] = 1;
    const c = C.fromTable(cells, 2, 1, 'sop');
    const lab = L.labFromBoard(B.buildBoard(C.toNetlist(c)));
    K.linkLabToCircuit(c, lab);
    for (const chip of lab.comps.filter(x => x.kind === 'chip')) {
      const sin = Object.keys(chip.pinNet).filter(p => !chip._cpin || !chip._cpin[p]);
      assert.deepEqual(sin, [], chip.id + ' tiene patas sin vuelta: ' + sin.join(', '));
    }
    /* Y la pata que devuelve es una pata REAL del circuito. */
    for (const chip of lab.comps.filter(x => x.kind === 'chip')) {
      for (const [pin, p] of Object.entries(chip._cpin || {})) {
        const comp = C.compById(c, p.comp);
        assert.ok(comp, chip.id + ':' + pin + ' apunta a ' + p.comp + ', que existe');
        assert.ok(p.pin >= 0 && p.pin < C.pinCount(comp), chip.id + ':' + pin + ' apunta a una pata válida');
      }
    }
  });

  test('vuelta: un cable tendido en la placa aparece en el esquemático', () => {
    const { c, lab } = conPlaca();
    const antes = c.wires.length;
    /* Se busca una salida y una entrada de patas distintas que no estén
       ya unidas: es lo que hace el usuario al cablear. */
    const patas = [];
    for (const chip of lab.comps.filter(x => x.kind === 'chip')) {
      for (const [pin, p] of Object.entries(chip._cpin || {})) {
        patas.push({ lab: { comp: chip.id, pin: Number(pin) }, cir: p, side: chip.pinSide[pin] });
      }
    }
    const out = patas.find(x => x.side === 'out');
    const inn = patas.find(x => x.side === 'in' && x.cir.comp !== out.cir.comp);
    assert.ok(out && inn, 'hay una salida y una entrada que no son la misma compuerta');
    const ok = K.wireToCircuit(c, lab, out.lab, inn.lab);
    assert.equal(ok, true, 'el cable entra en el esquemático');
    assert.equal(c.wires.length, antes + 1, 'una conexión más en el plano');
    /* Y el cable nuevo une justo esas dos patas. */
    const w = c.wires[c.wires.length - 1];
    const par = [w.a.comp + ':' + w.a.pin, w.b.comp + ':' + w.b.pin].sort().join(' ');
    const quiero = [out.cir.comp + ':' + out.cir.pin, inn.cir.comp + ':' + inn.cir.pin].sort().join(' ');
    assert.equal(par, quiero, 'une las patas que se tocaron en la placa');
  });

  test('vuelta: borrar ese cable en la placa lo quita del esquemático', () => {
    const { c, lab } = conPlaca();
    const patas = [];
    for (const chip of lab.comps.filter(x => x.kind === 'chip')) {
      for (const [pin, p] of Object.entries(chip._cpin || {})) {
        patas.push({ lab: { comp: chip.id, pin: Number(pin) }, cir: p, side: chip.pinSide[pin] });
      }
    }
    const out = patas.find(x => x.side === 'out');
    const inn = patas.find(x => x.side === 'in' && x.cir.comp !== out.cir.comp);
    K.wireToCircuit(c, lab, out.lab, inn.lab);
    const con = c.wires.length;
    const ok = K.wireFromCircuit(c, lab, out.lab, inn.lab);
    assert.equal(ok, true, 'se quita del plano');
    assert.equal(c.wires.length, con - 1, 'una conexión menos');
  });

  test('vuelta: una pata añadida a mano no tiene vuelta y no rompe nada', () => {
    const { c, lab } = conPlaca();
    /* Un integrado que no implementa ninguna compuerta: se pone a mano,
       como hace el usuario desde la paleta del 2D. */
    const suelto = L.addChip(lab, '7400', 40, true);
    K.linkLabToCircuit(c, lab);
    assert.equal(suelto._cpin, null, 'un integrado suelto no apunta a ninguna pata');
    const antes = c.wires.length;
    assert.equal(K.wireToCircuit(c, lab, { comp: suelto.id, pin: 1 }, { comp: suelto.id, pin: 2 }), false,
      'el cable se queda en la placa');
    assert.equal(c.wires.length, antes, 'el esquemático no cambia');
  });

  test('vuelta: las redes intermedias de una compuerta partida no mapean', () => {
    /* Un OR de 3 entradas se parte en dos de 2: la red de en medio no
       existe en el plano, así que sus patas no pueden volver. */
    const cells = T.makeCells(3, 1);
    for (const m of [0, 3, 5, 6, 7]) cells[m][0] = 1;
    const c = C.fromTable(cells, 3, 1, 'sop');
    const lab = L.labFromBoard(B.buildBoard(C.toNetlist(c)));
    K.linkLabToCircuit(c, lab);
    const sinVuelta = [];
    for (const chip of lab.comps.filter(x => x.kind === 'chip')) {
      for (const pin of Object.keys(chip.pinNet)) {
        if (!chip._cpin[pin]) sinVuelta.push(chip.id + ':' + pin);
      }
    }
    assert.ok(sinVuelta.length > 0, 'hay patas en red intermedia');
    /* Y ninguna de ellas miente: no apuntan a una pata equivocada. */
    for (const chip of lab.comps.filter(x => x.kind === 'chip')) {
      for (const p of Object.values(chip._cpin)) {
        assert.ok(C.compById(c, p.comp), 'toda pata que mapea apunta a algo real');
      }
    }
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(e => { console.error(e); process.exitCode = 1; });
