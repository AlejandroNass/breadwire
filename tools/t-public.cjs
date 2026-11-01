/* Páginas públicas (V1.19, ampliada en V1.20): privacidad, condiciones y la 404,
 * sin errores y legibles.
 * ------------------------------------------------------------------
 * Las tres se ven **sin entrar**: las abre cualquiera, desde el pie de la
 * portada o desde la propia app, y en ellas breadwire se juega lo único que no
 * se puede rehacer —lo que dice que hace con tus datos— o, en la 404, la
 * primera impresión de quien se ha equivocado de dirección. Una página rota no
 * avisa: se pinta el texto y nadie mira la consola.
 *
 * Qué se mide, en **3 páginas × 3 idiomas × 2 anchos** (1280 y 375):
 *
 *  1. **Cero errores**: ni una excepción, ni un mensaje de error en consola,
 *     ni una petición que vuelva con 4xx/5xx o que ni siquiera salga. En una
 *     página que sólo carga una hoja de estilo, el error se queda ahí para
 *     siempre: no hay ninguna otra sonda que la abra de verdad.
 *  2. **Se pinta**: encabezado, cuerpo y el **mismo número de secciones y
 *     párrafos en los tres idiomas** (el japonés no puede perder una sección
 *     por el camino), y el título **cambia** de un idioma a otro: si dos
 *     lenguas pintan lo mismo, la prueba no está midiendo la traducción. Un
 *     `initTheme` que se lleve por delante el `<article>` deja una página en
 *     blanco sin decir nada.
 *  3. **Legible**: el texto no se sale a lo ancho ni se corta dentro de su
 *     caja, en ninguno de los dos anchos.
 *
 * Trampa de esta sonda: el idioma se pone en `localStorage` **antes** del
 * primer pintado (como lo hace la propia página) y se recarga; si se cambia
 * después, la página ya está pintada y la prueba no mediría nada.
 */
const fs = require('node:fs');
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const SHOT = process.env.BW_SHOT || 'shots';
const PAGINAS = ['privacidad.html', 'condiciones.html', '404.html'];
const IDIOMAS = ['es', 'en', 'ja'];
const ANCHOS = [{ w: 1280, h: 900 }, { w: 375, h: 720 }];

let ok = 0, bad = 0;
const check = (n, c, i) => { if (c) { ok++; console.log('ok  - ' + n); }
  else { bad++; console.log('FALLO - ' + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); } };

