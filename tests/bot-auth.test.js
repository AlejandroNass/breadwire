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

  /* ------------------------------------------------------------
     La otra mitad: el servidor (PLAN.md 0.4)
     ------------------------------------------------------------
     El cliente ya manda el token; aquí se comprueba que `api/bot.js` lo
     usa para contar **por usuario** y no por IP. Se firma un HS256 con un
     secreto inventado en la propia prueba (nunca uno de verdad) y se llama
     a la función de Vercel con su `req`/`res`, con el proveedor de mentira
     puesto en `globalThis.fetch`: esto no sale a la red. */
  const crypto = require('node:crypto');
  const { resetForTests } = require(path.join(ROOT, 'api', '_lib', 'core.js'));
  const bot = require(path.join(ROOT, 'api', 'bot.js'));

  const SECRETO = 'secreto-de-prueba-no-real';
  const b64url = buf => Buffer.from(buf).toString('base64')
    .replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

  /* Un token como el de Supabase: HS256 con `sub`, `role` y `exp`. */
  function firmar(sub, { secreto = SECRETO, exp = Math.floor(Date.now() / 1000) + 3600, role = 'authenticated' } = {}) {
    const h = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const p = b64url(JSON.stringify({ sub, role, exp }));
    const sig = b64url(crypto.createHmac('sha256', secreto).update(h + '.' + p).digest());
    return h + '.' + p + '.' + sig;
  }

  /* El proveedor de mentira: contesta un JSON válido sin salir a la red. */
  const fetchDeMentira = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content: '{"comps":[],"wires":[]}' } }] })
  });

  let nPedido = 0;
  function peticion(token, ip) {
    const headers = { 'x-forwarded-for': ip };
    if (token) headers.authorization = 'Bearer ' + token;
    return {
      method: 'POST',
      headers,
      socket: { remoteAddress: ip },
      body: { messages: [{ role: 'user', content: 'pregunta ' + (++nPedido) }], context: { lang: 'es' } }
    };
  }
  /* El `res` de Vercel, con lo que usa `api/bot.js`: `setHeader`, `statusCode`
     y `end`. */
  function respuesta() {
    return {
      statusCode: 0, cabeceras: {}, cuerpo: '',
      setHeader(k, v) { this.cabeceras[k] = v; },
      end(s) { this.cuerpo = String(s); }
    };
  }
  async function llamar(token, ip) {
    const res = respuesta();
    await bot(peticion(token, ip), res);
    let body = null;
    try { body = JSON.parse(res.cuerpo); } catch (_) { /* respuesta no JSON */ }
    return { status: res.statusCode, body };
  }

  const antes = { ...process.env };
  process.env.SUPABASE_JWT_SECRET = SECRETO;
  process.env.BOT_OPENAI_URL = 'http://mentira.local/v1';
  process.env.BOT_OPENAI_JSON = '0';
  delete process.env.GEMINI_API_KEY;
  delete process.env.GROQ_API_KEY;
  delete process.env.BOT_DAILY_LIMIT;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  const fetchReal = globalThis.fetch;
  globalThis.fetch = fetchDeMentira;
  resetForTests();

  await test('dos usuarios detrás de la misma IP no comparten contador', async () => {
    resetForTests();
    const a = await llamar(firmar('usuario-a'), '203.0.113.9');
    const b = await llamar(firmar('usuario-b'), '203.0.113.9');
    assert.equal(a.status, 200, JSON.stringify(a.body));
    assert.equal(b.status, 200, JSON.stringify(b.body));
    assert.equal(a.body.remaining, 29, 'el primero debería gastar 1 de 30');
    assert.equal(b.body.remaining, 29, 'el segundo usuario no debería heredar el gasto del primero');
  });

  await test('el mismo usuario, dos veces, sí gasta su cuota', async () => {
    resetForTests();
    const a = await llamar(firmar('usuario-c'), '203.0.113.10');
    const b = await llamar(firmar('usuario-c'), '203.0.113.10');
    assert.equal(a.body.remaining, 29);
    assert.equal(b.body.remaining, 28);
  });

  await test('sin token se cuenta por IP, como antes', async () => {
    resetForTests();
    const a = await llamar(null, '203.0.113.11');
    const b = await llamar(null, '203.0.113.11');
    assert.equal(a.body.remaining, 29);
    assert.equal(b.body.remaining, 28);
  });

  await test('un token con firma mala no se cree: cuenta por IP', async () => {
    resetForTests();
    const falso = firmar('usuario-falso', { secreto: 'otro-secreto' });
    const a = await llamar(falso, '203.0.113.12');
    const b = await llamar(falso, '203.0.113.12');
    assert.equal(a.body.remaining, 29);
    assert.equal(b.body.remaining, 28, 'no debería haber contado por usuario');
  });

  await test('un token caducado tampoco se cree', async () => {
    resetForTests();
    const viejo = firmar('usuario-viejo', { exp: Math.floor(Date.now() / 1000) - 60 });
    const a = await llamar(viejo, '203.0.113.13');
    const b = await llamar(viejo, '203.0.113.13');
    assert.equal(a.body.remaining, 29);
    assert.equal(b.body.remaining, 28);
  });

  await test('un token que no es de sesión (`role` anónimo) se ignora', async () => {
    resetForTests();
    const anon = firmar('usuario-anon', { role: 'anon' });
    const a = await llamar(anon, '203.0.113.14');
    const b = await llamar(anon, '203.0.113.14');
    assert.equal(a.body.remaining, 29);
    assert.equal(b.body.remaining, 28);
  });

  await test('sin el secreto configurado, todo cuenta por IP', async () => {
    resetForTests();
    const guardado = process.env.SUPABASE_JWT_SECRET;
    delete process.env.SUPABASE_JWT_SECRET;
    try {
      const a = await llamar(firmar('usuario-sin-secreto'), '203.0.113.15');
      const b = await llamar(firmar('usuario-sin-secreto'), '203.0.113.15');
      assert.equal(a.body.remaining, 29);
      assert.equal(b.body.remaining, 28);
    } finally {
      process.env.SUPABASE_JWT_SECRET = guardado;
    }
  });

  globalThis.fetch = fetchReal;
  for (const k of Object.keys(process.env)) if (!(k in antes)) delete process.env[k];
  Object.assign(process.env, antes);
  resetForTests();

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
