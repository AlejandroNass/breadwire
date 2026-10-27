/* ============================================================
   Medir lo justo · plan 05 · U-05
   ------------------------------------------------------------
   Sin proveedor configurado esto no hace NADA: ni una petición, ni
   una cookie, ni un byte. Es el mismo patrón que `js/auth/config.js`:
   la app funciona igual y el día que haya analítica se enciende con
   una etiqueta en el HTML o `window.__BW_METRICS__`.

   Proveedores:
     · 'vercel'   usa `window.va('event', …)` (Vercel Web Analytics,
                  sin cookies; el script lo inyecta Vercel)
     · 'endpoint' manda un JSON con `sendBeacon` a la URL indicada
     · 'console'  sólo en desarrollo; no envía nada

   Eventos (los cinco del plan, más los retos):
     entorno_abierto · traduccion_hecha · plantilla_abierta ·
     bot_usado · proyecto_exportado · reto_abierto

   Nada de datos personales: el nombre del evento y, como mucho, un
   identificador de plantilla o un formato de archivo.
   ============================================================ */

export const OPT_OUT_KEY = 'wireboard.metrics.off.v1';
export const EVENTS = Object.freeze([
  'entorno_abierto', 'traduccion_hecha', 'plantilla_abierta',
  'bot_usado', 'proyecto_exportado', 'reto_abierto'
]);

let config = { provider: '', endpoint: '', enabled: true };
let transport = null;
let bound = false;

export function configureMetrics(next = {}) {
  config = {
    provider: next.provider || '',
    endpoint: next.endpoint || '',
    enabled: next.enabled !== false
  };
  if (typeof next.transport === 'function') transport = next.transport;
  return { ...config };
}

export function metricsEnabled() {
  try {
    if (!config.enabled) return false;
    if (typeof localStorage !== 'undefined' && localStorage.getItem(OPT_OUT_KEY) === '1') return false;
    /* `vercel` sin `window.va` no puede enviar; no se finge que sí. */
    if (config.provider === 'vercel' && typeof window === 'undefined') return false;
    if (config.provider === 'endpoint' && !config.endpoint) return false;
    return config.provider === 'vercel' || config.provider === 'endpoint' || config.provider === 'console';
  } catch (_) { return false; }
}

export function setMetricsEnabled(on) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (on) localStorage.removeItem(OPT_OUT_KEY);
    else localStorage.setItem(OPT_OUT_KEY, '1');
  } catch (_) { /* modo privado: no se puede recordar, no pasa nada */ }
}

export function track(name, data = {}) {
  try {
    if (EVENTS.indexOf(name) === -1) return false;
    if (!metricsEnabled()) return false;
    if (config.provider === 'console') {
      if (typeof console !== 'undefined') console.debug('[breadwire metrics]', name, data);
      return true;
    }
    if (config.provider === 'vercel') {
      if (typeof window !== 'undefined' && typeof window.va === 'function') {
        window.va('event', { name, data });
        return true;
      }
      return false;
    }
    if (config.provider === 'endpoint') {
      const body = JSON.stringify({ name, data, at: new Date().toISOString() });
      if (transport) { transport(config.endpoint, body); return true; }
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon(config.endpoint, body);
        return true;
      }
    }
  } catch (_) { /* medir nunca puede romper la app */ }
  return false;
}

/* Arranque: lee la etiqueta `<meta name="bw-metrics" content="vercel">`
   o la configuración de `window`, y engancha los clics declarativos
   (`data-metric`). Sin etiqueta, no se engancha nada. */
export function initMetrics(opts = {}) {
  if (typeof document === 'undefined') return false;
  const meta = document.querySelector('meta[name="bw-metrics"]');
  const win = typeof window !== 'undefined' && window.__BW_METRICS__ ? window.__BW_METRICS__ : {};
  configureMetrics({
    provider: opts.provider || win.provider || (meta && meta.content) || '',
    endpoint: opts.endpoint || win.endpoint || '',
    enabled: opts.enabled !== false && win.enabled !== false,
    transport: opts.transport
  });
  if (!bound) {
    bound = true;
    document.addEventListener('click', ev => {
      const el = ev.target && ev.target.closest ? ev.target.closest('[data-metric]') : null;
      if (!el) return;
      const name = el.getAttribute('data-metric');
      const data = {};
      for (const key of ['entorno', 'file', 'format', 'kind']) {
        const v = el.getAttribute('data-' + key);
        if (v) data[key] = v;
      }
      track(name, data);
    }, true);
  }
  return metricsEnabled();
}
