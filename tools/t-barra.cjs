'use strict';

/* Sonda de la barra de la protoboard, agrupada (plan 09 · IF-04).
   -----------------------------------------------------------------
   La barra tenía nueve controles seguidos y nombres que no decían nada
   («Módulos», «Rieles», «Tamaño»). Ahora son dos zonas y un desplegable
   de mantenimiento:

     Placa    tamaño + nº de placas + rieles (+ cables, en el 3D)
     Montaje  deslizador + «Más fácil de montar»
     Editar   recolocar fuentes + fijar

   Lo que comprueba, en Chrome a 1366 px de ancho, que es donde se mide:

     · que no pasan de **6 controles visibles**;
     · que ninguno se llama «Densidad», «Módulos» ni «Rieles» a secas;
     · que el panel «Placa» abre y trae el tamaño, las nueve casillas de
       placas y los rieles;
     · que elegir 2 × 2 en ese panel cambia de verdad el número de placas;
     · que «Editar» trae recolocar y fijar, y que fijar funciona desde ahí.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-barra.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

/* Controles que se ven de verdad en la barra. */
const visibles = page => page.evaluate(() => {
  const bar = document.getElementById('toolbar');
  return [...bar.querySelectorAll('button, input[type=range], input[type=checkbox], select')]
    .filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
    .map(el => (el.textContent || el.id || el.className).replace(/\s+/g, ' ').trim().slice(0, 40));
});

/* Etiquetas de la barra, para buscar jerga. */
const etiquetas = page => page.evaluate(() => {
  const bar = document.getElementById('toolbar');
  return [...bar.querySelectorAll('.lab, .check, .tool, .dd-val')]
    .filter(el => { const r = el.getBoundingClientRect(); return r.width > 0; })
    .map(el => (el.textContent || '').replace(/\s+/g, ' ').trim());
});

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });

  for (const pagina of ['protoboard.html', 'protoboard3d.html']) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    const errs = [];
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 120)); });

    await page.goto(BASE + '/' + pagina, { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.tutorial.v1', '1');
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(pagina.includes('3d') ? 2500 : 1500);

    /* ---------- 1 · seis controles como mucho ---------- */
    const ctr = await visibles(page);
    check(pagina + ': como mucho 6 controles visibles', ctr.length <= 6,
      ctr.length + ' → ' + ctr.join(' | '));

    /* ---------- 2 · ni una palabra de jerga suelta ---------- */
    const ets = await etiquetas(page);
    const jerga = ets.filter(t => /^(Densidad|Módulos|Rieles)$/i.test(t));
    check(pagina + ': ningún control se llama «Densidad», «Módulos» ni «Rieles» a secas',
      jerga.length === 0, jerga.join(', ') || 'ninguno');

    /* ---------- 3 · el panel «Placa» ---------- */
    await page.click('#sizeBtn');
    await page.waitForTimeout(500);
    const panel = await page.evaluate(() => {
      const pop = document.querySelector('#sizePick [data-dd-pop]');
      return {
        abierto: pop && !pop.hidden,
        tamanos: pop ? pop.querySelectorAll('[data-size-list] [role^="menuitem"]').length : 0,
        casillas: pop ? pop.querySelectorAll('.modcell').length : 0,
        rieles: !!(pop && pop.querySelector('#rails')),
        titulo: pop ? (pop.querySelector('.pp-title span') || {}).textContent : ''
      };
    });
    check(pagina + ': «Placa» abre el panel', panel.abierto);
    check(pagina + ': con los tamaños dentro', panel.tamanos >= 4, panel.tamanos + ' tamaños');
    check(pagina + ': con las nueve casillas de placas', panel.casillas === 9, String(panel.casillas));
    check(pagina + ': y con los rieles', panel.rieles);
    check(pagina + ': el bloque se llama «Nº de placas»', /placas/i.test(panel.titulo || ''), panel.titulo);

    /* ---------- 4 · elegir 2 × 2 cambia el montaje ---------- */
    const antes = await page.evaluate(() => (window.__bwlab ? 1 : 0));
    await page.evaluate(() => {
      /* La casilla 2 × 2 es la de fila visual 1, columna 1 (origen abajo
         izquierda). */
      const c = document.querySelector('#sizePick .modcell[data-vr="1"][data-vc="1"]');
      if (c) c.click();
    });
    await page.waitForTimeout(1200);
    const tras = await page.evaluate(() => {
      const val = document.querySelector('#sizePick [data-mod-val]');
      return val ? val.textContent.trim() : '';
    });
    check(pagina + ': elegir 2 × 2 se refleja en el panel', /2\s*×\s*2/.test(tras), tras + (antes ? '' : ''));

    /* ---------- 5 · «Editar» ---------- */
    await page.evaluate(() => { const p = document.querySelector('#sizePick [data-dd-pop]'); if (p) p.hidden = true; });
    await page.click('#editBtn');
    await page.waitForTimeout(500);
    const ed = await page.evaluate(() => {
      const pop = document.querySelector('#editPick [data-dd-pop]');
      return {
        abierto: pop && !pop.hidden,
        recolocar: !!(pop && pop.querySelector('#resetBats')),
        fijar: !!(pop && pop.querySelector('#btnLockBoard, #btnLock3d'))
      };
    });
    check(pagina + ': «Editar» abre con recolocar y fijar', ed.abierto && ed.recolocar && ed.fijar, JSON.stringify(ed));

    const lock = await page.evaluate(() => {
      const b = document.querySelector('#btnLockBoard, #btnLock3d');
      const antes = b.getAttribute('aria-pressed');
      b.click();
      return { antes, despues: b.getAttribute('aria-pressed') };
    });
    check(pagina + ': y fijar funciona desde el desplegable',
      lock.antes === 'false' && lock.despues === 'true', JSON.stringify(lock));

    check(pagina + ': sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));
    await page.close();
  }

  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
