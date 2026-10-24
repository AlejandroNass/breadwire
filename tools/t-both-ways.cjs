/* Los dos caminos, en Chrome y de punta a punta:
     A · tabla de una AND → esquemático → placa 2D con el 7408 bien puesto
     B · placa 3D → esquemático y tabla (el mismo constructor que el 2D)
   Es la comprobación que pidió el usuario: que ninguna de las dos direcciones
   se quede a medias. */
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
    } catch (_) { /* sin almacenamiento */ }
  });
  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);

  /* ---------- A · tabla → esquemático → 2D ---------- */
  await page.click('#tabTable');
  await page.waitForTimeout(300);
  await page.selectOption('#varSel', '2');
  await page.waitForTimeout(300);
  await page.selectOption('#outSel', '1');
  await page.waitForTimeout(400);
  /* Todo 0 y luego sólo la fila A=1, B=1: eso es una AND. */
  await page.click('#btnAll0');
  await page.waitForTimeout(300);
  await page.click('#dtBody .dt-y[data-row="3"][data-out="0"]');
  await page.waitForTimeout(300);
  const antes = await page.evaluate(() => [...document.querySelectorAll('#dtBody .dt-y')]
    .map(b => b.textContent.trim()));
  await page.click('#btnGen');
  await page.waitForTimeout(900);

  await page.click('#tabSch');
  await page.waitForTimeout(500);
  const plano = await page.evaluate(() => ({
    gates: document.querySelectorAll('#svgSch g.dg-gate').length,
    chips: document.querySelectorAll('#svgSch g.dg-chip').length,
    wires: document.querySelectorAll('#svgSch [data-wire]').length,
    ios: document.querySelectorAll('#svgSch g.dg-io').length
  }));

  await page.click('#tab2d');
  await page.waitForTimeout(700);
  const placa = await page.evaluate(() => ({
    chips: [...document.querySelectorAll('#svgBoard2d .d2-chip')].map(el => {
      const n = el.querySelector('.d2-chipname');
      return n ? n.textContent.trim() : '?';
    }),
    pins: document.querySelectorAll('#svgBoard2d .d2-pin').length,
    wires: document.querySelectorAll('#svgBoard2d .d2-wire').length,
    switches: document.querySelectorAll('#svgBoard2d .d2-sw').length,
    leds: document.querySelectorAll('#svgBoard2d .d2-led').length
  }));
  /* La prueba de fuego: encender los dos interruptores del montaje y ver si el
     LED se enciende. Si el 7408 estuviera mal cableado, no se encendería. */
  const led = async () => page.evaluate(() => {
    const t = document.querySelector('#svgBoard2d .d2-ledtxt');
    return t ? t.textContent.trim() : '?';
  });
  const levers = page.locator('#svgBoard2d .d2-sw .d2-lever');
  const nLevers = await levers.count();
  for (let i = 0; i < nLevers; i++) { await levers.nth(i).click({ force: true }); await page.waitForTimeout(250); }
  await page.waitForTimeout(400);
  const led11 = await led();
  if (nLevers) { await levers.nth(0).click({ force: true }); await page.waitForTimeout(500); }
  const led01 = await led();
  if (nLevers) { await levers.nth(0).click({ force: true }); await page.waitForTimeout(300); }

  /* La tabla se vuelve a leer después de generar: tiene que seguir siendo la AND. */
  await page.click('#tabTable');
  await page.waitForTimeout(400);
  const despues = await page.evaluate(() => [...document.querySelectorAll('#dtBody .dt-y')]
    .map(b => b.textContent.trim()));

  /* ---------- B · 3D como constructor ---------- */
  await page.click('#tabSch');
  await page.waitForTimeout(300);
  await page.click('#btnNewSheet');
  await page.waitForTimeout(600);
  await page.click('#tab3d');
  await page.waitForTimeout(900);

  const boton3d = await page.locator('#btnLabDrives3').count();
  if (boton3d) { await page.click('#btnLabDrives3'); await page.waitForTimeout(400); }
  const pressed = boton3d ? await page.getAttribute('#btnLabDrives3', 'aria-pressed') : 'no hay botón';
  const pressed2d = await page.getAttribute('#btnLabDrives', 'aria-pressed').catch(() => '?');

  await page.selectOption('#chipSel3', '7408');
  await page.click('#btnAddChip3');
  await page.waitForTimeout(600);
  await page.click('#btnAddSw3');
  await page.click('#btnAddSw3');
  await page.click('#btnAddLed3');
  await page.waitForTimeout(700);

  /* El canvas 3D tiene que estar vivo (no en blanco). */
  const tresD = await page.evaluate(() => {
    const cv = document.querySelector('#threeD');
    if (!cv) return { hay: false };
    return { hay: true, w: cv.width, h: cv.height };
  });

  await page.click('#tabSch');
  await page.waitForTimeout(600);
  const plano3d = await page.evaluate(() => ({
    chips: document.querySelectorAll('#svgSch g.dg-chip').length,
    ios: document.querySelectorAll('#svgSch g.dg-io').length,
    wires: document.querySelectorAll('#svgSch [data-wire]').length
  }));

  console.log('A · tabla AND    ', JSON.stringify(antes), '→ generar');
  console.log('A · esquemático  ', `${plano.gates} compuertas · ${plano.ios} entradas/salidas · ${plano.wires} cables · ${plano.chips} integrados`);
  console.log('A · placa 2D     ', `${JSON.stringify(placa.chips)} · ${placa.switches} interruptores · ${placa.leds} LEDs · ${placa.wires} cables`);
  console.log('A · LED         ', `A=B=1 → ${led11} · A=0,B=1 → ${led01}  (esperado 1 y 0)`);
  console.log('A · tabla después', JSON.stringify(despues));
  console.log('B · botón 3D     ', boton3d ? `encendido=${pressed} · 2D también=${pressed2d}` : 'NO EXISTE');
  console.log('B · canvas 3D    ', JSON.stringify(tresD));
  console.log('B · esquemático  ', `${plano3d.chips} integrados · ${plano3d.ios} entradas/salidas · ${plano3d.wires} cables`);
  console.log('consola          ', errs.length ? errs.slice(0, 3).join(' | ') : '0 errores');
  await browser.close();
})();
