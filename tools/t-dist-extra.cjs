/* Comprueba en `dist/` (3110) las tres cosas traídas del traductor:
   zoom (lupas, %, encuadrar, por zona), candado «Fijar» y PDF. */
const fs = require('fs');
const path = require('path');
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3110').replace(/\/+$/, '') + '/digital.html';
const DL = path.join(process.env.TEMP || '.', 'bw-dist-dl');

(async () => {
  fs.rmSync(DL, { recursive: true, force: true });
  fs.mkdirSync(DL, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.click('#tabSch');
  await page.waitForTimeout(400);

  const lvl = () => page.textContent('#zoomLevel');
  console.log('zoom inicial   ', (await lvl()).trim());
  await page.click('#zoomIn');
  const a = (await lvl()).trim();
  await page.click('#zoomOut');
  await page.click('#zoomOut');
  const b = (await lvl()).trim();
  await page.click('#zoomFit');
  const c = (await lvl()).trim();
  console.log('zoom           ', `+10% → ${a} · −20% → ${b} · encuadrar → ${c}`);

  /* zoom por zona: arrastrar un recuadro sobre el plano */
  await page.click('#zoomArea');
  const on = await page.evaluate(() => document.getElementById('zoomArea').classList.contains('on'));
  const box = await page.locator('#svgSch').boundingBox();
  await page.mouse.move(box.x + 220, box.y + 160);
  await page.mouse.down();
  await page.mouse.move(box.x + 420, box.y + 330, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  const off = await page.evaluate(() => !document.getElementById('zoomArea').classList.contains('on'));
  console.log('zona           ', `botón=${on} → ${(await lvl()).trim()} · se apaga=${off}`);

  /* candado: la tabla no debe cambiar con el candado puesto */
  await page.click('#tabTable');
  await page.waitForTimeout(300);
  const cell = page.locator('#dtBody tr').first().locator('.dt-y').first();
  const before = await cell.textContent();
  await page.click('#btnLock');
  await page.waitForTimeout(200);
  await cell.click();
  await page.waitForTimeout(200);
  const locked = await cell.textContent();
  await page.click('#btnLock');
  await page.waitForTimeout(200);
  await cell.click();
  await page.waitForTimeout(250);
  const unlocked = await cell.textContent();
  console.log('candado        ', `antes=${before.trim()} con candado=${locked.trim()} tras quitar=${unlocked.trim()}`);

  /* PDF: los dos botones deben descargar un %PDF */
  await page.click('#tabSch');
  await page.waitForTimeout(300);
  for (const [id, tab, name] of [['btnSchPdf', '#tabSch', 'esquematico'], ['btnBoardPdf', '#tab2d', 'montaje']]) {
    await page.click(tab);
    await page.waitForTimeout(400);
    const btn = page.locator('#' + id);
    if (!(await btn.count())) { console.log('pdf            ', id, 'NO EXISTE'); continue; }
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }).catch(() => null),
      btn.click(),
    ]);
    if (!dl) { console.log('pdf            ', id, 'sin descarga'); continue; }
    const p = path.join(DL, dl.suggestedFilename());
    await dl.saveAs(p);
    const head = fs.readFileSync(p).subarray(0, 5).toString('latin1');
    console.log('pdf            ', `${dl.suggestedFilename()} ${fs.statSync(p).size} B ${head === '%PDF-' ? 'válido' : 'MAL'}`);
  }

  console.log('consola        ', errs.length ? errs.slice(0, 3).join(' | ') : '0 errores');
  await browser.close();
})();
