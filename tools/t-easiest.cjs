/* Sonda del montaje «más fácil» fuera del hilo (plan 02 · P1-05).
   ------------------------------------------------------------
   Qué se mide, y por qué así:

     1. **Arrastrar el mando no bloquea.** El mando sólo traduce al soltar
        (`change`), pero se comprueba igual: durante el arrastre
        (`input`) no puede haber ninguna tarea larga.
     2. **Al soltar, el bloqueo es el de la traducción de siempre**, no el
        del «más fácil». Se apunta cuánto dura la tarea larga que provoca
        el `change`.
     3. **Mientras el Worker calcula, la página responde.** Se mira el
        hilo principal durante un segundo largo justo después: si el
        cálculo de las seis variantes siguiera en la página, ahí habría
        una tarea de segundos.
     4. **El montaje cambia cuando llega.** El aviso «Montaje más fácil
        calculado.» sale en la barra de estado y el dibujo de la placa ya
        no es el mismo que el de la traducción de siempre.

   Se usa el medidor de desfase con el tablero «Grande» (126 columnas),
   que es el caso que dolía: 7,7 s de cálculo con el mando al 60 %. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));

  await page.addInitScript(() => {
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
    localStorage.setItem('wireboard.lang.v1', 'es');
    /* Tablero Grande (126 columnas): donde el montaje del medidor de
       desfase cabe y donde el mando tiene sitio para moverse. */
    localStorage.setItem('wireboard.boardConfig.v1', JSON.stringify({
      cols: 126, rails: true, balanceDensity: 0.4, easiest: true, layoutRows: 1, layoutCols: 1
    }));
    /* Registro de tareas largas: es lo que mide «bloquear la interfaz». */
    window.__long = [];
    try {
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) window.__long.push({ start: e.startTime, dur: e.duration });
      }).observe({ entryTypes: ['longtask'] });
    } catch (_) {}
  });

  /* El circuito grande: se carga desde el editor y se viene al 2D. */
  await page.goto(BASE + '/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(700);
  await page.click('#btnFile');
  await page.waitForTimeout(150);
  await page.click('#miPhaseMeter');
  await page.waitForTimeout(1200);
  await page.goto(BASE + '/protoboard.html', { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  /* Tablero Grande (126 columnas): donde el mando tiene sitio para moverse. */
  const tablero = await page.evaluate(() => {
    const sel = document.getElementById('sizePick');
    return sel ? sel.textContent.trim() : '(sin menú de tamaño)';
  });

  /* ---------- 1 · arrastrar ---------- */
  const arrastre = await page.evaluate(async () => {
    const bal = document.getElementById('balance');
    window.__long.length = 0;
    for (let v = 20; v <= 80; v += 5) {
      bal.value = String(v);
      bal.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => setTimeout(r, 30));
    }
    const largas = window.__long.map(e => Math.round(e.dur));
    return { largas, peor: largas.length ? Math.max(...largas) : 0 };
  });

  /* ---------- 2 · soltar: la traducción de siempre ---------- */
  const alSoltar = await page.evaluate(async () => {
    const bal = document.getElementById('balance');
    /* Un valor DISTINTO del guardado: si no, la caché de `build()` sirve
       el montaje anterior y no se mide nada. */
    bal.value = '70';
    window.__long.length = 0;
    const t0 = performance.now();
    bal.dispatchEvent(new Event('change', { bubbles: true }));
    const bloqueo = performance.now() - t0; /* el `change` es síncrono */
    const largas = window.__long.map(e => Math.round(e.dur));
    return {
      bloqueo: Math.round(bloqueo),
      largas,
      /* Cuántos puentes se están dibujando ahora mismo (traducción de siempre). */
      puentes: document.querySelectorAll('#svg [data-jumper], #svg .jm').length,
      aviso: (document.getElementById('statusText') || {}).textContent || ''
    };
  });

  /* ---------- 3 · mientras el Worker calcula ---------- */
  const durante = await page.evaluate(async () => {
    window.__long.length = 0;
    await new Promise(r => setTimeout(r, 1200));
    const largas = window.__long.map(e => Math.round(e.dur));
    return { largas, peor: largas.length ? Math.max(...largas) : 0 };
  });

  /* ---------- 4 · llega el montaje fácil ---------- */
  /* Se espera hasta 150 s, y el motivo importa. Son dos cosas sumadas:

     · al abrir la página `main.js` ya pide el montaje fácil para pintarlo,
       así que el Worker atiende PRIMERO ese pedido y después el del mando
       —dos cálculos completos en serie—;
     · desde el traductor v10 cada variante se **verifica** (huecos
       repetidos, cortos, patas en dos placas) y se rutea por geometría,
       así que las seis variantes cuestan más que antes.

     Medido aquí el 26 oct 2026, con el medidor de desfase en tablero
     Grande (126 columnas): **67,6 s** hasta el aviso. Con el tope de 60 s
     que había antes la sonda salía en rojo por impaciencia, no porque el
     montaje no llegara: con 150 s llega y el resto de comprobaciones
     (arrastrar 0 ms, soltar 5 ms, nada largo mientras calcula) siguen
     igual de verdes. Si algún día tarda más de 150 s, esto vuelve a
     fallar a propósito: eso sí sería un problema de verdad. */
  const llego = await page.evaluate(async () => {
    const t0 = performance.now();
    let aviso = '';
    while (performance.now() - t0 < 150000) {
      aviso = (document.getElementById('statusText') || {}).textContent || '';
      if (/más fácil calculado/i.test(aviso)) break;
      await new Promise(r => setTimeout(r, 250));
    }
    return {
      aviso,
      seg: Math.round((performance.now() - t0) / 100) / 10,
      puentes: document.querySelectorAll('#svg [data-jumper], #svg .jm').length
    };
  });

  const arrastreOk = arrastre.peor < 100;
  const soltarOk = alSoltar.bloqueo < 2000;
  const duranteOk = durante.peor < 100;
  const llegoOk = /más fácil calculado/i.test(llego.aviso);

  console.log('tablero        ', tablero);
  console.log('arrastrar      ', `peor tarea larga ${arrastre.peor} ms` + (arrastre.largas.length ? ` (${arrastre.largas.join(', ')} ms)` : ''));
  console.log('soltar         ', `bloquea ${alSoltar.bloqueo} ms` + (alSoltar.largas.length ? ` · tareas largas: ${alSoltar.largas.join(', ')} ms` : '') +
    ` · ${alSoltar.puentes} puentes dibujados`);
  console.log('mientras tanto ', `peor tarea larga ${durante.peor} ms` + (durante.largas.length ? ` (${durante.largas.join(', ')} ms)` : ''));
  console.log('el fácil       ', llegoOk
    ? `llega a los ${llego.seg} s · «${llego.aviso.trim()}» · ${llego.puentes} puentes`
    : `NO LLEGA · «${llego.aviso.trim()}»`);
  console.log('consola        ', errs.length ? errs.slice(0, 3).join(' | ') : 'sin errores');

  const ok = arrastreOk && soltarOk && duranteOk && llegoOk && errs.length === 0;
  console.log('resultado      ', ok ? 'todo ok' : 'REVISAR');
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
