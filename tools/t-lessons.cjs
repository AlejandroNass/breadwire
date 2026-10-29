/* Sonda de las lecciones guiadas (plan 06 · N-13).
   -----------------------------------------------------------------
   El recorrido completo en Chrome:

     · la portada enseña la tarjeta de la lección con su progreso;
     · «Empezar» lleva al primer entorno con `?leccion=…&paso=1`;
     · la barra de abajo dice «Paso 1 de 3» y el texto del paso;
     · «Siguiente» va al entorno siguiente con `paso=2`;
     · al volver a la portada, la tarjeta ya sabe que vas por el paso 2;
     · y nada deja errores en la consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-lessons.cjs
*/
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  /* Esta sonda encadena varias páginas en el mismo contexto, así que de vez en
     cuando Chrome avisa de una transición de vista abortada (PLAN 1.8). No es
     un fallo de la app: se descarta por su nombre exacto con el mismo filtro
     que las demás sondas (`probe-noise.cjs`). Cualquier otra excepción, también
     dentro de una transición, sigue contando. */
  const errs = [];
  page.on('pageerror', e => { if (!esRuidoDeNavegacion(e.message)) errs.push('pageerror: ' + e.message); });
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const txt = m.text();
    if (!esRuidoDeNavegacion(txt)) errs.push('console: ' + txt);
  });

  /* Que el filtro sea el de verdad y no se trague errores: el aviso de la
     transición se descarta, una excepción cualquiera no. */
  check('el filtro de ruido descarta la transición abortada, y no un error real',
    esRuidoDeNavegacion('InvalidStateError: Transition was aborted because of invalid state. ViewTransition opt-in disabled') &&
    !esRuidoDeNavegacion('TypeError: no se puede leer una propiedad de undefined'));

  await page.goto(BASE + '/home.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  /* ---------- 1 · la tarjeta ---------- */
  const card = await page.evaluate(() => {
    const el = document.querySelector('#lessonsList');
    if (!el) return null;
    const c = el.querySelector('.bw-les-card');
    if (!c) return null;
    return {
      titulo: (c.querySelector('.bw-les-title') || {}).textContent || '',
      meta: (c.querySelector('.bw-les-meta') || {}).textContent || '',
      prog: (c.querySelector('.bw-les-prog') || {}).textContent || '',
      boton: (c.querySelector('.bw-les-go') || {}).textContent || '',
      href: (c.querySelector('.bw-les-go') || {}).getAttribute ? c.querySelector('.bw-les-go').getAttribute('href') : ''
    };
  });
  check('la portada enseña la lección', !!card, card ? card.titulo : 'sin tarjeta');
  check('con su número de pasos', /3 pasos/.test(card ? card.meta : ''), card && card.meta);
  check('de entrada, «Sin empezar» y «Empezar»',
    /Sin empezar/.test(card ? card.prog : '') && /Empezar/.test(card ? card.boton : ''),
    card ? card.prog + ' · ' + card.boton : '');
  check('y el enlace lleva la lección y el paso',
    !!card && /leccion=ley-de-ohm/.test(card.href) && /paso=1/.test(card.href), card && card.href);

  /* ---------- 2 · empezar ---------- */
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle' }), page.click('#lessonsList .bw-les-go')]);
  await page.waitForTimeout(1000);
  const paso1 = await page.evaluate(() => {
    const bar = document.querySelector('.bw-les-bar');
    return {
      url: location.pathname.split('/').pop() + location.search,
      hay: !!bar,
      cuenta: bar ? (bar.querySelector('.bw-les-count') || {}).textContent : '',
      texto: bar ? (bar.querySelector('.bw-les-text') || {}).textContent : '',
      siguiente: bar ? (bar.querySelector('.bw-les-acts .accent') || {}).textContent : ''
    };
  });
  check('«Empezar» abre el primer entorno', /circuitos\.html/.test(paso1.url), paso1.url);
  check('con la barra del paso 1 de 3', paso1.hay && /Paso 1 de 3/.test(paso1.cuenta), paso1.cuenta);
  check('y el texto de lo que hay que mirar', (paso1.texto || '').length > 30, (paso1.texto || '').slice(0, 40));
  check('con su botón de «Siguiente»', /Siguiente/.test(paso1.siguiente), paso1.siguiente);

  /* ---------- 3 · siguiente ---------- */
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle' }), page.click('.bw-les-acts .accent')]);
  await page.waitForTimeout(1000);
  const paso2 = await page.evaluate(() => {
    const bar = document.querySelector('.bw-les-bar');
    return {
      url: location.pathname.split('/').pop(),
      cuenta: bar ? (bar.querySelector('.bw-les-count') || {}).textContent : '',
      anterior: bar ? (bar.querySelector('.bw-les-acts .sim-tool') || {}).textContent : ''
    };
  });
  check('«Siguiente» lleva al segundo entorno', /simulador\.html/.test(paso2.url), paso2.url);
  check('y la barra dice «Paso 2 de 3»', /Paso 2 de 3/.test(paso2.cuenta), paso2.cuenta);
  check('con «Anterior» ya activo', /Anterior/.test(paso2.anterior), paso2.anterior);

  /* ---------- 4 · el progreso se recuerda ---------- */
  await page.goto(BASE + '/home.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const vuelta = await page.evaluate(() => {
    const c = document.querySelector('#lessonsList .bw-les-card');
    return c ? {
      prog: (c.querySelector('.bw-les-prog') || {}).textContent || '',
      boton: (c.querySelector('.bw-les-go') || {}).textContent || ''
    } : null;
  });
  check('al volver, la tarjeta recuerda el paso 2',
    !!vuelta && /Paso 2 de 3/.test(vuelta.prog) && /Continuar/.test(vuelta.boton),
    vuelta ? vuelta.prog + ' · ' + vuelta.boton : 'sin tarjeta');

  /* ---------- 5 · la consola ---------- */
  check('sin errores en la consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
