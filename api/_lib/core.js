'use strict';
/* ============================================================
   Proxy del asistente · plan 04 · B-03
   ============================================================
   Lo único de breadwire que corre en un servidor. Recibe la
   conversación del navegador, añade el prompt de sistema, llama al
   modelo y devuelve el JSON que propone. NO ejecuta nada.

   Proveedores, por orden (plan 04 §4):
     1. Gemini (GEMINI_API_KEY)          JSON mode
     2. Groq (GROQ_API_KEY)              si Gemini falla (429/5xx/tiempo)
     3. OpenAI-compatible (BOT_OPENAI_URL + BOT_OPENAI_KEY/MODEL)
        para desarrollo con Ollama o LM Studio en local.
   Sin ninguno configurado responde 503 «not_configured»: el panel lo
   dice en vez de fallar en silencio.

   Límites: 20 KB por petición, 12 mensajes, BOT_DAILY_LIMIT al día por
   usuario o IP (con hash; la IP no se guarda en claro) y, si se pone,
   BOT_GLOBAL_DAILY_LIMIT para todo el servicio: al pasarlo el asistente
   dice «ocupado» (503 `busy`) en vez de gastar la cuota gratuita del
   proveedor; al 80 % se avisa en el registro. Contadores y caché viven
   en `_lib/store.js`: Upstash Redis si está configurado (compartido entre
   instancias, plan 07 · E-04) y memoria de la instancia si no.

   Caché: una primera pregunta sin circuito («semáforo con Arduino») se
   reconoce aunque cambien mayúsculas, espacios o la puntuación del final;
   con conversación o con circuito, la clave es la petición entera.

   `handleBot` es puro (recibe `fetch`, `env` y la hora): lo prueban
   `tests/bot.test.js` (sección «proxy») sin red.
   ============================================================ */
const crypto = require('node:crypto');
const { buildSystemPrompt } = require('./prompt.js');
const { makeStore, resetMemory } = require('./store.js');

const MAX_BYTES = 20 * 1024;
const MAX_MESSAGES = 12;
const MAX_CONTENT = 4000;
const TIMEOUT_MS = 15000;
const CACHE_SEC = 24 * 3600;
const COUNT_SEC = 2 * 24 * 3600;

function hash(s) { return crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 32); }

/* Clave de la caché. La primera pregunta de una conversación, sin
   circuito delante, se normaliza: así «Semáforo con Arduino» y
   «semáforo con arduino.» comparten respuesta. */
function cacheKey(req) {
  const c = req.context;
  if (req.messages.length === 1 && !c.netlist && !c.facts) {
    const text = req.messages[0].content.toLowerCase().normalize('NFC')
      .replace(/\s+/g, ' ').replace(/[\s.!?¡¿,;:]+$/u, '').replace(/^[\s¡¿]+/u, '').trim();
    return hash('q1|' + c.lang + '|' + text);
  }
  return hash(JSON.stringify(req));
}

function sanitize(payload) {
  if (!payload || typeof payload !== 'object') return { error: 'bad_request' };
  const msgs = Array.isArray(payload.messages) ? payload.messages : [];
  const clean = msgs
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map(m => ({ role: m.role, content: m.content.slice(0, MAX_CONTENT) }))
    .slice(-MAX_MESSAGES);
  if (!clean.length || clean[clean.length - 1].role !== 'user') return { error: 'bad_request' };
  const ctx = payload.context && typeof payload.context === 'object' ? payload.context : {};
  const context = {
    lang: ['es', 'en', 'ja'].includes(ctx.lang) ? ctx.lang : 'es',
    netlist: ctx.netlist && Array.isArray(ctx.netlist.components) ? ctx.netlist : null,
    facts: ctx.facts && typeof ctx.facts === 'object' ? ctx.facts : null
  };
  return { messages: clean, context };
}

async function withTimeout(fetchFn, url, init, ms) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
  try {
    return await fetchFn(url, ctrl ? { ...init, signal: ctrl.signal } : init);
  } finally { if (t) clearTimeout(t); }
}

class ProviderError extends Error {
  constructor(provider, status, message) { super(message); this.provider = provider; this.status = status; }
}

async function callGemini(fetchFn, env, system, messages) {
  const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json', maxOutputTokens: 4096 }
  };
  const res = await withTimeout(fetchFn, url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify(body)
  }, TIMEOUT_MS);
  if (!res.ok) throw new ProviderError('gemini', res.status, 'gemini ' + res.status);
  const data = await res.json();
  const text = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
    data.candidates[0].content.parts && data.candidates[0].content.parts.map(p => p.text || '').join('');
  if (!text) throw new ProviderError('gemini', 502, 'gemini: empty answer');
  const u = data.usageMetadata || {};
  return { text, provider: 'gemini', model, usage: { input: u.promptTokenCount || 0, output: u.candidatesTokenCount || 0 } };
}

