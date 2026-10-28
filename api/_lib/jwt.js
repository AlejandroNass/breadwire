'use strict';
/* ============================================================
   Sesión de Supabase en el proxy del asistente · plan 04 · B-11
   ------------------------------------------------------------
   El límite diario del asistente se cuenta hoy por IP. Con la cuenta
   (plan 01) puede contarse por usuario: el cliente manda su token de
   Supabase en `Authorization: Bearer …` y aquí se COMPRUEBA su firma
   (HS256 con `SUPABASE_JWT_SECRET`) y su caducidad. Un token que no
   pase se ignora y se vuelve a contar por IP: nunca se cree un
   identificador que el cliente pueda inventarse.

   Sin `SUPABASE_JWT_SECRET` no hace nada (devuelve null).
   ============================================================ */
const crypto = require('crypto');

const b64url = buf => Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const fromB64url = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

/* Devuelve el `sub` (id del usuario) si el token es válido; si no, null. */
function verifySupabaseJwt(token, secret, nowSec = Math.floor(Date.now() / 1000)) {
  if (!token || !secret) return null;
  const parts = String(token).split('.');
  if (parts.length !== 3) return null;
  let header, payload;
  try {
    header = JSON.parse(fromB64url(parts[0]).toString('utf8'));
    payload = JSON.parse(fromB64url(parts[1]).toString('utf8'));
  } catch (_) { return null; }
  if (!header || header.alg !== 'HS256') return null;
  const want = b64url(crypto.createHmac('sha256', secret).update(parts[0] + '.' + parts[1]).digest());
  const got = parts[2];
  if (want.length !== got.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(got))) return null;
  if (typeof payload.exp === 'number' && payload.exp < nowSec) return null;
  if (payload.role && payload.role !== 'authenticated') return null;
  return typeof payload.sub === 'string' && payload.sub ? payload.sub : null;
}

/* Lee la cabecera Authorization de una petición de Vercel/Node. */
function userFromRequest(req, env = process.env) {
  const h = (req && req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  const m = /^Bearer\s+(.+)$/i.exec(String(h));
  return m ? verifySupabaseJwt(m[1].trim(), env.SUPABASE_JWT_SECRET) : null;
}

module.exports = { verifySupabaseJwt, userFromRequest, _b64url: b64url };
