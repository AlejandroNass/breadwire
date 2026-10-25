/* ============================================================
   Bucle de corrección · plan 04 · B-06
   ============================================================
     para cada intento (máx. 3):
       json = proveedor(mensajes)
       validar → si falla, los errores vuelven al modelo
       construir y comprobar → si falla, también
       si todo va bien, se devuelve
     si no hay ninguno bueno, el mejor intento con sus errores

   `call(messages, attempt)` es quien habla con el modelo (el proxy en
   el navegador, un proveedor de mentira en las pruebas). Así este
   módulo no sabe nada de redes ni de claves.
   ============================================================ */

import { validate } from './validate.js';
import { build } from './build.js';

export const MAX_ATTEMPTS = 3;

/* El JSON del modelo puede llegar envuelto en ```json … ``` o con texto
   alrededor (los modelos sin modo JSON lo hacen): se saca el objeto. */
export function extractJson(raw) {
  if (raw && typeof raw === 'object') return raw;
  const s = String(raw || '');
  try { return JSON.parse(s); } catch (_) { /* sigue */ }
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(s);
  if (fence) { try { return JSON.parse(fence[1]); } catch (_) { /* sigue */ } }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (_) { /* sigue */ } }
  return null;
}

/* ------------------------------------------------------------
   runAssistant({ messages, context, call, catalog, deps })
   → { ok, json, result, attempts, errors, log }
   ------------------------------------------------------------ */
export async function runAssistant({ messages, context = {}, call, catalog, deps = {}, maxAttempts = MAX_ATTEMPTS }) {
  const convo = messages.slice();
  const log = [];
  let best = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let raw;
    try {
      raw = await call(convo, attempt);
    } catch (e) {
      /* Un fallo del proveedor (sin red, límite diario) no se arregla
         reintentando con el mismo texto: se corta aquí. */
      return { ok: false, fatal: true, error: e && e.code ? e.code : 'provider', message: e && e.message, attempts: attempt, log };
    }
    const json = extractJson(raw && raw.json !== undefined ? raw.json : raw);
    let errors;
    let result = null;
    if (!json) errors = ['The answer was not valid JSON. Reply with ONE JSON object only.'];
    else {
      const v = validate(json, catalog, { context, compile: deps.compile });
      if (!v.ok) errors = v.errors.map(e => (e.path ? e.path + ': ' : '') + e.message);
      else {
        result = build(json, { ...context, catalog }, deps);
        errors = result.errors;
      }
    }
    log.push({ attempt, ok: !errors.length, errors, provider: raw && raw.provider });
    if (!errors.length) return { ok: true, json, result, attempts: attempt, errors: [], log };
    if (!best || errors.length < best.errors.length) best = { json, result, errors };
    convo.push({ role: 'assistant', content: json ? JSON.stringify(json) : String(raw && raw.json !== undefined ? raw.json : raw).slice(0, 4000) });
    convo.push({ role: 'user', content: 'Fix these errors and reply with the complete JSON object again:\n- ' + errors.slice(0, 8).join('\n- ') });
  }
  return { ok: false, json: best && best.json, result: best && best.result, attempts: maxAttempts, errors: best ? best.errors : [], log };
}
