/* Prueba de navegador: varias matrices de integrados + display de 7
   segmentos, en el 2D y en el 3D. No forma parte del producto. */
const { createRequire } = require('module');
const req = createRequire('file:///C:/Users/Alejandro/.workbuddy-ai/binaries/node/workspace/');
const { chromium } = req('playwright');

const BASE = (process.env.BW_URL || 'http://localhost:3000').replace(/\/+$/, '');
const OUT = 'shots/2026-10-19';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);

  await page.click('#tab2d');
  await page.waitForTimeout(500);

  const read = () => page.evaluate(() => {
    const svg = document.getElementById('svgBoard2d');
    const vb = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    return {
      holes: svg.querySelectorAll('.d2-hole').length,
      chips: svg.querySelectorAll('.d2-chip').length,
      rails: svg.querySelectorAll('.d2-rail').length,
      viewBox: vb,
      rows: [...new Set([...svg.querySelectorAll('.d2-chip')].map(c => Math.round(c.getBBox().y)))].length
    };
  });

  const one = await read();
  console.log('una banda :', JSON.stringify(one));

  /* Añadir integrados hasta que la fila se acabe. */
  const chipBtn = page.locator('#palette .pal-chip').first();
  for (let i = 0; i < 8; i++) {
    await chipBtn.click();
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(400);
  const two = await read();
  console.log('tras 8 más:', JSON.stringify(two));

  console.log('¿creció la placa?', two.holes > one.holes, '· ¿más integrados?', two.chips > one.chips);

  /* ¿Hay algún integrado en la segunda banda? (por debajo del canal) */
  const below = await page.evaluate(() => {
    const svg = document.getElementById('svgBoard2d');
    const bodies = [...svg.querySelectorAll('.d2-body')];
    if (!bodies.length) return 0;
    const maxY = Math.max(...bodies.map(b => b.getBBox().y + b.getBBox().height));
    const minY = Math.min(...bodies.map(b => b.getBBox().y));
    const mid = (minY + maxY) / 2;
    return bodies.filter(b => b.getBBox().y > mid + 60).length;
  });
  console.log('integrados en la banda de abajo:', below);

  await page.screenshot({ path: OUT + '/digital-2d-bandas.png', fullPage: false });

  /* Display de 7 segmentos. */
  await page.click('#palette [data-add="display"]');
  await page.waitForTimeout(400);
  const ds = await page.evaluate(() => {
    const svg = document.getElementById('svgBoard2d');
    const d = svg.querySelector('.d2-display');
    return d ? { segs: d.querySelectorAll('.d2-seg').length, pins: d.querySelectorAll('.d2-partpin').length } : null;
  });
  console.log('display 2D:', JSON.stringify(ds));
  await page.screenshot({ path: OUT + '/digital-2d-bandas-display.png' });

  /* 3D */
  await page.click('#tab3d');
  await page.waitForTimeout(2500);
  const c3 = await page.evaluate(() => {
    const cv = document.getElementById('threeD');
    return { w: cv.clientWidth, h: cv.clientHeight, painted: cv.width > 0 && cv.height > 0 };
  });
  console.log('3D:', JSON.stringify(c3));
  await page.screenshot({ path: OUT + '/digital-3d-bandas.png' });

  console.log('errores de consola:', errors.length);
  for (const e of errors) console.log('  !', e);

  await browser.close();
})();
