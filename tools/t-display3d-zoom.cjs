/* Captura ampliada del visualizador de 7 segmentos en 3D. No forma parte
   del producto. */
const BASE = (process.env.BW_URL || 'http://localhost:3000').replace(/\/+$/, '');
const { chromium } = require('./_pw.cjs');

const seg = [13, 12, 11, 10, 9, 15, 14];
const lab = {
  v: 1,
  comps: [
    { id: 'U1', kind: 'chip', type: '7447', col: 20, band: 0, manual: true, state: null },
    { id: 'DS1', kind: 'display', name: 'DS1', activeLow: true },
    { id: 'GND1', kind: 'gnd' },
    { id: 'V1', kind: 'vcc' }
  ],
  wires: [
    ...seg.map((p, i) => ({ id: 'w' + (i + 1), a: { comp: 'U1', pin: p }, b: { comp: 'DS1', pin: i + 1 } })),
    { id: 'w8', a: { comp: 'U1', pin: 7 }, b: { comp: 'GND1', pin: 1 } },
    { id: 'w9', a: { comp: 'U1', pin: 1 }, b: { comp: 'GND1', pin: 1 } },
    { id: 'w10', a: { comp: 'U1', pin: 2 }, b: { comp: 'GND1', pin: 1 } },
    { id: 'w11', a: { comp: 'U1', pin: 6 }, b: { comp: 'GND1', pin: 1 } },
    { id: 'w12', a: { comp: 'U1', pin: 3 }, b: { comp: 'V1', pin: 1 } },
    { id: 'w13', a: { comp: 'U1', pin: 4 }, b: { comp: 'V1', pin: 1 } }
  ],
  counters: { U: 1, DS: 1, GND: 1, V: 1 },
  seq: 13
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.evaluate(data => localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(data)), lab);
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#tab3d');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'shots/2026-10-19/display-3d-full.png' });
  await page.screenshot({ path: 'shots/2026-10-19/display-3d-2x.png', clip: { x: 480, y: 300, width: 420, height: 220 } });
  console.log('ok');
  await browser.close();
})();
