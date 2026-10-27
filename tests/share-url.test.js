'use strict';

// Run: node tests/share-url.test.js
//
// Compartir sin nube (plan 06 · N-10). Lo que se comprueba:
//   · las cuatro plantillas viajan y vuelven IDÉNTICAS;
//   · el código se comprime de verdad (`1z`), no es un JSON gigante;
//   · un código roto no toca el almacén y devuelve un error legible;
//   · un proyecto que no cabe se rechaza con TOO_LONG (mejor avisar que
//     generar un enlace que el chat va a recortar);
//   · abrir un enlace escribe el proyecto con `applyProject`, el mismo
//     camino que un archivo.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const mod = name => pathToFileURL(path.join(ROOT, 'js', name)).href;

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

async function testAsync(name, fn) {
  try {
    await fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message));
  }
}

function fakeStorage(seed = {}) {
  const map = new Map(Object.entries(seed).map(([k, v]) => [k, JSON.stringify(v)]));
  return {
    map,
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: k => { map.delete(k); },
    key: i => [...map.keys()][i] ?? null,
    get length() { return map.size; }
  };
}

const EJ = path.join(ROOT, 'ejemplos');
const files = ['and-2.breadwire.json', 'semisumador.breadwire.json',
  'mayoria-3.breadwire.json', 'bcd-7seg.breadwire.json'];

