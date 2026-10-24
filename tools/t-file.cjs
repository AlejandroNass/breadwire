/* Sonda de guardar/abrir: se programa una PLA, se guarda el archivo, se
   recarga en blanco y se abre, y tiene que volver lo mismo. */
const { chromium } = require('./_pw.cjs');
const fs = require('fs');
const path = require('path');
const BASE = (process.env.BW_URL || 'http://localhost:3000').replace(/\/+$/, '');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });

  await page.click('#tab2d');
  await page.waitForTimeout(250);
  await page.click('.pal-chip[data-chip="PLA"]');
  await page.waitForTimeout(300);
  await page.click('[data-pla-in="0:0"]');
  await page.click('[data-pla-in="0:1"]');
  await page.click('[data-pla-in="0:1"]');
  await page.click('[data-pla-out="0:0"]');
  await page.waitForTimeout(250);

  const antes = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1'));
    return st.comps.map(c => c.type || c.kind).join(',');
  });
  console.log('antes:', antes);

  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#btnSaveFile')
  ]);
  const out = path.join(process.cwd(), 'shots', 'circuito-digital.json');
  await dl.saveAs(out);
  const raw = JSON.parse(fs.readFileSync(out, 'utf8'));
  console.log('archivo:', raw.app, raw.kind, 'v' + raw.v,
    '· comps', raw.lab.comps.length, '· terms[0]', JSON.stringify(raw.lab.comps.find(c => c.type === 'PLA').state.terms[0]));

  /* Recarga limpia y abre el archivo. */
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.setInputFiles('#fileOpen', out);
  await page.waitForTimeout(700);

  const despues = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1'));
    const pla = st && st.comps.find(c => c.type === 'PLA');
    return {
      comps: st ? st.comps.map(c => c.type || c.kind).join(',') : null,
      term0: pla ? pla.state.terms[0] : null
    };
  });
  console.log('después:', despues.comps, '· terms[0]', JSON.stringify(despues.term0));

  const status = await page.locator('#status').innerText();
  console.log('estado:', status.trim());

  /* Un archivo que no es nuestro tiene que rechazarse sin romper nada. */
  const bad = path.join(process.cwd(), 'shots', 'no-es-un-circuito.json');
  fs.writeFileSync(bad, JSON.stringify({ hola: 1 }));
  await page.setInputFiles('#fileOpen', bad);
  await page.waitForTimeout(400);
  console.log('estado con archivo ajeno:', (await page.locator('#status').innerText()).trim());
  console.log('sigue habiendo PLA:', await page.locator('.sd-list li').filter({ hasText: 'PLA' }).count());

  console.log('errores:', errors.length ? errors : 0);
  await browser.close();
})();
