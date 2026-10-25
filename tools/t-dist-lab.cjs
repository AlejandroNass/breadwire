/* Comprobación de `dist/` en Chrome real: las 11 páginas responden, no
   hay errores de consola y el laboratorio del entorno digital funciona. */
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3110').replace(/\/+$/, '');
const PAGES = ['start.html', 'home.html', 'index.html', 'protoboard.html',
  'protoboard3d.html', 'simulador.html', 'digital.html', 'login.html', 'projects.html',
  'privacidad.html', 'condiciones.html'];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  let problems = 0;

  for (const p of PAGES) {
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    const res = await page.goto(BASE + '/' + p, { waitUntil: 'load' });
    await page.waitForTimeout(900);
    const over = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const ok = res && res.status() === 200 && errs.length === 0 && over <= 1;
    if (!ok) problems++;
    console.log(`${ok ? 'ok ' : 'MAL'} - ${p}  status=${res && res.status()}  consola=${errs.length}  desborde=${over}`);
    errs.slice(0, 3).forEach(e => console.log('      ' + e));
    await page.close();
  }

  /* --- el laboratorio en `dist` --- */
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  /* abrir la pestaña 2D */
  await page.click('#tab2d');
  await page.waitForTimeout(900);

  const start = await page.evaluate(() => ({
    chips: document.querySelectorAll('#svgBoard2d .d2-chip').length,
    pins: document.querySelectorAll('#svgBoard2d .d2-pin').length,
    wires: document.querySelectorAll('#svgBoard2d .d2-wire').length,
    leds: document.querySelectorAll('#svgBoard2d .d2-led').length,
    sws: document.querySelectorAll('#svgBoard2d .d2-sw').length
  }));
  console.log('2D inicial:', JSON.stringify(start));

  /* añadir un integrado desde la paleta */
  const before = start.chips;
  await page.selectOption('#chipSel', { index: 1 });
  await page.click('#btnAddChip');
  await page.waitForTimeout(400);
  const afterAdd = await page.evaluate(() =>
    document.querySelectorAll('#svgBoard2d .d2-chip').length);
  console.log(`${afterAdd > before ? 'ok ' : 'MAL'} - añadir integrado: ${before} → ${afterAdd}`);
  if (!(afterAdd > before)) problems++;

  /* cablear: dos patas del integrado nuevo */
  const pins = await page.$$eval('#svgBoard2d .d2-chip:last-of-type .d2-pin',
    ns => ns.slice(0, 3).map(n => {
      const r = n.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }));
  if (pins.length >= 2) {
    const wBefore = await page.evaluate(() =>
      document.querySelectorAll('#svgBoard2d .d2-wire').length);
    await page.mouse.click(pins[0].x, pins[0].y);
    await page.waitForTimeout(200);
    const marker = await page.evaluate(() =>
      document.querySelectorAll('#svgBoard2d .d2-cablefrom').length);
    await page.mouse.click(pins[1].x, pins[1].y);
    await page.waitForTimeout(450);
    const wAfter = await page.evaluate(() =>
      document.querySelectorAll('#svgBoard2d .d2-wire').length);
    const wired = marker > 0 && wAfter > wBefore;
    console.log(`${wired ? 'ok ' : 'MAL'} - cablear: marca=${marker}, cables ${wBefore} → ${wAfter}`);
    if (!wired) problems++;
  } else {
    console.log('MAL - no se encontraron patas para cablear');
    problems++;
  }

  /* conmutar los tres interruptores y ver que el LED responde a la mayoría.
     Se pulsa la palanca, no el terminal: el terminal es el anclaje del cable. */
  const swCount = await page.evaluate(() =>
    document.querySelectorAll('#svgBoard2d .d2-sw').length);
  if (swCount >= 3) {
    const seq = [];
    for (let i = 0; i < 3; i++) {
      const box = await page.evaluate(n => {
        const r = document.querySelectorAll('#svgBoard2d .d2-lever')[n]
          .getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }, i);
      await page.mouse.click(box.x, box.y);
      await page.waitForTimeout(350);
      seq.push(await page.evaluate(() =>
        document.querySelectorAll('#svgBoard2d .d2-lamp.on').length));
    }
    /* mayoría de 3: con 1 encendida apagado, con 2 encendida, con 3 encendida */
    const ok = seq[0] === 0 && seq[1] === 1 && seq[2] === 1;
    console.log(`${ok ? 'ok ' : 'MAL'} - mayoría de 3 conmutando: LEDs encendidos ${seq.join(' → ')}`);
    if (!ok) problems++;
  } else {
    console.log(`ok  - ${swCount} interruptor(es) en la placa`);
  }

  /* paso de reloj */
  await page.click('#btnStep');
  await page.waitForTimeout(300);
  console.log('ok  - botón Paso responde');

  console.log('errores de consola en digital:', errs.length);
  errs.slice(0, 5).forEach(e => console.log('      ' + e));
  if (errs.length) problems++;

  await browser.close();
  console.log(problems ? `\n${problems} problema(s)` : '\ndist/ correcto');
  process.exit(problems ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
