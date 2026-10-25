'use strict';

// Run: node --experimental-vm-modules tests/cloud.test.js
//
// Los proyectos en la nube (plan 01 · L-09), con un adaptador de mentira.
//
// Lo que se prueba aquí es la parte que se rompe en silencio: la cola sin
// red, los reintentos, el conflicto de versiones y la sesión caducada. El
// «hablar con Supabase» (`db-supabase.js`) es una traducción sin lógica y
// no se puede probar sin servidor; lo que sí se puede —y es lo que importa—
// es que estas decisiones sean correctas.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const mod = name => pathToFileURL(path.join(ROOT, 'js', 'auth', name)).href;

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

async function atest(name, fn) {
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

function fakeStorage() {
  const map = new Map();
  return {
    map,
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: k => { map.delete(k); }
  };
}

/* Un Postgres de mentira con lo justo: filas, `updated_at` que avanza y
   la posibilidad de fallar a propósito. */
function fakeDb() {
  const rows = new Map();
  let clock = 0;
  let seq = 0;
  const calls = { insert: 0, update: 0, remove: 0, list: 0, upload: 0 };
  const st = { fail: null, offline: false };

  const stamp = () => new Date(Date.UTC(2026, 9, 25, 10, 0, ++clock)).toISOString();
  const maybeFail = () => {
    if (st.offline) throw new Error('Failed to fetch');
    if (st.fail) { const e = st.fail; st.fail = null; throw e; }
  };

  return {
    rows, calls, st,
    /* Ayuda de las pruebas: meter una fila sin pasar por cloud. */
    seed(row) {
      const r = { id: 'p' + (++seq), owner: 'u-1', kind: 'digital', title: 'x', data: {}, format: 1, updated_at: stamp(), created_at: stamp(), ...row };
      rows.set(r.id, r);
      return r;
    },
    async list(q) {
      calls.list++;
      maybeFail();
      let out = [...rows.values()];
      if (q.kind) out = out.filter(r => r.kind === q.kind);
      if (q.search) out = out.filter(r => r.title.toLowerCase().includes(q.search.toLowerCase()));
      return out.slice(q.offset || 0, (q.offset || 0) + (q.limit || 50));
    },
    async get(id) { maybeFail(); return rows.get(id) || null; },
    async insert(row) {
      calls.insert++;
      maybeFail();
      const r = { ...row, id: 'p' + (++seq), updated_at: stamp(), created_at: stamp() };
      rows.set(r.id, r);
      return r;
    },
    async update(id, patch, expected) {
      calls.update++;
      maybeFail();
      const r = rows.get(id);
      if (!r) return null;
      if (expected && r.updated_at !== expected) return null;
      Object.assign(r, patch, { updated_at: stamp() });
      return r;
    },
    async remove(id) { calls.remove++; maybeFail(); rows.delete(id); return true; },
    async rename(id, title) {
      maybeFail();
      const r = rows.get(id);
      if (!r) return null;
      r.title = title;
      r.updated_at = stamp();
      return r;
    },
    async uploadThumb() { calls.upload++; maybeFail(); return 'ok'; }
  };
}

const PROJ = { app: 'breadwire', format: 1, kind: 'digital', title: 'Contador', digital: { lab: { v: 1, pinmap: 2, comps: [{ id: 'u1' }] }, pinmap: 2 } };

async function run() {
  const C = await import(mod('cloud.js'));

  /* ---------- 1 · guardar ---------- */
  await atest('guardar uno nuevo lo inserta y lo recuerda como abierto', async () => {
    const db = fakeDb();
    const st = fakeStorage();
    const cl = C.createCloud({ adapter: async () => db, storage: st, uid: () => 'u-1' });
    const res = await cl.saveProject({ title: 'Contador', kind: 'digital', project: PROJ });
    assert.equal(res.ok, true, res.error);
    assert.equal(db.calls.insert, 1);
    const cur = cl.current();
    assert.ok(cur && cur.id === res.id, 'no se recordó el proyecto abierto');
    assert.equal(cur.title, 'Contador');
    assert.equal(db.rows.get(res.id).pinmap, 2, 'el pinmap no viajó a su columna');
  });

  await atest('guardar sobre el abierto actualiza, no inserta', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1' });
    const first = await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ });
    const again = await cl.saveProject({ id: first.id, title: 'A', kind: 'digital', project: PROJ });
    assert.equal(again.ok, true, again.error);
    assert.equal(db.calls.insert, 1);
    assert.equal(db.calls.update, 1);
    assert.equal(db.rows.size, 1);
  });

  await atest('sin sesión no se guarda nada y no se inventa una fila', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => null });
    const res = await cl.saveProject({ title: 'x', kind: 'digital', project: PROJ });
    assert.equal(res.ok, false);
    assert.equal(res.error, C.MSG.noSession);
    assert.equal(db.calls.insert, 0);
  });

  /* ---------- 2 · conflictos ---------- */
  await atest('si en la nube hay algo más nuevo, no se pisa: se avisa', async () => {
    const db = fakeDb();
    const st = fakeStorage();
    const cl = C.createCloud({ adapter: async () => db, storage: st, uid: () => 'u-1' });
    const first = await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ });
    /* Otro equipo guarda por su cuenta: la fila cambia por debajo. */
    db.rows.get(first.id).updated_at = '2026-10-26T00:00:00.000Z';
    db.rows.get(first.id).title = 'Desde el portátil';
    const res = await cl.saveProject({ id: first.id, title: 'A', kind: 'digital', project: PROJ });
    assert.equal(res.ok, false);
    assert.equal(res.conflict, true, 'no se detectó el conflicto');
    assert.equal(res.error, C.MSG.conflict);
    assert.equal(res.remote.title, 'Desde el portátil', 'no se devolvió la versión remota');
    assert.equal(db.rows.get(first.id).title, 'Desde el portátil', 'se pisó el trabajo del otro equipo');
  });

  /* ---------- 3 · sin red ---------- */
  await atest('sin conexión se apila y no se pierde', async () => {
    const db = fakeDb();
    const st = fakeStorage();
    const cl = C.createCloud({ adapter: async () => db, storage: st, uid: () => 'u-1', online: () => false });
    const res = await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ });
    assert.equal(res.ok, false);
    assert.equal(res.queued, true);
    assert.equal(res.error, C.MSG.offline);
    assert.equal(cl.queue().length, 1);
    assert.equal(db.calls.insert, 0);
  });

  await atest('al volver la conexión la cola se sube sola', async () => {
    const db = fakeDb();
    const st = fakeStorage();
    let online = false;
    const cl = C.createCloud({ adapter: async () => db, storage: st, uid: () => 'u-1', online: () => online });
    await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ });
    assert.equal(cl.queue().length, 1);
    online = true;
    const res = await cl.flush();
    assert.equal(res.ok, true, JSON.stringify(res));
    assert.equal(res.sent, 1);
    assert.equal(cl.queue().length, 0);
    assert.equal(db.rows.size, 1);
    assert.ok(cl.current(), 'tras subirla debería quedar como proyecto abierto');
  });

  await atest('si falla a mitad, lo que no se pudo subir sigue en la cola', async () => {
    const db = fakeDb();
    const st = fakeStorage();
    let online = false;
    const cl = C.createCloud({ adapter: async () => db, storage: st, uid: () => 'u-1', online: () => online });
    await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ });
    await cl.renameProject('p99', 'Otra cosa');
    assert.equal(cl.queue().length, 2);
    online = true;
    db.st.fail = new Error('500 del servidor');
    const res = await cl.flush();
    assert.equal(res.ok, false);
    assert.ok(res.left >= 1, 'se perdió lo que falló');
  });

  await atest('dos guardados seguidos del mismo proyecto son una sola entrada', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1', online: () => false });
    await cl.saveProject({ id: 'p1', title: 'A', kind: 'digital', project: PROJ });
    await cl.saveProject({ id: 'p1', title: 'A', kind: 'digital', project: PROJ });
    await cl.saveProject({ id: 'p1', title: 'A', kind: 'digital', project: PROJ });
    assert.equal(cl.queue().length, 1, 'la cola subiría tres versiones intermedias');
  });

  await atest('la cola no crece sin freno (20 como mucho)', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1', online: () => false });
    for (let i = 0; i < 40; i++) await cl.saveProject({ id: 'p' + i, title: 'A', kind: 'digital', project: PROJ });
    assert.ok(cl.queue().length <= 20, 'la cola llegó a ' + cl.queue().length);
  });

  /* ---------- 4 · sesión caducada ---------- */
  await atest('una sesión caducada no se apila: se pide volver a entrar', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1' });
    db.st.fail = Object.assign(new Error('JWT expired'), { status: 401 });
    const res = await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ });
    assert.equal(res.ok, false);
    assert.equal(res.expired, true, 'no se detectó la sesión caducada');
    assert.equal(res.error, C.MSG.expired);
    assert.equal(cl.queue().length, 0, 'se apiló algo que nunca se va a poder subir');
  });

  /* ---------- 5 · listar, duplicar, borrar ---------- */
  await atest('listar pasa los filtros y devuelve las filas', async () => {
    const db = fakeDb();
    db.seed({ title: 'Contador', kind: 'digital' });
    db.seed({ title: 'Divisor', kind: 'analog' });
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1' });
    const todos = await cl.listProjects();
    assert.equal(todos.ok, true);
    assert.equal(todos.rows.length, 2);
    const uno = await cl.listProjects({ kind: 'analog' });
    assert.equal(uno.rows.length, 1);
    assert.equal(uno.rows[0].title, 'Divisor');
  });

  await atest('duplicar copia el contenido y no toca el original', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1' });
    const first = await cl.saveProject({ title: 'Contador', kind: 'digital', project: PROJ });
    const copy = await cl.duplicateProject(first.id);
    assert.equal(copy.ok, true, copy.error);
    assert.equal(db.rows.size, 2);
    assert.match(db.rows.get(copy.id).title, /copia/);
    assert.equal(db.rows.get(first.id).title, 'Contador');
  });

  await atest('borrar quita la fila y olvida el proyecto abierto', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1' });
    const first = await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ });
    assert.ok(cl.current());
    const res = await cl.deleteProject(first.id);
    assert.equal(res.ok, true);
    assert.equal(db.rows.size, 0);
    assert.equal(cl.current(), null, 'siguió apuntando a un proyecto borrado');
  });

  await atest('renombrar cambia el título también en el proyecto abierto', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1' });
    const first = await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ });
    const res = await cl.renameProject(first.id, 'Semáforo');
    assert.equal(res.ok, true, res.error);
    assert.equal(cl.current().title, 'Semáforo');
  });

  /* ---------- 5b · el origen de una copia (L-19) ---------- */
  await atest('copiar un proyecto público recuerda de dónde salió', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-2' });
    const copy = await cl.saveProject({ title: 'Contador (copia)', kind: 'digital', project: PROJ, remixOf: 'p-ajeno' });
    assert.equal(copy.ok, true, copy.error);
    assert.equal(db.rows.get(copy.id).remix_of, 'p-ajeno');
  });

  await atest('un guardado normal no cambia el origen', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1' });
    const first = await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ, remixOf: 'p-ajeno' });
    assert.equal(db.rows.get(first.id).remix_of, 'p-ajeno');
    /* El segundo guardado lleva `remixOf` a propósito: no debe pisarlo
       ni borrarlo, porque el origen de un proyecto no se reescribe. */
    await cl.saveProject({ id: first.id, title: 'A', kind: 'digital', project: PROJ, remixOf: 'otro' });
    assert.equal(db.rows.get(first.id).remix_of, 'p-ajeno', 'el origen se reescribió');
  });

  /* ---------- 6 · la miniatura no puede tumbar el guardado ---------- */  await atest('si la miniatura falla, el proyecto queda guardado igual', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1' });
    const orig = db.uploadThumb;
    db.uploadThumb = async () => { throw new Error('storage caído'); };
    const res = await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ, thumbBlob: { size: 10 } });
    db.uploadThumb = orig;
    assert.equal(res.ok, true, res.error);
    assert.equal(db.rows.size, 1);
  });

  await atest('guardar con miniatura no deja un conflicto con uno mismo', async () => {
    /* Apuntar `thumb_path` mueve `updated_at`; el siguiente guardado tiene
       que conocer ese sello o choca contra su propia versión. */
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1' });
    const first = await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ, thumbBlob: { size: 10 } });
    assert.equal(first.ok, true, first.error);
    assert.equal(cl.current().updated_at, db.rows.get(first.id).updated_at, 'se recordó el sello de antes de la miniatura');
    const second = await cl.saveProject({ id: first.id, title: 'A', kind: 'digital', project: PROJ });
    assert.equal(second.ok, true, 'el segundo guardado choca consigo mismo: ' + second.error);
  });

  await atest('compartir el proyecto abierto no deja un conflicto con uno mismo', async () => {
    const db = fakeDb();
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1' });
    const first = await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ });
    await cl.setPublic(first.id, true);
    const again = await cl.saveProject({ id: first.id, title: 'A', kind: 'digital', project: PROJ });
    assert.equal(again.ok, true, again.error);
  });

  await atest('la cola de otra cuenta no se sube con esta sesión', async () => {
    const db = fakeDb();
    const st = fakeStorage();
    let who = 'u-1';
    let net = false;
    const cl = C.createCloud({ adapter: async () => db, storage: st, uid: () => who, online: () => net });
    await cl.saveProject({ title: 'De Ana', kind: 'digital', project: PROJ });
    assert.equal(cl.queue().length, 1);
    who = 'u-2';
    net = true;
    const r = await cl.flush();
    assert.equal(db.calls.insert, 0, 'se subió lo de otra cuenta');
    assert.equal(r.left, 1, 'se perdió lo apilado por la otra cuenta');
    who = 'u-1';
    await cl.flush();
    assert.equal(db.calls.insert, 1, 'al volver su dueña, no se subió');
    assert.equal(cl.queue().length, 0);
  });

  await atest('un proyecto que ya no existe sale de la cola', async () => {
    const db = fakeDb();
    let net = true;
    const cl = C.createCloud({ adapter: async () => db, storage: fakeStorage(), uid: () => 'u-1', online: () => net });
    const first = await cl.saveProject({ title: 'A', kind: 'digital', project: PROJ });
    net = false;
    await cl.saveProject({ id: first.id, title: 'A', kind: 'digital', project: PROJ });
    db.rows.delete(first.id);
    net = true;
    const r = await cl.flush();
    assert.equal(r.left, 0, 'se reintentaría para siempre');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e); process.exit(1); });
