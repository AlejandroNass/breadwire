/* Capturas de todas las pantallas en uno o varios temas, para revisar
   la estética de la interfaz.
   Uso:  BW_URL=http://127.0.0.1:3000 node tools/shots-ui.cjs <sufijo> [tema1,tema2…]
   Deja shots/ui-<sufijo>-<tema>-<página>.png */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const tag = process.argv[2] || 'a';
const themes = (process.argv[3] || 'default,light').split(',');
const PAGES = ['home.html', 'start.html', 'index.html', 'protoboard.html', 'digital.html', 'simulador.html'];
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(BASE + '/home.html', { waitUntil: 'networkidle' });
  for (const th of themes) {
    await page.evaluate(th => {
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.tutorial.v1', '1');
      localStorage.setItem('wireboard.theme.v1', JSON.stringify({ base: th }));
    }, th);
    for (const p of PAGES) {
      await page.goto(BASE + '/' + p, { waitUntil: 'networkidle' });
      await page.waitForTimeout(700);
      await page.screenshot({ path: `shots/ui-${tag}-${th}-${p.replace('.html', '')}.png` });
    }
  }
  console.log(errs.length ? 'errores: ' + errs.join(' | ') : 'sin errores de consola');
  await browser.close();
})();
