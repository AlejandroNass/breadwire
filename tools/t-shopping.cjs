'use strict';

/* Lista de la compra (plan 06 · N-05): el ejemplo del LED tiene que dar
   filas, total en pesos colombianos y enlaces de búsqueda. Revisión del
   26 oct: la moneda es elegible; por defecto COP + MercadoLibre, y el
   botón «Ver los precios en euros» cambia a EUR + Amazon España. */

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
  const page = await context.newPage();
  await page.goto(BASE + '/index.html?ejemplo=led', { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction(() => {
    try {
      const v = JSON.parse(localStorage.getItem('wireboard.v1') || 'null');
      return !!(v && Array.isArray(v.comps) && v.comps.length);
    } catch (_) { return false; }
  }, { timeout: 20000 });
  await page.waitForSelector('#bwDesignChip', { timeout: 15000 });
  await page.click('#bwDesignChip');
  await page.waitForSelector('#dzTab-bom', { timeout: 5000 });

  /* Diagnóstico guiado (plan 06 · N-04): cinco preguntas en la revisión. */
  await page.click('[data-act="diagnose"]');
  await page.waitForSelector('.dz-diag-list li', { timeout: 5000 });
  check('el diagnóstico hace cinco preguntas', await page.locator('.dz-diag-list li').count() === 5);

  await page.click('#dzTab-bom');
  await page.waitForSelector('.dz-shop', { timeout: 5000 });

  const rows = await page.locator('.dz-bom tr').count();
  const total = await page.locator('.dz-shop summary').textContent();
  const links = await page.locator('.dz-shop a[href*="mercadolibre.com.co"]').count();
  const note = await page.locator('.dz-shop .dz-note').first().textContent();

  check('la BOM tiene piezas', rows > 0, 'filas=' + rows);
  check('hay total estimado en pesos', /≈\s*\$\s*[\d.,]+/.test(total), total);
  check('cada fila tiene enlace de búsqueda', links > 0, 'enlaces=' + links);
  check('se avisa de que el precio es orientativo', /orientativ/i.test(note), note);

  await page.click('.dz-shop summary');
  check('la lista se despliega', await page.locator('.dz-shop[open]').count() === 1);

  /* La moneda se cambia desde la propia lista y se acuerda al recargar. */
  await page.click('[data-act="shop-locale"]');
  await page.waitForFunction(() => {
    const s = document.querySelector('.dz-shop summary');
    return s && /€/.test(s.textContent);
  }, { timeout: 5000 });
  const euros = await page.locator('.dz-shop a[href*="amazon.es"]').count();
  check('el botón cambia a euros y Amazon España', euros > 0, 'enlaces=' + euros);
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#bwDesignChip', { timeout: 15000 });
  await page.click('#bwDesignChip');
  await page.click('#dzTab-bom');
  await page.waitForSelector('.dz-shop summary', { timeout: 5000 });
  const trasRecargar = await page.locator('.dz-shop summary').textContent();
  check('la elección se acuerda al recargar', /€/.test(trasRecargar), trasRecargar);

  console.log('');
  console.log('Resultado: ' + ok + ' ok, ' + ko + ' fallos');
  await browser.close();
  if (ko) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
