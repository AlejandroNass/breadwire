'use strict';

// Run: node --experimental-vm-modules tests/account-data-ui.test.js
//
// V7.06 · «Mis datos», la mitad que toca la pantalla y la nube.
//
// `account-data.test.js` ya cubre las preferencias puras y el paquete de
// exportación. Lo que estaba a oscuras es lo demás, y es lo delicado:
//
//   · **llevar y traer** las preferencias (`createPrefsSync`): qué se adopta,
//     qué se sube y qué se calla cuando la red falla;
//   · **exportar** de verdad, página a página, hasta la última;
//   · **borrar la cuenta**, que pide el correo escrito y no borra nada si no
//     coincide. Es la operación que no se puede deshacer: aquí se comprueba
//     que no se dispare por accidente.
//
// La nube es un doble: contesta lo que la prueba le pide y apunta lo que le
// piden.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');

const ROOT = path.resolve(__dirname, '..');
let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n        ') : e));
  }
}

const tick = () => new Promise(r => setTimeout(r, 0));

async function run() {
  const env = environment();
  env.storage.set('wireboard.lang.v1', 'es');
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8'), env.context);

  const modules = new Map();
  const get = file => {
    if (!modules.has(file)) {
      modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
        context: env.context, identifier: file
      }));
    }
    return modules.get(file);
  };
  const entry = get(path.join(ROOT, 'js', 'auth', 'account-data.js'));
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  env.modules = modules;

  const A = entry.namespace;
  const cuerpo = env.cuerpo;
  const THEME_KEY = modules.get(path.join(ROOT, 'js', 'theme.js')).namespace.THEME_KEY;

  const mem = (seed = {}) => {
    const m = new Map(Object.entries(seed).map(([k, v]) => [k, String(v)]));
    return {
      getItem: k => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: k => m.delete(k),
      _map: m
    };
  };

  console.log('\n-- lo que hay ahora mismo en este equipo --');

  await test('currentPrefs devuelve el idioma y el tema de este equipo', () => {
    const r = A.currentPrefs();
    assert.ok('lang' in r, 'no dice el idioma');
    assert.ok('theme' in r, 'no dice el tema');
    assert.ok(r.lang === null || typeof r.lang === 'string');
    assert.ok(r.theme === null || (typeof r.theme === 'object' && typeof r.theme.base === 'string'));
  });

  console.log('\n-- llevar y traer preferencias --');

  const nube = ({ profile = null, falla = false, guarda = null } = {}) => ({
    ready: async () => ({
      getProfile: async () => { if (falla) throw new Error('sin red'); return profile; },
      updateProfile: async (uid, patch) => { if (guarda) guarda(uid, patch); return { ...profile, ...patch }; }
    })
  });

  await test('sin sesión no se trae nada y no se queja', async () => {
    const s = A.createPrefsSync({ storage: mem() });
    assert.equal(await s.pull(), null);
    assert.equal(await s.pushNow(), null, 'sin haber traído nada no hay nada que empujar');
  });

  await test('si la cuenta no está lista, no se trae nada', async () => {
    const s = A.createPrefsSync({
      storage: mem(), user: () => ({ id: 'u1' }), cloud: () => ({ ready: async () => null })
    });
    assert.equal(await s.pull(), null);
  });

  await test('si leer el perfil falla, se sale en silencio', async () => {
    const s = A.createPrefsSync({
      storage: mem(), user: () => ({ id: 'u1' }), cloud: () => nube({ falla: true })
    });
    assert.equal(await s.pull(), null);
  });

  await test('traer adopta lo de la cuenta y avisa del tema adoptado', async () => {
    const st = mem();
    let adoptado = null;
    const s = A.createPrefsSync({
      storage: st,
      user: () => ({ id: 'u1' }),
      cloud: () => nube({ profile: { lang: 'ja', theme: { base: 'oscuro', accent: null } } }),
      onAdoptTheme: th => { adoptado = th; }
    });
    const r = await s.pull();
    assert.ok(r, 'no trajo nada');
    assert.deepEqual([...r.adopted].sort(), ['lang', 'theme']);
    assert.equal(st.getItem('wireboard.lang.v1'), 'ja');
    assert.equal(adoptado && adoptado.base, 'oscuro', 'no avisó del tema adoptado');
  });

  await test('traer sube lo que difiere, y no sube nada si no difiere', async () => {
    const st = mem({ 'wireboard.lang.v1': 'ja' });
    const subidas = [];
    const s = A.createPrefsSync({
      storage: st, user: () => ({ id: 'u1' }),
      cloud: () => nube({ profile: { lang: 'en' }, guarda: (uid, p) => subidas.push([uid, p]) })
    });
    const r = await s.pull();
    assert.equal(r.pushed.lang, 'ja', 'no subió el idioma de este equipo');
    assert.equal(subidas.length, 1);
    assert.equal(subidas[0][0], 'u1');

    const st2 = mem({ 'wireboard.lang.v1': 'en' });
    const s2 = A.createPrefsSync({
      storage: st2, user: () => ({ id: 'u1' }), cloud: () => nube({ profile: { lang: 'en' } })
    });
    assert.equal((await s2.pull()).pushed, null, 'subió algo que ya estaba igual');
  });

  await test('pushNow empuja el tema nuevo y se calla si la nube falla', async () => {
    /* `pushNow` compara contra `currentPrefs()`, que lee el almacén GLOBAL
       del navegador, no el que se le pase a `createPrefsSync`. Por eso aquí
       se escribe en el del doble. */
    env.storage.set('wireboard.lang.v1', 'en');
    env.storage.delete(THEME_KEY);
    const s = A.createPrefsSync({ user: () => ({ id: 'u1' }), cloud: () => nube({ profile: { lang: 'en' } }) });
    await s.pull();
    env.storage.set(THEME_KEY, JSON.stringify({ base: 'oscuro', accent: null }));
    const p = await s.pushNow();
    assert.ok(p && p.theme && p.theme.base === 'oscuro', 'no empujó el tema nuevo');

    const st2 = mem();
    const s2 = A.createPrefsSync({
      storage: st2, user: () => ({ id: 'u1' }),
      cloud: () => ({ ready: async () => ({
        getProfile: async () => ({ lang: 'en' }),
        updateProfile: async () => { throw new Error('sin red'); }
      }) })
    });
    await s2.pull();
    assert.equal(await s2.pushNow(), null, 'una nube que falla debe devolver null, no lanzar');
  });

  console.log('\n-- exportar mis datos --');

  const conNube = () => {
    const llamadas = [];
    return {
      llamadas,
      ready: async () => ({
        listFull: async ({ limit, offset }) => {
          llamadas.push(['listFull', limit, offset]);
          return offset === 0
            ? Array.from({ length: 100 }, (_, i) => ({ id: 'p' + i, title: 'T' + i }))
            : [{ id: 'ultimo', title: 'El último' }];
        },
        getProfile: async () => ({ lang: 'es', theme: null })
      })
    };
  };

  await test('exportar sin sesión lo dice y no hace nada', async () => {
    const r = await A.initAccountData({}).exportAll();
    assert.equal(r.ok, false);
    assert.ok(r.error, 'no dice por qué');
  });

  await test('exportar sin cuenta disponible lo dice', async () => {
    const r = await A.initAccountData({
      user: () => ({ id: 'u1' }), cloud: () => ({ ready: async () => null })
    }).exportAll();
    assert.equal(r.ok, false);
  });

  await test('exportar baja TODAS las páginas y deja el archivo', async () => {
    const nubeDoble = conNube();
    /* `saveBlob` cuelga el enlace, lo pulsa y lo quita: al final el cuerpo
       queda como estaba, así que lo que se mira es la descarga, no el DOM. */
    const descargas = () => [...env.elements.values()]
      .filter(e => e && typeof e.download === 'string' && e.download).map(e => e.download);
    const antes = descargas().length;
    const r = await A.initAccountData({
      user: () => ({ id: 'u1', email: 'a@b.c' }), cloud: () => nubeDoble
    }).exportAll();
    assert.equal(r.ok, true, 'no exportó: ' + r.error);
    assert.equal(r.count, 101, 'se quedó en ' + r.count + ' de 101');
    const paginas = nubeDoble.llamadas.filter(l => l[0] === 'listFull');
    assert.equal(paginas.length, 2, 'pidió ' + paginas.length + ' páginas');
    assert.equal(paginas[1][2], 100, 'la segunda página no empezó en 100');
    const nuevas = descargas().slice(antes);
    assert.equal(nuevas.length, 1, 'se descargaron ' + nuevas.length + ' archivos');
    assert.match(nuevas[0], /^breadwire-mis-datos.*\.json$/, 'el archivo se llama ' + nuevas[0]);
  });

  await test('si la descarga falla, se dice en vez de callarse', async () => {
    const r = await A.initAccountData({
      user: () => ({ id: 'u1' }),
      cloud: () => ({ ready: async () => ({ listFull: async () => { throw new Error('sin red'); } }) })
    }).exportAll();
    assert.equal(r.ok, false);
    assert.ok(r.error);
  });

  console.log('\n-- borrar la cuenta --');

  /* El diálogo pide el correo escrito. Se contesta rellenando el campo y
     enviando el formulario, que es lo que hace una persona. */
  const contestar = texto => {
    const capa = cuerpo.children.filter(h => h && h.className === 'bw-cloud-dlg').pop();
    if (!capa) return false;
    capa.querySelector('#bwDelMail').value = texto;
    capa.querySelector('form').fire('submit', { preventDefault() {} });
    return true;
  };

  await test('borrar sin sesión lo dice', async () => {
    const r = await A.initAccountData({}).deleteAccount();
    assert.equal(r.ok, false);
  });

  await test('cancelar no borra nada', async () => {
    let borrado = 0;
    const p = A.initAccountData({
      user: () => ({ id: 'u1', email: 'a@b.c' }),
      cloud: () => ({ ready: async () => ({ deleteAccount: async () => { borrado++; } }) })
    }).deleteAccount();
    await tick();
    const capa = cuerpo.children.filter(h => h && h.className === 'bw-cloud-dlg').pop();
    assert.ok(capa, 'no abrió el diálogo');
    capa.fire('click', { target: capa });
    const r = await p;
    assert.equal(r.cancelled, true, 'cancelar no se anunció como cancelado');
    assert.equal(borrado, 0, 'cancelar borró la cuenta');
  });

  await test('un correo que no coincide no borra', async () => {
    let borrado = 0;
    const p = A.initAccountData({
      user: () => ({ id: 'u1', email: 'a@b.c' }),
      cloud: () => ({ ready: async () => ({ deleteAccount: async () => { borrado++; } }) })
    }).deleteAccount();
    await tick();
    assert.ok(contestar('otro@b.c'), 'no se pudo contestar');
    const r = await p;
    assert.equal(r.ok, false);
    assert.equal(borrado, 0, 'borró con un correo que no coincidía');
  });

  await test('el correo correcto borra y avisa, sin importar mayúsculas', async () => {
    let borrado = 0, avisado = 0;
    const p = A.initAccountData({
      user: () => ({ id: 'u1', email: 'a@b.c' }),
      cloud: () => ({ ready: async () => ({ deleteAccount: async () => { borrado++; } }) }),
      onDone: () => { avisado++; }
    }).deleteAccount();
    await tick();
    assert.ok(contestar('A@B.C'), 'no se pudo contestar');
    const r = await p;
    assert.equal(r.ok, true, 'no borró: ' + r.error);
    assert.equal(borrado, 1);
    assert.equal(avisado, 1, 'no avisó de que había terminado');
  });

  await test('si la cuenta no sabe borrarse, se dice', async () => {
    const p = A.initAccountData({
      user: () => ({ id: 'u1', email: 'a@b.c' }),
      cloud: () => ({ ready: async () => ({}) })
    }).deleteAccount();
    await tick();
    contestar('a@b.c');
    const r = await p;
    assert.equal(r.ok, false);
    assert.ok(r.error);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
