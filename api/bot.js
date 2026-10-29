'use strict';
/* ============================================================
   POST /api/bot · función de Vercel (plan 04 · B-03)
   ============================================================
   Adaptador fino: lee el cuerpo, saca la IP del cliente y delega en
   `_lib/core.js` (que es lo que se prueba). Las claves viven en las
   variables de entorno del proyecto de Vercel, nunca en git:
     GEMINI_API_KEY, GROQ_API_KEY, BOT_DAILY_LIMIT (30 por defecto)
     GEMINI_MODEL, GROQ_MODEL (opcionales)
     BOT_GLOBAL_DAILY_LIMIT (opcional): tope del servicio entero al día
     UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN (opcionales):
       contador y caché compartidos entre instancias (plan 07 · E-04).
       Sin ellos se cuenta en memoria de cada instancia.
     SUPABASE_JWT_SECRET (opcional, plan 04 · B-11): con él, quien manda
       su sesión de Supabase en `Authorization: Bearer …` cuenta su
       límite por usuario (token verificado) y no por IP.
   En desarrollo, `tools/serve.js` sirve esta misma ruta.
   ============================================================ */
const { handleBot } = require('./_lib/core.js');
const { userFromRequest } = require('./_lib/jwt.js');

function readBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise(resolve => {
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 64 * 1024) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch (_) { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}

module.exports = async function bot(req, res) {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'method_not_allowed' }));
    return;
  }
  const payload = await readBody(req);
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = fwd || (req.socket && req.socket.remoteAddress) || 'anon';
  const user = userFromRequest(req);
  const out = await handleBot(payload, user ? { ip, user: 'u:' + user } : { ip });
  res.statusCode = out.status;
  res.end(JSON.stringify(out.body));
};
