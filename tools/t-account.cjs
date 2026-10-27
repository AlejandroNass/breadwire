/* Sonda de la cuenta (plan 01, fases 2): el bloque del engranaje y la
   pantalla de entrada, con y sin configuración de nube.

   Lo que tiene que quedar claro, y por eso se mide:

   · SIN configuración, la app es la de siempre: no aparece el grupo
     «Tu cuenta», NO se descarga el SDK (0 peticiones a
     /vendor/supabase-js/) y no hay ni un error de consola. Es el
     requisito número uno del plan.
   · CON configuración (una URL y una clave de mentira, inyectadas con
     `window.__BW_SUPABASE__`), el grupo aparece, se abre, lleva a
     `login.html?next=…` y el cliente del SDK se construye de verdad
     (sin red: crear el cliente no llama a nadie).
   · `login.html` en los tres idiomas, sin scroll horizontal a 360 px, y
     el botón de Google con los colores que pide su guía de marca en
     tema claro y oscuro.

   Uso:  node tools/t-account.cjs          (host en BW_URL o :3000) */
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0;
let fallos = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('  ok   ' + nombre + (extra ? '  · ' + extra : '')); }
  else { fallos++; console.log('  FALLA ' + nombre + (extra ? '  · ' + extra : '')); }
}

const FAKE = { url: 'https://demo-breadwire.supabase.co', anonKey: 'anon-de-mentira' };

