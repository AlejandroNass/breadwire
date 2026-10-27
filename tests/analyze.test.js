'use strict';

// Run: node --experimental-vm-modules tests/analyze.test.js
//
// Comprueba el módulo de análisis, de la minimización al esquemático:
//
//   · minimización EXACTA (Petrick), en suma de productos y en producto
//     de sumas, comparada contra fuerza bruta;
//   · el analizador de expresiones con el juego de operadores completo;
//   · el árbol de compuertas: fusión de compuertas iguales, negación
//     absorbida, inversoras compartidas, paso a dos entradas y a NAND;
//   · las cuatro formas de construir el esquemático.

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
  const Q = await import(mod('qm.js'));
  const E = await import(mod('expr.js'));
  const T = await import(mod('table.js'));
  const B = await import(mod('build.js'));
  const C = await import(mod('circuit.js'));
  const X = await import(mod('translate.js'));

  const cellsFrom = (minterms, nVars, nOuts = 1) => {
    const cells = T.makeCells(nVars, nOuts);
    for (const [out, list] of Object.entries(minterms)) {
      for (const m of list) cells[m][Number(out)] = 1;
    }
    return cells;
  };

  /* Cobertura mínima por fuerza bruta, para comparar con Petrick. */
  function bruteMinCover(primes, ones) {
    const n = primes.length;
    let best = Infinity;
    for (let mask = 0; mask < (1 << n); mask++) {
      let count = 0;
      const covered = new Set();
      for (let i = 0; i < n; i++) {
        if (!(mask & (1 << i))) continue;
        count++;
        if (count >= best) break;
        for (const m of primes[i].covers) covered.add(m);
      }
      if (count >= best) continue;
      if (ones.every(m => covered.has(m))) best = count;
    }
    return best;
  }

  /* ============================================================
     1 · Minimización exacta
     ============================================================ */
  test('POS: la mayoría de 3 se escribe (A+B)·(A+C)·(B+C)', () => {
    const cells = cellsFrom({ 0: [3, 5, 6, 7] }, 3);
    const res = T.expressionOf(cells, 0, 3, 'pos');
    assert.equal(res.format, 'pos');
    assert.equal(res.terms.length, 3);
    assert.equal(res.expression, '(A + B)·(A + C)·(B + C)');
    assert.equal(T.summaryOf(cells, 0, 3, 'pos'), 'ΠM(0, 1, 2, 4)');
  });

  test('POS: la expresión vuelve a llenar la misma tabla', () => {
    for (const list of [[3, 5, 6, 7], [0, 2, 3, 5, 6, 7, 8, 9], [1, 2, 4, 7]]) {
      const n = list.some(m => m > 15) ? 5 : 4;
      const cells = cellsFrom({ 0: list.filter(m => m < (1 << n)) }, n);
      const res = T.expressionOf(cells, 0, n, 'pos');
      const again = T.makeCells(n, 1);
      T.fillFromExpression(again, 0, n, res.expression);
      assert.deepEqual(again.map(r => r[0]), cells.map(r => r[0]), res.expression);
    }
  });

  test('POS: con «no importa» también acierta', () => {
    const cells = cellsFrom({ 0: [1, 3] }, 2);
    cells[2][0] = 'x';
    const pos = T.expressionOf(cells, 0, 2, 'pos');
    const sop = T.expressionOf(cells, 0, 2, 'sop');
    assert.equal(sop.expression, 'B');
    assert.equal(pos.expression, '(B)');
    const again = T.makeCells(2, 1);
    T.fillFromExpression(again, 0, 2, pos.expression);
    assert.deepEqual(again.map(r => r[0]), [0, 1, 0, 1]);
  });

  test('Petrick: para las 256 tablas de 3 variables la cobertura es mínima', () => {
    for (let t = 0; t < 256; t++) {
      const ones = [];
      for (let m = 0; m < 8; m++) if ((t >> m) & 1) ones.push(m);
      const res = Q.minimize(ones, 3);
      if (res.allOnes || res.allZeros) continue;
      const want = bruteMinCover(res.primes, ones);
      assert.equal(res.terms.length, want, 'tabla ' + t + ' (' + ones.join(',') + ')');
      assert.equal(res.exact, true, 'la tabla ' + t + ' se resolvió exacta');
    }
  });

  test('Petrick: también en POS, contra fuerza bruta', () => {
    for (let t = 0; t < 256; t++) {
      const ones = [];
      for (let m = 0; m < 8; m++) if ((t >> m) & 1) ones.push(m);
      const res = Q.minimize(ones, 3, [], { format: 'pos' });
      if (res.allOnes || res.allZeros) continue;
      const zeros = [];
      for (let m = 0; m < 8; m++) if (!ones.includes(m)) zeros.push(m);
      const want = bruteMinCover(res.primes, zeros);
      assert.equal(res.terms.length, want, 'tabla ' + t);
    }
  });

  test('minimización: la expresión minimizada es equivalente a la tabla', () => {
    for (let t = 0; t < 256; t++) {
      const ones = [];
      for (let m = 0; m < 8; m++) if ((t >> m) & 1) ones.push(m);
      for (const format of ['sop', 'pos']) {
        const res = Q.minimize(ones, 3, [], { format });
        for (let m = 0; m < 8; m++) {
          const env = { A: (m >> 2) & 1, B: (m >> 1) & 1, C: m & 1 };
          const got = E.evalAst(res.ast, env);
          assert.equal(got, ones.includes(m) ? 1 : 0, 'tabla ' + t + ' fila ' + m + ' (' + format + ')');
        }
      }
    }
  });

  /* ============================================================
     2 · Analizador de expresiones
     ============================================================ */
  test('expresión: los dos juegos de símbolos significan lo mismo', () => {
    const pairs = [
      ['A & B', 'A·B'],
      ['A | B', 'A+B'],
      ['!A', '~A'],
      ['¬A', "A'"],
      ['A ⊕ B', 'A^B'],
      ['A != B', 'A^B'],
      ['A = B', 'A≡B'],
      ['A ≡ B', 'A≡B'],
      ['A ∧ B', 'A·B'],
      ['A ∨ B', 'A+B'],
      ['[A+B]·C', '(A+B)·C'],
      ['A·B + C', 'A·B+C']
    ];
    for (const [src, ref] of pairs) {
      const a = E.parse(src);
      const b = E.parse(ref);
      for (let m = 0; m < 8; m++) {
        const env = { A: (m >> 2) & 1, B: (m >> 1) & 1, C: m & 1 };
        assert.equal(E.evalAst(a, env), E.evalAst(b, env), src + ' ≡ ' + ref + ' en ' + m);
      }
    }
  });

  test('expresión: la precedencia es la de siempre', () => {
    const cases = [
      ['A+B·C', [0, 0, 0, 1, 1, 1, 1, 1]],
      ['(A+B)·C', [0, 0, 0, 1, 0, 1, 0, 1]],
      ['A^B·C', [0, 0, 0, 1, 1, 1, 1, 0]],
      ["A·B'", [0, 0, 0, 0, 1, 1, 0, 0]]
    ];
    for (const [src, want] of cases) {
      const ast = E.parse(src);
      const got = [];
      for (let m = 0; m < 8; m++) got.push(E.evalAst(ast, { A: (m >> 2) & 1, B: (m >> 1) & 1, C: m & 1 }));
      assert.deepEqual(got, want, src);
    }
  });

  test('expresión: el producto implícito y las palabras siguen valiendo', () => {
    const a = E.parse('AB + A\'B');
    const b = E.parse('A AND B OR NOT A AND B');
    for (let m = 0; m < 4; m++) {
      const env = { A: (m >> 1) & 1, B: m & 1 };
      assert.equal(E.evalAst(a, env), E.evalAst(b, env));
    }
    assert.deepEqual(E.varsOf(a).sort(), ['A', 'B']);
  });

  /* ============================================================
     3 · Árbol de compuertas
     ============================================================ */
  test('árbol: las compuertas iguales se funden', () => {
    const det = B.determination(E.parse('A·B·C'));
    assert.equal(det.type, 'and');
    assert.equal(det.ins.length, 3, 'una sola AND de tres entradas');
    assert.equal(B.countGates(det), 1);
  });

  test('árbol: negar una compuerta la convierte (NAND, NOR, XNOR)', () => {
    assert.equal(B.determination(E.parse('~(A·B)')).type, 'nand');
    assert.equal(B.determination(E.parse('~(A+B)')).type, 'nor');
    assert.equal(B.determination(E.parse('~(A^B)')).type, 'xnor');
  });

  test('árbol: negar una variable no gasta compuerta', () => {
    const det = B.determination(E.parse("A'·B"));
    assert.equal(B.countGates(det), 1, 'sólo la AND');
    assert.equal(B.inputsOf(det).get('A').neg, true);
    assert.equal(B.inputsOf(det).get('B').neg, false);
  });

  test('árbol: dos negaciones se anulan', () => {
    const det = B.determination(E.parse("(A')'"));
    assert.equal(det.k, 'input');
    assert.equal(det.neg, false);
  });

  test('árbol: a dos entradas sale un árbol equilibrado', () => {
    const det = B.repair(B.toTwoInputs(B.determination(E.parse('A·B·C·D·E'))));
    assert.equal(B.countGates(det), 4, 'cinco entradas son cuatro AND de dos');
    assert.equal(B.widest(det), 2);
    assert.equal(B.depthOf(det), 3, 'árbol equilibrado, no cadena');
  });

  test('árbol: a NAND sólo quedan NAND', () => {
    const det = B.repair(B.toNands(B.determination(E.parse("A·B + A'·C"))));
    const types = Object.keys(B.countByType(det));
    assert.deepEqual(types, ['nand'], 'sólo NAND: ' + types.join(','));
    /* Y sigue calculando lo mismo. */
    for (let m = 0; m < 8; m++) {
      const env = { A: (m >> 2) & 1, B: (m >> 1) & 1, C: m & 1 };
      const want = ((env.A && env.B) || (!env.A && env.C)) ? 1 : 0;
      assert.equal(evalDet(det, env), want, 'fila ' + m);
    }
  });

  /* Evaluador del árbol, para comprobar las transformaciones. */
  function evalDet(det, env) {
    if (det.k === 'input') return det.neg ? (env[det.name] ? 0 : 1) : (env[det.name] ? 1 : 0);
    if (det.k === 'const') return det.value;
    const ins = det.ins.map(s => evalDet(s, env));
    switch (det.type) {
      case 'not': return ins[0] ? 0 : 1;
      case 'and': return ins.every(v => v) ? 1 : 0;
      case 'or': return ins.some(v => v) ? 1 : 0;
      case 'nand': return ins.every(v => v) ? 0 : 1;
      case 'nor': return ins.some(v => v) ? 0 : 1;
      case 'xor': return ins.reduce((a, b) => a ^ b, 0);
      case 'xnor': return ins.reduce((a, b) => a ^ b, 0) ? 0 : 1;
      default: return 0;
    }
  }

  /* ============================================================
     4 · Construcción del esquemático
     ============================================================ */
  test('esquemático: POS construye OR/AND y coincide con la tabla', () => {
    const cells = cellsFrom({ 0: [3, 5, 6, 7] }, 3);
    const c = C.fromTable(cells, 3, 1, 'pos');
    const counts = C.countByType(c);
    assert.equal(counts.or, 3, 'tres sumas');
    assert.equal(counts.and, 1, 'un producto');
    assert.deepEqual(C.analyze(c).problems, []);
    assert.deepEqual(C.compareWithTable(c, cells, 3, 1).bad, []);
  });

  test('esquemático: las cuatro formas coinciden con la tabla', () => {
    const cases = [
      { cells: cellsFrom({ 0: [3, 5, 6, 7] }, 3), n: 3, o: 1 },
      { cells: cellsFrom({ 0: [1, 2, 4, 7] }, 3), n: 3, o: 1 },
      { cells: cellsFrom({ 0: [1, 2], 1: [3] }, 2, 2), n: 2, o: 2 },
      { cells: cellsFrom({ 0: [2, 3, 5, 7, 11, 13] }, 4), n: 4, o: 1 }
    ];
    for (const ex of cases) {
      for (const mode of ['sop', 'pos', 'two', 'nand']) {
        const c = C.fromTable(ex.cells, ex.n, ex.o, mode);
        const chk = C.compareWithTable(c, ex.cells, ex.n, ex.o);
        assert.deepEqual(chk.bad, [], mode + ' con ' + ex.n + ' variables');
      }
    }
  });

  test('esquemático: «dos entradas» no deja ninguna compuerta ancha', () => {
    const cells = cellsFrom({ 0: [7, 11, 13, 14, 15] }, 4);
    const c = C.fromTable(cells, 4, 1, 'two');
    const wide = c.comps.filter(x => x.kind === 'gate' && x.nIns > 2);
    assert.deepEqual(wide.map(g => g.type + g.nIns), [], 'todas de dos entradas');
    assert.deepEqual(C.compareWithTable(c, cells, 4, 1).bad, []);
  });

  test('esquemático: una sola inversora por variable negada', () => {
    const cells = cellsFrom({ 0: [0, 1, 2, 4] }, 3);
    const c = C.fromTable(cells, 3, 1, 'sop');
    const nots = c.comps.filter(x => x.kind === 'gate' && x.type === 'not');
    /* A·B'·C' + A'·B'·C + ... : como mucho una NOT por variable. */
    assert.ok(nots.length <= 3, 'inversoras: ' + nots.length);
    assert.deepEqual(C.compareWithTable(c, cells, 3, 1).bad, []);
  });

  test('esquemático: el circuito generado está en orden topológico', () => {
    const cells = cellsFrom({ 0: [3, 5, 6, 7] }, 3);
    const c = C.fromTable(cells, 3, 1, 'sop');
    const nl = C.toNetlist(c);
    const known = new Set(nl.vars);
    for (const g of nl.gates) {
      for (const net of g.ins) {
        assert.ok(known.has(net), 'la compuerta ' + g.id + ' usa ' + net + ' antes de existir');
      }
      known.add(g.out);
    }
  });

  /* ============================================================
     5 · Cuando la minimización NO es exacta
     ------------------------------------------------------------
     A partir de siete variables el producto de sumas crece tanto que
     la pestaña se congelaría; el motor se rinde y devuelve una
     cobertura VÁLIDA pero no necesariamente mínima, marcándola con
     `exact: false`. Eso tiene que llegar hasta arriba —el circuito y
     el aviso— y no quedarse en el motor: una forma que parece mínima
     sin serlo es peor que no dar ninguna.
     ============================================================ */
  test('con nueve variables una función densa no se minimiza exacto, y lo dice', () => {
    const cells = cellsFrom({}, 9, 1);
    for (let r = 0; r < cells.length; r++) cells[r][0] = (r % 3 === 0) ? 0 : 1;
    const res = T.expressionOf(cells, 0, 9, 'sop');
    assert.equal(res.exact, false, 'tiene que marcarse como aproximada');
    assert.ok(res.expression.length > 0, 'y aun así dar una expresión');
  });

  test('el circuito generado avisa de las salidas aproximadas', () => {
    const cells = cellsFrom({}, 9, 1);
    for (let r = 0; r < cells.length; r++) cells[r][0] = (r % 3 === 0) ? 0 : 1;
    const notes = [];
    const c = C.fromTable(cells, 9, 1, 'sop', notes);
    assert.equal(notes.length, 1, 'una salida avisada');
    assert.equal(notes[0].out, 0);
    assert.equal(notes[0].nVars, 9);
    /* Y lo importante: el circuito sigue cubriendo la tabla entera.
       Aproximada no quiere decir equivocada. */
    assert.deepEqual(C.compareWithTable(c, cells, 9, 1).bad, []);
  });

  test('un circuito normal no lleva ningún aviso', () => {
    const notes = [];
    C.fromTable(cellsFrom({ 0: [3, 5, 6, 7] }, 3), 3, 1, 'sop', notes);
    assert.deepEqual(notes, [], 'tres variables se minimizan exacto siempre');
  });

  test('el traductor tabla→circuito arrastra el «exact»', () => {
    const exacto = X.translateTable([3, 5, 6, 7], 3, 'sop');
    assert.equal(exacto.exact, true);
    const densos = [];
    for (let r = 0; r < 512; r++) if (r % 3) densos.push(r);
    const aprox = X.translateTable(densos, 9, 'sop');
    assert.equal(aprox.exact, false);
    assert.equal(aprox.verified, true, 'aunque sea aproximada, la tabla se cumple');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
