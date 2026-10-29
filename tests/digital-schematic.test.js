'use strict';

// Run: node tests/digital-schematic.test.js
//
// El dibujo del esquemático digital: la otra isla de `js/digital/` que ninguna
// página carga. No se prueba «que quede bonito» —eso cambia con el gusto— sino
// las tres cosas que sí se pueden afirmar:
//
//   · **la colocación respeta el orden de las compuertas**: una compuerta está
//     a la derecha de todo lo que alimenta su entrada, nunca a su izquierda;
//   · **la caja del esquemático** es la de la colocación y crece con el
//     circuito, y con un circuito vacío no es cero;
//   · **el dibujo** lleva una compuerta por compuerta, una caja por entrada,
//     un cable por pata de entrada, la salida, y el `viewBox` de la caja.
//     Con valores, los cables y las cajas se marcan encendidos.
//
// `renderSchematic` pide un `<svg>`: aquí se le pasa un doble de dos líneas
// (`setAttribute` e `innerHTML`), que es todo lo que usa.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const S = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'digital', 'schematic.js')).href);
  const N = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'digital', 'netlist.js')).href);
  const { layoutSchematic, renderSchematic, schematicSize } = S;

  /* Un doble de `<svg>`: es lo único que `renderSchematic` toca. */
  const svgFalso = () => {
    const el = { attrs: {}, innerHTML: '' };
    el.setAttribute = (k, v) => { el.attrs[k] = String(v); };
    return el;
  };

  const varNode = name => ({ op: 'var', name });

  console.log('Esquemático digital (isla)');

  await test('cada compuerta recibe su posición y las entradas quedan a la izquierda', () => {
    const nl = N.fromAst({ op: 'and', a: varNode('A'), b: varNode('B') }, ['A', 'B']);
    const lay = layoutSchematic(nl);
    assert.strictEqual(lay.pos.size, nl.gates.length);
    const p = lay.pos.get(nl.gates[0].id);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    assert.ok(p.x > 0 && p.x < lay.width, 'la compuerta se sale de la caja');
  });

  await test('nada se dibuja a la izquierda de lo que lo alimenta', () => {
    /* A·B + C' : la OR tiene que quedar a la derecha de la AND y del NOT. */
    const nl = N.fromAst({
      op: 'or',
      a: { op: 'and', a: varNode('A'), b: varNode('B') },
      b: { op: 'not', a: varNode('C') }
    }, ['A', 'B', 'C']);
    const lay = layoutSchematic(nl);
    const porTipo = {};
    for (const g of nl.gates) porTipo[g.type] = lay.pos.get(g.id);
    assert.ok(porTipo.or.x > porTipo.and.x, 'la OR no está a la derecha de la AND');
    assert.ok(porTipo.or.x > porTipo.not.x, 'la OR no está a la derecha del NOT');
  });

  await test('la caja crece con el circuito y nunca es cero', () => {
    const uno = N.fromAst({ op: 'and', a: varNode('A'), b: varNode('B') }, ['A', 'B']);
    const tres = N.fromAst({
      op: 'or',
      a: { op: 'and', a: varNode('A'), b: varNode('B') },
      b: { op: 'not', a: varNode('C') }
    }, ['A', 'B', 'C']);
    const a = schematicSize(uno), b = schematicSize(tres);
    assert.ok(a.w > 0 && a.h > 0, 'la caja de una compuerta es cero');
    assert.ok(b.w > a.w, 'tres compuertas no ocupan más ancho que una');
    const vacio = N.newNetlist(['A']);
    const v = schematicSize(vacio);
    assert.ok(v.w > 0 && v.h > 0, 'un circuito vacío deja la caja a cero');
  });

  await test('el dibujo lleva una compuerta por compuerta, una caja por entrada y una pata por conexión', () => {
    const nl = N.fromAst({
      op: 'or',
      a: { op: 'and', a: varNode('A'), b: varNode('B') },
      b: { op: 'not', a: varNode('C') }
    }, ['A', 'B', 'C']);
    const svg = svgFalso();
    renderSchematic(svg, nl);

    assert.strictEqual((svg.innerHTML.match(/class="dg-gate"/g) || []).length, nl.gates.length, 'compuertas dibujadas');
    assert.strictEqual((svg.innerHTML.match(/class="dg-in"/g) || []).length, nl.inputs.length, 'cajas de entrada');
    /* Cada pata de entrada y cada salida lleva su trozo con `data-net`: es la
       marca que usa la página para saber de qué red es cada cable. */
    const conRed = (svg.innerHTML.match(/data-net="/g) || []).length;
    const patas = nl.gates.reduce((s, g) => s + g.ins.length, 0);
    assert.strictEqual(conRed, patas + nl.gates.length, 'faltan patas o salidas por marcar');
    assert.ok(svg.innerHTML.includes('class="dg-sheet"'), 'sin hoja');
    assert.ok(/data-var="A"/.test(svg.innerHTML), 'la entrada A no está rotulada');
  });

  await test('el viewBox es la caja del esquemático', () => {
    const nl = N.fromAst({ op: 'and', a: varNode('A'), b: varNode('B') }, ['A', 'B']);
    const svg = svgFalso();
    renderSchematic(svg, nl);
    const { w, h } = schematicSize(nl);
    assert.strictEqual(svg.attrs.viewBox, `0 0 ${w} ${h}`);
    assert.ok(svg.attrs.preserveAspectRatio, 'sin preserveAspectRatio');
  });

  await test('con valores, se encienden los cables y las cajas de las redes a 1', () => {
    const nl = N.fromAst({ op: 'and', a: varNode('A'), b: varNode('B') }, ['A', 'B']);
    const apagado = svgFalso();
    renderSchematic(apagado, nl, new Map([['A', 0], ['B', 0], [nl.gates[0].id, 0]]));
    const encendido = svgFalso();
    renderSchematic(encendido, nl, new Map([['A', 1], ['B', 1], [nl.gates[0].id, 1]]));

    assert.ok(!/dg-wire on/.test(apagado.innerHTML), 'con todo a 0 hay cables encendidos');
    assert.ok(/dg-wire on/.test(encendido.innerHTML), 'con todo a 1 no se enciende ningún cable');
    assert.ok(/dg-inbox on/.test(encendido.innerHTML), 'con A y B a 1 no se enciende la caja');
    assert.ok(!/dg-inbox on/.test(apagado.innerHTML), 'con A y B a 0 la caja está encendida');
  });

  await test('sin valores no revienta y dibuja todo apagado', () => {
    const nl = N.fromAst({ op: 'not', a: varNode('A') }, ['A']);
    const svg = svgFalso();
    renderSchematic(svg, nl, null);
    assert.ok(svg.innerHTML.includes('dg-gate'));
    assert.ok(!/ on"/.test(svg.innerHTML), 'sin valores se pintó algo encendido');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