async function callOpenAiCompatible(fetchFn, name, url, key, model, system, messages, jsonMode) {
  const res = await withTimeout(fetchFn, url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key ? { authorization: 'Bearer ' + key } : {}) },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [{ role: 'system', content: system }, ...messages],
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {})
    })
  }, TIMEOUT_MS);
  if (!res.ok) throw new ProviderError(name, res.status, name + ' ' + res.status);
  const data = await res.json();
  const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!text) throw new ProviderError(name, 502, name + ': empty answer');
  const u = data.usage || {};
  return { text, provider: name, model, usage: { input: u.prompt_tokens || 0, output: u.completion_tokens || 0 } };
}

function providers(env) {
  const list = [];
  if (env.GEMINI_API_KEY) list.push((f, s, m) => callGemini(f, env, s, m));
  if (env.GROQ_API_KEY) list.push((f, s, m) => callOpenAiCompatible(f, 'groq', 'https://api.groq.com/openai/v1/chat/completions', env.GROQ_API_KEY, env.GROQ_MODEL || 'llama-3.3-70b-versatile', s, m, true));
  if (env.BOT_OPENAI_URL) list.push((f, s, m) => callOpenAiCompatible(f, 'local', env.BOT_OPENAI_URL, env.BOT_OPENAI_KEY || '', env.BOT_OPENAI_MODEL || 'llama3.1', s, m, env.BOT_OPENAI_JSON !== '0'));
  return list;
}

/* ------------------------------------------------------------
   handleBot(payload, { ip, env, fetch, now }) → { status, body }
   ------------------------------------------------------------ */
async function handleBot(payload, opts = {}) {
  const env = opts.env || process.env;
  const fetchFn = opts.fetch || globalThis.fetch;
  const now = opts.now || Date.now();
  const size = Buffer.byteLength(JSON.stringify(payload || {}), 'utf8');
  if (size > MAX_BYTES) return { status: 413, body: { error: 'too_large' } };
  const req = sanitize(payload);
  if (req.error) return { status: 400, body: { error: req.error } };
  const list = providers(env);
  if (!list.length) return { status: 503, body: { error: 'not_configured' } };

  const store = opts.store || makeStore({ env, fetch: fetchFn, now: () => now });
  const key = 'bw:bot:c:' + cacheKey(req);
  const hit = await store.get(key);
  if (hit) {
    try { return { status: 200, body: { ...JSON.parse(hit), cached: true } }; } catch (_) { /* entrada rota: se rehace */ }
  }

  const limit = Number(env.BOT_DAILY_LIMIT) || 30;
  const day = new Date(now).toISOString().slice(0, 10);
  const who = hash((opts.user || opts.ip || 'anon') + '|' + day);
  const used = await store.incr('bw:bot:u:' + who, COUNT_SEC);
  if (used > limit) return { status: 429, body: { error: 'daily_limit', limit } };

  /* Tope del servicio entero: protege la cuota gratuita del proveedor. */
  const globalLimit = Number(env.BOT_GLOBAL_DAILY_LIMIT) || 0;
  if (globalLimit) {
    const total = await store.incr('bw:bot:g:' + day, COUNT_SEC);
    if (total > globalLimit) return { status: 503, body: { error: 'busy' } };
    if (total === Math.ceil(globalLimit * 0.8)) {
      console.warn(`[bot] uso del día ${day}: ${total} de ${globalLimit} (80 %)`);
    }
  }

  const system = buildSystemPrompt(req.context);
  let lastErr = null;
  for (const call of list) {
    try {
      const out = await call(fetchFn, system, req.messages);
      const body = { json: out.text, provider: out.provider, model: out.model, usage: out.usage, remaining: Math.max(0, limit - used) };
      await store.set(key, JSON.stringify(body), CACHE_SEC);
      return { status: 200, body };
    } catch (e) {
      lastErr = e;
      /* 4xx que no es límite ni tiempo: la petición está mal, cambiar
         de proveedor no lo arregla. */
      if (e && e.status && e.status >= 400 && e.status < 500 && e.status !== 429 && e.status !== 408) break;
    }
  }
  return { status: 502, body: { error: 'provider_failed', provider: lastErr && lastErr.provider, detail: lastErr && lastErr.message } };
}

function resetForTests() { resetMemory(); }

module.exports = { handleBot, sanitize, cacheKey, resetForTests, MAX_BYTES, MAX_MESSAGES };
