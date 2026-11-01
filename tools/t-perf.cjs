/* Sonda de rendimiento del entorno digital (V3.15).
 *
 * Lo que se mide, y con qué vara:
 *
 *   · **los 119 integrados, listos**: desde que empieza la navegación hasta
 *     que los dos selectores de integrado tienen sus 119 opciones. El
 *     presupuesto de la ficha es **< 1 s**;
 *   · **el buscador responde**: escribir «74LS1» deja 47 integrados, y
 *     borrarlo vuelve a los 119. Presupuesto: **< 150 ms**, que es lo que
 *     tarda en notarse una tecla.
 *
 * Se mide **dentro de la página** (`performance.now()`), no desde la sonda:
 * el viaje de ida y vuelta de cada `waitForFunction` mete 100–200 ms que no
 * los espera nadie. Y se repite tres veces: se queda la **mediana**, para
 * que un pico de la máquina no decida si el entorno cumple.
 *
 * No levanta servidor: usa `BW_URL` (por defecto el 3000).
 */
const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const os = require('node:os');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const SHOT = process.env.BW_SHOT || os.tmpdir();
const TOPE_LISTO = 1000;
const TOPE_FILTRO = 150;

/* V1.23: las trece páginas, no sólo el digital. */
const PAGINAS = ['home.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html', 'start.html', 'login.html', '404.html'];

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

const mediana = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];

