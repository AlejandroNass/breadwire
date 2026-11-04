/* Sonda de la exportación a Wokwi (plan 06 · N-18).
   -----------------------------------------------------------------
   Comprueba la cadena entera en Chrome: el menú Archivo abre, la opción
   «Wokwi» está en el diálogo de exportar, y al elegirla se descarga un
   archivo con el nombre y el contenido que Wokwi espera.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-wokwi.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto(BASE + '/index.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(800);

  /* ---------- 1 · el menú y el diálogo ----------
     Con el esquema vacío el exportador no abre el diálogo: avisa de que no
     hay nada que exportar. Se carga un ejemplo del propio menú Archivo. */
  await page.click('#btnFile');
  await page.waitForTimeout(300);
  await page.click('#miDivider');
  await page.waitForTimeout(1200);

  await page.click('#btnFile');
  await page.waitForTimeout(300);
  await page.click('#miExport');
  await page.waitForSelector('.bwdlg-opts button[data-kind]', { timeout: 10000 }).catch(() => null);
  const opciones = await page.evaluate(() =>
    [...document.querySelectorAll('.bwdlg-opts button[data-kind]')].map(b => b.getAttribute('data-kind')));
  check('el diálogo de exportar abre', opciones.length > 0, JSON.stringify(opciones));
  check('y ofrece la opción de Wokwi', opciones.includes('wokwi'), JSON.stringify(opciones));
  /* F1.17 · el Traductor entrega además la tabla y el montaje (D-19). */
  check('y las de tabla, montaje y esquema', ['tabla','montaje','esquema'].every(k => opciones.includes(k)), JSON.stringify(opciones));

  /* ---------- 2 · elegir Wokwi descarga un diagram.json ---------- */
  const espera = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  await page.click('.bwdlg-opts button[data-kind="wokwi"]');
  /* Segundo diálogo: «Descargar los archivos». */
  await page.waitForSelector('button[data-mode="download"]', { timeout: 15000 }).catch(() => null);
  await page.click('button[data-mode="download"]');
  const dl = await espera;

  check('elegir Wokwi descarga un archivo', !!dl, dl ? dl.suggestedFilename() : 'sin descarga');
  if (dl) {
    check('con «wokwi» en el nombre', /wokwi/i.test(dl.suggestedFilename()), dl.suggestedFilename());
    const ruta = await dl.path();
    let json = null;
    try { json = JSON.parse(require('node:fs').readFileSync(ruta, 'utf8')); } catch (_) { json = null; }
    check('y por dentro es un diagrama de Wokwi',
      !!json && json.version === 1 && json.editor === 'wokwi' && Array.isArray(json.parts),
      json ? JSON.stringify({ v: json.version, editor: json.editor, parts: json.parts.length }) : 'no es JSON');
  }

  /* ---------- 2 bis · la tabla se descarga con su nombre estable ---------- */
  await page.click('#btnFile');
  await page.waitForTimeout(300);
  await page.click('#miExport');
  await page.waitForSelector('.bwdlg-opts button[data-kind]', { timeout: 10000 }).catch(() => null);
  const esperaTabla = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  await page.click('.bwdlg-opts button[data-kind="tabla"]');
  await page.waitForSelector('button[data-mode="download"]', { timeout: 15000 }).catch(() => null);
  await page.click('button[data-mode="download"]');
  const dlTabla = await esperaTabla;
  check('la tabla se descarga', !!dlTabla, dlTabla ? dlTabla.suggestedFilename() : 'sin descarga');
  if (dlTabla) {
    check('con el nombre estable de D-19', dlTabla.suggestedFilename() === 'breadwire-traductor-tabla.csv', dlTabla.suggestedFilename());
    const rutaT = await dlTabla.path();
    let texto = '';
    try { texto = require('node:fs').readFileSync(rutaT, 'utf8'); } catch (_) { texto = ''; }
    check('y lleva dentro las dos secciones', /red;pieza;pata/.test(texto) && /tipo;cantidad;referencias/.test(texto), texto.slice(0, 60));
  }

  /* F1.17 · el PDF de la hoja tiene que llevar las CUATRO cosas de D-19:
     esquema, montaje, componentes y **conexiones**. Se descarga y se cuenta
     \/Count, que es lo que el PDF dice de sí mismo. */
  await page.click('#btnFile');
  await page.waitForTimeout(300);
  await page.click('#miExport');
  await page.waitForSelector('.bwdlg-opts button[data-kind]', { timeout: 10000 }).catch(() => null);
  const esperaPdf = page.waitForEvent('download', { timeout: 60000 }).catch(() => null);
  await page.click('.bwdlg-opts button[data-kind="pdf"]');
  await page.waitForSelector('button[data-mode="download"]', { timeout: 60000 }).catch(() => null);
  await page.click('button[data-mode="download"]');
  const dlPdf = await esperaPdf;
  check('el PDF de la hoja se descarga', !!dlPdf, dlPdf ? dlPdf.suggestedFilename() : 'sin descarga');
  if (dlPdf) {
    const rutaP = await dlPdf.path();
    let bytes = '';
    try { bytes = require('node:fs').readFileSync(rutaP, 'latin1'); } catch (_) { bytes = ''; }
    const hojas = Number((/\/Count (\d+)/.exec(bytes) || [])[1]);
    check('y lleva al menos cuatro hojas (esquema, montaje, componentes, conexiones)', hojas >= 4, hojas);
  }

  /* ---------- 3 · la consola ---------- */
  check('sin errores en la consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
