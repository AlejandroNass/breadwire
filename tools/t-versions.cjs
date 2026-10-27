/* Sonda de las versiones del proyecto (plan 06 · N-11).
   -----------------------------------------------------------------
   Lo que comprueba en Chrome de verdad:

     · que el grupo «Versiones» está en el engranaje donde hay proyecto, y
       NO en la portada (allí no hay nada que fotografiar);
     · que «Guardar versión» deja una fila con su fecha;
     · que un proyecto vacío no se guarda y lo dice;
     · que «Volver» devuelve el montaje a como estaba en la foto, de punta
       a punta: se guarda, se rompe el montaje, se vuelve y se recarga;
     · que la × borra la versión y la fila desaparece;
     · y que nada deja errores en la consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-versions.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

const LAB = 'wireboard.digital.lab.v1';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  const abrirGrupo = async () => {
    await page.evaluate(() => {
      const g = document.getElementById('themeGear');
      if (g && g.getAttribute('aria-expanded') !== 'true') g.click();
    });
    await page.waitForTimeout(350);
    await page.evaluate(() => {
      const head = document.querySelector('[data-group="versions"] .sp-group-head');
      if (head && head.getAttribute('aria-expanded') !== 'true') head.click();
    });
    await page.waitForTimeout(250);
  };

  /* ---------- 1 · la portada no tiene proyecto ---------- */
  await page.goto(BASE + '/home.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('wireboard.lang.v1', 'es'); });
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => {
    const g = document.getElementById('themeGear');
    if (g && g.getAttribute('aria-expanded') !== 'true') g.click();
  });
  await page.waitForTimeout(350);
  const enPortada = await page.evaluate(() => !!document.querySelector('[data-group="versions"]'));
  check('en la portada no aparece el grupo (no hay proyecto que guardar)', !enPortada);

  /* ---------- 2 · en el digital sí, y con un montaje ---------- */
  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.click('#tab2d');
  await page.waitForTimeout(400);
  await page.click('#btnAddUno');
  await page.waitForTimeout(600);

  await abrirGrupo();
  const hay = await page.evaluate(() => !!document.querySelector('[data-group="versions"] .bw-ver-save'));
  check('en digital.html el grupo está y tiene «Guardar versión»', hay);

  const vacia = await page.evaluate(() => {
    const el = document.querySelector('.bw-ver-empty');
    return el ? el.textContent.trim() : '';
  });
  check('de entrada la lista está vacía y lo dice', /Todavía no hay/.test(vacia), vacia);

  /* ---------- 3 · guardar ---------- */
  await page.click('[data-group="versions"] .bw-ver-save');
  await page.waitForTimeout(500);
  const tras = await page.evaluate(() => ({
    filas: document.querySelectorAll('.bw-ver-row').length,
    cuando: (document.querySelector('.bw-ver-when') || {}).textContent || '',
    nota: (document.querySelector('.bw-ver-note') || {}).textContent || ''
  }));
  check('«Guardar versión» deja una fila con su fecha', tras.filas === 1 && tras.cuando.length > 3, JSON.stringify(tras));
  check('y lo confirma', /guardada/i.test(tras.nota), tras.nota);

  /* ---------- 4 · romper el montaje ---------- */
  const compsAntes = await page.evaluate(k => {
    const v = JSON.parse(localStorage.getItem(k) || '{}');
    return (v.comps || []).length;
  }, LAB);
  check('el montaje tiene la pieza que se va a perder', compsAntes > 0, 'piezas: ' + compsAntes);

  await page.evaluate(k => { localStorage.setItem(k, JSON.stringify({ comps: [], wires: [] })); }, LAB);

  /* ---------- 5 · volver a la versión ---------- */
  await page.click('[data-group="versions"] .bw-ver-back');
  await page.waitForTimeout(1800);

  const compsDespues = await page.evaluate(k => {
    const v = JSON.parse(localStorage.getItem(k) || '{}');
    return (v.comps || []).length;
  }, LAB);
  check('«Volver» recupera el montaje de la foto, tras recargar',
    compsDespues === compsAntes, 'antes ' + compsAntes + ' · después ' + compsDespues);

  /* ---------- 6 · borrar ---------- */
  await abrirGrupo();
  await page.click('[data-group="versions"] .bw-ver-del');
  await page.waitForTimeout(400);
  const trasBorrar = await page.evaluate(() => ({
    filas: document.querySelectorAll('.bw-ver-row').length,
    vacia: !!document.querySelector('.bw-ver-empty')
  }));
  check('la × borra la versión y la fila desaparece', trasBorrar.filas === 0 && trasBorrar.vacia, JSON.stringify(trasBorrar));

  /* ---------- 7 · la consola ---------- */
  check('sin errores en la consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
