/* ¿Sobrevive el montaje a recargar la página? El trabajo del usuario es lo
   único que no se puede perder: se monta un 7408 con su interruptor y su
   cable, se recarga y se comprueba que sigue ahí, con la misma columna. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
    } catch (_) { /* sin almacenamiento */ }
  });
  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);

  /* Montaje propio, en una hoja en blanco. */
  await page.click('#tabSch');
  await page.waitForTimeout(300);
  await page.click('#btnNewSheet');
  await page.waitForTimeout(600);
  await page.click('#tab2d');
  await page.waitForTimeout(300);
  await page.selectOption('#chipSel', '7408');
  await page.click('#btnAddChip');
  await page.waitForTimeout(300);
  await page.click('#btnAddSw');
  await page.waitForTimeout(400);

  const ids = await page.evaluate(() => {
    const chip = document.querySelector('#svgBoard2d .d2-chip');
    const sw = document.querySelector('#svgBoard2d .d2-sw');
    return { u: chip && chip.getAttribute('data-chip'), sw: sw && sw.getAttribute('data-comp') };
  });
  const click = async sel => { const l = page.locator(sel).first(); if (await l.count()) { await l.click({ force: true }); await page.waitForTimeout(160); } };
  await click(`#svgBoard2d .d2-pin[data-chip="${ids.sw}"][data-pin="1"]`);
  await click(`#svgBoard2d .d2-pin[data-chip="${ids.u}"][data-pin="1"]`);
  await page.waitForTimeout(500);

  const antes = await page.evaluate(() => ({
    chips: [...document.querySelectorAll('#svgBoard2d .d2-chip')].map(el => ({
      id: el.getAttribute('data-chip'),
      x: Math.round(el.getBoundingClientRect().x)
    })),
    sws: document.querySelectorAll('#svgBoard2d .d2-sw').length,
    wires: document.querySelectorAll('#svgBoard2d .d2-wire').length
  }));

  /* Recargar: lo que se guarda en el navegador tiene que volver. */
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.click('#tab2d');
  await page.waitForTimeout(500);

  const despues = await page.evaluate(() => ({
    chips: [...document.querySelectorAll('#svgBoard2d .d2-chip')].map(el => ({
      id: el.getAttribute('data-chip'),
      x: Math.round(el.getBoundingClientRect().x)
    })),
    sws: document.querySelectorAll('#svgBoard2d .d2-sw').length,
    wires: document.querySelectorAll('#svgBoard2d .d2-wire').length
  }));

  const mismoChip = JSON.stringify(antes.chips) === JSON.stringify(despues.chips);
  console.log('antes   ', `${antes.chips.length} integrado (${JSON.stringify(antes.chips)}) · ${antes.sws} interruptores · ${antes.wires} cables`);
  console.log('después ', `${despues.chips.length} integrado (${JSON.stringify(despues.chips)}) · ${despues.sws} interruptores · ${despues.wires} cables`);
  console.log('veredicto', mismoChip && antes.wires === despues.wires ? 'se conserva igual' : 'CAMBIA al recargar');
  console.log('consola ', errs.length ? errs.slice(0, 3).join(' | ') : '0 errores');
  await browser.close();
})();
