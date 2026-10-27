/* ============================================================
   PWA: manifest + service worker · plan 06 · N-15
   ------------------------------------------------------------
   El manifest ya lo lee el navegador solo (`<link rel="manifest">`).
   Lo que hay que hacer a mano es registrar el service worker.

   En desarrollo NO se registra: un worker con caché delante de los
   módulos convierte cualquier edición en «no se ve el cambio» y hace
   perder media tarde. En producción (cualquier host que no sea
   localhost) sí. Para probarlo en local, se abre con `?pwa=1`.

   Si el registro falla (navegador viejo, contexto no seguro), la app
   sigue funcionando exactamente igual: no hay nada que dependa de él.
   ============================================================ */

export const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

export function pwaEnabled(loc) {
  const l = loc || (typeof location !== 'undefined' ? location : null);
  if (!l) return false;
  const params = new URLSearchParams(l.search || '');
  if (params.get('pwa') === '0') return false;
  if (params.get('pwa') === '1') return true;
  return !LOCAL_HOSTS.includes(l.hostname);
}

export function registerPwa(loc) {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (!pwaEnabled(loc)) return null;
  const url = new URL('../sw.js', import.meta.url).href;
  return navigator.serviceWorker.register(url, { scope: './', updateViaCache: 'none' })
    .catch(err => {
      console.warn('[breadwire] service worker:', err && err.message);
      return null;
    });
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'complete') registerPwa();
  else window.addEventListener('load', () => registerPwa(), { once: true });
}
