'use strict';

// Run: node tests/metrics.test.js
//
// Medir sin proveedor (plan 05 · U-05). La propiedad que importa es la
// negativa: con la configuración por defecto NO se envía nada, y ningún
// evento puede romper la app. Con proveedor, el evento sale con el nombre y
// los datos esperados (transporte inyectado: ni red ni cookies).

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const MOD = pathToFileURL(path.join(ROOT, 'js', 'metrics.js')).href;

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
  const M = await import(MOD);

  test('sin proveedor no se envía nada', () => {
    M.configureMetrics({ provider: '' });
    assert.equal(M.metricsEnabled(), false);
    assert.equal(M.track('entorno_abierto', { entorno: 'digital' }), false);
  });

  test('los cinco eventos del plan están declarados', () => {
    for (const name of ['entorno_abierto', 'traduccion_hecha', 'plantilla_abierta', 'bot_usado', 'proyecto_exportado']) {
      assert.ok(M.EVENTS.includes(name), 'falta ' + name);
    }
  });

  test('un evento desconocido no se envía ni con proveedor', () => {
    const sent = [];
    M.configureMetrics({ provider: 'endpoint', endpoint: 'https://ejemplo.test/e', transport: (u, b) => sent.push([u, b]) });
    assert.equal(M.track('evento_inventado'), false);
    assert.equal(sent.length, 0);
  });

  test('con endpoint sale un JSON con nombre y datos', () => {
    const sent = [];
    M.configureMetrics({ provider: 'endpoint', endpoint: 'https://ejemplo.test/e', transport: (u, b) => sent.push([u, b]) });
    assert.equal(M.track('bot_usado', { intent: 'digital' }), true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0][0], 'https://ejemplo.test/e');
    const body = JSON.parse(sent[0][1]);
    assert.equal(body.name, 'bot_usado');
    assert.equal(body.data.intent, 'digital');
    assert.ok(body.at);
  });

  test('enabled:false apaga incluso con endpoint', () => {
    const sent = [];
    M.configureMetrics({ provider: 'endpoint', endpoint: 'https://ejemplo.test/e', enabled: false, transport: (u, b) => sent.push(b) });
    assert.equal(M.track('plantilla_abierta'), false);
    assert.equal(sent.length, 0);
  });

  test('console es el único proveedor que no necesita endpoint', () => {
    M.configureMetrics({ provider: 'console' });
    assert.equal(M.track('traduccion_hecha', { components: 3 }), true);
  });

  test('un transporte que revienta no propaga la excepción', () => {
    M.configureMetrics({ provider: 'endpoint', endpoint: 'https://ejemplo.test/e', transport: () => { throw new Error('boom'); } });
    assert.equal(M.track('proyecto_exportado', { format: 'csv' }), false);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
