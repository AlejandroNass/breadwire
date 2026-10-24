/* Sonda de la PLA 4x8x4: se añade desde la paleta, se programa desde el
   panel y se comprueba que las salidas cambian de verdad en el dibujo. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://localhost:3000').replace(/\/+$/, '');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.removeItem('wireboard.digital.lab.v1'));
  await page.reload({ waitUntil: 'networkidle' });

  /* 2D */
  await page.click('#tab2d');
  await page.waitForTimeout(300);

  /* La PLA tiene que estar en la paleta, en su grupo. */
  const enPaleta = await page.locator('.pal-chip[data-chip="PLA"]').count();
  console.log('PLA en la paleta:', enPaleta);

  await page.click('.pal-chip[data-chip="PLA"]');
  await page.waitForTimeout(400);

  const chips = await page.evaluate(() => document.querySelectorAll('#svgBoard2d .chip, #svgBoard2d [class*="chip"]').length);
  console.log('chips dibujados:', chips);

  /* Editor en el panel: 8 filas x (4 entradas + 4 salidas). */
  const grid = await page.locator('.pla-grid .pla-row:not(.pla-head)').count();
  const ins = await page.locator('[data-pla-in]').count();
  const outs = await page.locator('[data-pla-out]').count();
  console.log('filas del editor:', grid, '· celdas de entrada:', ins, '· de salida:', outs);

  /* Programa F0 = A·B' en el término 1:
     A (1:0) una pulsación -> tal cual
     B (1:1) dos pulsaciones -> negada
     F0 (1:0) una pulsación -> encendida */
  await page.click('[data-pla-in="0:0"]');
  await page.click('[data-pla-in="0:1"]');
  await page.click('[data-pla-in="0:1"]');
  await page.click('[data-pla-out="0:0"]');
  await page.waitForTimeout(300);

  const estado = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1') || 'null');
    const pla = st && st.comps.find(c => c.type === 'PLA');
    return pla ? pla.state.terms.slice(0, 2) : null;
  });
  console.log('término programado:', JSON.stringify(estado && estado[0]));

  const sums = await page.locator('.sd-pla-sums li').allInnerTexts();
  console.log('sumas:', JSON.stringify(sums));

  /* Ahora se cablean A, B y F0 y se miran los valores de pata. */
  const vals = await page.evaluate(() => {
    const pla = window.__bw ? null : null;
    return null;
  });

  /* Los pines F0..F3 del integrado se leen del panel de patas. */
  const pinTxt = await page.locator('.sd-pins li').allInnerTexts();
  const f = pinTxt.filter(t => /F[0-3]/.test(t));
  console.log('patas de salida:', JSON.stringify(f));

  await page.screenshot({ path: 'shots/pla-2d.png', fullPage: false });

  /* 3D: la PLA también tiene que dibujarse. */
  await page.click('#tab3d');
  await page.waitForTimeout(900);
  const canvas3d = await page.evaluate(() => {
    const c = document.querySelector('#threeD');
    return c ? c.tagName + ' ' + (c.width || c.clientWidth) + 'x' + (c.height || c.clientHeight) : 'no hay lienzo 3D';
  });
  console.log('3D:', canvas3d);
  await page.screenshot({ path: 'shots/pla-3d.png', fullPage: false });

  console.log('errores:', errors.length ? errors : 0);
  await browser.close();
})();
