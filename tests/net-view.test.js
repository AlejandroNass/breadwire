'use strict';

// Run: node tests/net-view.test.js
//
// Vista «Sólo conexiones» (plan 08 · C-08). Módulo puro: de la traducción
// del montaje sale la lista de redes con sus patas y su color, y de ahí el
// SVG. Lo que se comprueba:
//   · cada red junta patas de piezas y extremos de cables, sin repetir
//     huecos, y las redes de un solo punto no se dibujan;
//   · el centro es la media de las patas y el color sale de la paleta;
//   · el SVG tiene un radio por pata, un punto por pata y el nombre de la
//     red, escapado (un nombre con `<` no puede romper el marcado);
//   · las funciones de rejilla a píxeles se inyectan (el módulo no toca el
//     DOM ni el tablero montado).

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const NV = pathToFileURL(path.join(ROOT, 'js', 'protoboard', 'net-view.js')).href;

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); } catch (e) {
    failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message));
  }
}

async function run() {
  const V = await import(NV);

  const tr = {
    placements: [
      { ref: 'R1', pins: { 1: { x: 1, y: 2, net: 'n1' }, 2: { x: 3, y: 4, net: 'n2' } } },
      { ref: 'D1', pins: { a: { x: 5, y: 6, net: 'n1' }, c: { x: 7, y: 8, net: 'gnd' } } },
      { ref: 'V1', pins: { '+': { x: 2, y: 9, net: 'n2' }, '-': { x: 8, y: 9, net: 'gnd' } } }
    ],
    jumpers: [
      { net: 'n1', a: { hole: { x: 9, y: 10 } }, b: { hole: { x: 5, y: 6 } } },
      /* Red de un solo punto: no hay nada que trazar. */
      { net: 'solo', a: { hole: { x: 0, y: 0 } }, b: null }
    ]
  };

  test('junta patas y cables por red, sin repetir huecos', () => {
    const nets = V.netViewData(tr, { n1: '#f00' });
    const n1 = nets.find(n => n.net === 'n1');
    assert.ok(n1, 'falta n1');
    assert.equal(n1.points.length, 3, 'n1 tiene (1,2), (5,6) y (9,10)');
    const seen = new Set(n1.points.map(p => p.x + ',' + p.y));
    assert.equal(seen.size, 3, 'hay huecos repetidos');
  });

  test('las redes de un solo punto no se dibujan', () => {
    const nets = V.netViewData(tr, {});
    assert.ok(!nets.some(n => n.net === 'solo'), 'la red de un punto salió');
    assert.equal(nets.length, 3, 'n1, n2 y gnd');
  });

  test('el centro es la media y el color viene de la paleta', () => {
    const nets = V.netViewData(tr, { n1: '#f00' });
    const n1 = nets.find(n => n.net === 'n1');
    assert.equal(n1.cx, (1 + 5 + 9) / 3);
    assert.equal(n1.cy, (2 + 6 + 10) / 3);
    assert.equal(n1.color, '#f00');
    const n2 = nets.find(n => n.net === 'n2');
    assert.equal(n2.color, '#00e0ff', 'sin paleta, color por defecto');
  });

  test('las redes salen ordenadas por nombre', () => {
    const nets = V.netViewData(tr, {});
    assert.deepEqual(nets.map(n => n.net), ['gnd', 'n1', 'n2']);
  });

  test('una traducción vacía o rota no revienta', () => {
    assert.deepEqual(V.netViewData(null, {}), []);
    assert.deepEqual(V.netViewData({}, {}), []);
    assert.deepEqual(V.netViewData({ placements: [{ pins: null }], jumpers: [null] }, {}), []);
    assert.equal(V.netViewSvg(null), '');
  });

  test('el SVG tiene un radio y un punto por pata, y su nombre', () => {
    const nets = V.netViewData(tr, { n1: '#f00' });
    const svg = V.netViewSvg(nets, { x: u => u * 10, y: v => v * 10 });
    const n1 = nets.find(n => n.net === 'n1');
    /* 3 patas en n1 + 2 en n2 + 2 en gnd */
    assert.equal((svg.match(/class="netview-spoke"/g) || []).length, 7);
    assert.equal((svg.match(/class="netview-pin"/g) || []).length, 7);
    assert.equal((svg.match(/class="netview-hub"/g) || []).length, 3);
    assert.ok(svg.includes('>n1</text>'), 'falta el nombre de la red');
    assert.ok(svg.includes(`x1="${n1.cx * 10}"`), 'no se usó la transformación inyectada');
    assert.ok(svg.includes('--c:#f00'), 'falta el color');
  });

  test('un nombre de red con marcado se escapa', () => {
    const nets = V.netViewData({
      placements: [
        { pins: { 1: { x: 1, y: 1, net: '<b>x</b>' }, 2: { x: 2, y: 2, net: '<b>x</b>' } } }
      ],
      jumpers: []
    }, {});
    const svg = V.netViewSvg(nets);
    assert.ok(!svg.includes('<b>'), 'el nombre entró como marcado');
    assert.ok(svg.includes('&lt;b&gt;x&lt;/b&gt;'));
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
