const { createRequire } = require('module');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const req = createRequire('file:///C:/Users/Alejandro/.workbuddy-ai/binaries/node/workspace/');
const { chromium } = req('playwright');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  // traductor: paso 2
  await p.goto(BASE + '/protoboard.html', { waitUntil: 'load' });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: 'shots/2026-10-19/traductor-2d.png' });
  // digital: pestaña 2D
  await p.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await p.click('#tab2d');
  await p.waitForTimeout(1200);
  await p.screenshot({ path: 'shots/2026-10-19/digital-2d.png' });
  await b.close();
  console.log('listo');
})();