async function nuevaPagina(ctx, opts = {}) {
  const page = await ctx.newPage();
  const errs = [];
  const ajenas = [];
  const sdk = [];
  page.on('pageerror', e => {
    /* `css/theme.css` activa `@view-transition{navigation:auto}`, así que
       Chrome anima el paso de una página a otra. Cuando una navegación pilla
       a la anterior a medias, el navegador emite este aviso. No es una
       excepción de la aplicación —no hay ni una línea de JS nuestra detrás—
       y aparece de vez en cuando al encadenar páginas desde una sonda. Se
       descarta por su nombre exacto, no por «cualquier cosa con Transition»:
       si la app lanzara un error de verdad, seguiría contando. */
    if (esRuidoDeNavegacion(e.message)) return;
    errs.push(e.message);
  });
  page.on('request', r => {
    const u = r.url();
    if (/\/vendor\/supabase-js\//.test(u)) sdk.push(u);
    if (!/^https?:/i.test(u)) return;
    if (/^(https?:\/\/)(127\.0\.0\.1|localhost)(:|\/)/i.test(u)) return;
    ajenas.push(u.replace(/\?.*$/, ''));
  });
  await page.addInitScript(([lang, fake]) => {
    try {
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
      localStorage.setItem('wireboard.lang.v1', lang);
    } catch (_) {}
    if (fake) window.__BW_SUPABASE__ = fake;
  }, [opts.lang || 'es', opts.fake ? FAKE : null]);
  return { page, errs, ajenas, sdk };
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });

  /* ---------- A · sin configuración: nada cambia ---------- */
  console.log('\nA · sin configuración (modo local)');
  {
    const { page, errs, ajenas, sdk } = await nuevaPagina(ctx, { lang: 'es' });
    await page.goto(BASE + '/home.html', { waitUntil: 'load' });
    /* Se espera al engranaje, no a un reloj. Con 900 ms fijos, en una tanda
       larga el tema aún no lo había inyectado y la sonda fallaba por tiempo,
       no por la aplicación. El `catch` deja que la comprobación de abajo lo
       denuncie si de verdad no aparece. */
    await page.waitForSelector('#themeGear', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(150);
    check('no aparece el grupo de cuenta', await page.locator('[data-group="account"]').count() === 0);
    check('el SDK no se descarga', sdk.length === 0, sdk.length + ' peticiones');
    check('sin peticiones fuera de casa', ajenas.length === 0, ajenas.slice(0, 2).join(' '));
    check('sin errores de consola', errs.length === 0, errs[0] || '');
    check('el engranaje sigue ahí', await page.locator('#themeGear').count() === 1);
    await page.close();
  }

  /* ---------- B · con configuración: el grupo aparece y funciona ---------- */
  console.log('\nB · con configuración (cliente real contra un proyecto de mentira)');
  {
    const { page, errs } = await nuevaPagina(ctx, { lang: 'es', fake: true });
    await page.goto(BASE + '/home.html', { waitUntil: 'load' });
    await page.locator('#themeGear').click();
    await page.waitForSelector('[data-group="account"]', { timeout: 5000 });
    check('el grupo de cuenta existe', await page.locator('[data-group="account"]').count() === 1);
    const cab = (await page.locator('[data-group="account"] .sp-group-head').textContent()).trim();
    check('se llama «Tu cuenta»', cab.includes('Tu cuenta'), cab);
    await page.locator('[data-group="account"] .sp-group-head').click();
    const btn = page.locator('[data-group="account"] [data-acc="signin"]');
    check('ofrece entrar', await btn.count() === 1, (await btn.textContent() || '').trim());

    /* El cliente del SDK se construye de verdad (crear no llama a nadie). */
    const cliente = await page.evaluate(async () => {
      const m = await import('./js/auth/client.js');
      const sb = await m.getClient();
      return sb ? { auth: !!sb.auth, url: !!sb.auth.getSession } : null;
    });
    check('el SDK vendorizado se construye', !!cliente && cliente.auth, JSON.stringify(cliente));

    /* El enlace lleva a login.html con la vuelta apuntada. */
    await btn.click();
    await page.waitForURL(/login\.html/, { timeout: 5000 });
    const url = new URL(page.url());
    check('lleva a login.html', url.pathname.endsWith('/login.html'), url.pathname);
    check('con la vuelta apuntada', url.searchParams.get('next') === 'home.html', url.searchParams.get('next'));
    check('sin errores de consola', errs.length === 0, errs[0] || '');
    await page.close();
  }

  /* ---------- C · login.html sin configuración ---------- */
  console.log('\nC · login.html sin configuración');
  {
    const { page, errs } = await nuevaPagina(ctx, { lang: 'es' });
    await page.goto(BASE + '/login.html', { waitUntil: 'load' });
    await page.waitForSelector('#lgnMsg', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(150);
    const aviso = (await page.locator('#lgnMsg').textContent() || '').trim();
    check('avisa de que no hay cuenta', /no está disponible/i.test(aviso), aviso);
    check('el botón de Google queda apagado', await page.locator('#btnGoogle').isDisabled());
    check('el correo también', await page.locator('#lgnEmail').isDisabled());
    check('«Seguir sin cuenta» sigue vivo', await page.locator('#lgnSkip').isEnabled());
    const href = await page.locator('#lgnSkip').getAttribute('href');
    check('y lleva a una página real', /^[a-z0-9._-]+\.html$/i.test(href || ''), href);
    check('sin errores de consola', errs.length === 0, errs[0] || '');
    await page.close();
  }

  /* ---------- D · login.html con configuración: idiomas y marca ---------- */
  console.log('\nD · login.html con configuración (es · en · ja)');
  for (const [lang, esperado] of [['es', 'Continuar con Google'], ['en', 'Continue with Google'], ['ja', 'Googleで続ける']]) {
    const { page, errs } = await nuevaPagina(ctx, { lang, fake: true });
    await page.goto(BASE + '/login.html', { waitUntil: 'load' });
    await page.waitForSelector('#gbtnTxt', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(150);
    const txt = (await page.locator('#gbtnTxt').textContent() || '').trim();
    check(lang + ' · texto oficial del botón', txt === esperado, txt);
    check(lang + ' · botón activo', await page.locator('#btnGoogle').isEnabled());
    check(lang + ' · sin errores', errs.length === 0, errs[0] || '');
    /* 360 px sin scroll horizontal (L-06). Se espera a que el navegador
       recomponga: medir 200 ms después del cambio de tamaño fallaba de vez
       en cuando en tanda larga, cuando la máquina va cargada. Se sondea
       hasta 2 s y se queda con el primer valor estable. */
    await page.setViewportSize({ width: 360, height: 720 });
    let scroll = 99;
    for (let i = 0; i < 20; i++) {
      scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (scroll <= 1) break;
      await page.waitForTimeout(100);
    }
    check(lang + ' · 360 px sin scroll horizontal', scroll <= 1, scroll + ' px');
    await page.close();
  }

  /* ---------- E · el botón de Google respeta la guía de marca ---------- */
  console.log('\nE · colores del botón de Google por tema');
  for (const [tema, fondo, claro] of [['ivory', 'rgb(255, 255, 255)', true], ['dark', 'rgb(19, 19, 20)', false]]) {
    const page = await ctx.newPage();
    await page.addInitScript(([t, fake]) => {
      try {
        localStorage.setItem('wireboard.theme.v1', JSON.stringify({ base: t, accent: '#00e0ff' }));
        localStorage.setItem('wireboard.lang.v1', 'es');
        localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true }));
      } catch (_) {}
      window.__BW_SUPABASE__ = fake;
    }, [tema, FAKE]);
    await page.goto(BASE + '/login.html', { waitUntil: 'load' });
    await page.waitForTimeout(500);
    const bg = await page.evaluate(() => getComputedStyle(document.getElementById('btnGoogle')).backgroundColor);
    check('tema ' + tema + (claro ? ' (claro → blanco)' : ' (oscuro → #131314)'), bg === fondo, bg);
    await page.close();
  }

  /* ---------- F · el engranaje en tres idiomas ---------- */
  console.log('\nF · el grupo de cuenta se traduce');
  for (const [lang, esperado] of [['es', 'Tu cuenta'], ['en', 'Account'], ['ja', 'アカウント']]) {
    const { page } = await nuevaPagina(ctx, { lang, fake: true });
    await page.goto(BASE + '/home.html', { waitUntil: 'load' });
    await page.locator('#themeGear').click();
    await page.waitForSelector('[data-group="account"]', { timeout: 5000 });
    const cab = (await page.locator('[data-group="account"] .sp-group-head').textContent()).trim();
    check(lang + ' · cabecera del grupo', cab.includes(esperado), cab);
    await page.close();
  }

  await browser.close();
  console.log('\n' + (fallos ? 'FALLOS: ' + fallos : 'todo ok') + '  (' + ok + ' ok, ' + fallos + ' fallos)');
  process.exit(fallos ? 1 : 0);
})();
