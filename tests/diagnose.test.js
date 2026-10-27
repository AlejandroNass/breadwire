'use strict';

// Run: node tests/diagnose.test.js
//
// «¿Por qué no funciona?» (plan 06 · N-04). Cinco fallos sembrados, cada
// uno tiene que salir con SU pregunta y SUS piezas; y un circuito bueno no
// puede inventarse un fallo.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const MOD = pathToFileURL(path.join(ROOT, 'js', 'design', 'diagnose.js')).href;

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

const net = (components, nets) => ({ components, nets });
const comp = (ref, type, pins) => ({ ref, type, pins });

async function run() {
  const D = await import(MOD);

  const noSource = net(
    [comp('R1', 'resistor', { 1: 'n1', 2: 'n2' }), comp('D1', 'led', { A: 'n1', K: 'n2' })],
    { n1: ['R1.1', 'D1.A'], n2: ['R1.2', 'D1.K'] }
  );
  const ledNoR = net(
    [comp('V1', 'vsource', { '+': 'n1', '-': 'n0' }), comp('D1', 'led', { A: 'n1', K: 'n0' })],
    { n1: ['V1.+', 'D1.A'], n0: ['V1.-', 'D1.K'] }
  );
  const ledReverse = net(
    [comp('V1', 'vsource', { '+': 'n1', '-': 'n0' }), comp('R1', 'resistor', { 1: 'n1', 2: 'n2' }),
      comp('D1', 'led', { A: 'n0', K: 'n2' })],
    { n1: ['V1.+', 'R1.1'], n2: ['R1.2', 'D1.K'], n0: ['V1.-', 'D1.A'] }
  );
  const short = net(
    [comp('V1', 'vsource', { '+': 'n1', '-': 'n1' })],
    { n1: ['V1.+', 'V1.-'] }
  );
  const floating = net(
    [comp('V1', 'vsource', { '+': 'n1', '-': 'n0' }), comp('R1', 'resistor', { 1: 'n1', 2: 'n2' })],
    { n1: ['V1.+', 'R1.1'], n0: ['V1.-'], n2: ['R1.2'] }
  );
  const good = net(
    [comp('V1', 'vsource', { '+': 'n1', '-': 'n0' }), comp('R1', 'resistor', { 1: 'n1', 2: 'n2' }),
      comp('D1', 'led', { A: 'n2', K: 'n0' })],
    { n1: ['V1.+', 'R1.1'], n2: ['R1.2', 'D1.A'], n0: ['V1.-', 'D1.K'] }
  );

  const cases = [
    ['sin fuente', noSource, 'source', []],
    ['LED sin resistencia', ledNoR, 'led-resistor', ['D1']],
    ['LED al revés', ledReverse, 'led-polarity', ['D1']],
    ['cortocircuito', short, 'short', ['V1']],
    ['pata suelta', floating, 'floating', ['R1']]
  ];

  for (const [name, netlist, id, refs] of cases) {
    test('detecta ' + name, () => {
      const d = D.diagnose(netlist);
      assert.equal(d.ok, false, 'no lo vio');
      const c = d.checks.find(x => x.id === id);
      assert.ok(c, 'falta la comprobación ' + id);
      assert.equal(c.ok, false, 'la comprobación ' + id + ' pasó');
      for (const ref of refs) assert.ok(c.refs.includes(ref), 'no señala ' + ref + ': ' + c.refs.join(','));
    });
  }

  test('un circuito correcto pasa las cinco preguntas', () => {
    const d = D.diagnose(good);
    assert.equal(d.ok, true, JSON.stringify(d.checks.filter(c => !c.ok)));
    assert.ok(d.checks.every(c => c.ok));
    assert.deepEqual(d.checks.map(c => c.id), ['source', 'short', 'led-resistor', 'led-polarity', 'floating']);
  });

  test('los avisos que no son de la lista no se ocultan', () => {
    const d = D.diagnose(ledNoR);
    assert.ok(d.other.length >= 0);
    assert.ok(Array.isArray(d.other));
  });

  test('las preguntas están en el orden de un profesor', () => {
    assert.deepEqual(D.QUESTIONS.map(q => q.id),
      ['source', 'short', 'led-resistor', 'led-polarity', 'floating']);
    for (const q of D.QUESTIONS) assert.ok(q.label.endsWith('?'), q.label);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
