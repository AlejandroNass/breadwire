'use strict';

// Run: node tests/versions.test.js
//
// Las versiones del proyecto (plan 06 · N-11), sin navegador. El módulo
// estaba escrito y ninguna prueba lo tocaba:
//
//   · guardar una foto del proyecto y listarla, de la más nueva a la más vieja;
//   · no guardar un proyecto vacío (y decirlo, en vez de guardar basura);
//   · como mucho MAX por tipo, tirando las más antiguas de ese tipo;
//   · restaurar devuelve el almacén a lo que había en la foto;
//   · borrar una versión no toca las demás;
//   · y las versiones analógicas y digitales no se pisan.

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

/* Almacén de mentira con la misma cara que localStorage. */
function fakeStore(init = {}) {
  const d = { ...init };
  return {
    d,
    getItem: k => (k in d ? d[k] : null),
    setItem: (k, v) => { d[k] = String(v); },
    removeItem: k => { delete d[k]; }
  };
}

/* Un montaje mínimo con contenido, que es lo que mira `hasContent`. */
const EDITOR = JSON.stringify({ comps: [{ id: 'R1', kind: 'resistor' }], wires: [] });

async function run() {
  const V = await at('js/versions.js');
  const { ANALOG_KEYS, DIGITAL_KEYS } = await at('js/project-model.js');

  const conProyecto = () => fakeStore({ [ANALOG_KEYS.editor]: EDITOR });

  await test('un proyecto vacío no se guarda, y se dice por qué', () => {
    const storage = fakeStore();
    const r = V.saveVersion('analog', 'vacía', { storage });
    assert.deepEqual(r, { ok: false, error: 'empty' });
    assert.equal(V.listVersions('analog', { storage }).length, 0);
  });

  await test('guardar una versión la deja en la lista con su etiqueta', () => {
    const storage = conProyecto();
    const r = V.saveVersion('analog', 'antes de mover el LED', { storage, now: () => 1000 });
    assert.equal(r.ok, true);
    const list = V.listVersions('analog', { storage });
    assert.equal(list.length, 1);
    assert.equal(list[0].label, 'antes de mover el LED');
    assert.equal(list[0].kind, 'analog');
    assert.equal(list[0].at, 1000);
  });

  await test('la lista va de la más nueva a la más vieja', () => {
    const storage = conProyecto();
    V.saveVersion('analog', 'primera', { storage, now: () => 1000 });
    V.saveVersion('analog', 'segunda', { storage, now: () => 2000 });
    V.saveVersion('analog', 'tercera', { storage, now: () => 3000 });
    assert.deepEqual(V.listVersions('analog', { storage }).map(v => v.label), ['tercera', 'segunda', 'primera']);
  });

  await test('como mucho 20 por tipo, y se van las más antiguas', () => {
    const storage = conProyecto();
    for (let i = 1; i <= 22; i++) V.saveVersion('analog', 'v' + i, { storage, now: () => i * 1000 });
    const list = V.listVersions('analog', { storage });
    assert.equal(list.length, V.MAX);
    assert.equal(list[0].label, 'v22');
    assert.equal(list[list.length - 1].label, 'v3', 'debería haber tirado v1 y v2');
  });

  await test('analógicas y digitales no se pisan', () => {
    const storage = conProyecto();
    storage.setItem(DIGITAL_KEYS.lab, JSON.stringify({ comps: [{ id: 'U1', kind: 'mcu' }] }));
    V.saveVersion('analog', 'analógica', { storage, now: () => 1000 });
    V.saveVersion('digital', 'digital', { storage, now: () => 2000 });
    assert.equal(V.listVersions(undefined, { storage }).length, 2);
    assert.equal(V.listVersions('analog', { storage }).length, 1);
    assert.equal(V.listVersions('digital', { storage }).length, 1);
  });

  await test('restaurar devuelve el almacén a lo que había en la foto', () => {
    const storage = conProyecto();
    const { id } = V.saveVersion('analog', 'con R1', { storage, now: () => 1000 });

    /* Se cambia el montaje como si el usuario hubiera seguido trabajando. */
    storage.setItem(ANALOG_KEYS.editor, JSON.stringify({ comps: [{ id: 'R2', kind: 'resistor' }], wires: [] }));
    assert.match(storage.getItem(ANALOG_KEYS.editor), /R2/);

    const r = V.restoreVersion(id, { storage });
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.match(storage.getItem(ANALOG_KEYS.editor), /R1/, 'no ha vuelto el montaje de la foto');
  });

  await test('restaurar algo que no existe no rompe nada', () => {
    const storage = conProyecto();
    assert.deepEqual(V.restoreVersion('no-existe', { storage }), { ok: false, error: 'not_found' });
  });

  await test('borrar una versión deja las demás en su sitio', () => {
    const storage = conProyecto();
    const a = V.saveVersion('analog', 'a', { storage, now: () => 1000 });
    V.saveVersion('analog', 'b', { storage, now: () => 2000 });
    assert.equal(V.deleteVersion(a.id, { storage }), true);
    assert.deepEqual(V.listVersions('analog', { storage }).map(v => v.label), ['b']);
  });

  await test('sin almacén no se inventa nada', () => {
    assert.deepEqual(V.saveVersion('analog', 'x', { storage: null }), { ok: false, error: 'storage' });
    assert.deepEqual(V.listVersions('analog', { storage: null }), []);
    assert.deepEqual(V.restoreVersion('x', { storage: null }), { ok: false, error: 'storage' });
    assert.equal(V.deleteVersion('x', { storage: null }), false);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(e => { console.error(e); process.exitCode = 1; });
