/* ============================================================
   Hablar con el proxy del asistente · plan 04
   ============================================================
   El navegador NUNCA llama al proveedor de IA directamente: solo a
   `/api/bot` (mismo origen), que tiene la clave y el prompt. Este
   módulo convierte las respuestas del proxy en un `{ json, provider }`
   o en un error con código, que el panel traduce.
   ============================================================ */

export const BOT_ENDPOINT = (typeof window !== 'undefined' && window.__BW_BOT_ENDPOINT__) || 'api/bot';
const TIMEOUT_MS = 40000;

export class BotError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

export function createProxyCall({ context, endpoint = BOT_ENDPOINT, fetchFn } = {}) {
  const f = fetchFn || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
  return async function call(messages, attempt) {
    if (!f) throw new BotError('offline');
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new BotError('offline');
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : null;
    let res;
    try {
      res = await f(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages, context, attempt }),
        ...(ctrl ? { signal: ctrl.signal } : {})
      });
    } catch (e) {
      throw new BotError(e && e.name === 'AbortError' ? 'timeout' : 'offline');
    } finally { if (timer) clearTimeout(timer); }
    let body = null;
    try { body = await res.json(); } catch (_) { body = null; }
    if (res.status === 404) throw new BotError('not_configured');
    if (!res.ok) throw new BotError((body && body.error) || ('http_' + res.status));
    if (!body || body.json == null) throw new BotError('provider_failed');
    return { json: body.json, provider: body.provider, remaining: body.remaining };
  };
}
