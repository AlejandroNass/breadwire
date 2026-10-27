/* ============================================================
   Service worker de breadwire · plan 06 · N-15
   ------------------------------------------------------------
   La app es estática y no tiene backend, así que puede funcionar sin
   internet. Este worker precarga lo justo para abrir la portada y la
   página digital, y cachea el resto según se visita (runtime cache):
   precargar 200 módulos a mano sería una lista que se queda vieja en
   cuanto alguien añade un archivo.

   Reglas:
     · navegación  → red primero; si no hay, la copia guardada
     · estáticos   → caché primero; si no está, red y se guarda
     · `/api/`     → NUNCA se cachea (el bot necesita red y respuestas frescas)
     · otro origen → se deja pasar (no se guarda)

   Cambiar `VERSION` invalida la caché anterior en el `activate`. No se
   sube a mano: `tools/build-deploy.js` la reescribe en `dist/sw.js` con
   un hash del contenido publicado (tools/sw-version.cjs), así que
   publicar cualquier cambio actualiza a los clientes que ya tienen la
   app instalada.
   ============================================================ */

const VERSION = 'bw-v1';
const CACHE = VERSION;

const CORE = [
  './',
  './home.html',
  './digital.html',
  './index.html',
  './simulador.html',
  './circuitos.html',
  './protoboard.html',
  './protoboard3d.html',
  './manifest.webmanifest',
  './breadwire-logo.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './css/theme.css',
  './css/shell.css',
  './css/home.css',
  './css/digital.css',
  './js/i18n-boot.js',
  './js/i18n.js',
  './js/i18n-ja.js',
  './js/shell.js',
  './js/theme.js',
  './js/pwa.js',
  './js/project-events.js',
  './js/project-model.js',
  './js/templates.js',
  './js/challenge.js',
  './js/share-url.js',
  './js/metrics.js',
  './ejemplos/index.json',
  './ejemplos/retos/index.json'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    /* addAll es atómico: un 404 dejaría la instalación a medias. Se
       piden una a una y lo que falte se queda para el runtime. */
    await Promise.all(CORE.map(url => cache.add(url).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('bw-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res && res.ok) {
          const cache = await caches.open(CACHE);
          cache.put(req, res.clone());
        }
        return res;
      } catch (_) {
        return (await caches.match(req)) || (await caches.match('./home.html')) ||
          new Response('Sin conexión y sin copia de esta página.', {
            status: 503, headers: { 'Content-Type': 'text/plain;charset=utf-8' }
          });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res && res.ok && res.type === 'basic') {
      const cache = await caches.open(CACHE);
      cache.put(req, res.clone());
    }
    return res;
  })());
});
