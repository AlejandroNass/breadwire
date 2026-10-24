/* Comprobar en Chrome real que un circuito grande (primo de 4 bits, 11
   integrados) se reparte en varias matrices y que NINGUNA pieza queda
   fuera del dibujo. No forma parte del producto. */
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
  await page.waitForTimeout(300);

  await page.selectOption('#exSel', 'primo');
  await page.waitForTimeout(500);
  await page.click('#tab2d');
  await page.waitForTimeout(600);

  const info = await page.evaluate(() => {
    const svg = document.getElementById('svgBoard2d');
    const vb = svg.getAttribute('viewBox').split(' ').map(Number);
    const chips = [...svg.querySelectorAll('.d2-chip')];
    const boxes = chips.map(g => {
      const b = g.getBBox();
      return { x: b.x, y: b.y, w: b.width, h: b.height, id: g.getAttribute('data-chip') };
    });
    return {
      viewBox: vb,
      chips: chips.length,
      outside: boxes.filter(b => b.x < vb[0] - 1 || b.y < vb[1] - 1 ||
        b.x + b.w > vb[0] + vb[2] + 1 || b.y + b.h > vb[1] + vb[3] + 1),
      bands: [...new Set(boxes.map(b => Math.round(b.y / 100)))].length,
      height: svg.getBoundingClientRect().height
    };
  });
  console.log('chips:', info.chips, '· viewBox:', info.viewBox.join(' '));
  console.log('fuera del dibujo:', info.outside.length, JSON.stringify(info.outside.slice(0, 3)));

  await page.screenshot({ path: OUT + '/rows-2d.png' });
  await page.click('#tab3d');
  await page.waitForTimeout(2600);
  await page.screenshot({ path: OUT + '/rows-3d.png' });

  console.log('errores:', errors.length);
  for (const e of errors) console.log('  !', e);
  await browser.close();
})();
