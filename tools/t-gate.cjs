/* Sonda de la puerta (la entrada del sitio).
   ------------------------------------------------------------
   Lo que tiene que cumplir `js/gate.js`, medido en Chrome de verdad:

     · abrir una página sin haber pasado la puerta lleva a `login.html`;
     · se vuelve a la MISMA página, con su query, en `?next=`;
     · la puerta saluda la primera vez y va directa a la tarjeta después;
     · «Ahora no» devuelve a la página y no vuelve a preguntar en esa
       pestaña;
     · la marca NO se recuerda entre pestañas (es `sessionStorage`);
     · `?embed=1` y las vueltas de entrar (`?code=`) no se tocan;
     · no hay bucle entre la puerta y la portada.

   Ojo: esta sonda usa `pw.raw`, el Playwright SIN la marca sembrada. Las
   demás usan el de `_pw.cjs`, que simula a un visitante que ya pasó.

   Uso: BW_URL=http://127.0.0.1:3000 node tools/t-gate.cjs  (el host) */
const path = require('path');
const pw = require('./_pw.cjs');
const chromium = pw.raw;

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const SHOTS = path.join(__dirname, '..', 'shots');

let ok = 0, bad = 0;
/* Se guarda para poder cerrarlo si algo revienta a mitad: sin esto el
   proceso se queda vivo con el navegador abierto y la sonda no termina
   nunca (pasó al probarla contra un `dist/` que ya no estaba). */
let navegador = null;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

/* Un contexto limpio: la marca de la puerta NO está puesta salvo que se
   pida. `greeted` siembra `breadwire.welcome.v1`, que es la marca de «ya
   te saludé», la de siempre. */
async function contexto(browser, { gate = false, greeted = false, viewport } = {}) {
  const ctx = await browser.newContext(viewport ? { viewport } : {});
  await ctx.addInitScript(({ gate, greeted }) => {
    try {
      localStorage.setItem('wireboard.lang.v1', 'es');
      if (greeted) localStorage.setItem('breadwire.welcome.v1', '1');
      if (gate) sessionStorage.setItem('breadwire.gate.v1', '1');
    } catch (_) { /* nada */ }
  }, { gate, greeted });
  return ctx;
}

/* Va a una página y devuelve dónde acabó de verdad (tras los saltos). */
async function ir(page, url, ms = 4000) {
  await page.goto(BASE + url, { waitUntil: 'load' });
  await page.waitForTimeout(ms);
  return new URL(page.url());
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  navegador = browser;

  /* ---------- A · sin pasar la puerta ---------- */
  console.log('\nA · sin pasar la puerta');

  {
    const ctx = await contexto(browser, { viewport: { width: 1100, height: 800 } });
    const page = await ctx.newPage();
    const u = await ir(page, '/home.html');
    check('home.html lleva a login.html', u.pathname.endsWith('/login.html'), u.pathname);
    check('la puerta se marca con gate=1', u.searchParams.get('gate') === '1', u.search);
    check('y apunta de vuelta a la portada', u.searchParams.get('next') === 'home.html', u.searchParams.get('next'));

    /* Primera vez en este navegador: saluda. */
    const saluda = await page.evaluate(() => {
      const w = document.getElementById('stepWelcome');
      const e = document.getElementById('stepEnter');
      return { welcome: !!w && !w.hidden, enter: !!e && !e.hidden };
    });
    check('la primera vez saluda (paso 1)', saluda.welcome && !saluda.enter, saluda);
    await page.screenshot({ path: path.join(SHOTS, 'gate-1-saludo.png') });

    /* «Ahora no» devuelve a la portada... */
    await page.click('#lgnSkip');
    await page.waitForTimeout(2500);
    const v = new URL(page.url());
    check('«Ahora no» devuelve a la portada', v.pathname.endsWith('/home.html'), v.pathname);
    const portada = await page.evaluate(() => {
      const h = document.querySelector('.lnd-title, #btnPlay, .lnd-page');
      return !!h && !!document.querySelector('.lnd-head');
    });
    check('y la portada se ve de verdad, no en blanco', portada);

    /* ...y en esta pestaña ya no se vuelve a preguntar. */
    const otra = await ir(page, '/digital.html');
    check('en la misma pestaña no se vuelve a preguntar', otra.pathname.endsWith('/digital.html'), otra.pathname);

    await ctx.close();
  }

  /* ---------- B · la marca no cruza de pestaña ---------- */
  console.log('\nB · la marca es de la pestaña, no del navegador');

  {
    const ctx = await contexto(browser, { greeted: true });
    const page = await ctx.newPage();
    const u = await ir(page, '/digital.html');
    check('otra pestaña vuelve a pasar por la puerta', u.pathname.endsWith('/login.html'), u.pathname);
    check('y guarda la página pedida con su query',
      u.searchParams.get('next') === 'digital.html', u.searchParams.get('next'));

    const directo = await page.evaluate(() => {
      const w = document.getElementById('stepWelcome');
      const e = document.getElementById('stepEnter');
      return { welcome: !!w && !w.hidden, enter: !!e && !e.hidden };
    });
    check('la puerta saluda aunque el navegador ya haya visto el saludo',
      directo.welcome && !directo.enter, directo);

    /* Refrescar no puede cambiar de pantalla: es el mismo saludo. */
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const tras = await page.evaluate(() => {
      const w = document.getElementById('stepWelcome');
      const e = document.getElementById('stepEnter');
      return { welcome: !!w && !w.hidden, enter: !!e && !e.hidden };
    });
    check('refrescar la puerta deja el mismo saludo', tras.welcome && !tras.enter, tras);

    /* Y no hay bucle: la puerta no se vuelve a mandar a sí misma. */
    const otra = await ir(page, '/login.html?gate=1&next=digital.html');
    check('la puerta no rebota sobre sí misma', otra.pathname.endsWith('/login.html'), otra.pathname);
    await ctx.close();
  }

  /* ---------- C · lo que no se toca ---------- */
  console.log('\nC · lo que la puerta no toca');

  {
    const ctx = await contexto(browser);
    const page = await ctx.newPage();

    const emb = await ir(page, '/simulador.html?embed=1');
    check('?embed=1 se abre sin pasar por la puerta', emb.pathname.endsWith('/simulador.html'), emb.pathname);

    const vuelta = await ir(page, '/home.html?code=abc123');
    check('la vuelta de entrar (?code=) no se manda a la puerta',
      vuelta.pathname.endsWith('/home.html'), vuelta.pathname);

    const legal = await ir(page, '/privacidad.html');
    check('las páginas legales no tienen puerta', legal.pathname.endsWith('/privacidad.html'), legal.pathname);

    await ctx.close();
  }

  /* ---------- D · ya pasada la puerta ---------- */
  console.log('\nD · con la puerta pasada');

  {
    const ctx = await contexto(browser, { gate: true, greeted: true });
    const page = await ctx.newPage();
    const u = await ir(page, '/home.html');
    check('home.html se abre directo', u.pathname.endsWith('/home.html'), u.pathname);
    const hay = await page.evaluate(() => !!document.querySelector('.lnd-head'));
    check('y la portada está montada', hay);
    await ctx.close();
  }

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(async e => {
  console.error(e);
  try { if (navegador) await navegador.close(); } catch (_) {}
  process.exitCode = 1;
});
