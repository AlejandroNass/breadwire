const { chromium } = require('./_pw.cjs');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('http://127.0.0.1:3000/digital.html', { waitUntil: 'load' });
  await p.waitForTimeout(1500);
  console.log(JSON.stringify(errs, null, 1));
  console.log('menu:', await p.evaluate(() => !!window.__bwmenu));
  await b.close();
})();