(async () => {
  fs.mkdirSync(SHOT, { recursive: true });
  const b = await chromium.launch({ channel: 'chrome' });

  /* ---------- 1 y 2 · cargar en los tres idiomas, sin un solo error ---------- */
  const fallos = [];
  const flacos = [];
  const porPagina = new Map();   // página → { lang → { secciones, parrafos, titulo } }
  for (const pg of PAGINAS) {
    if (!porPagina.has(pg)) porPagina.set(pg, {});
    for (const lang of IDIOMAS) {
      const ctx = await b.newContext({ viewport: { width: ANCHOS[0].w, height: ANCHOS[0].h } });
      const p = await ctx.newPage();
      const errs = [];
      p.on('pageerror', e => errs.push('excepción: ' + String(e)));
      p.on('console', m => { if (m.type() === 'error') errs.push('consola: ' + m.text()); });
      p.on('requestfailed', r => errs.push('petición: ' + r.url() + ' · ' + (r.failure() || {}).errorText));
      p.on('response', r => { if (r.status() >= 400) errs.push('HTTP ' + r.status() + ': ' + r.url()); });
      await p.addInitScript(l => localStorage.setItem('wireboard.lang.v1', l), lang);
      await p.goto(BASE + '/' + pg, { waitUntil: 'load' });
      await p.waitForTimeout(500);

      const r = await p.evaluate(() => {
        const doc = document.querySelector('.lgl-doc');
        const titulo = document.querySelector('.lgl-title');
        return {
          pintado: !!doc && !!titulo && (titulo.textContent || '').trim().length > 0,
          titulo: titulo ? titulo.textContent.trim() : null,
          parrafos: doc ? doc.querySelectorAll('p').length : 0,
          secciones: doc ? doc.querySelectorAll('h3').length : 0,
          letras: doc ? (doc.innerText || '').trim().length : 0
        };
      });
      console.log(pg + ' [' + lang + ']: ' + JSON.stringify(r.titulo) + ' · '
        + r.secciones + ' secciones · ' + r.parrafos + ' párrafos · ' + r.letras + ' letras'
        + (errs.length ? ' · ' + errs.length + ' error(es)' : ''));
      if (errs.length) fallos.push([pg, lang, errs.slice(0, 4)]);
      if (!r.pintado || !r.letras) flacos.push([pg, lang, r]);
      porPagina.get(pg)[lang] = r;
      await ctx.close();
    }
    /* La misma página en tres idiomas: la estructura no puede encogerse ni
       el título quedarse sin traducir. */
    const m = porPagina.get(pg);
    const forma = lang => m[lang].secciones + '/' + m[lang].parrafos;
    if (forma('en') !== forma('es') || forma('ja') !== forma('es')) {
      flacos.push([pg, 'estructura', { es: forma('es'), en: forma('en'), ja: forma('ja') }]);
    }
    if (m.es.titulo === m.en.titulo) flacos.push([pg, 'sin traducir', m.es.titulo]);
  }
  check('las tres páginas cargan sin un solo error en es, en y ja', fallos.length === 0, fallos);
  check('las tres páginas se pintan enteras y traducidas, con la misma estructura en los tres idiomas',
    flacos.length === 0, flacos);

  /* ---------- 3 · legible en los dos anchos ---------- */
  const cortados = [];
  const desbordes = [];
  for (const ancho of ANCHOS) {
    const ctx = await b.newContext({ viewport: { width: ancho.w, height: ancho.h },
      isMobile: ancho.w < 500, hasTouch: ancho.w < 500 });
    const p = await ctx.newPage();
    await p.addInitScript(() => localStorage.setItem('wireboard.lang.v1', 'es'));
    for (const pg of PAGINAS) {
      await p.goto(BASE + '/' + pg, { waitUntil: 'load' });
      await p.waitForTimeout(400);
      const r = await p.evaluate(() => {
        const de = document.documentElement, W = window.innerWidth;
        /* Se corta lo que **recorta** su propio texto: una caja con
           `overflow` que esconde parte de lo que dice. Los `inline` no
           cuentan: el navegador los parte de línea, no los recorta. */
        const recortes = [...document.querySelectorAll('.lgl-doc *')]
          .filter(e => {
            const s = getComputedStyle(e);
            if (s.display === 'none' || s.visibility === 'hidden') return false;
            if (s.overflowX === 'visible' || s.overflowY === 'visible') return false;
            if (!(e.innerText || '').trim()) return false;
            return e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1;
          })
          .map(e => ({ tag: e.tagName.toLowerCase(), cls: String(e.className).slice(0, 24),
            sc: e.scrollWidth, cl: e.clientWidth }))
          .slice(0, 4);
        const anchos = [...document.querySelectorAll('.lgl-doc *')]
          .filter(e => {
            const s = getComputedStyle(e);
            if (s.display === 'none' || s.visibility === 'hidden') return false;
            return e.getBoundingClientRect().right > W + 1;
          })
          .map(e => ({ tag: e.tagName.toLowerCase(), cls: String(e.className).slice(0, 24) }))
          .slice(0, 4);
        return { scroll: de.scrollWidth, W, recortes, anchos };
      });
      console.log(pg + ' a ' + ancho.w + ': scrollWidth ' + r.scroll + ' / ventana ' + r.W
        + (r.recortes.length ? ' · corta ' + JSON.stringify(r.recortes) : '')
        + (r.anchos.length ? ' · se sale ' + JSON.stringify(r.anchos) : ''));
      if (r.recortes.length) cortados.push([pg, ancho.w, r.recortes]);
      if (r.scroll > r.W + 1 || r.anchos.length) desbordes.push([pg, ancho.w, r.scroll, r.anchos]);
      await p.screenshot({ path: SHOT + '/t-public-' + pg.replace('.html', '') + '-' + ancho.w + '.png',
        fullPage: true });
    }
    await ctx.close();
  }
  check('el texto no se corta dentro de su caja', cortados.length === 0, cortados);
  check('nada se sale a lo ancho de la pantalla', desbordes.length === 0, desbordes);

  await b.close();
  console.log('\n' + ok + ' ok, ' + bad + ' fallos');
  process.exitCode = bad ? 1 : 0;
})();
