'use strict';

// Run: node tests/bot-eval.test.js
//
// Banco de evaluación del asistente (plan 04 · B-02), con el
// proveedor `webllm-mock`: no hay red ni claves. Lo que se prueba es
// que el banco es el que dice ser (60 peticiones repartidas como pide
// el plan), que los criterios detectan fallos de verdad y que las 60
// respuestas de referencia pasan validador + construcción, incluidas
// las 10 que llegan mal a la primera y se corrigen por el camino.

const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const CASES = path.join(ROOT, 'tests/bot/cases.json');

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); } catch (e) {
    failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message));
  }
}

async function run() {
  const Eval = await import(pathToFileURL(path.join(ROOT, 'tools/bot-eval.mjs')).href);
  const cases = JSON.parse(fs.readFileSync(CASES, 'utf8'));
  const byKind = k => cases.filter(c => c.kind === k);

  await test('son 60 peticiones: 20 digitales, 25 analógicas y 15 de Arduino', () => {
    assert.equal(cases.length, 60);
    assert.equal(byKind('digital').length, 20);
    assert.equal(byKind('analog').length, 25);
    assert.equal(byKind('arduino').length, 15);
  });

  await test('cada caso lleva petición, expectativa y respuesta de referencia', () => {
    const ids = new Set();
    for (const c of cases) {
      assert.ok(c.id && !ids.has(c.id), 'id repetido o vacío: ' + c.id);
      ids.add(c.id);
      assert.ok(c.prompt && c.prompt.trim(), c.id + ': sin prompt');
      assert.ok(c.expect && typeof c.expect === 'object', c.id + ': sin expect');
      assert.ok(c.mock && c.mock.intent, c.id + ': sin mock');
    }
  });

  await test('las expectativas cubren las tres familias y los casos de edición', () => {
    const intents = new Set(cases.map(c => c.expect.intent));
    for (const i of ['digital_table', 'digital_expr', 'analog', 'arduino', 'edit']) assert.ok(intents.has(i), 'falta ' + i);
    assert.ok(cases.some(c => c.expect.truthOnes || c.expect.outputsOnes), 'ninguna tabla comprobada');
    assert.ok(cases.some(c => c.expect.counts && c.expect.counts.led), 'ningún recuento de LED');
    assert.ok(cases.some(c => c.expect.hasSketch), 'ningún sketch');
  });

  await test('el banco pasa entero con el proveedor de mentira', async () => {
    const out = await Eval.runBank({ cases, provider: 'webllm-mock' });
    assert.equal(out.total, 60);
    assert.equal(out.good, 60, 'fallan: ' + out.failures.map(f => f.id + ' (' + f.fails.join('; ') + ')').join(', '));
    assert.equal(out.afterPct, 100);
    assert.equal(out.first, 50, 'las 10 respuestas malas tienen que caer a la primera');
  });

  await test('las 10 respuestas malas se corrigen: el bucle las ve y las arregla', async () => {
    const withFirst = cases.filter(c => c.first);
    assert.equal(withFirst.length, 10);
    const out = await Eval.runBank({ cases, provider: 'webllm-mock' });
    const bad = out.failures.map(f => f.id);
    assert.deepEqual(bad, []);
    // El mock devuelve `first` en el intento 1 y `mock` después: los
    // casos con primera mala tienen que haber necesitado 2 intentos.
    const rows = await Promise.all(withFirst.map(async c => {
      const one = await Eval.runBank({ cases: [c], provider: 'webllm-mock' });
      return { id: c.id, first: one.first, good: one.good };
    }));
    for (const r of rows) {
      assert.equal(r.first, 0, r.id + ': la primera respuesta no debería valer');
      assert.equal(r.good, 1, r.id + ': no se corrigió');
    }
  });

  await test('los criterios detectan un resultado equivocado (no son de adorno)', () => {
    const wrong = { intent: 'analog', title: 'x', explanation: 'x', components: [
      { ref: 'BT1', type: 'battery', value: '9V', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'R1', type: 'resistor', value: '470', pins: { 1: 'VCC', 2: 'N1' } },
      { ref: 'D1', type: 'led', color: 'red', pins: { A: 'N1', K: 'GND' } }
    ] };
    const fails = Eval.checkExpect({ intent: 'digital_table', counts: { led: 2 }, types: ['zener'] }, { ok: true, json: wrong, result: { kind: 'analog', netlist: wrong } });
    assert.equal(fails.length, 3, fails.join(' | '));
    const ok = Eval.checkExpect({ intent: 'analog', counts: { led: 1 }, types: ['led'] }, { ok: true, json: wrong, result: { kind: 'analog', netlist: wrong } });
    assert.deepEqual(ok, []);
  });

  await test('un resultado no construido nunca cuenta como válido', () => {
    assert.deepEqual(Eval.checkExpect({}, { ok: false, errors: ['boom'] }).length, 1);
  });

  await test('el CLI acepta los cuatro proveedores y rechaza uno inventado', async () => {
    for (const p of ['webllm-mock', 'gemini', 'groq', 'proxy']) {
      const prov = Eval.makeProvider(p, {}, { url: 'http://127.0.0.1:3000' });
      assert.equal(typeof prov.call, 'function', p);
    }
    assert.throws(() => Eval.makeProvider('hal-9000', {}));
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  process.exit(failed ? 1 : 0);
}

run();
