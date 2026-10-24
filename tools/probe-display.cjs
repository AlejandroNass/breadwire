/* Aislar dos dudas: ¿se ve el display en 3D? ¿Se cortan los
   interruptores en el 2D? No forma parte del producto. */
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

  /* Empezar en blanco y poner sólo un display. */
  await page.selectOption('#exSel', 'vacio');
  await page.waitForTimeout(300);
  await page.click('#tab2d');
  await page.waitForTimeout(400);
  await page.click('#palette [data-add="display"]');
  await page.waitForTimeout(400);

  /* Encender el segmento a: display pin 1 al GND. */
  const gnd = page.locator('#palette [data-add="gnd"]');
  await gnd.click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/probe-display-2d.png' });

  await page.click('#tab3d');
  await page.waitForTimeout(2600);
  await page.screenshot({ path: OUT + '/probe-display-3d.png' });

  /* Recorte del 2D en la tira de interruptores, para ver si se corta. */
  await page.click('#tab2d');
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/probe-strip-2d.png', clip: { x: 160, y: 200, width: 420, height: 320 } });

  console.log('errores:', errors.length);
  for (const e of errors) console.log('  !', e);
  await browser.close();
})();
