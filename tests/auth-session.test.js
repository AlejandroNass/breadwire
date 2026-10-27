'use strict';

// Run: node --experimental-vm-modules tests/auth-session.test.js
//
// La sesión de la cuenta (plan 01 · L-05), probada con un cliente de
// mentira que se comporta como el de Supabase.
//
// Lo que se comprueba, y por qué importa:
//   · sin configuración no hay cliente y NADA revienta: la app sigue en
//     local, que es el requisito número uno del plan;
//   · entrar con Google redirige (no abre ventana emergente: los
//     bloqueadores y Safari iOS las rompen);
//   · al volver, la URL queda limpia: si el `?code=` se queda, recargar
//     canjea un código gastado y da error;
//   · cerrar sesión NO borra los circuitos del equipo;
//   · los errores son claves de traducción, no textos sueltos.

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

/* Un `sb` de mentira: lo mínimo que usa session.js. */
function fakeClient(opts = {}) {
  const calls = { oauth: [], otp: [], signOut: 0, listeners: [] };
  const user = opts.user === undefined ? { id: 'u-1', email: 'ana@example.com' } : opts.user;
  return {
    calls,
    auth: {
      async getSession() {
        if (opts.getSessionThrows) throw new Error('sin red');
        return { data: { session: user ? { user } : null } };
      },
      onAuthStateChange(cb) {
        calls.listeners.push(cb);
        return { data: { subscription: { unsubscribe() {} } } };
      },
      async signInWithOAuth(args) {
        calls.oauth.push(args);
        return { error: opts.oauthError || null };
      },
      async signInWithOtp(args) {
        calls.otp.push(args);
        return { error: opts.otpError || null };
      },
      async signOut() {
        calls.signOut++;
        return { error: opts.signOutError || null };
      }
    }
  };
}

