/* Sonda de la edición en 2D: se comprueba que se puede hacer todo lo que
   se hacía en el 097 sobre la placa — añadir, mover, cablear, desconectar,
   conmutar y borrar — sin tocar la tabla. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://localhost:3000').replace(/\/+$/, '');

const B = BASE + '/digital.html';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto(B, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#tab2d');
  await page.waitForTimeout(400);

  const lab = () => page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1') || 'null');
    if (!st) return null;
    return {
      comps: st.comps.length,
      chips: st.comps.filter(c => c.kind === 'chip').map(c => ({ id: c.id, type: c.type, col: c.col })),
      wires: st.wires.length
    };
  });

  /* El montaje automático no se guarda (no es del usuario), así que lo
     inicial se cuenta en el dibujo; en cuanto se toca algo, el guardado
     se activa y ya se puede leer el modelo. */
  const dibujo = await page.evaluate(() => ({
    chips: document.querySelectorAll('#svgBoard2d [data-chip]').length,
    wires: document.querySelectorAll('#svgBoard2d [data-wire]').length
  }));
  console.log('1 · montaje inicial dibujado:', dibujo.chips, 'integrados ·', dibujo.wires, 'cables');

  /* --- añadir --- */
  await page.selectOption('#chipSel', '74181');
  await page.click('#btnAddChip');
  await page.waitForTimeout(400);
  const tras = await lab();
  const u = tras.chips.find(c => c.type === '74181');
  console.log('2 · añadir 74181:', !!u, '· columna', u && u.col, '· total', tras.chips.length);

  /* --- mover (arrastrar) --- */
  const id = u.id;
  const box = await page.locator(`#svgBoard2d [data-chip="${id}"], #svgBoard2d .d2-chip[data-id="${id}"]`).first().boundingBox().catch(() => null);
  let movido = 'sin caja';
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    const d = await lab();
    movido = (d.chips.find(c => c.id === id) || {}).col;
  }
  console.log('3 · mover el integrado → columna', movido, '(antes', u.col + ')');

  /* --- cablear dos patas --- */
  const pins = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#svgBoard2d [data-pin]').forEach(el => {
      const c = el.closest('[data-chip]');
      if (c) out.push({ chip: c.getAttribute('data-chip'), pin: el.getAttribute('data-pin') });
    });
    return out;
  });
  console.log('4 · patas pulsables en el dibujo:', pins.length);
  const w0 = (await lab()).wires;
  if (pins.length >= 2) {
    const a = pins.find(p => p.pin === '3');
    const b = pins.find(p => p.pin !== '3' && p.chip !== (a && a.chip));
    if (a && b) {
      await page.click(`#svgBoard2d [data-pin="${a.pin}"]`, { force: true }).catch(() => {});
      await page.click(`#svgBoard2d [data-pin="${b.pin}"]`, { force: true }).catch(() => {});
      await page.waitForTimeout(400);
    }
  }
  console.log('5 · cablear →', w0, '→', (await lab()).wires, 'cables');

  /* --- conmutar un interruptor (la palanca, no el terminal) --- */
  const lever = page.locator('#svgBoard2d .d2-lever').first();
  if (await lever.count()) {
    const before = await page.evaluate(() => {
      const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1'));
      return st.comps.filter(c => c.kind === 'switch').map(c => !!c.closed);
    });
    await lever.click({ force: true });
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => {
      const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1'));
      return st.comps.filter(c => c.kind === 'switch').map(c => !!c.closed);
    });
    console.log('6 · conmutar interruptor:', JSON.stringify(before), '→', JSON.stringify(after));
  } else {
    console.log('6 · conmutar interruptor: no hay palanca en el dibujo');
  }

  /* --- seleccionar un cable y borrarlo --- */
  /* Un cable es una línea fina: pulsar el centro de su caja no sirve,
     hay que lanzar el clic sobre el propio trazo. */
  const wBefore = (await lab()).wires;
  /* La vista escucha `pointerdown`, no `click`. */
  const disparado = await page.evaluate(() => {
    const el = document.querySelector('#svgBoard2d .d2-wirehit');
    if (!el) return null;
    const id = el.getAttribute('data-wire');
    el.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 1
    }));
    return id;
  });
  await page.waitForTimeout(300);
  /* El cable elegido se pinta en naranja: se comprueba por el color. */
  const selMarcado = await page.evaluate(() =>
    Array.from(document.querySelectorAll('#svgBoard2d .d2-wires path'))
      .filter(p => (p.getAttribute('stroke') || '').toLowerCase() === '#f4a261').length);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(350);
  console.log('7 · seleccionar cable', disparado, '· marcados:', selMarcado,
    '· borrar:', wBefore, '→', (await lab()).wires);

  /* --- borrar el integrado añadido --- */
  await page.click('#tab2d');
  await page.waitForTimeout(200);
  const chipEl = page.locator(`#svgBoard2d [data-chip="${id}"]`).first();
  if (await chipEl.count()) {
    await chipEl.click({ force: true });
    await page.waitForTimeout(250);
    await page.keyboard.press('Delete');
    await page.waitForTimeout(350);
  }
  const fin = await lab();
  console.log('8 · borrar el integrado →', fin.chips.length, 'integrados (había', tras.chips.length + ')');

  console.log('errores:', errs.length ? errs : 0);
  await browser.close();
})();
