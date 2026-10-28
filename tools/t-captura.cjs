'use strict';

/* Sonda de «Capturar imagen» del 3D (plan 09 · IF-06).
   -----------------------------------------------------------------
   Un PNG del montaje para pegar en un trabajo. Sale sólo la escena: el
   canvas no tiene ni fondo de página ni barras dentro, así que la imagen
   se abre limpia en cualquier visor.

   Funciona gracias a `preserveDrawingBuffer` (el mismo que necesitaba la
   guía en PDF): sin él, `toBlob` devuelve una imagen vacía o falla.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-captura.cjs
   ================================================================ */
const fs = require('node:fs');
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 120)); });

  await page.goto(BASE + '/index.html?ejemplo=led&ir=3d', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  await page.goto(BASE + '/protoboard3d.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  /* ---------- 1 · el botón está en «Editar», no suelto en la barra ---------- */
  await page.click('#editBtn');
  await page.waitForTimeout(400);
  const sitio = await page.evaluate(() => {
    const b = document.getElementById('shot3d');
    if (!b) return { hay: false };
    return { hay: true, enEditar: !!b.closest('#editPick'), txt: b.textContent.trim() };
  });
  check('el 3D tiene «Capturar imagen»', sitio.hay, sitio.txt || '');
  check('y vive en el desplegable «Editar»', sitio.enEditar);

  /* ---------- 2 · descarga un PNG con la escena ---------- */
  const espera = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
  await page.click('#shot3d');
  const dl = await espera;
  check('el botón descarga un archivo', !!dl, dl ? dl.suggestedFilename() : 'sin descarga');

  if (dl) {
    const buf = fs.readFileSync(await dl.path());
    check('se llama montaje-3d.png', /montaje-3d\.png$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    check('y es un PNG', buf.slice(1, 4).toString() === 'PNG', buf.slice(0, 8).toString('hex'));
    /* Un PNG en blanco de este tamaño pesa unos pocos KB; con la escena,
       cientos. */
    check('con la escena dentro, no en blanco', buf.length > 60 * 1024,
      Math.round(buf.length / 1024) + ' KB');
  }

  /* ---------- 3 · el aviso dice que se guardó ---------- */
  const aviso = await page.evaluate(() => {
    const t = document.getElementById('toast');
    return t && !t.hidden ? t.textContent.trim() : '';
  });
  check('avisa de que se guardó', /guardada|montaje-3d/i.test(aviso), aviso);

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-captura.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