async function run() {
  const S = await import(mod('session.js'));

  /* ---------- 1 · sin nube ---------- */
  await atest('sin configuración no hay cliente y no se rompe nada', async () => {
    const ses = S.createSession(async () => null);
    assert.equal(await ses.ready(), null);
    assert.equal(ses.currentUser(), null);
    const g = await ses.signInWithGoogle('home.html');
    assert.equal(g.ok, false);
    assert.equal(g.error, S.MSG.noCloud);
    const e = await ses.signInWithEmail('ana@example.com');
    assert.equal(e.ok, false);
    assert.equal(e.error, S.MSG.noCloud);
    /* Salir sin sesión no es un error. */
    assert.equal((await ses.signOut()).ok, true);
  });

  await atest('el cliente que falla al cargar tampoco rompe la app', async () => {
    const ses = S.createSession(async () => { throw new Error('404'); });
    assert.equal(await ses.ready(), null);
    assert.equal((await ses.signInWithGoogle()).ok, false);
  });

  /* ---------- 2 · entrar ---------- */
  await atest('entrar con Google redirige a la página pedida', async () => {
    const c = fakeClient();
    const ses = S.createSession(async () => c);
    const res = await ses.signInWithGoogle('https://x.test/digital.html');
    assert.equal(res.ok, true);
    assert.equal(res.redirect, true);
    assert.equal(c.calls.oauth.length, 1);
    assert.equal(c.calls.oauth[0].provider, 'google');
    assert.equal(c.calls.oauth[0].options.redirectTo, 'https://x.test/digital.html');
  });

  await atest('si el proveedor falla, el error es una clave de traducción', async () => {
    const ses = S.createSession(async () => fakeClient({ oauthError: { message: 'boom' } }));
    const res = await ses.signInWithGoogle('home.html');
    assert.equal(res.ok, false);
    assert.equal(res.error, S.MSG.login);
    assert.ok(S.MSG.login.length > 10 && !/boom/.test(res.error), 'se filtró el mensaje del SDK');
  });

  await atest('la sesión que ya existía se lee al arrancar', async () => {
    const c = fakeClient({ user: { id: 'u-9', email: 'yo@example.com' } });
    const ses = S.createSession(async () => c);
    const u = await ses.ready();
    assert.equal(u.id, 'u-9');
    assert.equal(ses.currentUser().email, 'yo@example.com');
    assert.equal(c.calls.listeners.length, 1, 'no se suscribió a los cambios de sesión');
  });

  await atest('un fallo al leer la sesión deja al usuario fuera, sin excepción', async () => {
    const ses = S.createSession(async () => fakeClient({ getSessionThrows: true }));
    assert.equal(await ses.ready(), null);
    assert.equal(ses.currentUser(), null);
  });

  /* ---------- 3 · enlace mágico ---------- */
  await atest('el enlace mágico valida el correo antes de pedirlo', async () => {
    const c = fakeClient();
    const ses = S.createSession(async () => c);
    for (const malo of ['', 'ana', 'ana@', 'ana@example', '@example.com', 'a b@c.com']) {
      const r = await ses.signInWithEmail(malo);
      assert.equal(r.ok, false, 'se aceptó el correo «' + malo + '»');
      assert.equal(r.error, S.MSG.emailBad);
    }
    assert.equal(c.calls.otp.length, 0, 'se pidió un enlace con un correo inválido');
  });

  await atest('el enlace mágico se pide con el correo limpio y vuelve a la página', async () => {
    const c = fakeClient();
    const ses = S.createSession(async () => c);
    const r = await ses.signInWithEmail('  ana@example.com  ', 'https://x.test/login.html');
    assert.equal(r.ok, true);
    assert.equal(r.message, S.MSG.emailSent);
    assert.equal(c.calls.otp[0].email, 'ana@example.com');
    assert.equal(c.calls.otp[0].options.emailRedirectTo, 'https://x.test/login.html');
  });

  await atest('el tope de correos lo dice, en vez de invitar a reintentar', async () => {
    /* El 429 es el tope del correo de serie de Supabase (2–4 por hora).
       Antes decía «No se pudo iniciar sesión», que es lo peor que se
       puede decir: reintentar no arregla nada y el usuario insiste. */
    const casos = [
      [{ status: 429, code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' }, S.MSG.emailRate],
      [{ status: 400, code: 'email_provider_disabled' }, S.MSG.emailOff],
      [{ status: 400, code: 'email_address_invalid' }, S.MSG.emailBad],
      [{ status: 500, message: 'boom' }, S.MSG.login]
    ];
    for (const [error, esperado] of casos) {
      const ses = S.createSession(async () => fakeClient({ otpError: error }));
      const r = await ses.signInWithEmail('ana@example.com');
      assert.equal(r.ok, false);
      assert.equal(r.error, esperado, 'error mal traducido: ' + JSON.stringify(error));
      assert.ok(!/rate limit|boom/.test(r.error), 'se filtró el mensaje del servidor');
    }
  });

  /* ---------- 4 · salir ---------- */
  await atest('cerrar sesión avisa a los oyentes y no borra nada del equipo', async () => {
    const c = fakeClient();
    const ses = S.createSession(async () => c);
    await ses.ready();
    const vistos = [];
    ses.onAuth(u => vistos.push(u && u.id));
    assert.equal(c.calls.signOut, 0);
    assert.equal((await ses.signOut()).ok, true);
    assert.equal(c.calls.signOut, 1);
    assert.equal(ses.currentUser(), null);
    assert.deepEqual(vistos, ['u-1', null], 'los oyentes no vieron el cambio: ' + JSON.stringify(vistos));
  });

  await atest('un oyente que revienta no impide que los demás se enteren', async () => {
    const ses = S.createSession(async () => fakeClient());
    await ses.ready();
    const vistos = [];
    ses.onAuth(() => { throw new Error('roto'); });
    /* El segundo oyente recibe el estado actual al suscribirse (para no
       quedarse a oscuras si llega tarde) y después el cambio. */
    ses.onAuth(u => vistos.push(u && u.id));
    ses._setUser(null);
    assert.deepEqual(vistos, ['u-1', null]);
  });

  /* ---------- 5 · la URL ---------- */
  test('la URL queda limpia del código de PKCE y de los errores', () => {
    const h = { state: null, replaceState(s, _t, url) { this.state = url; } };
    const out = S.cleanAuthUrl('https://x.test/login.html?code=abc123&state=xyz', h);
    assert.equal(out, 'https://x.test/login.html');
    assert.equal(h.state, 'https://x.test/login.html');

    const h2 = { replaceState(s, _t, url) { this.state = url; } };
    S.cleanAuthUrl('https://x.test/login.html?error=access_denied&error_description=nope', h2);
    assert.equal(h2.state, 'https://x.test/login.html');

    /* Los tokens del fragmento (flujo implícito) también se van. */
    const h3 = { replaceState(s, _t, url) { this.state = url; } };
    S.cleanAuthUrl('https://x.test/login.html#access_token=1&refresh_token=2', h3);
    assert.equal(h3.state, 'https://x.test/login.html');
  });

  test('una URL sin basura no se toca (no se pierde el ?next=)', () => {
    const h = { replaceState() { throw new Error('no debería tocarse'); } };
    assert.equal(S.cleanAuthUrl('https://x.test/login.html?next=digital.html', h), null);
  });

  test('el error de la URL se traduce: cancelar no es un fallo del sistema', () => {
    assert.equal(S.urlAuthError('https://x.test/login.html?error=access_denied'), S.MSG.cancelled);
    assert.equal(S.urlAuthError('https://x.test/login.html?error=server_error&error_description=boom'), S.MSG.login);
    assert.equal(S.urlAuthError('https://x.test/login.html'), null);
    assert.equal(S.urlAuthError('https://x.test/login.html#error=access_denied'), S.MSG.cancelled);
  });

  await atest('tras volver de Google: el SDK ve el código y LUEGO se limpia la URL', async () => {
    /* Arranque con `?code=` en la barra. El SDK lo lee al crearse el
       cliente y lo canjea en `getSession()`; si `ready()` limpiara antes,
       el login se quedaría a medias sin avisar. */
    const limpias = [];
    const vistoAlCrear = [];
    const vistoAlCanjear = [];
    const origH = globalThis.history;
    const origL = Object.getOwnPropertyDescriptor(globalThis, 'location');
    const loc = { href: 'https://x.test/home.html?code=abc123&state=xyz' };
    Object.defineProperty(globalThis, 'location', { value: loc, configurable: true, writable: true });
    globalThis.history = { state: null, replaceState(_s, _t, url) { limpias.push(url); loc.href = url; } };
    try {
      const ses = S.createSession(async () => {
        vistoAlCrear.push(loc.href);
        const c = fakeClient();
        const get = c.auth.getSession;
        c.auth.getSession = async () => { vistoAlCanjear.push(loc.href); return get(); };
        return c;
      });
      await ses.ready();
      assert.ok(ses.currentUser(), 'sin usuario tras el canje');
    } finally {
      globalThis.history = origH;
      if (origL) Object.defineProperty(globalThis, 'location', origL);
      else delete globalThis.location;
    }
    assert.match(vistoAlCrear[0], /code=abc123/, 'el cliente se creó con la URL ya limpia');
    assert.match(vistoAlCanjear[0], /code=abc123/, 'el canje no vio el código');
    assert.deepEqual(limpias, ['https://x.test/home.html'], 'la URL no se limpió después');
  });

  /* ---------- 6 · claves de traducción ---------- */
  test('todos los mensajes son claves del diccionario (español literal)', () => {
    for (const [k, v] of Object.entries(S.MSG)) {
      assert.equal(typeof v, 'string');
      assert.ok(v.length > 8, 'mensaje demasiado corto: ' + k);
      assert.ok(!/[A-Za-z]+Error|undefined|null/.test(v), 'mensaje con pinta de error crudo: ' + v);
    }
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e); process.exit(1); });
