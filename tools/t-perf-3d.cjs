/* ============================================================
   El 3D con 40 piezas, a qué ritmo pinta (V8.10)
   ------------------------------------------------------------
   La ficha pide **40 piezas a 60 fps en un portátil normal**. Medir eso
   con `requestAnimationFrame` no vale: el navegador llama al rAF a su
   ritmo (144 Hz aquí) aunque la escena no se repinte, y esta escena **no
   se repinta en reposo a propósito** —pinta como mucho a 10 fps cuando no
   hay nada que se mueva, para no gastar GPU en el mismo fotograma—. Con
   rAF salían 145 fps con la escena congelada, que es mentira.

   Así que se mide lo que de verdad importa: **fotogramas pintados por
   segundo**, contados por la propia escena (`stats().paints`). Dos
   medidas, y las dos dicen algo:

     · **en reposo**: tiene que quedarse cerca de 10 fps. Si sube, el
       ahorro se ha perdido; si baja a 0, hay algo que no se repinta.
     · **despierta** (con el puntero moviéndose, que es cuando el usuario
       está mirando): el presupuesto es **60 fps**.

   Se dice también qué tarjeta ha hecho el trabajo: un 60 fps en software
   no es el mismo 60 fps que en una GPU.

   Uso:
     node tools/t-perf-3d.cjs          40 piezas (lo que pide la ficha)
     node tools/t-perf-3d.cjs 80       80 piezas, para ver dónde se rompe
   ============================================================ */

const { chromium } = require('./_pw.cjs');
const path = require('node:path');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const PIEZAS = Number(process.argv[2]) || 40;
const TOPE_FPS = 60;
const REPOSO_MAX = 16;              /* en reposo se pinta a 10: se deja aire */
const DURACION = 2500;              /* ms de cada medida */

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));

  /* Cuarenta integrados repartidos en cuatro franjas de diez. Los tipos se
     alternan para que no sean todos la misma malla. */
  const TIPOS = ['7400', '7402', '7404', '7408', '7410', '7432', '7486', '7490', '74138', '74244'];
  await page.addInitScript(n => {
    try {
      const TIPOS = ['7400', '7402', '7404', '7408', '7410', '7432', '7486', '7490', '74138', '74244'];
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
      localStorage.setItem('wireboard.lang.v1', 'es');
      const comps = [];
      for (let k = 0; k < n; k++) {
        comps.push({
          id: 'U' + (k + 1), kind: 'chip', type: TIPOS[k % TIPOS.length],
          col: 2 + (k % 10) * 6, band: Math.floor(k / 10), manual: true, state: null
        });
      }
      localStorage.setItem('wireboard.digital.lab.v1',
        JSON.stringify({ v: 1, comps, wires: [], counters: { U: n }, seq: n }));
    } catch (_) {}
  }, PIEZAS);

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(600);
  await page.click('#tab3d');
  await page.waitForFunction(() => !!window.__bw3d, null, { timeout: 30000 });
  await page.waitForTimeout(2200);      /* que termine la entrada de cámara */

  /* Ritmo de pintado durante `ms`, opcionalmente manteniendo despierta la
     escena con el puntero. */
  const ritmo = (ms, despierto) => page.evaluate(({ ms, despierto }) => new Promise(res => {
    const cv = document.getElementById('threeD');
    let keep = 0;
    if (despierto) {
      keep = setInterval(() => {
        cv.dispatchEvent(new PointerEvent('pointermove', {
          clientX: 380 + Math.random() * 260, clientY: 280 + Math.random() * 140, bubbles: true
        }));
      }, 200);
    }
    const p0 = window.__bw3d.stats().paints;
    const t0 = performance.now();
    setTimeout(() => {
      if (keep) clearInterval(keep);
      const p1 = window.__bw3d.stats().paints;
      const dt = (performance.now() - t0) / 1000;
      res({ fps: (p1 - p0) / dt, pintados: p1 - p0, segundos: dt });
    }, ms);
  }), { ms, despierto });

  const reposo = await ritmo(DURACION, false);
  const despierta = await ritmo(DURACION, true);
  const st = await page.evaluate(() => window.__bw3d.stats());
  const gpu = await page.evaluate(() => {
    const cv = document.getElementById('threeD');
    const gl = cv.getContext('webgl2') || cv.getContext('webgl');
    const d = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'sin información';
  });
  await browser.close();

  const problemas = [];
  if (st.chips !== PIEZAS) problemas.push(`en la escena hay ${st.chips} piezas y se pidieron ${PIEZAS}`);
  if (despierta.fps < TOPE_FPS) problemas.push(`despierta pinta a ${despierta.fps.toFixed(1)} fps y el presupuesto es ${TOPE_FPS}`);
  if (reposo.fps > REPOSO_MAX) problemas.push(`en reposo pinta a ${reposo.fps.toFixed(1)} fps: el ahorro de GPU se ha perdido`);
  if (reposo.fps < 1) problemas.push('en reposo no pinta nada: hay cambios que no llegan a la pantalla');

  console.log(`${PIEZAS} integrados en el 3D (${BASE})`);
  console.log(`  despierta (el puntero se mueve): ${despierta.fps.toFixed(1)} fps · ${despierta.pintados} fotogramas en ${despierta.segundos.toFixed(1)} s`);
  console.log(`  en reposo:                       ${reposo.fps.toFixed(1)} fps · el tope es ${REPOSO_MAX}`);
  console.log(`  tarjeta: ${gpu}`);
  if (errs.length) {
    console.log(`\n${errs.length} error(es) de consola:`);
    for (const e of errs.slice(0, 5)) console.log('  · ' + e);
  }
  if (problemas.length) {
    console.log(`\n${problemas.length} problema(s):`);
    for (const p of problemas) console.log('  · ' + p);
  } else {
    console.log(`\nLos ${PIEZAS} integrados se pintan a ${despierta.fps.toFixed(0)} fps o más, y en reposo se ahorra GPU.`);
  }
  process.exit(problemas.length || errs.length ? 1 : 0);
})().catch(e => { console.error('t-perf-3d:', e && e.message); process.exit(1); });
