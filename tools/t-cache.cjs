'use strict';

/* Sonda de caché (plan 07 · E-02).

   `css/` y `js/` se sirven con `immutable` y un año. Eso sólo es seguro si
   sus URLs llevan la versión del despliegue (`?v=bw-…`), y eso sólo se sabe
   mirando dos visitas seguidas: la segunda **no puede pedir ni un solo
   archivo** de esas dos carpetas.

   Se cuenta en el servidor, no en el navegador: `transferSize` y las
   entradas de `performance` dicen cosas distintas según si la respuesta
   vino de memoria, de disco o del service worker, y aquí lo que se quiere
   saber es una cosa muy simple — si el navegador volvió a pedir el archivo.

   El service worker se bloquea a propósito: si no, la segunda visita la
   serviría él y no se estaría midiendo la caché HTTP, que es lo que se
   cambió. Y el servidor de esta sonda **reproduce las cabeceras de
   `vercel.json`**, porque el de desarrollo no las pone y entonces la prueba
   no mediría nada.

   Necesita `dist/` construido:  node tools/build-deploy.js
   Uso:  node tools/t-cache.cjs
*/

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('./_pw.cjs');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
};

/* Las reglas de `vercel.json`, en el mismo orden en que las aplica Vercel:
   la última que coincide manda. */
function cacheDe(url) {
  if (/^\/api\//.test(url)) return 'no-store';
  if (url === '/sw.js') return 'no-cache';
  if (/^\/(css|js)\//.test(url)) return 'public, max-age=31536000, immutable';
  if (/^\/(img|icons|vendor)\//.test(url)) return 'public, max-age=604800, stale-while-revalidate=86400';
  if (/^\/ejemplos\//.test(url)) return 'public, max-age=3600, stale-while-revalidate=86400';
  return 'public, max-age=0, must-revalidate';
}

let ok = 0;
let fail = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + nombre + (extra ? ' · ' + extra : '')); }
  else { fail++; console.log('FALLO - ' + nombre + (extra ? ' · ' + extra : '')); }
}

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('no hay dist/: ejecuta antes  node tools/build-deploy.js');
  process.exit(1);
}

/* Cada petición que llega se apunta: es la medida de la prueba. */
const pedidos = [];
let fase = 'primera';

const servidor = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const rel = url === '/' ? '/index.html' : url;
  const abs = path.join(DIST, rel.split('/').join(path.sep));
  pedidos.push({ fase, url: req.url, path: rel });

  if (!abs.startsWith(DIST) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('no está');
    return;
  }
  const cuerpo = fs.readFileSync(abs);
  res.writeHead(200, {
    'Content-Type': TIPOS[path.extname(abs).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': cacheDe(rel),
    'Content-Length': cuerpo.length
  });
  res.end(cuerpo);
});

(async () => {
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + servidor.address().port;

  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });

  /* Sin service worker: aquí se mide la caché del navegador.
     **No** se bloquea con `context.route`: interceptar peticiones apaga la
     caché HTTP del contexto entero y la prueba mediría cero siempre. Se
     anula el registro del worker en la página, que es lo único que estorba. */
  await context.addInitScript(() => {
    try {
      if (navigator.serviceWorker) navigator.serviceWorker.register = () => new Promise(() => {});
    } catch (_) { /* sin serviceWorker no hay nada que anular */ }
  });

  const page = await context.newPage();
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/sw\.js|ServiceWorker/i.test(m.text())) errores.push(m.text()); });

  await page.goto(base + '/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  const primera = pedidos.filter(p => p.fase === 'primera');
  const jsCss1 = primera.filter(p => /^\/(css|js)\//.test(p.path));
  check('la primera visita pide los estáticos', jsCss1.length > 10, jsCss1.length + ' archivos de css/ y js/');
  check('todos los de css/ y js/ van con su versión', jsCss1.every(p => p.url.includes('?v=bw-')),
    jsCss1.filter(p => !p.url.includes('?v=bw-')).slice(0, 3).map(p => p.url).join(' '));
  check('la versión es la misma en todos', new Set(jsCss1.map(p => (p.url.split('?v=')[1] || ''))).size === 1,
    [...new Set(jsCss1.map(p => (p.url.split('?v=')[1] || '')))].join(', '));

  /* Segunda visita: se recarga la página, no se abre otra pestaña. */
  fase = 'segunda';
  pedidos.length = 0;
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1500);

  const segunda = pedidos.slice();
  const jsCss2 = segunda.filter(p => /^\/(css|js)\//.test(p.path));
  check('la segunda visita no vuelve a pedir ni un css/ ni un js/', jsCss2.length === 0,
    jsCss2.length ? jsCss2.slice(0, 5).map(p => p.url).join(' ') : '0 peticiones');
  check('pero sí revalida el HTML', segunda.some(p => p.path.endsWith('.html')),
    segunda.filter(p => p.path.endsWith('.html')).length + ' html');
  check('la página carga sin errores de JavaScript', errores.length === 0, errores.slice(0, 3).join(' | '));

  /* Y la cabecera que se manda es la de `immutable`, no la de una hora. */
  check('css/ y js/ salen con immutable y un año', /immutable/.test(cacheDe('/js/shell.js')) &&
    /max-age=31536000/.test(cacheDe('/css/theme.css')), cacheDe('/js/shell.js'));

  await browser.close();
  servidor.close();

  console.log('');
  console.log('Resultado: ' + ok + ' ok, ' + fail + ' fallos');
  if (fail) process.exitCode = 1;
})().catch(e => { console.error(e); servidor.close(); process.exitCode = 1; });
