'use strict';

// Run: node tests/import-local.test.js
//
// Subir lo que ya había en este equipo (plan 01 · L-13).
//
// Al entrar por primera vez se ofrece llevar a la cuenta los circuitos
// que ya estaban guardados en el navegador. Lo que se comprueba aquí, y
// por qué:
//
//   · sin sesión no se pregunta nada (ni se toca la nube);
//   · sin nada guardado tampoco;
//   · se pregunta UNA vez: tanto «subido» como «ahora no» se apuntan y
//     no vuelven a molestar (un diálogo que sale en cada entrada es la
//     forma más rápida de que alguien lo odie);
//   · cada entorno se sube por su lado, y uno vacío no crea un proyecto;
//   · si uno falla, el otro se sube igual y el fallo se devuelve.

const assert = require('node:assert/strict');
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

/* Una nube de mentira que apunta lo que le mandan. */
function fakeCloud(opts = {}) {
  const saved = [];
  return {
    saved,
    setCurrent: c => c,
    async saveProject(input) {
      if (opts.failKinds && opts.failKinds.includes(input.kind)) return { ok: false, error: 'sin conexión' };
      const id = 'p-' + (saved.length + 1);
      saved.push({ id, ...input });
      return { ok: true, id };
    }
  };
}

(async () => {
  const M = await import(mod('auth/import-local.js'));

  /* ---------- 1 · cuándo se pregunta ---------- */
  test('sin sesión no se pregunta', () => {
    assert.deepEqual(M.importPlan({ hasUser: false, hasAnalog: true }), { ask: false, kinds: [] });
  });

  test('sin nada guardado no se pregunta', () => {
    assert.deepEqual(M.importPlan({ hasUser: true, hasAnalog: false, hasDigital: false }), { ask: false, kinds: [] });
  });

  test('con esquema se ofrece el esquema', () => {
    assert.deepEqual(M.importPlan({ hasUser: true, hasAnalog: true }), { ask: true, kinds: ['analog'] });
  });

  test('con montaje digital se ofrece el montaje', () => {
    assert.deepEqual(M.importPlan({ hasUser: true, hasDigital: true }), { ask: true, kinds: ['digital'] });
  });

  test('con los dos se ofrecen los dos, en orden', () => {
    assert.deepEqual(M.importPlan({ hasUser: true, hasAnalog: true, hasDigital: true }), { ask: true, kinds: ['analog', 'digital'] });
  });

  test('si ya se apuntó una respuesta, no se vuelve a preguntar', () => {
    for (const record of [{ dismissed: true }, { uploaded: ['p-1'] }, { at: '2026-01-01' }]) {
      const plan = M.importPlan({ hasUser: true, hasAnalog: true, hasDigital: true, record });
      assert.deepEqual(plan, { ask: false, kinds: [] }, 'volvió a preguntar con ' + JSON.stringify(record));
    }
  });

  test('un apunte que no es objeto no cuenta como respuesta', () => {
    for (const record of [null, undefined, 0, '', 'texto']) {
      assert.equal(M.importPlan({ hasUser: true, hasAnalog: true, record }).ask, true);
    }
  });

  /* ---------- 2 · el apunte ---------- */
  test('lo apuntado se lee tal cual', () => {
    const st = fakeStorage({ 'wireboard.cloud.imported.v1': { dismissed: true, uploaded: [] } });
    assert.deepEqual(M.readImported(st), { dismissed: true, uploaded: [] });
  });

  test('sin nada apuntado se lee null', () => {
    assert.equal(M.readImported(fakeStorage()), null);
  });

  test('un apunte roto se lee null, no revienta', () => {
    const st = fakeStorage();
    st.setItem('wireboard.cloud.imported.v1', '{esto no es json');
    assert.equal(M.readImported(st), null);
  });

  test('marcar guarda la fecha y recorta la lista', () => {
    const st = fakeStorage();
    M.markImported({ uploaded: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k'] }, st);
    const r = M.readImported(st);
    assert.equal(r.uploaded.length, 10, 'la lista no se recortó');
    assert.ok(Date.parse(r.at) > 0, 'la fecha no es válida');
    assert.equal(r.dismissed, false);
  });

  test('marcar «ahora no» deja dicho que no', () => {
    const st = fakeStorage();
    M.markImported({ dismissed: true }, st);
    assert.equal(M.readImported(st).dismissed, true);
  });

  /* ---------- 3 · subir ---------- */
  await (async () => {
    const st = fakeStorage({
      'wireboard.v1': { v: 1, comps: [{ id: 'r1', type: 'resistor' }], wires: [] },
      'wireboard.project.meta.v1': { title: 'Mi divisor', kind: 'analog' }
    });
    const c = fakeCloud();
    const res = await M.uploadLocal(['analog'], { storage: st, cloud: c });

    test('sube el esquema con su título', () => {
      assert.equal(res.uploaded.length, 1);
      assert.equal(c.saved.length, 1);
      assert.equal(c.saved[0].title, 'Mi divisor');
      assert.equal(c.saved[0].kind, 'analog');
      assert.equal(c.saved[0].project.analog.editor.comps.length, 1);
    });

    test('y devuelve el id con el que quedó en la cuenta', () => {
      assert.equal(res.uploaded[0].id, 'p-1');
      assert.deepEqual(res.failed, []);
    });
  })();

  await (async () => {
    const st = fakeStorage();
    const c = fakeCloud();
    const res = await M.uploadLocal(['analog', 'digital'], { storage: st, cloud: c });
    test('un entorno vacío no crea un proyecto', () => {
      assert.deepEqual(res.uploaded, []);
      assert.equal(c.saved.length, 0);
    });
  })();

  await (async () => {
    const st = fakeStorage({
      'wireboard.v1': { v: 1, comps: [], wires: [] },
      'wireboard.digital.circuit.v1': { v: 1, pinmap: 2, comps: [{ id: 'g1', type: '7400' }], wires: [] }
    });
    const c = fakeCloud();
    const res = await M.uploadLocal(['analog', 'digital'], { storage: st, cloud: c });
    test('los dos entornos se suben por separado', () => {
      assert.equal(c.saved.length, 2);
      assert.deepEqual(c.saved.map(s => s.kind), ['analog', 'digital']);
      /* El analógico no arrastra el laboratorio digital. */
      assert.equal(c.saved[0].project.digital, undefined);
      assert.equal(c.saved[1].project.analog, undefined);
    });
    test('sin título propio se usa uno por defecto', () => {
      assert.ok(c.saved[0].title.length > 0);
      assert.ok(c.saved[1].title.length > 0);
    });
  })();

  await (async () => {
    const st = fakeStorage({
      'wireboard.v1': { v: 1, comps: [], wires: [] },
      'wireboard.digital.circuit.v1': { v: 1, pinmap: 2, comps: [], wires: [] }
    });
    const c = fakeCloud({ failKinds: ['analog'] });
    const res = await M.uploadLocal(['analog', 'digital'], { storage: st, cloud: c });
    test('si uno falla, el otro sube igual', () => {
      assert.deepEqual(res.failed, ['analog']);
      assert.equal(res.uploaded.length, 1);
      assert.equal(res.uploaded[0].kind, 'digital');
    });
  })();

  await (async () => {
    const st = fakeStorage({ 'wireboard.v1': { v: 1, comps: [], wires: [] } });
    const c = { saveProject: () => { throw new Error('boom'); }, setCurrent: () => {} };
    const res = await M.uploadLocal(['analog'], { storage: st, cloud: c });
    test('una excepción de la nube se cuenta como fallo, no revienta', () => {
      assert.deepEqual(res.failed, ['analog']);
      assert.deepEqual(res.uploaded, []);
    });
  })();

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
