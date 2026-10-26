/* Los 88 integrados del catálogo, todos a la vez sobre la placa: que se
   dibujen, que ninguno se salga y que no haya un solo error de consola.
   No forma parte del producto. */
const { chromium } = require('./_pw.cjs');
const fs = require('fs');
const path = require('path');

const BASE = (process.env.BW_URL || 'http://localhost:3000').replace(/\/+$/, '');
const OUT = 'shots/2026-10-19';

(async () => {
  const catalog = fs.readFileSync('js/digital/lab/catalog.js', 'utf8') +
    fs.readFileSync('js/digital/lab/catalog-more.js', 'utf8');
  const ids = [...catalog.matchAll(/^  '([^']+)': \{/gm)].map(m => m[1]);
  console.log('integrados en el catálogo:', ids.length);

  const comps = [];
  let band = 0, col = 2, counters = {};
  for (const id of ids) {
    const pins = /'(74[0-9A-Za-z]+)': \{[^}]*?pins: (\d+)/.exec(catalog);
    void pins;
    comps.push({ id: 'U' + (comps.length + 1), kind: 'chip', type: id, col, band, manual: true, state: null });
    /* ancho conservador: 12 columnas como mucho (DIP-24) */
    col += 13;
    if (col > 50) { col = 2; band += 1; }
  }
  counters = { U: comps.length };

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.evaluate(data => localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(data)),
    { v: 1, comps, wires: [], counters, seq: comps.length });
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#tab2d');
  await page.waitForTimeout(1200);

  const info = await page.evaluate(() => {
    const svg = document.getElementById('svgBoard2d');
    const vb = svg.getAttribute('viewBox').split(' ').map(Number);
    const chips = [...svg.querySelectorAll('.d2-chip')];
    const boxes = chips.map(g => { const b = g.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
    return {
      chips: chips.length,
      vb,
      outside: boxes.filter(b => b.x < vb[0] - 1 || b.y < vb[1] - 1 ||
        b.x + b.w > vb[0] + vb[2] + 1 || b.y + b.h > vb[1] + vb[3] + 1).length,
      bands: [...new Set(boxes.map(b => Math.round(b.y)))].length,
      panel: document.getElementById('side').textContent.replace(/\s+/g, ' ').match(/ASSEMBLY.{0,160}/i)?.[0] || ''
    };
  });
  console.log('2D: ', info.chips, 'chips · fuera:', info.outside, '· filas:', info.bands);
  console.log(info.panel);

  await page.screenshot({ path: OUT + '/all-88-2d.png', fullPage: false });
  await page.click('#tab3d');
  await page.waitForTimeout(3500);
  await page.screenshot({ path: OUT + '/all-88-3d.png' });
  console.log('errores:', errors.length);
  for (const e of errors.slice(0, 5)) console.log('  !', e);
  await browser.close();
})();
