/* Sonda de las plantillas de proyecto (plan 03 · R6).

   Abre la portada, pulsa «Plantillas», comprueba que el selector trae las
   cuatro con su nivel y su tiempo, filtra por nivel, y abre una: tiene que
   dejar el proyecto cargado en Digitales (tabla con las filas que toca).

   Usa `BW_URL` (por defecto el 3000). */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 940 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await page.addInitScript(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });

  await page.goto(BASE + '/home.html', { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  check('la portada ofrece «Plantillas»', await page.locator('#btnTemplates').count() === 1);

  /* El menú lateral nace cerrado: se abre con «Empezar», igual que lo abre
     una persona. Pulsar el botón sin abrirlo no se puede (no es visible). */
  await page.click('#btnPlay');
  await page.waitForTimeout(500);

  /* Los iconos de las puertas del menú, todos del mismo tamaño. El de
     «Plantillas» salió un día de 332 px porque su clase no tenía CSS, y
     ninguna comprobación del DOM lo vio: aquí se mide lo que se pinta. */
  const icos = await page.evaluate(() =>
    [...document.querySelectorAll('.lnd-nav .lnd-ico svg')].map(s => {
      const r = s.getBoundingClientRect();
      const item = s.closest('.lnd-item');
      return { item: item && (item.id || item.className), w: Math.round(r.width), h: Math.round(r.height) };
    }));
  check('el menú tiene los iconos de sus cuatro puertas', icos.length >= 4, icos);
  check('ningún icono del menú pasa de 24 px', icos.every(i => i.w > 0 && i.w <= 24 && i.h <= 24), icos);
  const tplBox = await page.evaluate(() => {
    const b = document.getElementById('btnTemplates').getBoundingClientRect();
    const m = document.querySelector('.lnd-item-main').getBoundingClientRect();
    return { h: Math.round(b.height), hMain: Math.round(m.height), w: Math.round(b.width), wMain: Math.round(m.width) };
  });
  check('«Plantillas» tiene la forma de las otras puertas',
    Math.abs(tplBox.h - tplBox.hMain) <= 8 && Math.abs(tplBox.w - tplBox.wMain) <= 2, tplBox);

  await page.click('#btnTemplates');
  await page.waitForTimeout(600);

  const cards = await page.evaluate(() => {
    const dlg = document.getElementById('tplDlg');
    return {
      abierto: !!(dlg && dlg.open),
      n: document.querySelectorAll('.tpl-card').length,
      titulos: [...document.querySelectorAll('.tpl-title')].map(h => h.textContent.trim()),
      niveles: [...document.querySelectorAll('.tpl-lv')].map(s => s.textContent.trim()),
      minutos: [...document.querySelectorAll('.tpl-min')].map(s => s.textContent.trim())
    };
  });
  check('el selector se abre', cards.abierto, cards);
  check('con las cuatro plantillas', cards.n === 4, cards);
  check('cada una con su nivel', cards.niveles.length === 4 && cards.niveles.every(Boolean), cards.niveles);
  check('y su tiempo estimado', cards.minutos.length === 4 && cards.minutos.every(m => /\d/.test(m)), cards.minutos);

  /* Filtro por nivel: sólo queda la avanzada. */
  await page.click('#tplFilter [data-level="advanced"]');
  await page.waitForTimeout(300);
  const filtrado = await page.evaluate(() => ({
    n: document.querySelectorAll('.tpl-card').length,
    titulo: (document.querySelector('.tpl-title') || {}).textContent || ''
  }));
  check('el filtro por nivel deja sólo esa', filtrado.n === 1 && /BCD/i.test(filtrado.titulo), filtrado);

  await page.click('#tplFilter [data-level="all"]');
  await page.waitForTimeout(300);

  /* Abrir «Semisumador»: navega a Digitales con la tabla cargada. */
  const abierto = await page.evaluate(async () => {
    const cards = [...document.querySelectorAll('.tpl-card')];
    const card = cards.find(c => /Semisumador/i.test(c.textContent));
    if (!card) return false;
    card.querySelector('.tpl-open').click();
    return true;
  });
  check('se puede pulsar «Abrir» en una plantilla', abierto === true);

  await page.waitForURL(/digital\.html/, { timeout: 8000 }).catch(() => null);
  await page.waitForTimeout(1600);

  const cargado = await page.evaluate(() => {
    const raw = localStorage.getItem('wireboard.digital.table.v1');
    const t = raw ? JSON.parse(raw) : null;
    return {
      url: location.pathname,
      nVars: t && t.nVars,
      nOuts: t && t.nOuts,
      filas: t && t.cells ? t.cells.length : 0,
      primera: t && t.cells ? t.cells[0] : null,
      ultima: t && t.cells ? t.cells[t.cells.length - 1] : null
    };
  });
  check('abre la plantilla en Digitales', /digital\.html$/.test(cargado.url), cargado);
  check('con la tabla del semisumador (2 variables, 2 salidas)',
    cargado.nVars === 2 && cargado.nOuts === 2 && cargado.filas === 4, cargado);
  check('y las filas son las del semisumador',
    JSON.stringify(cargado.primera) === '[0,0]' && JSON.stringify(cargado.ultima) === '[0,1]', cargado);

  check('0 errores de consola', errs.length === 0, errs.slice(0, 3));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
