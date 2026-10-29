'use strict';

// Run: node tests/digital-netlist.test.js
//
// El netlist del entorno digital: el circuito a nivel de compuertas. Es una de
// las cuatro islas de `js/digital/` que **ninguna página carga** —232 líneas
// que hasta hoy no ejecutaba nadie—, así que aquí no se prueba «lo que se ve»,
// sino lo único que importa en un modelo: **que la función lógica sea la que
// dice el nombre del método**.
//
// La prueba no compara formas de dibujar el circuito (eso cambia con el
// gusto); compara **tablas de verdad**. Cada netlist se evalúa con `gateEval`
// sobre las 2^n combinaciones y se contrasta con la función escrita a mano.
//
// Lo que se comprueba:
//   · `fromAst` respeta el árbol: A·B es una AND, A·B + C' son tres compuertas,
//     y A·(B·C) se aplana a una sola AND de tres entradas;
//   · con más de cuatro entradas se encadena, y la función no cambia;
//   · `fromSOP` suma productos y `fromNAND` hace lo mismo **sólo con NAND**;
//   · el 0 y el 1 se fabrican con una variable y su negada, sin pines de
//     alimentación, y valen 0 y 1 para **todas** las entradas;
//   · `countByType`, `depthOf` e `isNegated` cuentan lo que dicen.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const N = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'digital', 'netlist.js')).href);
  const { gateEval } = N;

  /* Evalúa el netlist para una combinación de entradas. Las compuertas están
     en orden de creación, así que basta con recorrerlas una vez. */
  function evaluar(nl, valores) {
    const red = { ...valores };
    for (const g of nl.gates) red[g.out] = gateEval(g.type, g.ins.map(i => red[i] || 0));
    return nl.outputs.map(o => red[o.net] || 0);
  }

  /* Tabla de verdad completa: devuelve una cadena tipo «0110» en el orden en
     que se recorren las combinaciones (A la más significativa). */
  function tabla(nl, vars) {
    const out = [];
    for (let i = 0; i < (1 << vars.length); i++) {
      const valores = {};
      vars.forEach((v, k) => { valores[v] = (i >> (vars.length - 1 - k)) & 1; });
      out.push(evaluar(nl, valores)[0]);
    }
    return out.join('');
  }

  console.log('Netlist digital (isla)');

  await test('un netlist nuevo trae sus entradas y nada más', () => {
    const nl = N.newNetlist(['A', 'B']);
    assert.deepStrictEqual(nl.vars, ['A', 'B']);
    assert.deepStrictEqual(nl.inputs, [{ name: 'A', net: 'A' }, { name: 'B', net: 'B' }]);
    assert.deepStrictEqual(nl.gates, []);
    assert.deepStrictEqual(nl.outputs, []);
  });

  await test('A·B es una AND y su salida es esa compuerta', () => {
    const nl = N.fromAst({ op: 'and', a: { op: 'var', name: 'A' }, b: { op: 'var', name: 'B' } }, ['A', 'B']);
    assert.strictEqual(nl.gates.length, 1);
    assert.strictEqual(nl.gates[0].type, 'and');
    assert.deepStrictEqual(nl.gates[0].ins, ['A', 'B']);
    assert.strictEqual(nl.outputs[0].net, nl.gates[0].id);
    assert.strictEqual(tabla(nl, ['A', 'B']), '0001');
  });

  await test('A·B + C\' son tres compuertas y la tabla de la expresión', () => {
    const ast = {
      op: 'or',
      a: { op: 'and', a: { op: 'var', name: 'A' }, b: { op: 'var', name: 'B' } },
      b: { op: 'not', a: { op: 'var', name: 'C' } }
    };
    const nl = N.fromAst(ast, ['A', 'B', 'C']);
    assert.strictEqual(nl.gates.length, 3);
    assert.deepStrictEqual(N.countByType(nl), { and: 1, not: 1, or: 1 });
    /* Y = A·B + C': 1,0,1,0,1,0,1,1 con A como la más significativa. */
    assert.strictEqual(tabla(nl, ['A', 'B', 'C']), '10101011');
  });

  await test('A·(B·C) se aplana a una AND de tres entradas, no a dos AND', () => {
    const ast = {
      op: 'and',
      a: { op: 'var', name: 'A' },
      b: { op: 'and', a: { op: 'var', name: 'B' }, b: { op: 'var', name: 'C' } }
    };
    const nl = N.fromAst(ast, ['A', 'B', 'C']);
    assert.strictEqual(nl.gates.length, 1, 'no se aplanó');
    assert.deepStrictEqual(nl.gates[0].ins, ['A', 'B', 'C']);
    assert.strictEqual(tabla(nl, ['A', 'B', 'C']), '00000001');
  });

  await test('con más de cuatro entradas se encadena, y la función es la misma', () => {
    const vars = ['A', 'B', 'C', 'D', 'E'];
    const hoja = { op: 'var', name: 'E' };
    const ast = vars.slice(0, 4).reverse().reduce((acc, v) => ({ op: 'and', a: { op: 'var', name: v }, b: acc }), hoja);
    const nl = N.fromAst(ast, vars);
    assert.strictEqual(nl.gates.length, 2, 'no se encadenó: ' + nl.gates.length);
    assert.strictEqual(tabla(nl, vars), '0'.repeat(31) + '1', 'no es la AND de cinco');
  });

  await test('la suma de productos da la función de sus implicantes', () => {
    /* Y = A'B + AB' (XOR) con dos implicantes de dos literales. */
    const terms = [{ pat: [0, 1] }, { pat: [1, 0] }];
    const nl = N.fromSOP(terms, ['A', 'B'], t => t.pat);
    assert.deepStrictEqual(N.countByType(nl), { not: 2, and: 2, or: 1 });
    assert.strictEqual(tabla(nl, ['A', 'B']), '0110');
  });

  await test('un solo implicante no gasta una OR', () => {
    const nl = N.fromSOP([{ pat: [1, 1] }], ['A', 'B'], t => t.pat);
    assert.strictEqual(N.countByType(nl).or, undefined, 'puso una OR de más');
    assert.strictEqual(tabla(nl, ['A', 'B']), '0001');
  });

  await test('sólo NAND: misma función, y ni una AND ni una OR', () => {
    const terms = [{ pat: [0, 1] }, { pat: [1, 0] }];
    const nl = N.fromNAND(terms, ['A', 'B'], t => t.pat);
    const tipos = N.countByType(nl);
    assert.ok(!tipos.and && !tipos.or, 'se colaron compuertas que no son NAND: ' + JSON.stringify(tipos));
    assert.strictEqual(tabla(nl, ['A', 'B']), '0110', 'la función cambió al pasarla a NAND');
  });

  await test('el 1 y el 0 se fabrican con una variable y su negada', () => {
    const uno = N.constantNetlist(['A'], 1);
    const cero = N.constantNetlist(['A'], 0);
    assert.strictEqual(tabla(uno, ['A']), '11');
    assert.strictEqual(tabla(cero, ['A']), '00');
    assert.ok(!uno.gates.some(g => g.ins.includes('VCC')), 'inventó un pin de alimentación');
  });

  await test('sin implicantes la salida es 0, y un término constante la pone a 1', () => {
    const vacio = N.fromSOP([], ['A', 'B'], t => t.pat);
    assert.strictEqual(tabla(vacio, ['A', 'B']), '0000');
    const todo = N.fromSOP([{ pat: ['x', 'x'] }], ['A', 'B'], t => t.pat);
    assert.strictEqual(tabla(todo, ['A', 'B']), '1111');
  });

  await test('la profundidad es la de la cadena más larga', () => {
    const plano = N.fromAst({ op: 'and', a: { op: 'var', name: 'A' }, b: { op: 'var', name: 'B' } }, ['A', 'B']);
    assert.strictEqual(N.depthOf(plano), 1);
    const hondo = N.fromAst({
      op: 'or',
      a: { op: 'and', a: { op: 'var', name: 'A' }, b: { op: 'var', name: 'B' } },
      b: { op: 'not', a: { op: 'var', name: 'C' } }
    }, ['A', 'B', 'C']);
    assert.strictEqual(N.depthOf(hondo), 2);
  });

  await test('`isNegated` marca las que llevan burbuja y sólo ésas', () => {
    for (const t of ['not', 'nand', 'nor', 'xnor']) assert.ok(N.isNegated(t), t + ' debería llevar burbuja');
    for (const t of ['and', 'or', 'xor']) assert.ok(!N.isNegated(t), t + ' no lleva burbuja');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
