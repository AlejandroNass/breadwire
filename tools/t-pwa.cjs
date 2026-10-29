'use strict';

/* PWA (plan 06 · N-15). Se abre con `?pwa=1` porque el registro está
   apagado en localhost para no cachear durante el desarrollo. */

const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, ko = 0;
const check = (name, cond, extra = '') => {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { ko++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(() => {
    try { localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 })); } catch (_) { /* nada */ }
  });
  const page = await context.newPage();

  await page.goto(BASE + '/home.html?pwa=1', { waitUntil: 'load', timeout: 30000 });

  const manifest = await page.evaluate(async () => {
    const r = await fetch('manifest.webmanifest');
    return { ok: r.ok, type: r.headers.get('content-type'), json: await r.json() };
  }).catch(e => ({ ok: false, error: e.message }));
  check('el manifest se sirve con su tipo', manifest.ok && /manifest\+json/.test(manifest.type || ''), String(manifest.type));
  check('el manifest declara 192 y 512', !!(manifest.json && manifest.json.icons &&
    manifest.json.icons.some(i => i.sizes === '192x192') && manifest.json.icons.some(i => i.sizes === '512x512')));

  let reg = null;
  try {
    reg = await page.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      return { scope: r.scope, active: !!r.active };
    });
  } catch (e) { /* sin worker */ }
  check('el service worker se registra y activa', !!reg && reg.active, reg && reg.scope);
  check('el ámbito es la raíz del sitio', !!reg && reg.scope.replace(/\/$/, '') === BASE, reg && reg.scope);

  await page.reload({ waitUntil: 'load' });
  const controlled = await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller));
  check('la página queda controlada por el worker', controlled);

  /* Sin red: la portada tiene que salir de la caché.
     Se comprueba que el **héroe de la portada** está y tiene texto, no que
     diga una frase concreta: hasta el 28 oct el `#lndTitle` era la palabra
     «breadwire» y la portada nueva lo cambió por una frase. Atarse a la copia
     hacía que la sonda denunciara un rediseño como si fuera un fallo de la
     PWA; lo que importa es que la página salga de la caché y sea la portada. */
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
  const portada = await page.evaluate(() => {
    const el = document.getElementById('lndTitle');
    return { hay: !!el, texto: el ? el.textContent.trim() : '', marca: !!document.getElementById('lndBg') };
  }).catch(() => ({ hay: false, texto: '', marca: false }));
  check('la portada abre sin conexión', portada.hay && portada.texto.length > 0 && portada.marca,
    'titulo="' + portada.texto.slice(0, 40) + '"' + (portada.marca ? '' : ' · sin #lndBg'));
  await context.setOffline(false);

  console.log('');
  console.log('Resultado: ' + ok + ' ok, ' + ko + ' fallos');
  await browser.close();
  if (ko) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
