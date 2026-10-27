'use strict';

// Run: node tests/catalog.test.js
//
// El catálogo de piezas con ficha (plan 03 · S3, plan 06 · N-08), sin
// navegador. Ni los datos ni la comparación con los límites tenían prueba:
//
//   · el JSON trae las piezas que dice, cada una con id, tipo y nombre;
//   · no hay ids repetidos;
//   · cada pieza tiene al menos un límite con número (si no, no sirve de nada);
//   · `loadCatalog` no vuelve a pedir el fichero la segunda vez;
//   · `checkLimits` avisa al pasar lo recomendado y da error al pasar lo
//     absoluto, y con la pieza dentro de sus límites no dice nada.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

const LIMITES = ['imax', 'iabs', 'icmax', 'pmax', 'vccmax', 'vrmax', 'ioutmax', 'iopin', 'iopinabs', 'vcc'];

async function run() {
  const C = await at('js/parts/catalog.js');
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'js/parts/catalog.json'), 'utf8'));
  const items = raw.items;

  /* ---------- los datos ---------- */
  await test('el catálogo trae las 16 piezas', () => {
    assert.equal(items.length, 16);
  });

  await test('cada pieza tiene id, tipo y nombre', () => {
    for (const p of items) {
      assert.ok(p.id && typeof p.id === 'string', 'pieza sin id: ' + JSON.stringify(p));
      assert.ok(p.type && typeof p.type === 'string', 'pieza sin tipo: ' + p.id);
      assert.ok(p.name && typeof p.name === 'string', 'pieza sin nombre: ' + p.id);
    }
  });

  await test('no hay ids repetidos', () => {
    const ids = items.map(p => p.id);
    assert.equal(new Set(ids).size, ids.length, 'ids repetidos: ' + ids.join(', '));
  });

  await test('cada pieza tiene al menos un límite con número', () => {
    const sin = items.filter(p => !LIMITES.some(k => typeof p[k] === 'number' && p[k] > 0));
    assert.deepEqual(sin.map(p => p.id), [], 'piezas sin ningún límite');
  });

  await test('los límites son números positivos', () => {
    for (const p of items) {
      for (const k of LIMITES) {
        if (p[k] === undefined) continue;
        assert.equal(typeof p[k], 'number', p.id + '.' + k + ' no es número');
        assert.ok(p[k] > 0, p.id + '.' + k + ' no es positivo');
      }
    }
  });

  /* ---------- la carga ---------- */
  await test('loadCatalog lee, y la segunda vez no vuelve a pedirlo', async () => {
    let veces = 0;
    const fetchJson = async () => { veces++; return raw; };
    const a = await C.loadCatalog(fetchJson);
    const b = await C.loadCatalog(fetchJson);
    assert.equal(a.length, 16);
    assert.equal(b.length, 16);
    assert.equal(veces, 1, 'ha pedido el fichero dos veces');
  });

  await test('partById encuentra la pieza y devuelve null si no está', async () => {
    const lista = await C.loadCatalog(async () => raw);
    assert.equal(C.partById(lista, 'ne555').name, 'NE555 (temporizador)');
    assert.equal(C.partById(lista, 'no-existe'), null);
    assert.equal(C.partById(null, 'ne555'), null);
  });

  /* ---------- la comparación ---------- */
  const LED = items.find(p => p.id === 'led-5mm-red');

  await test('un LED con 10 mA no dice nada', () => {
    assert.deepEqual(C.checkLimits(LED, { i: 0.01 }), []);
  });

  await test('con 25 mA avisa (pasa de los 20 recomendados)', () => {
    const a = C.checkLimits(LED, { i: 0.025 });
    assert.equal(a.length, 1);
    assert.equal(a[0].level, 'warn');
    assert.equal(a[0].code, 'I_MAX');
    assert.equal(a[0].vars.max, 0.02);
  });

  await test('con 40 mA da error (pasa del absoluto de 30)', () => {
    const a = C.checkLimits(LED, { i: 0.04 });
    assert.equal(a.length, 1);
    assert.equal(a[0].level, 'error');
    assert.equal(a[0].code, 'I_ABS');
  });

  await test('una resistencia por encima de su potencia da error', () => {
    const r = items.find(p => p.id === 'res-1-4w');
    assert.equal(C.checkLimits(r, { p: 0.3 })[0].level, 'error');
  });

  await test('y a más de la mitad de su potencia, aviso de que se calienta', () => {
    const r = items.find(p => p.id === 'res-1-4w');
    const a = C.checkLimits(r, { p: 0.15 });
    assert.equal(a[0].level, 'warn');
    assert.equal(a[0].code, 'P_HALF');
  });

  await test('la tensión en inversa de un diodo se mide con la marca', () => {
    const d = items.find(p => p.id === '1n4148');
    assert.deepEqual(C.checkLimits(d, { v: 50 }), [], 'sin marca de inversa no debe avisar');
    const a = C.checkLimits(d, { v: 150, reverse: true });
    assert.equal(a[0].code, 'VR_MAX');
  });

  await test('sin pieza no hay avisos', () => {
    assert.deepEqual(C.checkLimits(null, { i: 999 }), []);
  });

  /* ---------- el ERC usa la ficha (plan 03 · S3) ---------- */
  const E = await at('js/design/erc.js');
  const red = comps => {
    const nets = {};
    for (const c of comps) {
      for (const [p, n] of Object.entries(c.pins || {})) if (n) (nets[n] = nets[n] || []).push(c.ref + '.' + p);
    }
    return { components: comps, nets };
  };
  const conChip = v => red([
    { ref: 'BT1', type: 'battery', value: v, pins: { '+': 'VCC', '-': 'GND' } },
    { ref: 'U1', type: '74hc08', pins: { VCC: 'VCC', GND: 'GND', '1A': 'N1', '1B': 'N1', '1Y': 'N2', '2A': 'N3', '2B': 'N3', '2Y': 'N4', '3A': 'N5', '3B': 'N5', '3Y': 'N6', '4A': 'N7', '4B': 'N7', '4Y': 'N8' } }
  ]);
  const codigos = list => list.map(i => i.code);

  await test('sin catálogo el ERC no dice nada de la tensión', () => {
    E.setCatalog([]);
    assert.ok(!codigos(E.checkAnalog(conChip(9))).includes('V_SUPPLY'));
  });

  await test('con el catálogo, 9 V sobre un 74HC08 da V_SUPPLY', async () => {
    E.setCatalog(await C.loadCatalog(async () => raw));
    const list = E.checkAnalog(conChip(9));
    const v = list.find(i => i.code === 'V_SUPPLY');
    assert.ok(v, 'no ha avisado: ' + codigos(list).join(', '));
    assert.equal(v.level, 'error');
    assert.ok(v.refs.includes('U1'));
    assert.equal(v.vars.max, 6);
  });

  await test('y con 5 V, que es lo suyo, no avisa', async () => {
    E.setCatalog(await C.loadCatalog(async () => raw));
    assert.ok(!codigos(E.checkAnalog(conChip(5))).includes('V_SUPPLY'));
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(e => { console.error(e); process.exitCode = 1; });
