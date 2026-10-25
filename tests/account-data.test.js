'use strict';

// Run: node tests/account-data.test.js
//
// Mis datos: preferencias, exportar y borrar la cuenta (plan 01 · L-14).
//
// Lo que se comprueba aquí, y por qué:
//
//   · las preferencias de la cuenta NO pisan lo que este equipo ya había
//     elegido — quien se puso el tema oscuro a mano no puede amanecer con
//     otro tema por haber entrado;
//   · pero sí se adoptan cuando este equipo no había elegido nada (la
//     clave no está), que es el caso de un navegador nuevo;
//   · solo se sube lo que difiere: una escritura por carga de página sin
//     motivo se paga en cuota y en ruido;
//   · el export lleva TODO: cuenta, perfil y proyectos con su contenido;
//   · una preferencia rota en el perfil se descarta en vez de reventar el
//     guardado (la columna `lang` tiene un `check` de tres valores).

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
  const map = new Map(Object.entries(seed).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return {
    map,
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: k => { map.delete(k); },
    key: i => [...map.keys()][i] ?? null,
    get length() { return map.size; }
  };
}

(async () => {
  const A = await import(mod('auth/account-data.js'));
  const LANG = A.LANG_KEY;
  const THEME = 'wireboard.theme.v1';

  /* ---------- 1 · leer el perfil ---------- */
  test('el perfil se sanea: idioma de tres y tema con base', () => {
    assert.deepEqual(A.prefsOf({ lang: 'ja', theme: { base: 'neon', accent: '#0ff' } }),
      { lang: 'ja', theme: { base: 'neon', accent: '#0ff' } });
    assert.deepEqual(A.prefsOf({ lang: 'fr', theme: { base: 3 } }), { lang: null, theme: null });
    assert.deepEqual(A.prefsOf(null), { lang: null, theme: null });
    assert.deepEqual(A.prefsOf('texto'), { lang: null, theme: null });
  });

  test('un tema sin acento se acepta, y sin base se descarta', () => {
    assert.deepEqual(A.prefsOf({ theme: { base: 'dark' } }).theme, { base: 'dark', accent: null });
    assert.equal(A.prefsOf({ theme: { accent: '#f00' } }).theme, null);
  });

  /* ---------- 2 · lo de este equipo ---------- */
  test('sin claves no hay nada elegido', () => {
    const st = fakeStorage();
    assert.deepEqual(A.localPrefs(st), { lang: null, theme: null, hasLang: false, hasTheme: false });
  });

  test('con claves sí, y se nota que alguien las eligió', () => {
    const st = fakeStorage({ [LANG]: 'es', [THEME]: { base: 'ivory', accent: '#123456' } });
    const local = A.localPrefs(st);
    assert.equal(local.hasLang, true);
    assert.equal(local.hasTheme, true);
    assert.equal(local.lang, 'es');
    assert.equal(local.theme.base, 'ivory');
  });

  test('un idioma que no existe se ignora', () => {
    const st = fakeStorage({ [LANG]: 'klingon' });
    const local = A.localPrefs(st);
    assert.equal(local.lang, null);
    assert.equal(local.hasLang, true, 'la clave existe: alguien tocó algo');
  });

  /* ---------- 3 · adoptar ---------- */
  test('en un navegador nuevo se adopta lo de la cuenta', () => {
    const st = fakeStorage();
    const res = A.adoptPrefs({ lang: 'ja', theme: { base: 'neon', accent: '#00e0ff' } }, st);
    assert.deepEqual(res.applied.sort(), ['lang', 'theme']);
    assert.equal(st.getItem(LANG), 'ja');
    assert.deepEqual(JSON.parse(st.getItem(THEME)), { base: 'neon', accent: '#00e0ff' });
  });

  test('lo que este equipo ya había elegido NO se pisa', () => {
    const st = fakeStorage({ [LANG]: 'en', [THEME]: { base: 'ivory', accent: '#000000' } });
    const res = A.adoptPrefs({ lang: 'ja', theme: { base: 'neon', accent: '#00e0ff' } }, st);
    assert.deepEqual(res.applied, []);
    assert.equal(st.getItem(LANG), 'en');
    assert.equal(JSON.parse(st.getItem(THEME)).base, 'ivory');
  });

  test('se adopta solo lo que falta', () => {
    const st = fakeStorage({ [LANG]: 'es' });
    const res = A.adoptPrefs({ lang: 'ja', theme: { base: 'neon' } }, st);
    assert.deepEqual(res.applied, ['theme']);
    assert.equal(st.getItem(LANG), 'es');
  });

  test('sin perfil no se adopta nada', () => {
    const st = fakeStorage();
    assert.deepEqual(A.adoptPrefs(null, st).applied, []);
    assert.equal(st.length, 0);
  });

  /* ---------- 4 · subir ---------- */
  test('sin diferencias no se sube nada', () => {
    const st = fakeStorage({ [LANG]: 'es', [THEME]: { base: 'dark', accent: '#00e0ff' } });
    const patch = A.prefsPatch({ lang: 'es', theme: { base: 'dark', accent: '#00e0ff' } }, A.localPrefs(st));
    assert.equal(patch, null);
  });

  test('si el idioma cambió, se sube', () => {
    const st = fakeStorage({ [LANG]: 'ja', [THEME]: { base: 'dark', accent: '#00e0ff' } });
    const patch = A.prefsPatch({ lang: 'es', theme: { base: 'dark', accent: '#00e0ff' } }, A.localPrefs(st));
    assert.deepEqual(patch, { lang: 'ja' });
  });

  test('si el tema cambió, se sube entero', () => {
    const st = fakeStorage({ [LANG]: 'es', [THEME]: { base: 'neon', accent: '#ff00ff' } });
    const patch = A.prefsPatch({ lang: 'es', theme: { base: 'dark', accent: '#00e0ff' } }, A.localPrefs(st));
    assert.deepEqual(patch, { theme: { base: 'neon', accent: '#ff00ff' } });
  });

  test('un perfil sin preferencias recibe las dos', () => {
    const st = fakeStorage({ [LANG]: 'ja', [THEME]: { base: 'sepia' } });
    const patch = A.prefsPatch({}, A.localPrefs(st));
    assert.equal(patch.lang, 'ja');
    assert.equal(patch.theme.base, 'sepia');
  });

  /* ---------- 5 · el export ---------- */
  const user = {
    id: 'u-1', email: 'ana@ejemplo.com', created_at: '2026-01-01T00:00:00Z',
    user_metadata: { full_name: 'Ana Pérez' }
  };
  const rows = [
    { id: 'p-1', kind: 'analog', title: 'Divisor', folder: 'Clase', is_public: true,
      created_at: '2026-01-02T00:00:00Z', updated_at: '2026-01-03T00:00:00Z',
      data: { app: 'breadwire', format: 1, kind: 'analog', analog: {} } },
    { id: 'p-2', kind: 'digital', title: 'Contador', is_public: false,
      created_at: '2026-01-04T00:00:00Z', updated_at: '2026-01-05T00:00:00Z',
      data: { app: 'breadwire', format: 1, kind: 'digital', digital: {} } }
  ];

  test('el export lleva la cuenta, el perfil y los proyectos', () => {
    const p = A.exportPayload(user, { lang: 'ja', theme: { base: 'neon' } }, rows, new Date('2026-10-25T10:00:00Z'));
    assert.equal(p.app, 'breadwire');
    assert.equal(p.kind, 'account-export');
    assert.equal(p.exportedAt, '2026-10-25T10:00:00.000Z');
    assert.equal(p.account.email, 'ana@ejemplo.com');
    assert.equal(p.account.name, 'Ana Pérez');
    assert.equal(p.account.profile.lang, 'ja');
    assert.equal(p.count, 2);
    assert.equal(p.projects.length, 2);
    assert.equal(p.projects[0].title, 'Divisor');
    assert.equal(p.projects[0].isPublic, true);
    assert.equal(p.projects[0].folder, 'Clase');
    /* El contenido viaja entero: sin él, el export no sirve para volver. */
    assert.deepEqual(p.projects[0].data, rows[0].data);
  });

  test('el export se puede volver a leer como JSON', () => {
    const p = A.exportPayload(user, null, rows);
    const back = JSON.parse(JSON.stringify(p));
    assert.deepEqual(back.projects[1].data, rows[1].data);
  });

  test('sin proyectos el export sigue siendo válido', () => {
    const p = A.exportPayload(user, null, null);
    assert.equal(p.count, 0);
    assert.deepEqual(p.projects, []);
  });

  test('sin usuario no revienta', () => {
    const p = A.exportPayload(null, null, []);
    assert.equal(p.account.id, null);
    assert.equal(p.account.email, null);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
