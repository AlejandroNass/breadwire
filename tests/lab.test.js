'use strict';

// Run: node tests/lab.test.js
//
// Comprueba el laboratorio (el «constructor» del 2D y del 3D) sin
// navegador: nets por cable, simulación por punto fijo, flancos de los
// chips secuenciales y el puente con el circuito de compuertas.
//
// La prueba que de verdad importa es la de ida y vuelta a nivel de PATA:
//
//     tabla  →  circuito  →  netlist  →  montaje  →  settle()
//
// Si eso coincide fila por fila, el constructor 2D/3D enseña el mismo
// circuito que la tabla y que el esquemático.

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
  const T = await import(mod('table.js'));
  const C = await import(mod('circuit.js'));
  const L = await import(mod('lab/engine.js'));

  /* ---------- utilidades ---------- */
  const pinOf = (lab, id, pin) => (lab.netOf ? lab.netOf(id, pin) : null);
  const val = (lab, id, pin) => (lab.values.get(pinOf(lab, id, pin)) ? 1 : 0);

  /* Un montaje mínimo: dos interruptores y un LED. */
  function fixture() {
    const lab = L.createLab();
    const chip = L.addChip(lab, '7400');
    const swA = L.addSwitch(lab, 'A');
    const swB = L.addSwitch(lab, 'B');
    const led = L.addLed(lab, 'Y');
    L.addWire(lab, { comp: swA.id, pin: 1 }, { comp: chip.id, pin: 1 });
    L.addWire(lab, { comp: swB.id, pin: 1 }, { comp: chip.id, pin: 2 });
    L.addWire(lab, { comp: chip.id, pin: 3 }, { comp: led.id, pin: 1 });
    return { lab, chip, swA, swB, led };
  }

  /* ---------- 1 · nets y punto fijo ---------- */
  test('nets: un cable une dos patas y el LED ve la salida', () => {
    const { lab, chip, swA, swB, led } = fixture();
    L.settle(lab);
    assert.equal(val(lab, led.id, 1), 1, 'NAND(0,0) = 1');

    swA.closed = true;
    L.settle(lab);
    assert.equal(val(lab, led.id, 1), 1, 'NAND(1,0) = 1');

    swB.closed = true;
    L.settle(lab);
    assert.equal(val(lab, led.id, 1), 0, 'NAND(1,1) = 0');

    swA.closed = false;
    L.settle(lab);
    assert.equal(val(lab, led.id, 1), 1, 'NAND(0,1) = 1');
    assert.equal(val(lab, chip.id, 3), 1, 'la pata 3 también lo ve');
  });

  test('nets: la alimentación va a VCC y a GND sin cablear', () => {
    const { lab, chip } = fixture();
    L.settle(lab);
    assert.equal(pinOf(lab, chip.id, 14), 'VCC', 'pin 14 = VCC');
    assert.equal(pinOf(lab, chip.id, 7), 'GND', 'pin 7 = GND');
  });

  test('nets: un cable repetido no se añade dos veces', () => {
    const { lab, chip, swA } = fixture();
    const before = lab.wires.length;
    L.addWire(lab, { comp: swA.id, pin: 1 }, { comp: chip.id, pin: 1 });
    L.addWire(lab, { comp: chip.id, pin: 1 }, { comp: swA.id, pin: 1 });
    assert.equal(lab.wires.length, before, 'ni en el mismo sentido ni al revés');
  });

  test('nets: quitar un integrado se lleva sus cables', () => {
    const { lab, chip } = fixture();
    L.removeComp(lab, chip.id);
    assert.equal(lab.comps.length, 3, 'quedan las tres piezas');
    assert.equal(lab.wires.length, 0, 'y ningún cable suyo');
  });

  test('nets: dos salidas cableadas juntas avisan de conflicto', () => {
    const lab = L.createLab();
    const chip = L.addChip(lab, '7400');
    L.addWire(lab, { comp: chip.id, pin: 3 }, { comp: chip.id, pin: 6 });
    const res = L.settle(lab);
    assert.ok(res.errors.some(e => e.kind === 'conflict'), 'hay conflicto');
  });

  test('nets: un bucle combinacional no cuelga (avisa y termina)', () => {
    const lab = L.createLab();
    const chip = L.addChip(lab, '7404');
    /* Salida de la unidad 1 a su propia entrada: oscila. */
    L.addWire(lab, { comp: chip.id, pin: 2 }, { comp: chip.id, pin: 1 });
    const res = L.settle(lab);
    assert.ok(res.errors.some(e => e.kind === 'oscillate'), 'se detecta la oscilación');
  });

  /* ---------- 2 · chips secuenciales ---------- */
  test('7474: carga D sólo en el flanco de subida del reloj', () => {
    const lab = L.createLab();
    const ff = L.addChip(lab, '7474');
    const d = L.addSwitch(lab, 'D');
    const clk = L.addSwitch(lab, 'CLK');
    L.addWire(lab, { comp: d.id, pin: 1 }, { comp: ff.id, pin: 2 });
    L.addWire(lab, { comp: clk.id, pin: 1 }, { comp: ff.id, pin: 3 });
    /* CLR (1) y PRE (4) quedan al aire: en TTL un pin flotante es 1. */

    L.settle(lab);
    assert.equal(val(lab, ff.id, 5), 0, 'Q arranca a 0');

    d.closed = true;
    L.settle(lab);
    assert.equal(val(lab, ff.id, 5), 0, 'con el reloj a 0 no se carga');

    clk.closed = true;
    L.settle(lab);
    assert.equal(val(lab, ff.id, 5), 1, 'en el flanco carga el 1');

    d.closed = false;
    L.settle(lab);
    assert.equal(val(lab, ff.id, 5), 1, 'sin flanco no cambia');

    L.settle(lab);
    assert.equal(val(lab, ff.id, 5), 1, 'repetir el settle tampoco');

    clk.closed = false;
    L.settle(lab);
    clk.closed = true;
    L.settle(lab);
    assert.equal(val(lab, ff.id, 5), 0, 'el siguiente flanco carga el 0');
    assert.equal(val(lab, ff.id, 6), 1, 'Q negada siempre al revés');
  });

  test('7474: CLR a 0 borra sin reloj', () => {
    const lab = L.createLab();
    const ff = L.addChip(lab, '7474');
    const clr = L.addSwitch(lab, 'CLR');
    const pre = L.addSwitch(lab, 'PRE');
    L.addWire(lab, { comp: clr.id, pin: 1 }, { comp: ff.id, pin: 1 });
    L.addWire(lab, { comp: pre.id, pin: 1 }, { comp: ff.id, pin: 4 });
    clr.closed = true;                       /* CLR a 1: no borra */
    pre.closed = false;                      /* PRE a 0: preset activo */
    L.settle(lab);
    assert.equal(val(lab, ff.id, 5), 1, 'PRE pone Q a 1');

    pre.closed = true;                       /* PRE a 1: suelta */
    L.settle(lab);
    assert.equal(val(lab, ff.id, 5), 1, 'Q se queda como estaba');

    clr.closed = false;                      /* CLR a 0: borra */
    L.settle(lab);
    assert.equal(val(lab, ff.id, 5), 0, 'CLR lo vuelve a 0');
  });

  test('7474: recién puesto no se carga solo (sin flanco no hay carga)', () => {
    const lab = L.createLab();
    const ff = L.addChip(lab, '7474');
    /* Sin cablear: D y CLK flotan a 1, como en TTL. Si el primer settle
       contara como flanco, Q arrancaría a 1 sin que nadie lo pidiera. */
    L.settle(lab);
    assert.equal(val(lab, ff.id, 5), 0, 'Q arranca a 0');
    L.settle(lab);
    assert.equal(val(lab, ff.id, 5), 0, 'y sigue a 0');
  });

  test('74161: cuenta en cada flanco y se puede borrar', () => {
    const lab = L.createLab();
    const ct = L.addChip(lab, '74161');
    const clk = L.addSwitch(lab, 'CLK');
    const clr = L.addSwitch(lab, 'CLR');
    L.addWire(lab, { comp: clk.id, pin: 1 }, { comp: ct.id, pin: 2 });
    L.addWire(lab, { comp: clr.id, pin: 1 }, { comp: ct.id, pin: 1 });
    clr.closed = true;                       /* CLR activo a 0 */

    const count = () => val(lab, ct.id, 14) | (val(lab, ct.id, 13) << 1) |
      (val(lab, ct.id, 12) << 2) | (val(lab, ct.id, 11) << 3);

    L.settle(lab);
    assert.equal(count(), 0, 'arranca en 0');

    for (let i = 1; i <= 3; i++) {
      clk.closed = false; L.settle(lab);
      clk.closed = true; L.settle(lab);
      assert.equal(count(), i, 'tras ' + i + ' flancos vale ' + i);
    }

    clk.closed = true;
    L.settle(lab);
    assert.equal(count(), 3, 'sin flanco no cuenta');

    clr.closed = false;
    L.settle(lab);
    assert.equal(count(), 0, 'CLR a 0 lo borra');
  });

  test('74138: decodifica 3 a 8 y sólo activa una salida', () => {
    const lab = L.createLab();
    const dec = L.addChip(lab, '74138');
    const sw = {};
    for (const [name, pin] of [['A', 1], ['B', 2], ['C', 3], ['G2A', 4], ['G2B', 5]]) {
      const s = L.addSwitch(lab, name);
      L.addWire(lab, { comp: s.id, pin: 1 }, { comp: dec.id, pin });
      sw[name] = s;
    }
    /* G1 (6) al aire = 1; G2A y G2B a 0 = habilitado. */

    const ys = [15, 14, 13, 12, 11, 10, 9, 7];
    const active = () => ys.findIndex(p => val(lab, dec.id, p) === 0);

    L.settle(lab);
    assert.equal(active(), 0, 'Y0 activa con ABC = 000');

    sw.A.closed = true;
    L.settle(lab);
    assert.equal(active(), 1, 'Y1 activa con ABC = 001');

    sw.B.closed = true;
    L.settle(lab);
    assert.equal(active(), 3, 'Y3 activa con ABC = 011');

    sw.C.closed = true;
    L.settle(lab);
    assert.equal(active(), 7, 'Y7 activa con ABC = 111');

    sw.G2A.closed = true;                    /* deshabilitado */
    L.settle(lab);
    assert.equal(active(), -1, 'deshabilitado: ninguna activa');
  });

  /* ---------- 3 · puente con el circuito de compuertas ---------- */
  const cellsFrom = (minterms, nVars, nOuts = 1) => {
    const cells = T.makeCells(nVars, nOuts);
    for (const [out, list] of Object.entries(minterms)) {
      for (const m of list) cells[m][Number(out)] = 1;
    }
    return cells;
  };

  const EXAMPLES = [
    { name: 'mayoría de 3', nVars: 3, nOuts: 1, cells: cellsFrom({ 0: [3, 5, 6, 7] }, 3) },
    { name: 'paridad impar de 3', nVars: 3, nOuts: 1, cells: cellsFrom({ 0: [1, 2, 4, 7] }, 3) },
    { name: 'medio sumador', nVars: 2, nOuts: 2, cells: cellsFrom({ 0: [1, 2], 1: [3] }, 2, 2) },
    { name: 'primo de 4 bits', nVars: 4, nOuts: 1, cells: cellsFrom({ 0: [2, 3, 5, 7, 11, 13] }, 4) },
    { name: 'paridad de 4', nVars: 4, nOuts: 1, cells: cellsFrom({ 0: [1, 2, 4, 7, 8, 11, 13, 14] }, 4) }
  ];

  /* Monta el circuito en el laboratorio y compara fila por fila. */
  function roundTrip(ex, impl) {
    const circuit = C.fromTable(ex.cells, ex.nVars, ex.nOuts, impl);
    const nl = C.toNetlist(circuit);
    const lab = L.labFromNetlist(nl);

    /* Un interruptor por variable, ya creados por `labFromBoard`. */
    const sws = {};
    for (const v of T.VAR_NAMES.slice(0, ex.nVars)) {
      const c = L.compByName(lab, v);
      assert.ok(c, 'hay interruptor para ' + v);
      sws[v] = c;
    }
    const leds = {};
    for (let o = 0; o < ex.nOuts; o++) {
      const c = L.compByName(lab, T.OUT_NAMES[o]);
      assert.ok(c, 'hay LED para ' + T.OUT_NAMES[o]);
      leds[T.OUT_NAMES[o]] = c;
    }

    const bad = [];
    for (let r = 0; r < ex.cells.length; r++) {
      for (let i = 0; i < ex.nVars; i++) {
        const bit = (r >> (ex.nVars - 1 - i)) & 1;
        sws[T.VAR_NAMES[i]].closed = !!bit;
      }
      L.settle(lab);
      for (let o = 0; o < ex.nOuts; o++) {
        const want = ex.cells[r][o];
        const got = val(lab, leds[T.OUT_NAMES[o]].id, 1);
        if (want !== 'x' && got !== want) {
          bad.push(`${ex.name}/${impl} fila ${r} ${T.OUT_NAMES[o]}: ${got} != ${want}`);
        }
      }
    }
    return { bad, lab };
  }

  for (const impl of ['sop', 'nand']) {
    for (const ex of EXAMPLES) {
      test('ida y vuelta por patas: ' + ex.name + ' (' + impl + ')', () => {
        const { bad, lab } = roundTrip(ex, impl);
        assert.equal(bad.length, 0, bad.slice(0, 4).join(' · '));
        assert.equal(lab.errors.length, 0, 'sin conflictos ni oscilaciones');
      });
    }
  }

  /* ---------- 4 · adaptador para las vistas ---------- */
  test('labToBoard: la forma que esperan el 2D y el 3D', () => {
    const circuit = C.fromTable(EXAMPLES[0].cells, 3, 1, 'sop');
    const lab = L.labFromNetlist(C.toNetlist(circuit));
    L.settle(lab);
    const board = L.labToBoard(lab, lab.values);

    assert.ok(board.lab, 'se marca como montaje de laboratorio');
    assert.equal(board.chips.length, lab.comps.filter(c => c.kind === 'chip').length, 'todos los integrados');
    assert.equal(board.switches.length, 3, 'tres interruptores');
    assert.equal(board.leds.length, 1, 'un LED');
    assert.equal(board.wires.length, lab.wires.length, 'todos los cables');

    for (const w of board.wires) {
      assert.ok(w.id, 'cada cable lleva su id');
      assert.ok(w.a && w.b, 'y sus dos extremos');
      assert.ok(w.net, 'y su red');
    }
    for (const p of board.power) {
      assert.ok(p.from && p.rail, 'la alimentación tiene agujero y riel');
    }
    assert.ok(board.points.size > 0, 'hay puntos por red');
  });

  test('labToBoard: los valores del LED salen de settle, no de un adorno', () => {
    const circuit = C.fromTable(EXAMPLES[0].cells, 3, 1, 'sop');
    const lab = L.labFromNetlist(C.toNetlist(circuit));
    L.settle(lab);
    const board = L.labToBoard(lab, lab.values);
    const led = board.leds[0];
    assert.equal(board.switches.length, 3);
    for (const sw of board.switches) sw.comp = sw.comp;   /* el panel los usa */
    const on = board.values ? null : null;
    assert.equal(typeof led.net, 'string');
    /* Con A=B=C=0 la mayoría es 0: el LED tiene que estar apagado. */
    assert.equal(lab.values.get(led.net) ? 1 : 0, 0, 'apagado en 000');
  });

  test('dos integrados no pueden ocupar los mismos huecos', () => {
    const lab = L.createLab();
    const a = L.addChip(lab, '7408', 4, true);
    const b = L.addChip(lab, '7408', 20, true);
    assert.equal(L.chipFits(lab, b.id, 4, 0), false, 'encima del otro, no');
    assert.equal(L.chipFits(lab, b.id, 10, 0), false, 'DIP-14 ocupa 7 columnas: 10 pisa a 4..10');
    assert.equal(L.chipFits(lab, b.id, 12, 0), true, 'a partir de la 11 cabe');
    assert.equal(L.chipFits(lab, b.id, 4, 1), true, 'en otra banda, sí');
    assert.equal(L.chipFits(lab, b.id, 60, 0), false, 'no se sale de la placa');
    /* El ancho no es 7 para todos: el 74181 es DIP-24 (12 columnas). */
    const big = L.addChip(lab, '74181', 30, true);
    assert.equal(L.chipWidth(big), 12, 'el 74181 ocupa 12 columnas');
    assert.equal(L.chipFits(lab, big.id, 18, 0), false, '18..29 se come el 7408 de 20..26');
    assert.equal(L.chipFits(lab, big.id, 36, 0), true, '36..47 está libre');
  });

  test('el 555 montado en la placa late con el paso y con el tiempo', () => {
    const lab = L.createLab();
    const t = L.addModule(lab, 'ne555', { hz: 1, mode: 'astable' }, 4);
    const led = L.addLed(lab);
    L.addWire(lab, { comp: t.id, pin: 4 }, { comp: led.id, pin: 1 });
    L.settle(lab);
    const on = () => (lab.values.get(lab.netOf(led.id, 1)) ? 1 : 0);
    assert.equal(on(), 0, 'arranca apagado');
    L.tick(lab);
    assert.equal(on(), 1, 'un paso lo enciende');
    L.tick(lab);
    assert.equal(on(), 0, 'otro paso lo apaga');
    /* En continuo: 1 Hz son 500 ms por medio periodo. */
    L.tickClocks(lab, 500);
    assert.equal(on(), 1, '500 ms → enciende');
    L.tickClocks(lab, 500);
    assert.equal(on(), 0, 'otros 500 ms → apaga');
    L.tickClocks(lab, 100);
    assert.equal(on(), 0, '100 ms todavía no llegan');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
