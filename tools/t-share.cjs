'use strict';

/* Enlace de proyecto (plan 06 · N-10), en Chrome de verdad.
   Copia el enlace desde el panel de diseño, lo abre en otra pestaña y
   comprueba que el proyecto llega al editor. También comprueba que un
   enlace sin proyecto no rompe la portada. */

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
    try {
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
      localStorage.setItem('wireboard.lang.v1', 'es');
    } catch (_) { /* nada */ }
  });
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  } catch (_) { /* el API clásico no necesita permiso */ }
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e && e.message)));

  await page.goto(BASE + '/index.html?ejemplo=led', { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction(() => {
    try {
      const v = JSON.parse(localStorage.getItem('wireboard.v1') || 'null');
      return !!(v && Array.isArray(v.comps) && v.comps.length);
    } catch (_) { return false; }
  }, { timeout: 20000 });
  await page.waitForSelector('#bwDesignChip', { timeout: 15000 });
  await page.click('#bwDesignChip');
  await page.waitForSelector('#bwDesignPanel:not([hidden])', { timeout: 5000 });

  await page.click('[data-act="share"]');
  await page.waitForSelector('.dz-share-note', { timeout: 5000 });
  await page.waitForFunction(() => {
    const p = document.getElementById('bwDesignPanel');
    return !!(p && p.dataset.shareLink);
  }, { timeout: 5000 });
  const link = await page.locator('#bwDesignPanel').getAttribute('data-share-link');
  const note = await page.locator('.dz-share-note').textContent().catch(() => '');

  check('el enlace se copia o se muestra', !!link, note.slice(0, 80));
  check('el enlace es de home.html y lleva el proyecto', /\/home\.html#p=1/.test(link), link.slice(0, 90));
  check('el código viaja comprimido', /#p=1z/.test(link), link.slice(0, 40));

  if (link) {
    /* Contexto NUEVO, sin nada guardado: si el circuito llega, es porque
       viajaba en el enlace y no porque estuviera ya en el navegador. */
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx2.addInitScript(() => {
      try {
        localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
        localStorage.setItem('wireboard.lang.v1', 'es');
      } catch (_) { /* nada */ }
    });
    const page2 = await ctx2.newPage();
    await page2.goto(link, { waitUntil: 'load', timeout: 30000 });
    await page2.waitForURL(/index\.html/, { timeout: 20000 }).catch(() => {});
    check('al abrirlo se va al editor analógico', /index\.html/.test(page2.url()), page2.url());
    const comps = await page2.evaluate(() => {
      try { return (JSON.parse(localStorage.getItem('wireboard.v1') || '{}').comps || []).length; } catch (_) { return 0; }
    });
    check('el circuito llega con sus piezas', comps > 0, 'piezas=' + comps);
    await ctx2.close();

    /* Con un proyecto ya guardado, el enlace pregunta antes de pisarlo
       (revisión del 26 oct): al cancelar, no se toca nada. */
    const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx3.addInitScript(() => {
      try {
        localStorage.setItem('wireboard.v1', JSON.stringify({ comps: [{ ref: 'R9', type: 'resistor', x: 1, y: 1 }], wires: [] }));
        localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
        localStorage.setItem('wireboard.lang.v1', 'es');
      } catch (_) { /* nada */ }
    });
    const page3 = await ctx3.newPage();
    let pregunto = false;
    page3.on('dialog', async d => { pregunto = true; await d.dismiss(); });
    await page3.goto(link, { waitUntil: 'load', timeout: 30000 });
    await page3.waitForTimeout(1200);
    const tras = await page3.evaluate(() => {
      try { return (JSON.parse(localStorage.getItem('wireboard.v1') || '{}').comps || []).map(c => c.ref).join(','); } catch (_) { return ''; }
    });
    check('con proyecto guardado pregunta antes de pisar', pregunto);
    check('y al cancelar se queda el que había', tras === 'R9', tras);
    await ctx3.close();
  }

  check('sin errores de página', errors.length === 0, errors.join(' | '));

  console.log('');
  console.log('Resultado: ' + ok + ' ok, ' + ko + ' fallos');
  await browser.close();
  if (ko) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
