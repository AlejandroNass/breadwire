/* Comprobación en Chrome del camino «la placa manda»: montar un 7408 a mano
   en el 2D, cablearlo pata a pata y ver que el esquemático y la tabla de
   verdad se rehacen solos. Es el caso que pidió el usuario: la tabla de una
   AND tiene que salir del montaje, no de un dibujo aparte. */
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

  /* Hoja en blanco: el entorno arranca con un circuito de ejemplo y aquí
     interesa una placa vacía. */
  await page.click('#tabSch');
  await page.waitForTimeout(300);
  await page.click('#btnNewSheet');
  await page.waitForTimeout(600);
  await page.click('#tab2d');
  await page.waitForTimeout(400);

  /* 1 · encender «la placa manda» */
  await page.click('#btnLabDrives');
  await page.waitForTimeout(300);
  const pressed = await page.getAttribute('#btnLabDrives', 'aria-pressed');

  /* 2 · montar el 7408, dos interruptores y un LED */
  await page.selectOption('#chipSel', '7408');
  await page.click('#btnAddChip');
  await page.waitForTimeout(300);
  await page.click('#btnAddSw');
  await page.click('#btnAddSw');
  await page.click('#btnAddLed');
  await page.waitForTimeout(400);

  const piezas = await page.evaluate(() => ({
    chips: document.querySelectorAll('#svgBoard2d .d2-chip').length,
    sws: document.querySelectorAll('#svgBoard2d .d2-sw').length
  }));

  /* 3 · cablear: SW1.1→U1.1, SW2.1→U1.2, U1.3→LED.1 */
  const pin = async sel => {
    const el = page.locator(sel).first();
    if (!await el.count()) return false;
    await el.click({ force: true });
    await page.waitForTimeout(180);
    return true;
  };
  const ids = await page.evaluate(() => {
    const chip = document.querySelector('#svgBoard2d .d2-chip');
    const sws = [...document.querySelectorAll('#svgBoard2d .d2-sw')].map(el => el.getAttribute('data-comp'));
    /* El LED no lleva data-comp en el grupo: la pata sí (`d2-partpin`). */
    const ledPin = document.querySelector('#svgBoard2d .d2-led .d2-pin');
    return { chip: chip && chip.getAttribute('data-chip'), sws, led: ledPin && ledPin.getAttribute('data-chip') };
  });
  const [u1] = [ids.chip];
  const [sw1, sw2] = ids.sws;
  const led = ids.led;
  const pares = [[sw1, 1, u1, 1], [sw2, 1, u1, 2], [u1, 3, led, 1]];
  let cables = 0;
  for (const [a, pa, b, pb] of pares) {
    if (!a || !b) continue;
    await pin(`#svgBoard2d .d2-pin[data-chip="${a}"][data-pin="${pa}"]`);
    await pin(`#svgBoard2d .d2-pin[data-chip="${b}"][data-pin="${pb}"]`);
    cables++;
  }
  await page.waitForTimeout(500);

  const cablesEnPlaca = await page.evaluate(() => document.querySelectorAll('#svgBoard2d .d2-wire').length);

  /* 4 · el esquemático tiene que tener el integrado y sus cables */
  await page.click('#tabSch');
  await page.waitForTimeout(500);
  const plano = await page.evaluate(() => ({
    chips: document.querySelectorAll('#svgSch g.dg-chip').length,
    libs: document.querySelectorAll('#svgSch g.dg-lib').length,
    wires: document.querySelectorAll('#svgSch [data-wire]').length,
    ios: document.querySelectorAll('#svgSch g.dg-io').length
  }));

  /* 5 · y la tabla de verdad tiene que ser la de una AND */
  await page.click('#tabTable');
  await page.waitForTimeout(500);
  const tabla = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#dtBody tr')];
    const cells = rows.map(tr => [...tr.querySelectorAll('td')]
      .map(td => td.textContent.trim()).filter(x => x !== ''));
    return { filas: cells.length, todas: cells };
  });

  console.log('la placa manda ', pressed === 'true' ? 'encendido' : 'NO se encendió');
  console.log('montaje        ', `${piezas.chips} integrado · ${piezas.sws} piezas · ${cablesEnPlaca} cables en el 2D`);
  console.log('cableado       ', `${cables} pares de patas pulsados`);
  console.log('plano          ', `${plano.chips} integrados · ${plano.ios} entradas/salidas · ${plano.wires} cables`);
  console.log('tabla          ', `${tabla.filas} filas · ${JSON.stringify(tabla.todas)}`);
  console.log('consola        ', errs.length ? errs.slice(0, 3).join(' | ') : '0 errores');
  await browser.close();
})();
