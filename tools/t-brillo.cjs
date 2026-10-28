'use strict';

/* Sonda del brillo y los avisos visuales (plan 09 · IF-08).
   -----------------------------------------------------------------
   El plan daba por hecho que el halo del LED era fijo y que había que
   hacerlo proporcional a la corriente. **Ya lo era** (`glow = i / 0,02`
   en `js/sim/solver.js`), así que lo primero que hace esta sonda es
   comprobarlo en vez de darlo por bueno: sube la resistencia y mide el
   halo. Si algún día deja de depender de la corriente, aquí se ve.

   Después comprueba lo que sí faltaba: la pieza que se pasa de su hoja de
   datos se pinta en rojo y echa humo, en el esquemático y en el 2D, y no
   al revés (con el ejemplo de serie no se marca nada).

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-brillo.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

/* El halo del LED en el esquemático: radio y opacidad. */
const halo = page => page.evaluate(() => {
  const el = document.querySelector('#svgSch .led-light');
  if (!el) return null;
  return { r: Number(el.getAttribute('r')), op: Number(el.getAttribute('opacity')) };
});

/* Pone la resistencia a un valor y devuelve lo que mide el simulador. */
async function ponerR(page, valor) {
  await page.evaluate(() => {
    /* La referencia va en su propio <text>: buscar por el texto del grupo
       no sirve, empieza por un salto de línea. */
    const g = [...document.querySelectorAll('#svgSch g.comp')].find(n => {
      const r = n.querySelector('text.ref');
      return r && /^R/.test(r.textContent || '');
    });
    if (!g) return;
    const b = g.getBoundingClientRect();
    const o = { bubbles: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2, button: 0, pointerId: 1 };
    g.dispatchEvent(new PointerEvent('pointerdown', o));
    g.dispatchEvent(new MouseEvent('click', o));
  });
  await page.waitForTimeout(400);
  await page.evaluate(v => {
    const f = document.querySelector('#panelElem [data-field="value"]');
    if (!f) return;
    f.value = String(v);
    f.dispatchEvent(new Event('change', { bubbles: true }));
    f.dispatchEvent(new Event('input', { bubbles: true }));
  }, valor);
  await page.waitForTimeout(700);
}

/* Lo que está marcado como pasado de límite. */
const marcado = page => page.evaluate(() => ({
  schErr: [...document.querySelectorAll('#svgSch g.comp.over-error')].map(g => g.getAttribute('data-id')),
  schWarn: [...document.querySelectorAll('#svgSch g.comp.over-warn')].map(g => g.getAttribute('data-id')),
  anillos: document.querySelectorAll('#svgSch .over-ring').length,
  humo: document.querySelectorAll('#svgSch .sim-smoke .puff').length,
  v2dErr: [...document.querySelectorAll('#svg2d .item2d.over-error')].length
}));

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 120)); });

  await page.goto(BASE + '/simulador.html?ejemplo=led', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  /* ---------- 1 · el ejemplo de serie no marca nada ---------- */
  const limpio = await marcado(page);
  check('con el ejemplo de serie no hay ninguna pieza marcada',
    limpio.schErr.length === 0 && limpio.schWarn.length === 0, JSON.stringify(limpio));

  /* ---------- 2 · el halo depende de la corriente ---------- */
  /* El ejemplo del LED trae **1 kΩ** con una fuente de 9 V: 7,4 mA. */
  const h1k = await halo(page);
  check('el LED del ejemplo brilla', !!h1k && h1k.r > 14, JSON.stringify(h1k));

  await ponerR(page, 4700);
  const h47 = await halo(page);
  check('con 4,7 kΩ el halo se apaga', !!h47 && h1k && h47.r < h1k.r - 1.5,
    '1 kΩ → r=' + (h1k && h1k.r) + ' · 4,7 kΩ → r=' + (h47 && h47.r));

  await ponerR(page, 100);
  const h100 = await halo(page);
  check('y con 100 Ω brilla más que de serie', !!h100 && h100.r > h1k.r,
    '100 Ω → r=' + (h100 && h100.r));

  /* ---------- 3 · con 10 Ω la resistencia se pasa: rojo y humo ---------- */
  await ponerR(page, 10);
  const roto = await marcado(page);
  check('la resistencia se marca en rojo', roto.schErr.length > 0, JSON.stringify(roto.schErr));
  check('con su anillo', roto.anillos > 0, String(roto.anillos));
  /* Tres bocanadas por pieza marcada. */
  check('y echa humo', roto.humo >= 3 && roto.humo % 3 === 0, String(roto.humo) + ' bocanadas');
  check('el LED también se pasa de corriente', roto.schErr.length >= 2, JSON.stringify(roto.schErr));

  /* El humo se ve: al menos una bocanada con opacidad > 0 en algún momento. */
  const humoVisible = await page.evaluate(async () => {
    for (let i = 0; i < 30; i++) {
      const puffs = [...document.querySelectorAll('#svgSch .sim-smoke .puff')];
      if (puffs.some(p => Number(getComputedStyle(p).opacity) > 0.05)) return true;
      await new Promise(r => setTimeout(r, 100));
    }
    return false;
  });
  check('y el humo se ve de verdad (no es un elemento vacío)', humoVisible);

  /* ---------- 4 · el 2D dice lo mismo ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(700);
  const en2d = await marcado(page);
  check('el 2D marca la misma pieza', en2d.v2dErr > 0, String(en2d.v2dErr));

  /* ---------- 5 · volver atrás lo desmarca ---------- */
  await page.click('#tabSch');
  await page.waitForTimeout(500);
  await ponerR(page, 1000);
  const vuelta = await marcado(page);
  check('al volver a 1 kΩ se desmarca todo',
    vuelta.schErr.length === 0 && vuelta.schWarn.length === 0 && vuelta.humo === 0,
    JSON.stringify(vuelta));

  /* ---------- 6 · «Corriente» se recuerda ---------- */
  const flow = await page.evaluate(() => {
    const b = document.getElementById('btnFlow');
    if (!b) return null;
    const antes = b.getAttribute('aria-pressed');
    b.click();
    return { antes, despues: b.getAttribute('aria-pressed'), guardado: localStorage.getItem('wireboard.flow2d.v1') };
  });
  /* En el almacén va '1'/'0'; en el botón, 'true'/'false'. */
  const esperado = flow && flow.despues === 'true' ? '1' : '0';
  check('«Corriente» guarda su estado al cambiarlo',
    flow && flow.despues !== flow.antes && flow.guardado === esperado,
    JSON.stringify(flow));

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1400);
  const tras = await page.evaluate(() => {
    const b = document.getElementById('btnFlow');
    return b ? b.getAttribute('aria-pressed') : null;
  });
  check('y lo recuerda al volver', tras === (flow && flow.despues), tras + ' (era ' + (flow && flow.despues) + ')');

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-brillo.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
