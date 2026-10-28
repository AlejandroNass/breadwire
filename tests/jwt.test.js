'use strict';

// Run: node tests/jwt.test.js
//
// El token de Supabase en el proxy del asistente (plan 04 · B-11), sin red.
//
// `api/_lib/jwt.js` es lo único que separa «cuota por usuario» de «cuota por
// IP», y hasta hoy **no tenía ni una prueba**. Lo que se comprueba:
//
//   · un token bien firmado devuelve el `sub`;
//   · uno caducado no;
//   · `alg: none` no (el ataque de manual: quitar la firma y poner «none»);
//   · una firma de otro secreto no;
//   · un token anónimo (`role` distinto de `authenticated`) no;
//   · basura no;
//   · sin secreto configurado no se cree nada;
//   · y la cabecera `Authorization` se lee bien (con o sin `Bearer`).

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');

const { verifySupabaseJwt, userFromRequest } = require(path.join(__dirname, '..', 'api', '_lib', 'jwt.js'));

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

const b64 = buf => Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const SECRET = 'un-secreto-de-prueba';
const AHORA = 1_700_000_000;

/* Un token como los que firma Supabase. `exp` se pone a mano. */
function token(payload, { secret = SECRET, alg = 'HS256', firmar = true } = {}) {
  const cabecera = b64(JSON.stringify({ alg, typ: 'JWT' }));
  const cuerpo = b64(JSON.stringify(payload));
  const firma = firmar
    ? b64(crypto.createHmac('sha256', secret).update(cabecera + '.' + cuerpo).digest())
    : '';
  return cabecera + '.' + cuerpo + '.' + firma;
}

const VALIDO = { sub: 'u-123', role: 'authenticated', exp: AHORA + 600 };

test('un token bien firmado devuelve el usuario', () => {
  assert.equal(verifySupabaseJwt(token(VALIDO), SECRET, AHORA), 'u-123');
});

test('sin `exp` también vale (Supabase lo manda, pero no es obligatorio)', () => {
  assert.equal(verifySupabaseJwt(token({ sub: 'u-9', role: 'authenticated' }), SECRET, AHORA), 'u-9');
});

test('caducado: no', () => {
  assert.equal(verifySupabaseJwt(token({ ...VALIDO, exp: AHORA - 1 }), SECRET, AHORA), null);
});

test('`alg: none` no cuela aunque la firma esté vacía', () => {
  const t = token(VALIDO, { alg: 'none', firmar: false });
  assert.equal(verifySupabaseJwt(t, SECRET, AHORA), null);
});

test('firmado con otro secreto: no', () => {
  assert.equal(verifySupabaseJwt(token(VALIDO, { secret: 'otro' }), SECRET, AHORA), null);
});

test('anónimo (`role` distinto de authenticated): no', () => {
  assert.equal(verifySupabaseJwt(token({ sub: 'u-1', role: 'anon', exp: AHORA + 60 }), SECRET, AHORA), null);
});

test('sin `sub`: no', () => {
  assert.equal(verifySupabaseJwt(token({ role: 'authenticated', exp: AHORA + 60 }), SECRET, AHORA), null);
});

test('basura: no revienta, devuelve null', () => {
  for (const t of ['', 'no-es-un-token', 'a.b', 'a.b.c', '...', null, undefined]) {
    assert.equal(verifySupabaseJwt(t, SECRET, AHORA), null, String(t));
  }
});

test('sin secreto configurado no se cree ningún token', () => {
  assert.equal(verifySupabaseJwt(token(VALIDO), '', AHORA), null);
  assert.equal(verifySupabaseJwt(token(VALIDO), undefined, AHORA), null);
});

test('la cabecera Bearer se lee bien', () => {
  /* `userFromRequest` mira la hora de verdad, así que este token tiene que
     caducar en el futuro real, no en el `AHORA` de las otras pruebas. */
  const t = token({ ...VALIDO, exp: Math.floor(Date.now() / 1000) + 600 });
  const env = { SUPABASE_JWT_SECRET: SECRET };
  assert.equal(userFromRequest({ headers: { authorization: 'Bearer ' + t } }, env), 'u-123');
  assert.equal(userFromRequest({ headers: { authorization: 'bearer ' + t } }, env), 'u-123');
});

test('sin cabecera, o con otra cosa, no hay usuario', () => {
  const env = { SUPABASE_JWT_SECRET: SECRET };
  assert.equal(userFromRequest({ headers: {} }, env), null);
  assert.equal(userFromRequest({}, env), null);
  assert.equal(userFromRequest({ headers: { authorization: 'Basic abc' } }, env), null);
  assert.equal(userFromRequest({ headers: { authorization: 'Bearer' } }, env), null);
});

test('un token caducado en la cabecera tampoco vale', () => {
  const env = { SUPABASE_JWT_SECRET: SECRET };
  const t = token({ ...VALIDO, exp: Math.floor(Date.now() / 1000) - 10 });
  assert.equal(userFromRequest({ headers: { authorization: 'Bearer ' + t } }, env), null);
});

console.log('\n' + passed + ' ok, ' + failed + ' fallos');
process.exit(failed ? 1 : 0);
