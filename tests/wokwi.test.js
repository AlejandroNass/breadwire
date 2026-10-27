'use strict';

// Run: node tests/wokwi.test.js
//
// Exportar a Wokwi (plan 06 · N-18), sin navegador. `js/design/wokwi.js`
// convierte el netlist del Traductor en el `diagram.json` de Wokwi y no
// tenía ninguna prueba:
//
//   · una pieza por componente conocido, con su tipo de Wokwi y su id;
//   · las patas se renombran a las de Wokwi (el LED: A/K → A/C);
//   · las conexiones van en estrella por red, con color por red;
//   · lo que Wokwi no tiene NO se inventa: va a `skipped`;
//   · y el resultado tiene la forma que Wokwi espera (version/editor/parts).

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

/* Un netlist con la forma que produce `buildNetlist()` del editor. */
const NETLIST = {
  components: [
    { ref: 'V1', type: 'vsource', value: 9, pins: { 1: 'VCC', 2: 'GND' } },
    { ref: 'R1', type: 'resistor', value: 330, pins: { 1: 'VCC', 2: 'n1' } },
    { ref: 'D1', type: 'led', color: 'red', pins: { A: 'n1', K: 'n2' } },
    { ref: 'R2', type: 'resistor', value: 1000, pins: { 1: 'n2', 2: 'GND' } },
    { ref: 'X1', type: 'transistor', pins: { 1: 'n1', 2: 'GND', 3: 'n1' } }
  ],
  nets: []
};

async function run() {
  const { toWokwi } = await at('js/design/wokwi.js');

  await test('el diagrama tiene la forma que Wokwi espera', () => {
    const { diagram } = toWokwi(NETLIST);
    assert.equal(diagram.version, 1);
    assert.equal(diagram.editor, 'wokwi');
    assert.ok(Array.isArray(diagram.parts));
    assert.ok(Array.isArray(diagram.connections));
  });

  await test('una pieza por componente conocido, con su tipo de Wokwi', () => {
    const { diagram } = toWokwi(NETLIST);
    const tipos = diagram.parts.map(p => p.type);
    assert.ok(tipos.includes('wokwi-resistor'));
    assert.ok(tipos.includes('wokwi-led'));
    assert.equal(diagram.parts.length, 3, 'debería haber dejado fuera la fuente y el transistor');
  });

  await test('cada pieza lleva id, posición y sus atributos', () => {
    const { diagram } = toWokwi(NETLIST);
    const r = diagram.parts.find(p => p.type === 'wokwi-resistor');
    assert.equal(r.id, 'r1');
    assert.equal(typeof r.top, 'number');
    assert.equal(typeof r.left, 'number');
    assert.equal(r.attrs.value, '330');
    const led = diagram.parts.find(p => p.type === 'wokwi-led');
    assert.equal(led.attrs.color, 'red');
  });

  await test('las patas se renombran a las de Wokwi (LED: A/K → A/C)', () => {
    const { diagram } = toWokwi(NETLIST);
    const patas = diagram.connections.map(c => c[0] + ' ' + c[1]).join(' | ');
    assert.match(patas, /d1:A/);
    assert.match(patas, /d1:C/);
  });

  await test('las conexiones van en estrella por red, con color por red', () => {
    const { diagram } = toWokwi(NETLIST);
    /* Dos redes con dos patas conocidas cada una: n1 (R1:2 ↔ D1:A) y n2
       (D1:C ↔ R2:1). VCC y GND quedan con una sola pata porque la fuente se
       descarta —ver la prueba de `skipped`—, y una red de una pata no es una
       conexión. */
    assert.equal(diagram.connections.length, 2, JSON.stringify(diagram.connections));
    const pares = diagram.connections.map(c => c[0] + '-' + c[1]).sort();
    assert.deepEqual(pares, ['d1:C-r2:1', 'r1:2-d1:A']);
    assert.equal(diagram.connections[0][2], 'green', 'la red n1 no es ni masa ni alimentación');
  });

  await test('lo que Wokwi no tiene se lista, no se inventa', () => {
    const { skipped } = toWokwi(NETLIST);
    const tipos = skipped.map(s => s.type).sort();
    /* El transistor no existe en Wokwi, y la fuente tampoco está en el mapa:
       Wokwi no tiene una pieza «fuente de tensión» equivalente, así que se
       deja fuera en vez de inventarse un nombre que no cargue. */
    assert.deepEqual(tipos, ['transistor', 'vsource']);
  });

  await test('un netlist vacío da un diagrama vacío, no revienta', () => {
    const { diagram, skipped } = toWokwi({ components: [], nets: [] });
    assert.equal(diagram.parts.length, 0);
    assert.equal(diagram.connections.length, 0);
    assert.equal(skipped.length, 0);
  });

  await test('sin netlist tampoco revienta', () => {
    const { diagram } = toWokwi(null);
    assert.equal(diagram.parts.length, 0);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(e => { console.error(e); process.exitCode = 1; });
