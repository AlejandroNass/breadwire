/* Ver en Chrome real los integrados grandes (74181 DIP-24, 74377 DIP-20)
   y el display de 7 segmentos en 3D. No forma parte del producto. */
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://localhost:3000').replace(/\/+$/, '');
const OUT = 'shots/2026-10-19';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.removeItem('wireboard.digital.lab.v1'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.selectOption('#exSel', 'vacio');
  await page.waitForTimeout(300);
  await page.click('#tab2d');
  await page.waitForTimeout(300);

  for (const id of ['74181', '74377', '74190', '7490']) {
    await page.click(`#palette [data-chip="${id}"]`);
    await page.waitForTimeout(150);
  }

  const info = await page.evaluate(() => {
    const svg = document.getElementById('svgBoard2d');
    const vb = svg.getAttribute('viewBox').split(' ').map(Number);
    const chips = [...svg.querySelectorAll('.d2-chip')];
    return {
      chips: chips.length,
      vb,
      outside: chips.filter(g => { const b = g.getBBox(); return b.x < vb[0] - 1 || b.x + b.width > vb[0] + vb[2] + 1; }).length,
      labels: chips.map(g => g.textContent.trim().slice(0, 40))
    };
  });
  console.log('2D:', info.chips, 'chips, fuera:', info.outside, '·', JSON.stringify(info.labels));
  await page.screenshot({ path: OUT + '/catalog-2d.png' });

  /* Display en 3D: 7447 + visualizador, y el 7447 cableado a 0 en las
     entradas BCD para que saque un 0 (segmentos a..f encendidos). */
  await page.click('#tab3d');
  await page.waitForTimeout(2400);
  await page.screenshot({ path: OUT + '/catalog-3d.png' });
  console.log('errores:', errors.length);
  for (const e of errors) console.log('  !', e);
  await browser.close();
})();
