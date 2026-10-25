/* Capturas de las tres pantallas del traductor (y del entorno digital),
   para revisar a ojo la colocación de los pasos.
   Uso:  BW_URL=http://127.0.0.1:3000 node tools/shots-traductor.cjs [sufijo]  */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const tag = process.argv[2] || 'a';
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(BASE + '/index.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  for (const p of ['index.html', 'protoboard.html', 'protoboard3d.html', 'digital.html']) {
    await page.goto(BASE + '/' + p, { waitUntil: 'networkidle' });
    await page.waitForTimeout(p === 'protoboard3d.html' ? 2500 : 900);
    await page.screenshot({ path: `shots/tr-${tag}-${p.replace('.html', '')}.png` });
  }
  console.log(errs.length ? 'errores: ' + errs.join(' | ') : 'sin errores de consola');
  await browser.close();
})();
