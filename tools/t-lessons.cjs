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

  /* ---------- 5 · las cinco lecciones (V6.09) ---------- */
  const cinco = await page.evaluate(() => [...document.querySelectorAll('#lessonsList .bw-les-card')].map(c => ({
    titulo: (c.querySelector('.bw-les-title') || {}).textContent || '',
    meta: (c.querySelector('.bw-les-meta') || {}).textContent || '',
    href: (c.querySelector('.bw-les-go') || {}).getAttribute ? c.querySelector('.bw-les-go').getAttribute('href') : ''
  })));
  check('la portada enseña las cinco lecciones', cinco.length === 5, cinco.map(c => c.titulo));
  /* La primera tarjeta puede estar en el paso 2 (la prueba de arriba dejó
     el progreso ahí): lo que se exige es que cada enlace lleve SU lección y
     un paso, no que todas empiecen por el 1. */
  check('cada una con sus pasos y su enlace a la lección',
    cinco.length === 5 && cinco.every(c => /\d+ pasos/.test(c.meta) && /leccion=[a-z-]+/.test(c.href) && /paso=\d+/.test(c.href)),
    cinco.map(c => c.meta + ' · ' + c.href));
  check('y no se repite ninguna', new Set(cinco.map(c => c.titulo)).size === cinco.length, cinco.map(c => c.titulo));

  /* Una que no es la primera: la del Arduino. Abre el IDE con su sketch
     cargado y la barra de la lección en el paso 1. */
  const arduino = await page.evaluate(() => {
    const c = [...document.querySelectorAll('#lessonsList .bw-les-card')]
      .find(x => /Arduino/i.test((x.querySelector('.bw-les-title') || {}).textContent || ''));
    if (!c) return false;
    c.querySelector('.bw-les-go').click();
    return true;
  });
  check('se puede empezar la lección del Arduino', arduino === true);
  await page.waitForURL(/digital\.html/, { timeout: 10000 }).catch(() => null);
  await page.waitForTimeout(1600);
  const arduinoPaso = await page.evaluate(() => {
    const bar = document.querySelector('.bw-les-bar');
    const ta = document.querySelector('#view-ide .ide-ta');
    return {
      url: location.pathname,
      cuenta: (bar && (bar.querySelector('.bw-les-count') || {}).textContent) || '',
      texto: (bar && (bar.querySelector('.bw-les-text') || {}).textContent) || '',
      sketch: ta ? ta.value.length : 0
    };
  });
  check('la lección del Arduino abre el IDE con su sketch',
    /digital\.html$/.test(arduinoPaso.url) && arduinoPaso.sketch > 20, arduinoPaso);
  check('y la barra va por el paso 1 de 3', /Paso 1 de 3/.test(arduinoPaso.cuenta) && arduinoPaso.texto.length > 20, arduinoPaso);

  /* ---------- 5b · cada paso abre SU ejemplo (V6.10) ----------
     Una lección no puede prometer lo que la app no hace: si el paso dice
     «el pulsador cambia lo que hace el sketch», el editor tiene que
     enseñar ese sketch y no otro. Se comprueba contra los ficheros —la
     lista de lecciones y los sketches—, no contra lo que la página dice
     de sí misma. Cada paso va en un contexto nuevo, que es como llega un
     alumno: sin nada guardado que se cruce. */
  const fs = require('fs');
  const path = require('path');
  const { pathToFileURL } = require('url');
  const raiz = path.join(__dirname, '..');
  const { SKETCHES } = await import(pathToFileURL(path.join(raiz, 'js/digital/arduino/examples.js')).href);
  const lecciones = JSON.parse(fs.readFileSync(path.join(raiz, 'ejemplos/lecciones/index.json'), 'utf8'));
  const pasos = lecciones.items.flatMap(l => (l.steps || []).map(s => ({ leccion: l.id, ...s })));
  const abrirPaso = async (href, leer) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    try {
      await ctx.addInitScript(() => {
        try {
          localStorage.setItem('wireboard.lang.v1', 'es');
          localStorage.setItem('wireboard.tutorial.v1', '1');
        } catch (_) { /* sin sitio: da igual, se mira la página */ }
      });
      const pg = await ctx.newPage();
      await pg.goto(BASE + '/' + href, { waitUntil: 'load' });
      await pg.waitForTimeout(1500);
      return await pg.evaluate(leer);
    } finally { await ctx.close().catch(() => {}); }
  };
  /* El digital: el editor tiene que llevar el código DEL sketch pedido. */
  const digitales = pasos.filter(p => p.env === 'digital');
  const vistos = [];
  for (const p of digitales) {
    const id = new URLSearchParams(p.href.split('?')[1] || '').get('ejemplo');
    const ex = SKETCHES.find(s => s.id === id);
    const got = await abrirPaso(p.href, () => {
      const ta = document.querySelector('#view-ide .ide-ta');
      return { primera: ta ? ta.value.split('\n')[0].trim() : '', largo: ta ? ta.value.length : 0 };
    });
    vistos.push(id);
    check(`el paso «${id}» de «${p.leccion}» abre ese sketch, no otro`,
      !!ex && got.primera === ex.code.split('\n')[0].trim(),
      `${id} · ${String(got.primera).slice(0, 46)} · ${got.largo} car.`);
  }
  check('los tres pasos del Arduino son tres sketches distintos',
    vistos.length >= 2 && new Set(vistos).size === vistos.length, vistos);
  /* Los otros dos entornos con `?ejemplo=`: el desplegable del ejemplo se
     queda en el que se pidió (el traductor ya lo cubre `t-templates`, que
     es donde se prueba el paso a 2D y 3D). */
  for (const p of pasos.filter(x => /^(circuitos|simulador)\.html/.test(x.href))) {
    const id = new URLSearchParams(p.href.split('?')[1] || '').get('ejemplo');
    const got = await abrirPaso(p.href, () => {
      const sel = document.getElementById('exampleSel');
      return { ejemplo: sel ? sel.value : '(sin desplegable)' };
    });
    check(`el paso «${id}» de «${p.leccion}» abre ese ejemplo`,
      got.ejemplo === id, `${p.env} · ${got.ejemplo}`);
  }

  /* ---------- 6 · la consola ---------- */
  check('sin errores en la consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
