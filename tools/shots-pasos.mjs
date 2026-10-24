import { createRequire } from 'node:module';
const require = createRequire('file:///C:/Users/Alejandro/.workbuddy-ai/binaries/node/workspace/');
const { chromium } = require('playwright');

const BASE = 'http://localhost:3000/';
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
    localStorage.setItem('wireboard.lang.v1', 'es');
  } catch (e) {}
});
const page = await ctx.newPage();

// esquema con el ejemplo LED cargado, para que la captura muestre algo
await page.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
await page.locator('#btnFile').click();
await page.waitForTimeout(200);
await page.locator('#miExample').click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'shots/2026-10-17-esquema-pasos.png' });

await page.goto(BASE + 'protoboard.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(1600);
await page.screenshot({ path: 'shots/2026-10-17-protoboard-pasos.png' });

await page.goto(BASE + 'protoboard3d.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(2400);
await page.screenshot({ path: 'shots/2026-10-17-protoboard3d-pasos.png' });

// comprobación estrecha: 1024 y 900
for (const w of [1024, 900]) {
  await page.setViewportSize({ width: w, height: 800 });
  await page.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  const r = await page.evaluate(() => {
    const b = document.querySelector('.step-box');
    const bb = b.getBoundingClientRect();
    const g = document.getElementById('themeGear');
    const gg = g ? g.getBoundingClientRect() : null;
    const h = document.querySelector('header').getBoundingClientRect();
    return { sb: { x: bb.x|0, y: bb.y|0, w: bb.width|0, h: bb.height|0 },
             gear: gg ? { x: gg.x|0, y: gg.y|0 } : null,
             hdrH: h.height|0,
             overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
             overlap: gg ? (gg.left < bb.right && gg.right > bb.left && gg.top < bb.bottom && gg.bottom > bb.top) : null };
  });
  console.log('index w=' + w + ' ' + JSON.stringify(r));
  await page.screenshot({ path: 'shots/2026-10-17-esquema-pasos-' + w + '.png' });
}

// las dos protoboards también en estrecho
for (const p of ['protoboard.html', 'protoboard3d.html']) {
  await page.setViewportSize({ width: 900, height: 800 });
  await page.goto(BASE + p, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const r = await page.evaluate(() => {
    const b = document.querySelector('.step-box');
    const bb = b.getBoundingClientRect();
    const g = document.getElementById('themeGear');
    const gg = g ? g.getBoundingClientRect() : null;
    return { sb: { x: bb.x|0, y: bb.y|0, w: bb.width|0, h: bb.height|0 },
             gear: gg ? { x: gg.x|0, y: gg.y|0 } : null,
             overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
             navInHeader: !!document.querySelector('header nav') };
  });
  console.log(p + ' w=900 ' + JSON.stringify(r));
}
await browser.close();
console.log('capturas listas');
