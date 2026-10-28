'use strict';

/* ============================================================
   La puerta, con el sitio roto a propósito
   ============================================================
   Run: node tools/t-puerta-rota.cjs

   El 27 de octubre de 2026 el sitio publicado pedía dos módulos que no
   estaban en el repositorio. El navegador recibía 404, el módulo de la
   página no llegaba a ejecutarse y «Seguir sin cuenta» no marcaba la
   puerta; `js/gate.js` devolvía a `login.html` y el visitante se quedaba
   mirando la misma pantalla para siempre.

   Esta sonda reproduce aquel fallo —corta las peticiones de los módulos
   que faltaban— y comprueba las dos defensas:

     1. «Seguir sin cuenta» entra igual, porque su marca la pone un script
        clásico que no depende de ningún módulo;
     2. y aunque esa marca no llegara a ponerse, la puerta deja de mandar
        a nadie a la tercera vuelta en la misma pestaña.

   Usa `pw.raw` a propósito: el resto de sondas siembra la marca de la
   puerta para no toparse con ella, y aquí lo que se prueba es la puerta.

   Se corre contra el servidor local (`node tools/serve.js`, puerto 3000).
   ============================================================ */
const pw = require('./_pw.cjs');

const BASE = process.env.BW_URL || 'http://127.0.0.1:3000';
const ROTOS = ['js/versions.js', 'js/lessons.js', 'js/parts/catalog.js'];

let ok = 0, bad = 0;
function check(name, pass, extra) {
  if (pass) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (extra ? '  [' + extra + ']' : '')); }
}

(async () => {
  const browser = await pw.raw.launch({ channel: 'chrome' });

  /* ---------- 1 · con el sitio roto, se entra sin cuenta ---------- */
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  /* Un 404 de verdad: se abortan las peticiones de los módulos que faltaban. */
  await page.route('**/*', route => {
    const url = route.request().url();
    if (ROTOS.some(f => url.endsWith('/' + f))) return route.abort('failed');
    return route.continue();
  });

  await page.goto(BASE + '/login.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);

  check('la pantalla de bienvenida se ve aunque los módulos falten',
    await page.evaluate(() => !document.getElementById('stepWelcome').hidden));

  /* El módulo murió: el enlace conserva el `href` del marcado. */
  check('el módulo no llegó a correr',
    await page.evaluate(() => document.getElementById('lgnSkip').getAttribute('href') === 'home.html'));

  await Promise.all([
    page.waitForNavigation({ timeout: 15000 }).catch(() => null),
    page.click('#lgnSkip')
  ]);
  await page.waitForTimeout(1500);
  const donde = page.url();
  check('«Seguir sin cuenta» entra igual', /home\.html/.test(donde), donde);
  check('y no rebota de vuelta a la puerta', !/login\.html/.test(donde), donde);
  check('la portada está montada',
    await page.evaluate(() => !!document.querySelector('main')));
  await ctx.close();

  /* ---------- 2 · sin poder escribir en el almacén, no revienta ---------- */
  const ctx2 = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  const p2 = await ctx2.newPage();
  await p2.addInitScript(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'breadwire.gate.v1' || k === 'breadwire.gate.bounce') throw new Error('bloqueado');
      return real.call(this, k, v);
    };
  });
  await p2.goto(BASE + '/home.html', { waitUntil: 'domcontentloaded' });
  await p2.waitForTimeout(1000);
  check('sin almacenamiento la página abre o va a la puerta, sin error',
    /login\.html|home\.html/.test(p2.url()), p2.url());
  await ctx2.close();

  /* ---------- 3 · la red de seguridad: a la tercera no encierra ---------- */
  /* Sin pulsar nada: se pide la portada una y otra vez. La puerta manda a
     `login.html` las dos primeras veces; a la tercera deja pasar, porque
     dos rebotes en la misma pestaña significan que algo está roto y
     encerrar al visitante es peor que dejarle entrar. */
  const ctx3 = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  const p3 = await ctx3.newPage();
  const vueltas = [];
  for (let i = 0; i < 3; i++) {
    await p3.goto(BASE + '/home.html', { waitUntil: 'domcontentloaded' });
    await p3.waitForTimeout(900);
    vueltas.push(/login\.html/.test(p3.url()) ? 'puerta' : 'dentro');
  }
  check('las dos primeras vueltas van a la puerta',
    vueltas[0] === 'puerta' && vueltas[1] === 'puerta', vueltas.join(' · '));
  check('a la tercera deja pasar', vueltas[2] === 'dentro', vueltas.join(' · '));
  check('y la portada se ve',
    await p3.evaluate(() => !!document.querySelector('main')));
  await ctx3.close();

  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
