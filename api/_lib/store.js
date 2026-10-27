'use strict';
/* ============================================================
   Contadores y caché del asistente · plan 07 · E-04
   ============================================================
   En Vercel cada instancia de la función tiene su propia memoria: un
   contador en un `Map` se reinicia en cada instancia nueva, así que el
   límite diario no existía de verdad. Aquí el contador vive en un
   almacén compartido si lo hay, y en memoria si no:

     · Upstash Redis por su API REST (UPSTASH_REDIS_REST_URL y
       UPSTASH_REDIS_REST_TOKEN). Sin dependencias: se habla con el
       mismo `fetch` que usa el proxy, y por eso las pruebas lo
       simulan igual que al modelo.
     · Memoria de la instancia, si no hay almacén o si falla. Un fallo
       del almacén NO tumba el asistente: se cuenta en memoria y se
       sigue (peor un límite blando que un servicio caído).

   `makeStore({ env, fetch })` → { incr(key, ttlSec), get(key),
   set(key, value, ttlSec), shared }. Los valores son cadenas.
   ============================================================ */

const DAY = 24 * 3600;

const mem = new Map();   /* clave → { v, exp } (exp en ms) */

function memGet(key, now) {
  const e = mem.get(key);
  if (!e) return null;
  if (e.exp && e.exp <= now) { mem.delete(key); return null; }
  return e.v;
}

function memSet(key, v, ttlSec, now) {
  /* La memoria no crece sin fin: si se llena, se olvida todo (los
     contadores son de hoy y la caché se rehace sola). */
  if (mem.size > 6000) mem.clear();
  mem.set(key, { v, exp: ttlSec ? now + ttlSec * 1000 : 0 });
}

function memoryStore(nowFn) {
  return {
    shared: false,
    async incr(key, ttlSec) {
      /* Como INCR + EXPIRE NX: la caducidad se fija al crear la clave y
         no se alarga con cada petición. */
      const now = nowFn();
      const e = mem.get(key);
      const live = e && (!e.exp || e.exp > now);
      const n = (live ? Number(e.v) || 0 : 0) + 1;
      if (!live && mem.size > 6000) mem.clear();
      mem.set(key, { v: String(n), exp: live ? e.exp : now + (ttlSec || DAY) * 1000 });
      return n;
    },
    async get(key) { return memGet(key, nowFn()); },
    async set(key, value, ttlSec) { memSet(key, String(value), ttlSec, nowFn()); }
  };
}

function upstashStore(env, fetchFn, fallback) {
  const base = String(env.UPSTASH_REDIS_REST_URL).replace(/\/+$/, '');
  const auth = { authorization: 'Bearer ' + env.UPSTASH_REDIS_REST_TOKEN, 'content-type': 'application/json' };

  async function pipeline(cmds) {
    const res = await fetchFn(base + '/pipeline', { method: 'POST', headers: auth, body: JSON.stringify(cmds) });
    if (!res.ok) throw new Error('upstash ' + res.status);
    const out = await res.json();
    if (!Array.isArray(out)) throw new Error('upstash: respuesta rara');
    const bad = out.find(r => r && r.error);
    if (bad) throw new Error('upstash: ' + bad.error);
    return out.map(r => (r ? r.result : null));
  }

  return {
    shared: true,
    async incr(key, ttlSec) {
      try {
        /* INCR y EXPIRE NX en un viaje: la caducidad se pone sólo la
           primera vez, así el contador muere al acabar su día. */
        const [n] = await pipeline([['INCR', key], ['EXPIRE', key, String(ttlSec || DAY), 'NX']]);
        return Number(n) || 0;
      } catch (_) { return fallback.incr(key, ttlSec); }
    },
    async get(key) {
      try { const [v] = await pipeline([['GET', key]]); return v == null ? null : String(v); }
      catch (_) { return fallback.get(key); }
    },
    async set(key, value, ttlSec) {
      try { await pipeline([['SET', key, String(value), 'EX', String(ttlSec || DAY)]]); }
      catch (_) { await fallback.set(key, value, ttlSec); }
    }
  };
}

function makeStore({ env = {}, fetch: fetchFn, now } = {}) {
  const nowFn = typeof now === 'function' ? now : () => (typeof now === 'number' ? now : Date.now());
  const fallback = memoryStore(nowFn);
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN && fetchFn) return upstashStore(env, fetchFn, fallback);
  return fallback;
}

function resetMemory() { mem.clear(); }

module.exports = { makeStore, resetMemory, DAY };
