/* Comprobar que la placa crece hacia abajo: con más integrados de los que
   caben en una matriz, aparecen bandas nuevas y todo queda dentro del
   dibujo. No forma parte del producto. */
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
  await page.waitForTimeout(400);

  const add = page.locator('#palette [data-chip="7400"]');
  for (let i = 0; i < 9; i++) { await add.first().click(); await page.waitForTimeout(120); }

  const info = await page.evaluate(() => {
    const svg = document.getElementById('svgBoard2d');
    const vb = svg.getAttribute('viewBox').split(' ').map(Number);
    const chips = [...svg.querySelectorAll('.d2-chip')];
    const boxes = chips.map(g => { const b = g.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
    return {
      viewBox: vb, chips: chips.length,
      outside: boxes.filter(b => b.x < vb[0] - 1 || b.y < vb[1] - 1 ||
        b.x + b.w > vb[0] + vb[2] + 1 || b.y + b.h > vb[1] + vb[3] + 1).length,
      ys: [...new Set(boxes.map(b => Math.round(b.y)))].sort((a, b) => a - b),
      side: document.getElementById('side').textContent.replace(/\s+/g, ' ').slice(0, 260)
    };
  });
  console.log('chips:', info.chips, '· fuera:', info.outside);
  console.log('filas y:', info.ys.join(', '));
  console.log('viewBox:', info.viewBox.join(' '));
  console.log('panel:', info.side);

  await page.screenshot({ path: OUT + '/bands-2d.png' });
  await page.click('#tab3d');
  await page.waitForTimeout(2600);
  await page.screenshot({ path: OUT + '/bands-3d.png' });
  console.log('errores:', errors.length);
  for (const e of errors) console.log('  !', e);
  await browser.close();
})();
