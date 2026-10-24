/* Comprobación en Chrome del editor de esquemático del entorno digital:
   selección múltiple (recuadro, Mayús, Ctrl+A), arrastre de grupo,
   quiebro de cables y cambio de entradas de una compuerta ya colocada. */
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
      localStorage.removeItem('wireboard.digital.v1');
    } catch (_) {}
  });
  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.click('#tabSch');
  await page.waitForTimeout(300);
  /* Un circuito con compuertas y cables: el de la tabla por defecto. */
  await page.click('#btnGen2');
  await page.waitForTimeout(600);

  const counts = () => page.evaluate(() => ({
    comps: document.querySelectorAll('#svgSch [data-comp]:not(.dg-pin)').length,
    wires: document.querySelectorAll('#svgSch [data-wire]').length,
    sel: document.querySelectorAll('#svgSch .dg-selbox').length,
    bends: document.querySelectorAll('#svgSch .dg-bend').length,
  }));
  let c = await counts();
  console.log('circuito       ', `${c.comps} piezas · ${c.wires} cables`);

  /* 1 · Ctrl+A */
  await page.keyboard.press('Control+a');
  await page.waitForTimeout(250);
  const all = await counts();
  console.log('Ctrl+A         ', `${all.sel} marcadas de ${all.comps}`);
  const panel = await page.textContent('#side');
  console.log('panel          ', /parts selected|piezas marcadas/.test(panel) ? 'avisa de la selección múltiple' : 'NO avisa → ' + panel.replace(/\s+/g, ' ').slice(0, 120));

  /* 2 · Escape y recuadro de selección */
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const cleared = await counts();
  const box = await page.locator('#svgSch').boundingBox();
  await page.mouse.move(box.x + 8, box.y + 8);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 8, box.y + box.height - 8, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  const marq = await counts();
  console.log('Escape         ', `marcadas ${cleared.sel}`);
  console.log('recuadro       ', `marcadas ${marq.sel} (esperado ${all.comps})`);

  /* 3 · Arrastre de grupo: se mueven todas, no sólo la pulsada */
  const cajas = () => page.evaluate(() =>
    [...document.querySelectorAll('#svgSch [data-comp]:not(.dg-pin)')].map(el => {
      const b = el.getBoundingClientRect();
      return Math.round(b.x) + ',' + Math.round(b.y);
    }));
  const antes = await cajas();
  const first = await page.locator('#svgSch [data-comp]:not(.dg-pin)').first().boundingBox();
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width / 2 + 40, first.y + first.height / 2 + 30, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const despues = await cajas();
  const movidas = antes.filter((v, i) => v !== despues[i]).length;
  console.log('arrastre grupo ', `${movidas} de ${antes.length} se movieron`);

  /* 4 · Quiebro de un cable: la bolita arrastra el codo */
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  await page.keyboard.press('Control+a');
  await page.waitForTimeout(300);
  const bend = page.locator('#svgSch .dg-bend').first();
  const hayBend = await bend.count();
  let dAntes = '', dDespues = '';
  if (hayBend) {
    const wid = await bend.getAttribute('data-bend');
    const path = page.locator(`#svgSch [data-wire="${wid}"]`);
    dAntes = await path.getAttribute('d');
    const bb = await bend.boundingBox();
    await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await page.mouse.down();
    await page.mouse.move(bb.x + bb.width / 2 + 45, bb.y + bb.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    dDespues = await path.getAttribute('d');
  }
  console.log('quiebro        ', hayBend ? (dAntes !== dDespues ? 'el codo se movió' : 'NO cambió el trazado') : 'sin bolita');

  /* 5 · Cambiar las entradas de una compuerta colocada */
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  const gate = page.locator('#svgSch g.dg-gate').first();
  await gate.click({ force: true });
  await page.waitForTimeout(250);
  const selIns = page.locator('[data-gate-ins]');
  const haySel = await selIns.count();
  let pinesAntes = 0, pinesDespues = 0;
  if (haySel) {
    const gid = await selIns.getAttribute('data-gate-ins');
    pinesAntes = await page.evaluate(id =>
      document.querySelectorAll(`#svgSch .dg-pin[data-comp="${id}"]`).length, gid);
    await selIns.selectOption('3');
    await page.waitForTimeout(400);
    pinesDespues = await page.evaluate(id =>
      document.querySelectorAll(`#svgSch .dg-pin[data-comp="${id}"]`).length, gid);
  }
  console.log('entradas       ', haySel ? `${pinesAntes} → ${pinesDespues} patas` : 'sin selector (la pieza no es compuerta)');

  /* 6 · Deshacer devuelve el estado anterior */
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  const trasUndo = await counts();
  console.log('deshacer       ', `${trasUndo.comps} piezas · ${trasUndo.wires} cables`);
  console.log('consola        ', errs.length ? errs.slice(0, 3).join(' | ') : '0 errores');
  await browser.close();
})();
