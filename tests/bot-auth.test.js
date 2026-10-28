'use strict';

// Run: node tests/bot-auth.test.js
//
// El cliente del asistente manda el token de la sesión (plan 04 · B-11).
//
// El servidor (`api/bot.js`) ya sabía contar la cuota **por usuario** si
// llegaba un `Authorization: Bearer …`, y por IP si no. Pero el panel no
// mandaba nada, así que la cuota por usuario no se ejercía nunca: todo el
// mundo contaba por IP, y dos personas detrás de la misma red se comían el
// límite la una a la otra.
//
// Aquí se comprueba la mitad del cliente, con un `fetch` de mentira:
//
//   · con sesión, sale la cabecera con su token;
//   · sin sesión, no sale ninguna (y la llamada funciona igual);
//   · si pedir el token falla, tampoco se cae la llamada;
//   · el token se pide EN CADA llamada, no una vez al crear el proxy, que es
//     lo que hace que un token renovado se use.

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

/* Un fetch que apunta lo que le llega y contesta lo mínimo para que el
   cliente no se queje. */
function fetchEspia(ok = true) {
  const llamadas = [];
  const fn = async (url, opts) => {
    llamadas.push({ url, opts });
    return {
      ok,
      status: ok ? 200 : 500,
      json: async () => (ok ? { json: { comps: [], wires: [] }, provider: 'prueba' } : { error: 'x' })
    };
  };
  fn.llamadas = llamadas;
  return fn;
}

const cabecera = opts => {
  const h = (opts && opts.headers) || {};
  return h.authorization || h.Authorization || '';
};

(async () => {
  const { createProxyCall } = await at('js/bot/client.js');

  await test('con sesión, la petición lleva su token', async () => {
    const f = fetchEspia();
    const call = createProxyCall({ context: {}, fetchFn: f, getToken: async () => 'tok-abc' });
    await call([{ role: 'user', content: 'hola' }], 1);
    assert.equal(f.llamadas.length, 1);
    assert.equal(cabecera(f.llamadas[0].opts), 'Bearer tok-abc');
  });

  await test('sin sesión no se manda cabecera, y la llamada va igual', async () => {
    const f = fetchEspia();
    const call = createProxyCall({ context: {}, fetchFn: f, getToken: async () => null });
    const res = await call([{ role: 'user', content: 'hola' }], 1);
    assert.equal(f.llamadas.length, 1);
    assert.equal(cabecera(f.llamadas[0].opts), '');
    assert.ok(res && res.json, 'debería devolver el json del proxy');
  });

  await test('sin `getToken` (como antes) no se manda nada', async () => {
    const f = fetchEspia();
    const call = createProxyCall({ context: {}, fetchFn: f });
    await call([{ role: 'user', content: 'hola' }], 1);
    assert.equal(cabecera(f.llamadas[0].opts), '');
  });

  await test('si pedir el token falla, la llamada sigue sin cabecera', async () => {
    const f = fetchEspia();
    const call = createProxyCall({
      context: {},
      fetchFn: f,
      getToken: async () => { throw new Error('sin sesión'); }
    });
    await call([{ role: 'user', content: 'hola' }], 1);
    assert.equal(f.llamadas.length, 1);
    assert.equal(cabecera(f.llamadas[0].opts), '');
  });

  await test('un token vacío tampoco genera cabecera', async () => {
    const f = fetchEspia();
    const call = createProxyCall({ context: {}, fetchFn: f, getToken: async () => '' });
    await call([{ role: 'user', content: 'hola' }], 1);
    assert.equal(cabecera(f.llamadas[0].opts), '');
  });

  await test('el token se pide en cada llamada (uno renovado se usa)', async () => {
    const f = fetchEspia();
    let n = 0;
    const call = createProxyCall({ context: {}, fetchFn: f, getToken: async () => 'tok-' + (++n) });
    await call([{ role: 'user', content: 'uno' }], 1);
    await call([{ role: 'user', content: 'dos' }], 1);
    assert.equal(cabecera(f.llamadas[0].opts), 'Bearer tok-1');
    assert.equal(cabecera(f.llamadas[1].opts), 'Bearer tok-2');
  });

  await test('el resto de la petición no cambia: POST y JSON', async () => {
    const f = fetchEspia();
    const call = createProxyCall({ context: { lang: 'es' }, fetchFn: f, getToken: async () => 'tok' });
    await call([{ role: 'user', content: 'hola' }], 1);
    const o = f.llamadas[0].opts;
    assert.equal(o.method, 'POST');
    assert.equal(o.headers['content-type'], 'application/json');
    const cuerpo = JSON.parse(o.body);
    assert.equal(cuerpo.messages.length, 1);
    assert.deepEqual(cuerpo.context, { lang: 'es' });
    assert.equal(cuerpo.attempt, 1);
  });

  await test('con la respuesta mala sigue lanzando su error de siempre', async () => {
    const f = fetchEspia(false);
    const call = createProxyCall({ context: {}, fetchFn: f, getToken: async () => 'tok' });
    await assert.rejects(() => call([{ role: 'user', content: 'hola' }], 1), e => !!e && !!e.code);
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
