/* Sonda de la vista 3D del entorno digital: comprueba que la escena se
   construye, que no hay errores de consola y que la selección (integrado
   y cable) viaja entre el 2D y el 3D, que es lo que hace que las dos
   vistas sean el mismo montaje y no dos dibujos distintos.

   Las señales que se miran son del DOM del panel y no del idioma: el
   panel del integrado es el único que trae `.sd-pins`. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://localhost:3310').replace(/\/+$/, '');

const B = BASE + '/digital.html';
/* Las capturas van a `shots/`, que las sondas rehacen: la raíz del repo
   sólo lleva páginas, código y documentos (plan 05 · U-09). */
const path = require('node:path');
const fs = require('node:fs');
const OUT = path.join(__dirname, '..', 'shots', 'bw-3d');

const estado = page => page.evaluate(() => {
  const li = document.querySelector('#side li.sel');
  return {
    chip: li ? li.getAttribute('data-chip') : null,
    patas: document.querySelectorAll('#side .sd-pins li').length,
    secciones: document.querySelectorAll('#side .sd-sec').length
  };
});

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('requestfailed', r => {
    const u = r.url();
    if (/three|jsdelivr/.test(u)) errs.push('requestfailed: ' + u);
  });

  await page.goto(B, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);

  /* --- 1 · la escena se construye --- */
  await page.click('#tab3d');
  await page.waitForTimeout(2600);
  const canvas = await page.evaluate(() => {
    const c = document.getElementById('threeD');
    return { w: c.clientWidth, h: c.clientHeight, gl: !!(c.getContext('webgl2') || c.getContext('webgl')) };
  });
  const base = await estado(page);
  console.log('1 · lienzo 3D:', canvas.w + '×' + canvas.h, '· webgl:', canvas.gl,
    '· panel:', base.secciones, 'secciones');
  await page.screenshot({ path: OUT + '-a-3d.png' });

  /* --- 2 · pulsar dentro del lienzo ---
     La rejilla tiene que ser fina: un DIP-14 mide 100 unidades de placa
     y la placa entera 1013, así que en pantalla ocupa menos del 10 % del
     ancho y una rejilla gruesa lo pasa de largo. */
  const box = await page.locator('#threeD').boundingBox();
  const chipsPillados = new Set();
  let patas = 0;
  let cables = 0;
  const COLS = 20, ROWS = 14;
  for (let gy = 1; gy <= ROWS; gy++) {
    for (let gx = 1; gx <= COLS; gx++) {
      await page.mouse.click(box.x + (box.width * gx) / (COLS + 1), box.y + (box.height * gy) / (ROWS + 1));
      await page.waitForTimeout(45);
      const s = await estado(page);
      if (s.chip) chipsPillados.add(s.chip);
      if (s.patas) patas++;
      if (s.secciones > base.secciones) cables++;
    }
  }
  console.log('2 ·', COLS * ROWS, 'clics en el lienzo → integrados distintos seleccionados:',
    chipsPillados.size, '· clics con pinout en el panel:', patas, '· cables:', cables);
  console.log('   ids:', Array.from(chipsPillados).join(', ') || '—');
  await page.screenshot({ path: OUT + '-b-clic.png' });

  /* --- 3 · la selección viaja del 2D al 3D --- */
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.click('#tab2d');
  await page.waitForTimeout(600);
  const chipId = await page.evaluate(() => {
    const el = document.querySelector('#svgBoard2d [data-chip]');
    if (!el) return null;
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1 }));
    return el.getAttribute('data-chip');
  });
  await page.waitForTimeout(400);
  const s2d = await estado(page);
  await page.click('#tab3d');
  await page.waitForTimeout(1800);
  const s3d = await estado(page);
  console.log('3 · integrado', chipId, '· en 2D:', s2d.chip, s2d.patas, 'patas',
    '· al pasar al 3D:', s3d.chip, s3d.patas, 'patas');
  await page.screenshot({ path: OUT + '-c-sel.png' });

  /* --- 4 · el cable seleccionado también viaja --- */
  await page.click('#tab2d');
  await page.waitForTimeout(400);
  const wireId = await page.evaluate(() => {
    const el = document.querySelector('#svgBoard2d .d2-wirehit');
    if (!el) return null;
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1 }));
    return el.getAttribute('data-wire');
  });
  await page.waitForTimeout(300);
  const w2d = await page.evaluate(() => ({
    secciones: document.querySelectorAll('#side .sd-sec').length,
    ultimo: (document.querySelector('#side .sd-sec:last-child') || {}).textContent || '',
    naranja: Array.from(document.querySelectorAll('#svgBoard2d .d2-wires path'))
      .filter(p => (p.getAttribute('stroke') || '').toLowerCase() === '#f4a261').length
  }));
  await page.click('#tab3d');
  await page.waitForTimeout(1800);
  const w3d = await page.evaluate(() => ({
    secciones: document.querySelectorAll('#side .sd-sec').length,
    ultimo: (document.querySelector('#side .sd-sec:last-child') || {}).textContent || ''
  }));
  console.log('4 · cable', wireId, '· trazo naranja en 2D:', w2d.naranja,
    '· secciones', s2d.secciones, '→', w2d.secciones, '/', w3d.secciones);
  console.log('   panel 2D:', JSON.stringify(w2d.ultimo.trim().slice(0, 60)));
  console.log('   panel 3D:', JSON.stringify(w3d.ultimo.trim().slice(0, 60)));
  await page.screenshot({ path: OUT + '-d-wire.png' });

  /* --- 5 · el montaje sigue entero --- */
  await page.click('#tab2d');
  await page.waitForTimeout(500);
  const dibujo = await page.evaluate(() => ({
    chips: document.querySelectorAll('#svgBoard2d [data-chip]').length,
    wires: document.querySelectorAll('#svgBoard2d .d2-wirehit').length
  }));
  console.log('5 · el 2D sigue con', dibujo.chips, 'integrados y', dibujo.wires, 'cables');

  console.log('errores:', errs.length ? errs : 0);
  await browser.close();
})().catch(e => { console.error('FALLO:', e.message); process.exit(1); });
