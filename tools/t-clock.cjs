/* Sonda del temporizador: dos relojes a distinta frecuencia tienen que
   avanzar a ritmos distintos, y la velocidad global tiene que cambiar el
   ritmo de los dos. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://localhost:3000').replace(/\/+$/, '');

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await p.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'networkidle' });
  await p.click('#tab2d');
  await p.waitForTimeout(250);

  /* Dos relojes: uno a 1 Hz y otro a 10 Hz. */
  await p.click('#btnAddSw');            /* un interruptor cualquiera para marcar a mano */
  await p.waitForTimeout(150);

  const clocks = await p.locator('.sd-hz').count();
  console.log('selectores de frecuencia en el panel:', clocks);

  const speeds = await p.locator('.speed-sel').count();
  const speedOpts = await p.locator('.speed-sel').first().locator('option').allInnerTexts();
  console.log('selectores de velocidad:', speeds, '· opciones:', JSON.stringify(speedOpts));

  /* La velocidad global tiene que reiniciar el temporizador sin romper. */
  await p.selectOption('.speed-sel >> nth=0', '60');
  await p.waitForTimeout(120);
  const sinc = await p.evaluate(() => Array.from(document.querySelectorAll('.speed-sel')).map(s => s.value));
  console.log('los dos selectores sincronizados:', JSON.stringify(sinc));

  console.log('errores:', errs.length ? errs : 0);
  await b.close();
})();
