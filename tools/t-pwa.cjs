'use strict';

/* PWA (plan 06 · N-15; V1.21). Las tres cosas que la ficha pide, medidas.
 * ------------------------------------------------------------------
 *  1. **Instalar**: no basta con «hay un manifest». Se le pregunta a Chrome,
 *     que es quien decide: `Page.getAppManifest` (errores del manifest) y
 *     `Page.getInstallabilityErrors` (lo que le falta para ofrecer
 *     «Instalar»). En un navegador automatizado siempre sale `in-incognito`
 *     —Playwright abre un perfil de incógnito y ahí no se instala nada—, y
 *     eso se dice y se aparta: no es un defecto del sitio.
 *  2. **Abrir sin red**: las 12 páginas + la 404, no sólo la portada. Cada
 *     una se abre en línea (así entra en la caché del worker) y luego se
 *     apaga la red y se comprueba que vuelve **a sí misma** —con su mismo
 *     título que en línea—, y no al respaldo de la portada.
 *  3. **Actualizar sin quedar en versión vieja**: los tres hechos que lo
 *     hacen verdad, leídos del worker que sirve el propio sitio:
 *       · el registro usa `updateViaCache: 'none'` (el navegador nunca
 *         contesta con un worker cacheado);
 *       · el worker hace `skipWaiting()` y `clients.claim()` (el nuevo toma
 *         el mando sin pedir una segunda recarga);
 *       · al activar **borra las cachés viejas** (`caches.delete` filtrado
 *         por el prefijo `bw-`), así que no queda nada del despliegue
 *         anterior guardado.
 *
 * Se abre con `?pwa=1` porque el registro está apagado en localhost para no
 * cachear durante el desarrollo. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

const PAGINAS = ['home.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html', 'start.html', 'login.html', '404.html'];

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

  /* ---------- 1 · Instalar: lo que dice Chrome ---------- */
  const manifest = await page.evaluate(async () => {
    const r = await fetch('manifest.webmanifest');
    return { ok: r.ok, type: r.headers.get('content-type'), json: await r.json() };
  }).catch(e => ({ ok: false, error: e.message }));
  check('el manifest se sirve con su tipo', manifest.ok && /manifest\+json/.test(manifest.type || ''), String(manifest.type));
  check('el manifest declara 192 y 512', !!(manifest.json && manifest.json.icons &&
    manifest.json.icons.some(i => i.sizes === '192x192') && manifest.json.icons.some(i => i.sizes === '512x512')));

  /* El registro se pide antes de preguntarle a Chrome por la instalación: la
     instalabilidad exige un worker activo, y sin él saldría un «no hay
     service worker» que no es de este sitio. */
  let reg = null;
  try {
    reg = await page.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      return { scope: r.scope, active: !!r.active, updateViaCache: r.updateViaCache };
    });
  } catch (e) { /* sin worker */ }

  const cdp = await context.newCDPSession(page);
  const appManifest = await cdp.send('Page.getAppManifest').catch(e => ({ error: String(e) }));
  const instalabilidad = await cdp.send('Page.getInstallabilityErrors').catch(e => ({ error: String(e) }));
  const errores = (instalabilidad.installabilityErrors || []).filter(e => e.errorId !== 'in-incognito');
  const ignorados = (instalabilidad.installabilityErrors || []).filter(e => e.errorId === 'in-incognito');
  if (ignorados.length) {
    console.log('      (apartado: ' + ignorados.map(e => e.errorId).join(', ') +
      ' — Playwright abre un perfil de incógnito, donde no se instala ninguna app)');
  }
  check('Chrome no encuentra un solo error en el manifest',
    Array.isArray(appManifest.errors) && appManifest.errors.length === 0,
    JSON.stringify(appManifest.errors));
  check('Chrome no tiene nada que reprocharle para ofrecer «Instalar»',
    errores.length === 0, JSON.stringify(errores));

  check('el service worker se registra y activa', !!reg && reg.active, reg && reg.scope);
  check('el ámbito es la raíz del sitio', !!reg && reg.scope.replace(/\/$/, '') === BASE, reg && reg.scope);

  await page.reload({ waitUntil: 'load' });
  const controlled = await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller));
  check('la página queda controlada por el worker', controlled);

  /* ---------- 3 · Actualizar sin quedar en versión vieja ---------- */
  /* Los tres hechos se leen del worker que sirve **este** sitio, no del
     archivo del repositorio: lo que se publica es lo que se mide. */
  const sw = await page.evaluate(async () => (await fetch('sw.js', { cache: 'no-store' })).text())
    .catch(() => '');
  check('el navegador nunca contesta con un worker cacheado (updateViaCache: none)',
    !!reg && reg.updateViaCache === 'none', reg && String(reg.updateViaCache));
  check('el worker lleva una VERSION (la que invalida la caché)',
    /const VERSION = 'bw-[^']+';/.test(sw));
  check('el worker nuevo toma el mando sin segunda recarga (skipWaiting + claim)',
    sw.includes('skipWaiting()') && sw.includes('clients.claim()'));
  check('al activar borra las cachés viejas (no queda la versión anterior)',
    /caches\.delete\(/.test(sw) && /startsWith\('bw-'\)/.test(sw));

  /* ---------- 2 · Abrir sin red: las 13, cada una a sí misma ---------- */
  /* Pasada en línea: cada página entra en la caché del worker, y se apunta
     el título **de lo que la página es** en línea. */
  const enLinea = {};
  for (const pg of PAGINAS) {
    await page.goto(BASE + '/' + pg + '?pwa=1', { waitUntil: 'load', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(250);
    enLinea[pg] = await page.evaluate(() => document.title).catch(() => '');
  }

  await context.setOffline(true);
  const flojas = [];
  for (const pg of PAGINAS) {
    const r = await page.goto(BASE + '/' + pg + '?pwa=1', { waitUntil: 'domcontentloaded', timeout: 15000 })
      .then(() => page.evaluate(() => ({
        title: document.title,
        cuerpo: (document.body ? document.body.innerText : '').replace(/\s+/g, ' ').trim()
      })))
      .catch(e => ({ title: '', cuerpo: '', error: String(e).slice(0, 60) }));
    const bien = r.cuerpo.length > 0 && r.title === enLinea[pg];
    if (!bien) flojas.push([pg, { enLinea: enLinea[pg], sinRed: r.title, letras: r.cuerpo.length, error: r.error }]);
  }
  await context.setOffline(false);
  check('las 13 páginas vuelven a sí mismas sin red (' + PAGINAS.length + ')',
    flojas.length === 0, flojas);

  /* ---------- 2 bis · lo mismo a 375: la app instalada, en un móvil ---------- */
  const movil = await browser.newContext({ viewport: { width: 375, height: 720 },
    isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  await movil.addInitScript(() => {
    try { localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 })); } catch (_) { /* nada */ }
  });
  const pm = await movil.newPage();
  const sueltas = [];
  for (const pg of ['home.html', 'digital.html', 'index.html']) {
    await pm.goto(BASE + '/' + pg + '?pwa=1', { waitUntil: 'load', timeout: 30000 }).catch(() => {});
    await pm.evaluate(() => navigator.serviceWorker.ready).catch(() => {});
    await pm.waitForTimeout(400);
    const antes = await pm.evaluate(() => document.title);
    await movil.setOffline(true);
    const r = await pm.reload({ waitUntil: 'domcontentloaded', timeout: 15000 })
      .then(() => pm.evaluate(() => ({ t: document.title, l: (document.body.innerText || '').trim().length })))
      .catch(() => ({ t: '', l: 0 }));
    await movil.setOffline(false);
    if (r.t !== antes || !r.l) sueltas.push([pg, { esperado: antes, sinRed: r.t, letras: r.l }]);
  }
  check('a 375 la app instalada también vuelve a sí misma sin red', sueltas.length === 0, sueltas);

  console.log('');
  console.log('Resultado: ' + ok + ' ok, ' + ko + ' fallos');
  await browser.close();
  if (ko) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
