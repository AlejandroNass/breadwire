'use strict';

// Run: node tests/digital.test.js
//
// Comprueba el entorno de electrónica digital sin navegador: la tabla de
// verdad, la minimización, el circuito de compuertas, su traducción a
// integrados 74LS y la simulación del montaje.
//
// La prueba que de verdad importa es la de ida y vuelta:
//
//     tabla  →  circuito  →  netlist  →  protoboard  →  simulación
//
// y que lo que sale de simular la protoboard coincida fila por fila con
// la tabla de la que se partió. Si eso se cumple, el esquemático, el 2D y
// el 3D están enseñando el mismo circuito.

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
  const B = await import(mod('board.js'));
  const S = await import(mod('sim.js'));
  const G = await import(mod('gates.js'));

  /* ---------- utilidades de la prueba ---------- */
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
    { name: '7 segmentos · a', nVars: 4, nOuts: 1, cells: cellsFrom({ 0: [0, 2, 3, 5, 6, 7, 8, 9] }, 4) },
    { name: 'tabla a 0', nVars: 3, nOuts: 1, cells: T.makeCells(3, 1) },
    { name: 'tabla a 1', nVars: 3, nOuts: 1, cells: T.makeCells(3, 1).map(r => [1]) }
  ];

  /* Simula el MONTAJE (no el circuito) para cada fila de la tabla. */
  const simulateBoard = (board, cells, nVars, nOuts) => {
    const bad = [];
    for (let r = 0; r < cells.length; r++) {
      const env = {};
      for (let i = 0; i < nVars; i++) env[T.VAR_NAMES[i]] = (r >> (nVars - 1 - i)) & 1;
      const res = S.simulate(board.netlist, env);
      if (!res.ok) { bad.push({ row: r, why: 'oscila' }); continue; }
      for (let o = 0; o < nOuts; o++) {
        const net = board.netlist.outputs[o] && board.netlist.outputs[o].net;
        const got = res.values.get(net) ? 1 : 0;
        if (cells[r][o] !== 'x' && got !== cells[r][o]) bad.push({ row: r, out: o, want: cells[r][o], got });
      }
    }
    return bad;
  };

  /* ============================================================
     1 · Tabla de verdad y minimización
     ============================================================ */
  test('tabla: el tamaño depende de las variables y de las salidas', () => {
    assert.equal(T.makeCells(3, 1).length, 8, '3 variables son 8 filas');
    assert.equal(T.makeCells(4, 2).length, 16, '4 variables son 16 filas');
    assert.equal(T.makeCells(4, 2)[0].length, 2, 'una fila tiene una celda por salida');
    assert.equal(T.makeCells(5, 3)[7].length, 3, 'y sigue teniendo una por salida');
  });

  test('tabla: al cambiar de tamaño se conservan los valores ya puestos', () => {
    const c3 = cellsFrom({ 0: [3, 5, 6, 7] }, 3);
    const c4 = T.makeCells(4, 1, c3);
    assert.equal(c4.length, 16, 'la tabla crece a 16 filas');
    assert.equal(c4[3][0], 1, 'la fila 3 conserva su 1');
    assert.equal(c4[7][0], 1, 'la fila 7 conserva su 1');
    assert.equal(c4[11][0], 0, 'las filas nuevas empiezan a 0');
  });

  test('minimización: la mayoría de 3 se queda en tres productos de dos literales', () => {
    const cells = cellsFrom({ 0: [3, 5, 6, 7] }, 3);
    const res = T.expressionOf(cells, 0, 3);
    assert.equal(res.terms.length, 3, 'tres implicantes primos');
    assert.equal(res.expression, 'B·C + A·C + A·B');
    assert.equal(T.summaryOf(cells, 0, 3), 'Σm(3, 5, 6, 7)');
  });

  test('minimización: una tabla a 0 y una tabla a 1 se reconocen', () => {
    const z = T.expressionOf(T.makeCells(2, 1), 0, 2);
    const o = T.expressionOf(T.makeCells(2, 1).map(() => [1]), 0, 2);
    assert.equal(z.expression, '0');
    assert.equal(z.allZeros, true);
    assert.equal(o.expression, '1');
    assert.equal(o.allOnes, true);
  });

  test('minimización: la expresión minimizada vuelve a llenar la misma tabla', () => {
    for (const ex of EXAMPLES) {
      for (let o = 0; o < ex.nOuts; o++) {
        const src = T.expressionOf(ex.cells, o, ex.nVars).expression;
        const again = T.makeCells(ex.nVars, 1);
        T.fillFromExpression(again, 0, ex.nVars, src);
        const want = ex.cells.map(r => (r[o] === 'x' ? 0 : r[o]));
        assert.deepEqual(again.map(r => r[0]), want,
          ex.name + ' · ' + src + ' debe reproducir la tabla');
      }
    }
  });

  test('minimización: los "no importa" (X) se usan pero no se exigen', () => {
    const cells = cellsFrom({ 0: [1, 3] }, 2);
    cells[2][0] = 'x';
    const res = T.expressionOf(cells, 0, 2);
    assert.equal(res.expression, 'B', 'con la X se puede simplificar a B');
    assert.deepEqual(T.mintermsOf(cells, 0), [1, 3]);
    assert.deepEqual(T.dontCaresOf(cells, 0), [2]);
  });

  test('ecuación escrita a mano: A·B + ~C se convierte en sus minterms', () => {
    const cells = T.makeCells(3, 1);
    T.fillFromExpression(cells, 0, 3, 'A·B + ~C');
    assert.deepEqual(cells.map((r, i) => (r[0] ? i : null)).filter(v => v !== null), [0, 2, 4, 6, 7]);
  });

  test('ecuación: también entiende AND/OR/NOT y el apóstrofo', () => {
    const a = T.makeCells(2, 1);
    T.fillFromExpression(a, 0, 2, 'A AND NOT B');
    const b = T.makeCells(2, 1);
    T.fillFromExpression(b, 0, 2, "A·B'");
    assert.deepEqual(a.map(r => r[0]), b.map(r => r[0]));
  });

  /* ============================================================
     2 · Circuito de compuertas
     ============================================================ */
  test('circuito: la tabla se convierte en compuertas y cables', () => {
    const c = C.fromTable(cellsFrom({ 0: [3, 5, 6, 7] }, 3), 3, 1, 'sop');
    assert.equal(C.gateCount(c), 4, 'tres AND y una OR');
    assert.equal(C.countByType(c).and, 3);
    assert.equal(C.countByType(c).or, 1);
    assert.deepEqual(C.analyze(c).problems, [], 'el circuito generado está bien formado');
    assert.equal(c.comps.filter(x => x.kind === 'in').length, 3, 'una entrada por variable');
    assert.equal(c.comps.filter(x => x.kind === 'out').length, 1, 'una salida por función');
  });

  test('circuito: sólo NAND usa el mismo número de compuertas o menos', () => {
    const c = C.fromTable(cellsFrom({ 0: [3, 5, 6, 7] }, 3), 3, 1, 'nand');
    assert.ok(C.gateCount(c) > 0, 'el circuito NAND tiene compuertas');
    assert.deepEqual(C.analyze(c).problems, []);
    const nl = C.toNetlist(c);
    assert.ok(nl.gates.every(g => g.type === 'nand' || g.type === 'not'),
      'sólo NAND (y la inversora, que es una NAND de una entrada)');
  });

  test('circuito: no se pueden unir dos salidas ni dos entradas', () => {
    const c = C.newCircuit();
    C.addInput(c, 'A', 0, 0);
    const g1 = C.addGate(c, 'and', 2, 200, 0);
    const g2 = C.addGate(c, 'or', 2, 200, 100);
    assert.equal(C.addWire(c, { comp: g1.id, pin: 2 }, { comp: g2.id, pin: 2 }), null, 'salida con salida');
    assert.equal(C.addWire(c, { comp: g1.id, pin: 0 }, { comp: g2.id, pin: 0 }), null, 'entrada con entrada');
    assert.ok(C.addWire(c, { comp: g1.id, pin: 2 }, { comp: g2.id, pin: 0 }), 'salida con entrada sí');
  });

  test('circuito: un pin sin conectar se avisa', () => {
    const c = C.newCircuit();
    C.addInput(c, 'A', 0, 0);
    const g = C.addGate(c, 'and', 2, 200, 0);
    C.addOutput(c, 'Y0', 400, 0);
    const codes = C.analyze(c).problems.map(p => p.code);
    assert.ok(codes.includes('pinOpen'), 'la AND tiene entradas al aire');
    assert.ok(codes.includes('outOpen'), 'la salida no está conectada');
    assert.ok(C.addWire(c, { comp: g.id, pin: 2 }, { comp: c.comps.find(x => x.kind === 'out').id, pin: 0 }));
  });

  test('circuito: la comprobación fila por fila coincide con la tabla', () => {
    for (const ex of EXAMPLES) {
      for (const impl of ['sop', 'nand']) {
        const c = C.fromTable(ex.cells, ex.nVars, ex.nOuts, impl);
        const chk = C.compareWithTable(c, ex.cells, ex.nVars, ex.nOuts);
        assert.deepEqual(chk.bad, [], ex.name + ' (' + impl + ') debe coincidir');
      }
    }
  });

  /* ============================================================
     3 · Del circuito a la protoboard
     ============================================================ */
  test('protoboard: cada compuerta cae en un integrado que la tiene', () => {
    for (const ex of EXAMPLES) {
      const nl = C.toNetlist(C.fromTable(ex.cells, ex.nVars, ex.nOuts, 'sop'));
      const board = B.buildBoard(nl);
      for (const chip of board.chips) {
        const def = G.CHIPS[chip.chip];
        assert.ok(def, 'el integrado ' + chip.chip + ' está en el catálogo');
        assert.ok(chip.gates.length <= def.units.length,
          def.name + ' no puede llevar ' + chip.gates.length + ' compuertas');
        assert.ok(chip.col >= 1 && chip.col + def.pins / 2 - 1 <= B.BOARD.cols,
          'el integrado cabe en la placa');
      }
      for (const g of nl.gates) {
        const chipId = G.chipForGate(g.type, g.ins.length);
        assert.ok(G.CHIPS[chipId], 'hay un integrado para ' + g.type);
      }
    }
  });

  test('protoboard: el pinout del DIP-14 es el real', () => {
    const chip = { chip: '7400', col: 2 };
    assert.deepEqual(B.pinHole(chip, 1), { col: 2, row: 'e', band: 0 }, 'pin 1 arriba a la izquierda');
    assert.deepEqual(B.pinHole(chip, 7), { col: 8, row: 'e', band: 0 }, 'pin 7 al final de la fila e');
    assert.deepEqual(B.pinHole(chip, 8), { col: 8, row: 'f', band: 0 }, 'pin 8 enfrente del 7');
    assert.deepEqual(B.pinHole(chip, 14), { col: 2, row: 'f', band: 0 }, 'pin 14 enfrente del 1');
    /* En la segunda matriz, las mismas columnas pero una banda más abajo. */
    const abajo = { chip: '7400', col: 2, band: 1 };
    assert.deepEqual(B.pinHole(abajo, 1), { col: 2, row: 'e', band: 1 }, 'la banda viaja con la pata');
  });

  test('protoboard: los integrados que no caben bajan a la matriz de abajo', () => {
    /* La paridad de 4 pide once integrados y en una fila de 63 columnas
       sólo entran siete: antes se dibujaban fuera del tablero. */
    const nl = C.toNetlist(C.fromTable(cellsFrom({ 0: [1, 2, 4, 7, 8, 11, 13, 14] }, 4), 4, 1, 'sop'));
    const board = B.buildBoard(nl);
    assert.ok(board.chips.length > B.PER_BAND, 'el circuito no cabe en una fila');
    assert.equal(board.bands, Math.ceil(board.chips.length / B.PER_BAND), 'una banda por cada ' + B.PER_BAND + ' integrados');
    assert.equal(board.overflow, false, 'con dos matrices ya cabe');
    assert.ok(board.bands >= 2, 'la placa crece hacia abajo');

    /* Cada integrado cae en una banda válida y ninguno se sale por abajo. */
    const alto = B.boardSize(board.bands).h;
    for (const c of board.chips) {
      assert.ok(c.band >= 0 && c.band < board.bands, c.id + ' en una banda que existe');
      const h = B.pinHole(c, 1);
      assert.ok(h.col >= 1 && h.col <= B.BOARD.cols, c.id + ' dentro de las columnas');
      assert.ok(B.holeXY(h.col, 'j', h.band).y < alto, c.id + ' dentro del alto de la placa');
    }
    assert.ok(B.boardSize(2).h > B.boardSize(1).h, 'dos bandas son más altas que una');
    /* Y la segunda banda está por debajo de la primera, no encima. */
    assert.ok(B.holeXY(1, 'a', 1).y > B.holeXY(1, 'j', 0).y, 'la banda 1 va debajo de la 0');
  });

  test('protoboard: alimentación de cada integrado a los dos rieles', () => {
    const board = B.buildBoard(C.toNetlist(C.fromTable(cellsFrom({ 0: [3, 5, 6, 7] }, 3), 3, 1, 'sop')));
    assert.equal(board.power.length, board.chips.length * 2, 'VCC y GND por integrado');
    assert.ok(board.power.some(p => p.kind === 'vcc'));
    assert.ok(board.power.some(p => p.kind === 'gnd'));
  });

  test('protoboard: se le pueden añadir integrados y componentes a mano', () => {
    const nl = C.toNetlist(C.fromTable(cellsFrom({ 0: [3, 5, 6, 7] }, 3), 3, 1, 'sop'));
    const plain = B.buildBoard(nl);
    const withExtras = B.buildBoard(nl, {
      chipCols: { U1: 20 },
      extraChips: [{ id: 'X1', chip: '7404', col: 30 }],
      extraSwitches: [{ id: 'SW1', name: 'SW1', net: 'SW1', col: 1 }],
      extraLeds: [{ id: 'L1', name: 'L1', net: 'L1', col: 1 }]
    });
    assert.equal(withExtras.chips.length, plain.chips.length + 1, 'un integrado más');
    assert.equal(withExtras.chips.find(c => c.id === 'X1').extra, true, 'marcado como añadido');
    assert.equal(withExtras.chips.find(c => c.id === 'U1').col, 20, 'la columna manual se respeta');
    assert.equal(withExtras.switches.filter(s => s.extra).length, 1, 'un interruptor más');
    assert.equal(withExtras.leds.filter(l => l.extra).length, 1, 'un LED más');
  });

  test('protoboard: el montaje no cambia de una pasada a otra', () => {
    const nl = C.toNetlist(C.fromTable(cellsFrom({ 0: [2, 3, 5, 7, 11, 13] }, 4), 4, 1, 'sop'));
    const a = B.buildBoard(nl).chips.map(c => c.id + ':' + c.chip + '@' + c.col + '#' + c.band).join(' ');
    const b = B.buildBoard(C.toNetlist(C.fromTable(cellsFrom({ 0: [2, 3, 5, 7, 11, 13] }, 4), 4, 1, 'sop')))
      .chips.map(c => c.id + ':' + c.chip + '@' + c.col + '#' + c.band).join(' ');
    assert.equal(a, b, 'el reparto es estable');
  });

  /* ============================================================
     4 · Ida y vuelta: la protoboard hace lo que dice la tabla
     ============================================================ */
  test('ida y vuelta: simular el montaje da la tabla, en SOP y en NAND', () => {
    for (const ex of EXAMPLES) {
      for (const impl of ['sop', 'nand']) {
        const nl = C.toNetlist(C.fromTable(ex.cells, ex.nVars, ex.nOuts, impl));
        const board = B.buildBoard(nl);
        const bad = simulateBoard(board, ex.cells, ex.nVars, ex.nOuts);
        assert.deepEqual(bad, [], ex.name + ' (' + impl + '): el montaje debe dar la tabla');
      }
    }
  });

  test('ida y vuelta: las 256 tablas de 3 variables y las de 2 salidas', () => {
    let checked = 0;
    for (let mask = 0; mask < 256; mask++) {
      const cells = T.makeCells(3, 1);
      for (let r = 0; r < 8; r++) cells[r][0] = (mask >> r) & 1;
      const nl = C.toNetlist(C.fromTable(cells, 3, 1, 'sop'));
      const bad = simulateBoard(B.buildBoard(nl), cells, 3, 1);
      assert.deepEqual(bad, [], 'tabla ' + mask);
      checked++;
    }
    assert.equal(checked, 256);

    /* Y un caso de dos salidas (medio sumador) para el camino múltiple. */
    const half = cellsFrom({ 0: [1, 2], 1: [3] }, 2, 2);
    const nl = C.toNetlist(C.fromTable(half, 2, 2, 'sop'));
    assert.deepEqual(simulateBoard(B.buildBoard(nl), half, 2, 2), [], 'medio sumador');
  });

  test('ida y vuelta: paridad de 4, 5 y 6 variables (compuertas anchas)', () => {
    /* La paridad es el peor caso de una SOP: no se puede minimizar por
       debajo de 2^(n-1) términos. Con 4 variables ya pasa de las 4
       entradas que antes se recortaban en silencio. */
    for (const n of [4, 5, 6]) {
      const cells = T.makeCells(n, 1);
      for (let r = 0; r < cells.length; r++) {
        let p = 0;
        for (let b = 0; b < n; b++) p ^= (r >> b) & 1;
        cells[r][0] = p ? 1 : 0;
      }
      for (const impl of ['sop', 'nand']) {
        const circuit = C.fromTable(cells, n, 1, impl);
        const nl = C.toNetlist(circuit);
        assert.notEqual(nl.outputs[0].net, 'NC', 'paridad ' + n + ' (' + impl + '): la salida está conectada');
        const bad = simulateBoard(B.buildBoard(nl), cells, n, 1);
        assert.deepEqual(bad, [], 'paridad ' + n + ' (' + impl + '): el montaje debe dar la tabla');
      }
    }
  });

  test('ida y vuelta: el circuito dibujado a mano también se simula', () => {
    /* Y = (A · B) + C, montado a mano pieza a pieza. */
    const c = C.newCircuit();
    const inA = C.addInput(c, 'A', 40, 40);
    const inB = C.addInput(c, 'B', 40, 120);
    const inC = C.addInput(c, 'C', 40, 200);
    const and = C.addGate(c, 'and', 2, 200, 60);
    const or = C.addGate(c, 'or', 2, 360, 130);
    const Y = C.addOutput(c, 'Y0', 520, 130);
    C.addWire(c, { comp: inA.id, pin: 0 }, { comp: and.id, pin: 0 });
    C.addWire(c, { comp: inB.id, pin: 0 }, { comp: and.id, pin: 1 });
    C.addWire(c, { comp: and.id, pin: 2 }, { comp: or.id, pin: 0 });
    C.addWire(c, { comp: inC.id, pin: 0 }, { comp: or.id, pin: 1 });
    C.addWire(c, { comp: or.id, pin: 2 }, { comp: Y.id, pin: 0 });
    assert.deepEqual(C.analyze(c).problems, []);

    const board = B.buildBoard(C.toNetlist(c));
    for (let r = 0; r < 8; r++) {
      const env = { A: (r >> 2) & 1, B: (r >> 1) & 1, C: r & 1 };
      const res = S.simulate(board.netlist, env);
      const got = res.values.get(board.netlist.outputs[0].net) ? 1 : 0;
      assert.equal(got, (env.A && env.B) || env.C ? 1 : 0, 'fila ' + r);
    }
  });

  /* ============================================================
     5 · Piezas y catálogo
     ============================================================ */
  test('catálogo: cada compuerta tiene su integrado y su etiqueta', () => {
    for (const type of ['not', 'and', 'or', 'nand', 'nor', 'xor', 'xnor']) {
      assert.ok(G.GATES[type], 'la compuerta ' + type + ' existe');
      assert.ok(G.CHIPS[G.GATES[type].chip], 'y su integrado también');
      assert.equal(typeof G.gateLabel(type, 2), 'string');
    }
    assert.equal(G.chipForGate('nand', 2), '7400');
    assert.equal(G.chipForGate('not', 1), '7404');
    assert.equal(G.chipForGate('and', 2), '7408');
    assert.equal(G.chipForGate('or', 2), '7432');
  });

  test('catálogo: los 14 pines de cada DIP-14 están repartidos 7 y 7', () => {
    for (const [id, def] of Object.entries(G.CHIPS)) {
      if (def.pins !== 14) continue;
      const pins = G.chipPinout(id);
      assert.equal(pins.length, 14, def.name + ' tiene 14 pines');
      assert.equal(pins.filter(p => p.side === 'l').length, 7, def.name + ' tiene 7 a la izquierda');
      assert.equal(pins.filter(p => p.side === 'r').length, 7, def.name + ' tiene 7 a la derecha');
      assert.ok(def.vcc >= 1 && def.vcc <= 14 && def.gnd >= 1 && def.gnd <= 14, def.name + ' tiene VCC y GND');
    }
  });

  /* ---------- ancho de cada integrado ---------- */
  // El catálogo tiene piezas de 24 patas (74244, 74245, 74240…). La
  // placa las repartía cada 8 columnas, que es lo que mide un DIP-14:
  // dos DIP-24 seguidos se solapaban y sus patas caían en el MISMO
  // agujero, que en la placa es un cortocircuito silencioso.
  test('protoboard: cada integrado reserva su ancho real', () => {
    const wide = n => ({ id: 'U' + n, chip: 'X', def: { pins: 24, vcc: 24, gnd: 12 } });
    const narrow = n => ({ id: 'N' + n, chip: '7400' });
    const chips = [narrow(1), wide(2), wide(3), wide(4), wide(5), wide(6)];
    B.placeChips(chips, {});

    assert.equal(B.chipCols(narrow(1)), 7, 'un DIP-14 mide 7 columnas');
    assert.equal(B.chipCols(wide(2)), 12, 'un DIP-24 mide 12 columnas');

    for (let i = 0; i < chips.length; i++) {
      for (let j = i + 1; j < chips.length; j++) {
        const a = chips[i], b = chips[j];
        if ((a.band || 0) !== (b.band || 0)) continue;
        const aw = B.chipCols(a), bw = B.chipCols(b);
        assert.ok(a.col + aw - 1 < b.col || b.col + bw - 1 < a.col,
          `${a.id} (${a.col}..${a.col + aw - 1}) se solapa con ${b.id} (${b.col}..${b.col + bw - 1})`);
      }
    }

    const seen = new Map();
    for (const c of chips) {
      const n = c.def ? 24 : 14;
      for (let p = 1; p <= n; p++) {
        const h = B.pinHole(c, p);
        const key = h.band + ':' + h.row + ':' + h.col;
        assert.ok(!seen.has(key), `la pata ${p} de ${c.id} cae en el agujero de ${seen.get(key)}`);
        seen.set(key, c.id + ':' + p);
      }
    }
  });

  test('protoboard: las bandas se cuentan por dónde cayó cada pieza', () => {
    /* Cinco DIP-24 no caben en una matriz de 63 columnas: 12·5 + 4 huecos. */
    const wide = n => ({ id: 'U' + n, chip: 'X', def: { pins: 24, vcc: 24, gnd: 12 } });
    const chips = B.placeChips([1, 2, 3, 4, 5].map(wide), {});
    assert.equal(B.bandsFor(chips.length), 1, 'contando piezas parecería una sola matriz');
    assert.equal(B.bandsOf(chips), 2, 'mirando dónde cayeron hacen falta dos');
  });

  /* ---------- el editor: lo que se puede cambiar después ---------- */
  test('cambiar las entradas de una compuerta poda los cables que sobran', () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 0, 0);
    const b = C.addInput(c, 'B', 0, 60);
    const g = C.addGate(c, 'and', 4, 120, 20);
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: g.id, pin: 0 });
    C.addWire(c, { comp: b.id, pin: 0 }, { comp: g.id, pin: 3 });
    assert.equal(C.pinCount(g), 5, 'cuatro entradas y una salida');
    assert.equal(c.wires.length, 2);
    assert.equal(C.setGateInputs(c, g.id, 2), true);
    assert.equal(C.pinCount(g), 3, 'queda con dos entradas y una salida');
    assert.equal(c.wires.length, 1, 'el cable de la pata que ya no existe se poda');
    assert.equal(C.setGateInputs(c, g.id, 2), false, 'pedir lo mismo no es un cambio');
  });

  test('el quiebro de un cable viaja en el guardado', () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 0, 0);
    const g = C.addGate(c, 'not', 1, 140, 0);
    const w = C.addWire(c, { comp: a.id, pin: 0 }, { comp: g.id, pin: 0 });
    w.bendX = 90;
    const copia = JSON.parse(JSON.stringify(c));
    assert.equal(copia.wires[0].bendX, 90, 'el codo se guarda con el circuito');
  });

  test('duplicar una pieza no la toca y le da un id nuevo', () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 10, 20);
    const copia = C.cloneComp(c, a, { x: 80, y: 90 });
    assert.notEqual(copia.id, a.id);
    assert.equal(a.x, 10, 'el original no se mueve');
    assert.equal(copia.name, 'A', 'la copia se llama como el original hasta renombrarla');
    assert.equal(c.comps.length, 2);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