async function run() {
  const S = await import(mod('share-url.js'));
  const P = await import(mod('project-model.js'));

  await testAsync('cada plantilla viaja por enlace y vuelve idéntica', async () => {
    for (const f of files) {
      const project = JSON.parse(fs.readFileSync(path.join(EJ, f), 'utf8'));
      const code = await S.encodeProject(project);
      assert.match(code, /^1[zj]/, 'versión y método en ' + f);
      const back = await S.decodeProject(code);
      assert.equal(back.error, null, f + ': ' + back.error);
      assert.deepEqual(back.project, project, 'la ida y vuelta cambió ' + f);
    }
  });

  await testAsync('el proyecto se comprime (método z)', async () => {
    const project = JSON.parse(fs.readFileSync(path.join(EJ, 'semisumador.breadwire.json'), 'utf8'));
    const code = await S.encodeProject(project);
    assert.equal(code[1], 'z', 'debería usar deflate-raw');
    const raw = JSON.stringify(project).length;
    assert.ok(code.length < raw, 'el enlace no es más pequeño que el JSON (' + code.length + ' vs ' + raw + ')');
  });

  await testAsync('un código roto devuelve error y no lanza', async () => {
    for (const bad of ['', '2zAAAA', '1xAAAA', '1z@@@', '1jbm9wZQ']) {
      const r = await S.decodeProject(bad);
      assert.ok(r.error, 'debería fallar: ' + JSON.stringify(bad));
      assert.equal(r.project, null);
    }
  });

  await testAsync('un proyecto que no cabe se rechaza con TOO_LONG', async () => {
    const project = {
      app: 'breadwire', format: 1, kind: 'digital', title: 'Grande',
      digital: { table: { v: 1, nVars: 9, nOuts: 7, impl: 'sop', cells: [], exprs: [] } }
    };
    await assert.rejects(S.encodeProject(project, { max: 80 }), e => e.code === 'TOO_LONG' && e.length > 80);
  });

  await testAsync('el enlace apunta a home.html#p=…', async () => {
    const project = JSON.parse(fs.readFileSync(path.join(EJ, 'and-2.breadwire.json'), 'utf8'));
    const url = await S.projectLink(project, { href: 'https://ejemplo.test/home.html' });
    assert.ok(url.startsWith('https://ejemplo.test/home.html#p=1'), url);
    assert.equal(S.shareHash(new URL(url).hash), url.split('#p=')[1]);
  });

  await testAsync('abrir un enlace escribe el proyecto con applyProject', async () => {
    const project = JSON.parse(fs.readFileSync(path.join(EJ, 'semisumador.breadwire.json'), 'utf8'));
    const code = await S.encodeProject(project);
    const st = fakeStorage();
    const out = await S.openSharedProject('#p=' + code, { storage: st, clean: false });
    assert.equal(out.ok, true, out.error);
    assert.equal(out.kind, 'digital');
    assert.deepEqual(JSON.parse(st.getItem('wireboard.digital.table.v1')), project.digital.table);
    assert.equal(P.hasContent(project), true);
  });

  /* Revisión de Claude Code (26 oct): abrir un enlace no puede pisar el
     proyecto guardado sin preguntar. Si hay proyecto local del mismo tipo
     se consulta (opts.confirm); al cancelar no se toca el almacén. */
  await testAsync('con proyecto guardado pregunta, y cancelar no pisa nada', async () => {
    const project = JSON.parse(fs.readFileSync(path.join(EJ, 'semisumador.breadwire.json'), 'utf8'));
    const code = await S.encodeProject(project);
    const previa = { v: 1, nVars: 2, nOuts: 1, impl: 'sop', cells: [[1], [1], [1], [1]], exprs: [] };
    const st = fakeStorage({ 'wireboard.digital.table.v1': previa });
    let preguntas = 0;
    const out = await S.openSharedProject('#p=' + code, {
      storage: st, clean: false,
      confirm: () => { preguntas++; return false; }
    });
    assert.equal(preguntas, 1, 'tenía que preguntar una vez');
    assert.equal(out.cancelled, true);
    assert.equal(out.ok, false);
    assert.deepEqual(JSON.parse(st.getItem('wireboard.digital.table.v1')), previa, 'pisó la tabla anterior');
  });

  await testAsync('con proyecto guardado y «sí» se aplica el del enlace', async () => {
    const project = JSON.parse(fs.readFileSync(path.join(EJ, 'semisumador.breadwire.json'), 'utf8'));
    const code = await S.encodeProject(project);
    const st = fakeStorage({ 'wireboard.digital.table.v1': { v: 1, nVars: 2, nOuts: 1, cells: [[1]], exprs: [] } });
    const out = await S.openSharedProject('#p=' + code, { storage: st, clean: false, confirm: () => true });
    assert.equal(out.ok, true, out.error);
    assert.deepEqual(JSON.parse(st.getItem('wireboard.digital.table.v1')), project.digital.table);
  });

  await testAsync('sin proyecto guardado no pregunta', async () => {
    const project = JSON.parse(fs.readFileSync(path.join(EJ, 'semisumador.breadwire.json'), 'utf8'));
    const code = await S.encodeProject(project);
    const st = fakeStorage();
    let preguntas = 0;
    const out = await S.openSharedProject('#p=' + code, {
      storage: st, clean: false,
      confirm: () => { preguntas++; return false; }
    });
    assert.equal(out.ok, true, out.error);
    assert.equal(preguntas, 0, 'preguntó sin tener nada guardado');
  });

  await testAsync('un hash sin proyecto se ignora sin tocar nada', async () => {
    const st = fakeStorage({ 'wireboard.v1': { comps: [], wires: [] } });
    const before = st.getItem('wireboard.v1');
    const out = await S.openSharedProject('#otra-cosa', { storage: st });
    assert.equal(out.skipped, true);
    assert.equal(out.ok, false);
    assert.equal(st.getItem('wireboard.v1'), before);
  });

  await testAsync('un enlace de otro proyecto no pisa el almacén anterior', async () => {
    const st = fakeStorage({ 'wireboard.v1': { comps: [{ ref: 'R1' }], wires: [] } });
    const out = await S.openSharedProject('#p=1j@@@', { storage: st });
    assert.equal(out.ok, false);
    assert.ok(out.error);
    assert.ok(st.getItem('wireboard.v1'), 'el proyecto anterior sigue ahí');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
