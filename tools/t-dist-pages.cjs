'use strict';

/* Las doce páginas del paquete publicado (plan 07 · E-01).

   Las otras sondas de `dist/` miran una página a fondo; ésta mira **todas**
   por encima: que carguen, que el título no esté vacío y que no haya **un
   solo error de consola**. Es la red que hace falta cuando el paquete se
   toca en bloque —minificar, versionar las URLs, inyectar la nube—: un
   minificador que rompe una sola línea deja una página muerta y las demás
   perfectas, y eso no lo ve ninguna prueba de unidad.

   Se sirve `dist/` ella misma (con sus tipos MIME) para no depender de cómo
   esté montado el servidor de turno: lo que se prueba es el paquete.

   Necesita `dist/` construido:  node tools/build-deploy.js
   Uso:  node tools/t-dist-pages.cjs
*/

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('./_pw.cjs');

const DIST = path.resolve(__dirname, '..', 'dist');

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
  '.txt': 'text/plain; charset=utf-8'
};

const PAGINAS = [
  'home.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'login.html', 'privacidad.html', 'condiciones.html', 'clase.html', 'start.html'
];

let ok = 0;
let fail = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + nombre + (extra ? ' · ' + extra : '')); }
  else { fail++; console.log('FALLO - ' + nombre + (extra ? ' · ' + extra : '')); }
}

if (!fs.existsSync(path.join(DIST, 'home.html'))) {
  console.error('no hay dist/: ejecuta antes  node tools/build-deploy.js');
  process.exit(1);
}

const servidor = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const abs = path.join(DIST, (url === '/' ? '/index.html' : url).split('/').join(path.sep));
  if (!abs.startsWith(DIST) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('no está');
    return;
  }
  const cuerpo = fs.readFileSync(abs);
  res.writeHead(200, {
    'Content-Type': TIPOS[path.extname(abs).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store',
    'Content-Length': cuerpo.length
  });
  res.end(cuerpo);
});

(async () => {
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + servidor.address().port;

  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });

  /* Visitante que ya pasó la puerta y que no instala el service worker: aquí
     se mira que las páginas carguen, no el ciclo de vida de la PWA. */
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('breadwire.gate.v1', '1');
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
      localStorage.setItem('wireboard.lang.v1', 'es');
    } catch (_) { /* almacenamiento bloqueado: da igual */ }
    try {
      if (navigator.serviceWorker) navigator.serviceWorker.register = () => new Promise(() => {});
    } catch (_) { /* sin serviceWorker no hay nada que anular */ }
  });

  for (const pagina of PAGINAS) {
    const page = await context.newPage();
    const errores = [];
    page.on('pageerror', e => errores.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });

    try {
      const resp = await page.goto(base + '/' + pagina, { waitUntil: 'load', timeout: 25000 });
      await page.waitForTimeout(900);
      const titulo = await page.title();
      const estado = resp ? resp.status() : 0;
      check(pagina + ' carga', estado === 200 && titulo.trim().length > 0, 'HTTP ' + estado + ' · «' + titulo.slice(0, 30) + '»');
      check(pagina + ' sin errores de consola', errores.length === 0, errores.slice(0, 2).join(' | '));
    } catch (e) {
      check(pagina + ' carga', false, (e && e.message || '').split('\n')[0]);
    }
    await page.close();
  }

  await browser.close();
  servidor.close();

  console.log('');
  console.log('Resultado: ' + ok + ' ok, ' + fail + ' fallos');
  if (fail) process.exitCode = 1;
})().catch(e => { console.error(e); servidor.close(); process.exitCode = 1; });
