'use strict';

/* Sonda de la guía en PDF (plan 06 · N-06).
   -----------------------------------------------------------------
   La guía paso a paso se veía en pantalla, pero con las manos en la
   protoboard no sirve. Ahora hay un botón **PDF** en la barra de la guía
   que guarda **una página por paso**, en A4 horizontal, con la captura del
   3D de ese paso y su texto.

   Lo que comprueba:

     · que el botón existe y que sin guía abierta avisa en vez de fallar;
     · que con la guía abierta descarga un PDF de verdad (cabecera `%PDF`);
     · que tiene **tantas páginas como pasos**;
     · que cada página lleva imagen (el archivo pesa lo que pesa una captura,
       no lo que pesa una página en blanco);
     · que al terminar la guía se queda en el paso donde estaba;
     · y que no hay errores en la consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-guia-pdf.cjs
   ================================================================ */
const fs = require('node:fs');
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

/* Monta el ejemplo del LED y abre el 3D. */
async function montar(page) {
  await page.goto(BASE + '/index.html?ejemplo=led&ir=3d', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  await page.goto(BASE + '/protoboard3d.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 120)); });

  await page.goto(BASE + '/protoboard3d.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  await montar(page);

  /* ---------- 1 · el botón está donde tiene que estar ---------- */
  const boton = await page.evaluate(() => {
    const b = document.getElementById('guidePrint');
    if (!b) return { hay: false };
    const barra = b.closest('#guideBar, .guide-bar, [id*="guide"]');
    return { hay: true, txt: b.textContent.trim(), oculto: !!(barra && barra.hidden) };
  });
  check('la guía tiene su botón PDF', boton.hay, boton.txt || '');

  /* Sin guía abierta: avisa y no descarga nada. */
  const aviso = await page.evaluate(() => {
    const t = document.getElementById('toast');
    document.getElementById('guidePrint').click();
    return t ? { txt: t.textContent.trim(), visible: !t.hidden } : null;
  });
  check('sin guía abierta avisa en vez de fallar',
    aviso && aviso.visible && /gu[ií]a/i.test(aviso.txt), aviso && aviso.txt);

  /* ---------- 2 · con la guía abierta, PDF de verdad ---------- */
  await page.click('#btnGuide');
  await page.waitForTimeout(1200);
  const pasos = await page.evaluate(() => {
    const l = document.getElementById('guideStepLbl').textContent || '';
    const m = /de\s+(\d+)/.exec(l);
    return m ? Number(m[1]) : 0;
  });
  check('la guía tiene pasos', pasos > 1, pasos + ' pasos');

  /* Se avanza un paso para comprobar que el PDF no mueve al usuario. */
  await page.click('#guideNext');
  await page.waitForTimeout(500);
  const antes = await page.evaluate(() => document.getElementById('guideStepLbl').textContent);

  const espera = page.waitForEvent('download', { timeout: 60000 }).catch(() => null);
  await page.click('#guidePrint');
  const dl = await espera;
  check('el botón descarga un archivo', !!dl, dl ? dl.suggestedFilename() : 'sin descarga');

  if (dl) {
    const ruta = await dl.path();
    const buf = fs.readFileSync(ruta);
    const txt = buf.toString('latin1');
    check('se llama guia-montaje.pdf', /guia-montaje\.pdf$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    check('y es un PDF', txt.slice(0, 5) === '%PDF-', txt.slice(0, 8));
    const paginas = (txt.match(/\/Type\s*\/Page[^s]/g) || []).length;
    check('con una página por paso', paginas === pasos, paginas + ' páginas, ' + pasos + ' pasos');
    /* Una página en blanco pesa unos cientos de bytes; con captura, decenas
       de miles. */
    const porPagina = buf.length / Math.max(1, paginas);
    check('y cada página lleva su captura', porPagina > 15000,
      Math.round(buf.length / 1024) + ' KB · ' + Math.round(porPagina / 1024) + ' KB/página');
  }

  const despues = await page.evaluate(() => document.getElementById('guideStepLbl').textContent);
  check('la guía se queda donde estaba', antes === despues, antes + ' → ' + despues);

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-guia-pdf.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
