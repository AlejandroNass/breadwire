'use strict';

// Run: node tests/pcb-board.test.js
//
// La base de la placa de una cara (plan 03 · R5). Es el módulo que convierte
// un netlist en algo que se puede mirar: huellas en milímetros, colocación en
// rejilla, ratsnest por árbol mínimo, cruces contadas como puentes y una vista
// SVG. 138 líneas que **no ejecutaba nadie** —ninguna página lo carga—, así
// que hasta hoy no se sabía si funcionaban.
//
// Lo que se comprueba:
//   · cada huella tiene pads con nombre y coordenadas, taladro y tamaño, y los
//     DIP llevan tantos pads como patas, en dos filas;
//   · colocar reparte las piezas en la rejilla pedida, con los pads en
//     coordenadas absolutas y **la red de cada pad sacada del netlist**;
//   · lo que no tiene huella no se coloca a medias: se aparta en `skipped`;
//   · el ratsnest de una red de tres pads en línea son dos tramos y su longitud
//     es la distancia, y una red de un solo pad no dibuja nada;
//   · los cruces cuentan sólo entre redes distintas y no cuentan los que
//     comparten extremo;
//   · el SVG lleva el contorno, un círculo por pad, una línea por tramo y la
//     referencia de cada pieza.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const B = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'pcb', 'board.js')).href);
  const { FOOTPRINTS, placeBoard, ratsnest, crossings, pcbFromNetlist, pcbSvg } = B;

  console.log('Placa de una cara (R5)');

  await test('cada huella tiene pads con nombre, taladro y tamaño', () => {
    for (const [tipo, fp] of Object.entries(FOOTPRINTS)) {
      assert.ok(Array.isArray(fp.pads) && fp.pads.length >= 2, tipo + ' sin pads');
      for (const p of fp.pads) {
        assert.ok(typeof p.name === 'string' && p.name, tipo + ': pad sin nombre');
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), tipo + ': pad sin coordenadas');
      }
      assert.ok(fp.drill > 0, tipo + ': taladro no positivo');
      assert.ok(Array.isArray(fp.size) && fp.size.length === 2, tipo + ': tamaño mal');
    }
  });

  await test('los DIP llevan tantos pads como patas, en dos filas', () => {
    for (const n of [8, 14, 16]) {
      const fp = FOOTPRINTS['dip' + n];
      assert.strictEqual(fp.pads.length, n);
      const ys = new Set(fp.pads.map(p => p.y));
      assert.strictEqual(ys.size, 2, 'dip' + n + ' no está en dos filas');
      const nombres = fp.pads.map(p => p.name);
      assert.deepStrictEqual(nombres, Array.from({ length: n }, (_, i) => String(i + 1)));
    }
  });

  await test('colocar reparte en la rejilla pedida y sitúa los pads en absoluto', () => {
    const nl = { components: [{ ref: 'R1', type: 'resistor', pins: { 1: 'N1', 2: 'N2' } }] };
    const b = placeBoard(nl, { cols: 4, cell: [22, 16], margin: 6 });
    assert.strictEqual(b.parts.length, 1);
    const p = b.parts[0];
    assert.strictEqual(p.x, 6 + 11);
    assert.strictEqual(p.y, 6 + 8);
    assert.deepStrictEqual(b.pads.map(q => q.x), [p.x - 5.08, p.x + 5.08]);
    assert.deepStrictEqual(b.pads.map(q => q.net), ['N1', 'N2']);
    assert.deepStrictEqual(b.pads.map(q => q.pin), ['1', '2']);
  });

  await test('la placa mide lo que ocupa: crece en columnas hasta `cols` y luego en filas', () => {
    const nl = n => ({ components: Array.from({ length: n }, (_, i) => ({ ref: 'R' + i, type: 'resistor', pins: { 1: 'a', 2: 'b' } })) });
    /* Una pieza ocupa una columna, no las cuatro: no se reserva placa vacía. */
    const una = placeBoard(nl(1), { cols: 4, cell: [22, 16], margin: 6 });
    assert.strictEqual(una.width, 6 * 2 + 1 * 22);
    assert.strictEqual(una.height, 6 * 2 + 1 * 16);
    /* Cuatro llenan la fila; la quinta abre fila, no columna. */
    const cuatro = placeBoard(nl(4), { cols: 4, cell: [22, 16], margin: 6 });
    const cinco = placeBoard(nl(5), { cols: 4, cell: [22, 16], margin: 6 });
    assert.strictEqual(cuatro.width, 6 * 2 + 4 * 22);
    assert.strictEqual(cinco.width, cuatro.width, 'la quinta no ensancha: abre fila');
    assert.strictEqual(cinco.height, cuatro.height + 16, 'la quinta no abre fila');
    const vacia = placeBoard({ components: [] });
    assert.ok(vacia.width > 0 && vacia.height > 0, 'una placa vacía no tiene tamaño');
    assert.deepStrictEqual(vacia.pads, []);
  });

  await test('lo que no tiene huella se aparta en `skipped`, no se coloca a medias', () => {
    const nl = { components: [
      { ref: 'R1', type: 'resistor', pins: { 1: 'a', 2: 'b' } },
      { ref: 'X1', type: 'potenciometro-raro', pins: { 1: 'a', 2: 'b', 3: 'c' } }
    ] };
    const b = placeBoard(nl);
    assert.deepStrictEqual(b.parts.map(p => p.ref), ['R1']);
    assert.deepStrictEqual(b.skipped, ['X1']);
  });

  await test('un integrado sin huella propia cae en su DIP por número de patas', () => {
    const nl = { components: [{ ref: 'U1', type: 'contador', pins: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [String(i + 1), 'N' + i])) }] };
    const b = placeBoard(nl);
    assert.strictEqual(b.pads.length, 14);
    assert.deepStrictEqual(b.skipped, []);
  });

  await test('el ratsnest de tres pads en línea son dos tramos y su longitud es la distancia', () => {
    const pads = [
      { ref: 'A', pin: '1', x: 0, y: 0, net: 'N1' },
      { ref: 'B', pin: '1', x: 10, y: 0, net: 'N1' },
      { ref: 'C', pin: '1', x: 25, y: 0, net: 'N1' }
    ];
    const l = ratsnest(pads);
    assert.strictEqual(l.length, 2, 'no son dos tramos');
    assert.strictEqual(Math.round(l.reduce((s, x) => s + x.len, 0)), 25);
    assert.ok(l.every(x => x.net === 'N1'));
  });

  await test('una red de un solo pad no dibuja nada', () => {
    assert.deepStrictEqual(ratsnest([{ ref: 'A', pin: '1', x: 0, y: 0, net: 'N1' }]), []);
    assert.deepStrictEqual(ratsnest([{ ref: 'A', pin: '1', x: 0, y: 0, net: null }]), []);
  });

  await test('el ratsnest elige el árbol mínimo, no el orden de la lista', () => {
    /* Tres pads en L: el árbol mínimo son 1 + 1, no la diagonal. */
    const pads = [
      { x: 0, y: 0, net: 'N' }, { x: 10, y: 0, net: 'N' }, { x: 10, y: 10, net: 'N' }
    ];
    const l = ratsnest(pads);
    assert.strictEqual(l.length, 2);
    assert.strictEqual(Math.round(l.reduce((s, x) => s + x.len, 0)), 20);
  });

  await test('los cruces cuentan entre redes distintas y no los que comparten extremo', () => {
    const a = { x: 0, y: 0 }, b = { x: 10, y: 10 }, c = { x: 0, y: 10 }, d = { x: 10, y: 0 };
    assert.strictEqual(crossings([
      { net: 'N1', a, b }, { net: 'N2', a: c, b: d }
    ]), 1, 'dos diagonales que se cortan tienen que dar un cruce');
    assert.strictEqual(crossings([
      { net: 'N1', a, b }, { net: 'N1', a: c, b: d }
    ]), 0, 'la misma red no se cruza consigo misma');
    assert.strictEqual(crossings([
      { net: 'N1', a, b }, { net: 'N2', a: b, b: c }
    ]), 0, 'dos que comparten extremo no se cruzan');
  });

  await test('de netlist a placa: piezas, tramos, longitud y cruces de una vez', () => {
    const nl = { components: [
      { ref: 'V1', type: 'vsource', pins: { '+': 'N1', '-': 'N2' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'N1', 2: 'N3' } },
      { ref: 'D1', type: 'led', pins: { A: 'N3', K: 'N2' } }
    ] };
    const p = pcbFromNetlist(nl);
    assert.strictEqual(p.parts.length, 3);
    assert.strictEqual(p.pads.length, 6);
    assert.ok(p.ratsnest.length >= 3, 'faltan tramos: ' + p.ratsnest.length);
    assert.ok(p.length > 0);
    assert.strictEqual(typeof p.crossings, 'number');
  });

  await test('el SVG lleva contorno, un círculo por pad, una línea por tramo y las referencias', () => {
    const nl = { components: [
      { ref: 'V1', type: 'vsource', pins: { '+': 'N1', '-': 'N2' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'N1', 2: 'N2' } }
    ] };
    const p = pcbFromNetlist(nl);
    const svg = pcbSvg(p);
    assert.ok(svg.startsWith('<svg'), 'no empieza por <svg');
    assert.ok(svg.includes('viewBox="-2 -2 '), 'sin viewBox');
    assert.ok(svg.includes('<rect'), 'sin contorno de placa');
    assert.strictEqual((svg.match(/<line /g) || []).length, p.ratsnest.length, 'líneas de ratsnest');
    assert.strictEqual((svg.match(/<circle /g) || []).length, p.pads.length * 2, 'dos círculos por pad (anillo y taladro)');
    for (const ref of ['V1', 'R1']) assert.ok(svg.includes('>' + ref + '</text>'), 'falta la referencia ' + ref);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
