/* Ver el visualizador de 7 segmentos en 3D con un 7447 de verdad:
   BCD=0000 → tiene que dibujar un 0 (seis segmentos). No forma parte
   del producto. */
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://localhost:3000').replace(/\/+$/, '');
const OUT = 'shots/2026-10-19';

const seg = [13, 12, 11, 10, 9, 15, 14];   /* a b c d e f g del 7447 */

const lab = {
  v: 1,
  comps: [
    { id: 'U1', kind: 'chip', type: '7447', col: 4, band: 0, manual: true, state: null },
    { id: 'DS1', kind: 'display', name: 'DS1', activeLow: true },
    { id: 'GND1', kind: 'gnd' },
    { id: 'V1', kind: 'vcc' }
  ],
  wires: [
    ...seg.map((p, i) => ({ id: 'w' + (i + 1), a: { comp: 'U1', pin: p }, b: { comp: 'DS1', pin: i + 1 } })),
    { id: 'w8', a: { comp: 'U1', pin: 7 }, b: { comp: 'GND1', pin: 1 } },   /* A */
    { id: 'w9', a: { comp: 'U1', pin: 1 }, b: { comp: 'GND1', pin: 1 } },   /* B */
    { id: 'w10', a: { comp: 'U1', pin: 2 }, b: { comp: 'GND1', pin: 1 } },  /* C */
    { id: 'w11', a: { comp: 'U1', pin: 6 }, b: { comp: 'GND1', pin: 1 } },  /* D */
    { id: 'w12', a: { comp: 'U1', pin: 3 }, b: { comp: 'V1', pin: 1 } },    /* LT */
    { id: 'w13', a: { comp: 'U1', pin: 4 }, b: { comp: 'V1', pin: 1 } }     /* BI */
  ],
  counters: { U: 1, DS: 1, GND: 1, V: 1 },
  seq: 13
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.evaluate(data => {
    localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(data));
  }, lab);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.click('#tab2d');
  await page.waitForTimeout(500);

  const on = await page.evaluate(() => ({
    segs: [...document.querySelectorAll('#svgBoard2d .d2-seg.on')].length,
    chips: document.querySelectorAll('#svgBoard2d .d2-chip').length,
    errors: document.getElementById('status').textContent
  }));
  console.log('2D: segmentos encendidos =', on.segs, '(esperado 6) ·', on.errors);

  await page.screenshot({ path: OUT + '/display-2d.png' });
  await page.click('#tab3d');
  await page.waitForTimeout(2600);
  await page.screenshot({ path: OUT + '/display-3d.png' });
  console.log('errores:', errors.length);
  for (const e of errors) console.log('  !', e);
  await browser.close();
})();
