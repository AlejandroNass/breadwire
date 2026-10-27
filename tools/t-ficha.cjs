/* Sonda de la ficha de la pieza (plan 06 · N-08).
   -----------------------------------------------------------------
   Lo que comprueba en Chrome, sobre el ejemplo «LED con resistencia»:

     · al elegir una pieza, el panel enseña su ficha (nombre, límites y
       nota de la hoja de datos);
     · con la corriente normal no hay ningún aviso;
     · si se baja la resistencia hasta que el LED se pasa de corriente,
       sale el aviso, y es un error cuando pasa del máximo absoluto.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-ficha.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

/* Pulsa una pieza del esquemático por su referencia. Las piezas son
   `g.comp[data-id]` dentro de `#svgSch`. */
const elegir = (page, ref) => page.evaluate(r => {
  const g = [...document.querySelectorAll('#svgSch g.comp')]
    .find(n => (n.textContent || '').includes(r));
  if (!g) return null;
  const box = g.getBoundingClientRect();
  const o = { bubbles: true, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, button: 0, pointerId: 1 };
  g.dispatchEvent(new PointerEvent('pointerdown', o));
  g.dispatchEvent(new MouseEvent('click', o));
  return g.getAttribute('data-id');
}, ref);

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto(BASE + '/simulador.html?ejemplo=led', { waitUntil: 'networkidle' });
  await page.evaluate(() => { localStorage.setItem('wireboard.lang.v1', 'es'); localStorage.setItem('wireboard.tutorial.v1', '1'); });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);

  /* ---------- 1 · la ficha aparece ---------- */
  const piezas = await page.evaluate(() =>
    [...document.querySelectorAll('#svgSch g.comp')].map(n => (n.textContent || '').trim().slice(0, 6)));
  check('el ejemplo trae piezas', piezas.length >= 2, JSON.stringify(piezas));

  const elegido = await elegir(page, 'D1');
  await page.waitForTimeout(700);

  const panel = await page.evaluate(() => ({
    ficha: !!document.querySelector('.elem-sheet'),
    nombre: (document.querySelector('.elem-sheet b') || {}).textContent || '',
    lim: (document.querySelector('.elem-sheet-lim') || {}).textContent || '',
    nota: (document.querySelector('.elem-sheet p') || {}).textContent || '',
    avisos: [...document.querySelectorAll('.elem-warn p')].map(p => p.textContent.trim())
  }));
  check('al elegir el LED sale su ficha', panel.ficha && elegido, 'pieza ' + elegido);
  check('con el nombre de la hoja de datos', /LED/i.test(panel.nombre), panel.nombre);
  check('y sus límites', panel.lim.length > 2, panel.lim);
  check('y la nota de para qué sirve', panel.nota.length > 10, panel.nota.slice(0, 50));

  /* ---------- 2 · con corriente normal no avisa ---------- */
  check('con el circuito del ejemplo no hay avisos', panel.avisos.length === 0, JSON.stringify(panel.avisos));

  /* ---------- 3 · si se pasa, avisa ---------- */
  /* Se elige la resistencia y se le pone un valor muy bajo: se pasa de
     potencia, y el LED de corriente. */
  await elegir(page, 'R1');
  await page.waitForTimeout(600);
  const bajado = await page.evaluate(() => {
    const f = document.querySelector('#panelElem [data-field="value"]');
    if (!f) return false;
    f.value = '10';
    f.dispatchEvent(new Event('change', { bubbles: true }));
    f.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  });
  await page.waitForTimeout(900);

  const tras = await page.evaluate(() => ({
    avisos: [...document.querySelectorAll('.elem-warn p')].map(p => ({
      txt: p.textContent.trim(),
      error: p.className.includes('error')
    }))
  }));
  check('al bajar la resistencia aparece el aviso',
    bajado && tras.avisos.length > 0, JSON.stringify(tras.avisos));
  check('y es un error, no un simple aviso',
    tras.avisos.some(a => a.error), JSON.stringify(tras.avisos.map(a => a.error)));

  /* ---------- 4 · la consola ---------- */
  check('sin errores en la consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
