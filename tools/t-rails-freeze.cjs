/* ¿Se cuelga la placa de verdad al quitar los rieles con el medidor de fase?
   Se reproduce el mismo camino que `tests/modules.test.js`: cargar el ejemplo
   en el editor, abrir la placa con esa memoria y desmarcar «Rieles». */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));

  /* El tutorial tapa los clics: se marca como visto antes de cargar. */
  await page.addInitScript(() => {
    try { localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() })); } catch (_) {}
  });
  await page.goto(BASE + '/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  /* El ejemplo vive en el menú Archivo: hay que desplegarlo. */
  await page.click('#fileMenu [data-dd-btn]');
  await page.waitForTimeout(250);
  const has = await page.locator('#miPhaseMeter').count();
  console.log('botón del ejemplo ', has ? 'presente' : 'NO EXISTE');
  if (has) { await page.click('#miPhaseMeter'); await page.waitForTimeout(900); }
  const comps = await page.evaluate(() => {
    const n = JSON.parse(localStorage.getItem('wireboard.netlist.v1') || '{}');
    return (n.components || []).length;
  });
  console.log('componentes       ', comps);

  const board = await ctx.newPage();
  const errs2 = [];
  board.on('console', m => { if (m.type() === 'error') errs2.push(m.text()); });
  board.on('pageerror', e => errs2.push('pageerror: ' + e.message));
  await board.goto(BASE + '/protoboard.html', { waitUntil: 'load' });
  await board.waitForTimeout(1500);
  const place = () => board.evaluate(() => (window.__bwState ? 1 : 0));
  const before = await board.evaluate(() => document.querySelectorAll('#svg .comp').length);
  console.log('piezas en la placa', before);

  const t0 = Date.now();
  let frozen = false;
  try {
    await board.evaluate(() => { document.getElementById('rails').checked = false;
      document.getElementById('rails').dispatchEvent(new Event('change', { bubbles: true })); }, { timeout: 8000 });
  } catch (e) { frozen = true; }
  console.log('quitar rieles     ', frozen ? 'CONGELADO (>8 s)' : 'respondió en ' + (Date.now() - t0) + ' ms');

  if (!frozen) {
    await board.waitForTimeout(700);
    const after = await board.evaluate(() => document.querySelectorAll('#svg .comp').length);
    const alive = await board.evaluate(() => 1 + 1);
    console.log('tras el cambio    ', `piezas ${before} → ${after}, sigue viva (${alive === 2})`);
  }
  console.log('consola           ', errs.concat(errs2).length ? errs.concat(errs2).slice(0, 3).join(' | ') : '0 errores');
  await browser.close();
})();