async function medir(browser, ancho, alto) {
  const page = await browser.newPage({ viewport: { width: ancho, height: alto } });
  await page.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
    } catch (_) { /* nada */ }
  });
  await page.goto(BASE + '/digital.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => document.querySelectorAll('#chipSelSch option').length === 119
       && document.querySelectorAll('#chipSel option').length === 119,
    { timeout: 20000 }
  );
  /* El número de la página, no el de la sonda. */
  const listo = await page.evaluate(() => Math.round(performance.now()));

  await page.click('#tabSch');
  await page.waitForTimeout(200);
  const t0 = Date.now();
  await page.fill('[data-chip-filter="chipSelSch"]', '74LS1');
  await page.waitForFunction(() => document.querySelectorAll('#chipSelSch option').length < 119, { timeout: 5000 });
  const filtro = Date.now() - t0;
  const cuantos = await page.evaluate(() => document.querySelectorAll('#chipSelSch option').length);

  const t1 = Date.now();
  await page.fill('[data-chip-filter="chipSelSch"]', '');
  await page.waitForFunction(() => document.querySelectorAll('#chipSelSch option').length === 119, { timeout: 5000 });
  const limpia = Date.now() - t1;

  return { page, listo, filtro, limpia, cuantos };
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const listos = [], filtros = [], limpias = [];
    let cuantos = 0, ultima = null;
    for (let i = 0; i < 3; i++) {
      const r = await medir(browser, 1280, 860);
      listos.push(r.listo); filtros.push(r.filtro); limpias.push(r.limpia); cuantos = r.cuantos;
      if (i === 2) ultima = r.page; else await r.page.close();
    }
    const mL = mediana(listos), mF = mediana(filtros), mLi = mediana(limpias);
    check('los 119 integrados están listos en menos de 1 s', mL < TOPE_LISTO,
      { mediana: mL, muestras: listos });
    check('el buscador responde en menos de 150 ms', mF < TOPE_FILTRO,
      { mediana: mF, muestras: filtros });
    check('«74LS1» deja los que son (47)', cuantos === 47, cuantos);
    check('borrar el filtro devuelve los 119, y rápido', mLi < TOPE_FILTRO, { mediana: mLi, muestras: limpias });
    console.log(`         listo ${mL} ms (${listos.join(' / ')}) · filtro ${mF} ms · limpiar ${mLi} ms`);
    await ultima.screenshot({ path: path.join(SHOT, 'bw-perf-digital.png') });
    await ultima.close();

    /* A 375 la página es la misma con otra caja: también tres veces, y
       mediana. Una sola muestra se quedó en 923 ms por un pico de la
       máquina, y un tope que se decide por un pico no mide nada. */
    const listos375 = [];
    let ultima375 = null;
    for (let i = 0; i < 3; i++) {
      const m = await medir(browser, 375, 720);
      listos375.push(m.listo);
      if (i === 2) ultima375 = m; else await m.page.close();
    }
    const m375 = mediana(listos375);
    check('a 375 también está listo en menos de 1 s', m375 < TOPE_LISTO, { mediana: m375, muestras: listos375 });
    console.log(`         a 375: listo ${m375} ms (${listos375.join(' / ')}) · filtro ${ultima375.filtro} ms`);
    await ultima375.page.screenshot({ path: path.join(SHOT, 'bw-perf-digital-375.png') });
    await ultima375.page.close();

    /* ---------- V1.23 · las trece páginas, usables en frío ----------
       «Usable en frío» hay que definirlo, y hay dos cifras que **no** sirven
       para juzgar la página:

         · `load` espera **todos** los subrecursos (tipografías, imágenes);
         · FCP depende de cuándo llegan el CSS y las fuentes, que con
           `font-display: swap` no bloquean la lectura.

       Las dos están dominadas por el **transporte**, y aquí no se puede
       juzgar: el servidor de desarrollo es un Node sirviendo cuatrocientos
       ficheros por carga, y contra la URL real (medido el 31 oct) la ida y
       vuelta desde Colombia pone el FCP en 800–1500 ms **antes** de que la
       página haga nada. Eso no es la página; eso es la red.

       Lo que sí es de la página, y se mide aquí con `performance`, es **el
       hilo**: si no hay ninguna tarea larga corriendo, el primer clic hace
       algo. Ésa es la cifra que decide, y las otras dos se apuntan al lado
       para verlas. Cada muestra usa un contexto nuevo —sin caché de HTTP
       ni módulos calientes—, tres muestras y mediana. */
    const frios = [];
    const tiempos = [];
    for (const pg of PAGINAS) {
      const muestras = [];
      let controles = 0;
      const fcp = [], cargas = [], cierres = [];
      for (let i = 0; i < 3; i++) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
        const p = await ctx.newPage();
        await p.addInitScript(() => {
          try {
            localStorage.setItem('wireboard.lang.v1', 'es');
            localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
          } catch (_) { /* nada */ }
        });
        await p.goto(BASE + '/' + pg, { waitUntil: 'load', timeout: 30000 });
        const r = await p.evaluate(() => new Promise(res => {
          const nav = performance.getEntriesByType('navigation')[0] || {};
          /* La **duración** de la tarea larga más larga: cuánto llega a
             congelarse el hilo de una vez. Su final no sirve como cifra —
             entre tarea y tarea se espera a la red—, pero se apunta. */
          let congelacion = 0, cierre = 0;
          try {
            new PerformanceObserver(l => {
              for (const e of l.getEntries()) {
                congelacion = Math.max(congelacion, e.duration);
                cierre = Math.max(cierre, e.startTime + e.duration);
              }
            }).observe({ type: 'longtask', buffered: true });
          } catch (_) { /* sin longtask: queda el pintado */ }
          const fin = () => requestAnimationFrame(() => requestAnimationFrame(() => {
            res({
              fcp: Math.round((performance.getEntriesByType('paint')
                .find(e => e.name === 'first-contentful-paint') || {}).startTime || 0),
              congelacion: Math.round(congelacion),
              cierre: Math.round(cierre),
              controles: document.querySelectorAll('button,a[href],[role="button"],input,select,textarea').length,
              load: Math.round(nav.loadEventEnd || 0)
            });
          }));
          if (document.readyState === 'complete') fin(); else addEventListener('load', fin, { once: true });
        }));
        await ctx.close();
        muestras.push(r.congelacion);
        fcp.push(r.fcp); cargas.push(r.load); cierres.push(r.cierre);
        controles = r.controles;
      }
      const m = mediana(muestras);
      tiempos.push([pg, m, mediana(fcp), mediana(cargas), controles, mediana(cierres)]);
      if (m >= TOPE_LISTO || !controles) frios.push([pg, m, muestras, controles]);
    }
    console.log('         congelación más larga del hilo (lo que decide): ' +
      tiempos.map(([pg, m]) => pg.replace('.html', '') + ' ' + m).join(' · '));
    console.log('         fcp · load · hilo libre (informativos, los manda la red): ' +
      tiempos.map(([pg, , f, l, , c]) => pg.replace('.html', '') + ' ' + f + '·' + l + '·' + c).join(' · '));
    check('ninguna página congela el hilo un segundo en frío (13)', frios.length === 0, frios);
    check('las 13 tienen algo que pulsar en cuanto cargan',
      tiempos.every(([, , , , c]) => c > 0),
      tiempos.filter(([, , , , c]) => !c).map(([pg]) => pg));
  } finally {
    await browser.close();
  }
  console.log(`\n${ok} ok, ${bad} fallos`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
