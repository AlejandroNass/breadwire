/* Sonda de las cabeceras de seguridad (plan 01 · L-17).
   ============================================================
   `vercel.json` no se ejecuta en local, así que la única manera de saber
   si la CSP deja la app en blanco es **aplicarla de verdad**. Aquí se
   lee la cabecera del propio `vercel.json` y se inyecta en cada respuesta
   con `page.route`, que es exactamente lo que hará Vercel en producción.

   Se comprueba, en las once páginas:

   · que no hay ni un «Refused to …» (una CSP mal puesta se ve así, y
     solo así: la página se queda a medias sin más pista);
   · que no hay errores de consola de ningún tipo;
   · que la página pinta algo (un `<body>` con texto, no un lienzo vacío).

   Y aparte, que el propio `vercel.json` sigue trayendo las cuatro
   cabeceras y que la CSP incluye lo que la app necesita de verdad.

   Plan 07 · E-08: hay DOS políticas. `'unsafe-eval'` sólo la lleva
   `digital.html`, que es la única página que ejecuta código generado (el
   micro de Arduino arranca el sketch con `new Function`); las otras diez
   van sin él. La cabecera de cada página se elige como lo hará Vercel: la
   primera regla de `vercel.json` cuyo `source` encaja con la ruta.

   Lo que necesita cada política:
   `'unsafe-inline'` (los arranques de tema e idioma van en línea),
   `blob:` en `img-src` (las exportaciones a PNG pasan por ahí) y el
   dominio de Supabase en `connect-src`.

   Uso:  node tools/t-csp.cjs        (host en BW_URL o :3000) */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('./_pw.cjs');

const ROOT = path.resolve(__dirname, '..');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

const PAGES = ['start.html', 'home.html', 'index.html', 'protoboard.html',
  'protoboard3d.html', 'simulador.html', 'digital.html', 'login.html',
  'projects.html', 'privacidad.html', 'condiciones.html', 'clase.html'];

let ok = 0;
let fallos = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('  ok   ' + nombre + (extra ? '  · ' + extra : '')); }
  else { fallos++; console.log('  FALLA ' + nombre + (extra ? '  · ' + extra : '')); }
}

const conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
/* Las reglas que traen la CSP, en su orden. El `source` de Vercel es una
   expresión de path-to-regexp; las nuestras son expresiones regulares
   válidas tal cual. */
const cspRules = (conf.headers || []).filter(r => (r.headers || []).some(h => h.key.toLowerCase() === 'content-security-policy'));
const headersFor = page => {
  const ruta = '/' + page;
  const r = cspRules.find(x => new RegExp('^' + x.source + '$').test(ruta));
  return r ? r.headers : [];
};
const headers = headersFor('home.html');
const hget = (k, hs = headers) => (hs.find(h => h.key.toLowerCase() === k.toLowerCase()) || {}).value || '';
const CSP = hget('Content-Security-Policy');
const CSP_DIGITAL = hget('Content-Security-Policy', headersFor('digital.html'));

(async () => {
  /* ---------- A · el propio archivo ---------- */
  console.log('\nA · vercel.json');
  check('hay cabeceras', headers.length > 0, headers.length + ' cabeceras');
  check('trae la CSP', !!CSP);
  check('trae Referrer-Policy', !!hget('Referrer-Policy'), hget('Referrer-Policy'));
  check('trae X-Content-Type-Options', hget('X-Content-Type-Options') === 'nosniff');
  check('trae X-Frame-Options', !!hget('X-Frame-Options'), hget('X-Frame-Options'));
  check('trae Permissions-Policy', !!hget('Permissions-Policy'));
  check('la redirección de la raíz sigue', (conf.redirects || []).some(r => r.source === '/'));

  /* Lo que la app necesita de verdad, medido en el código, no supuesto. */
  check('las páginas sin Arduino NO permiten eval', !/'unsafe-eval'/.test(CSP), (CSP.match(/script-src[^;]*/) || [''])[0]);
  check('digital.html sí permite eval (el micro de Arduino)', /script-src[^;]*'unsafe-eval'/.test(CSP_DIGITAL));
  check('y las dos políticas son iguales en todo lo demás', CSP_DIGITAL.replace(" 'unsafe-eval'", '') === CSP);
  for (const p of PAGES) {
    const debe = p === 'digital.html';
    check(p + (debe ? ' lleva' : ' no lleva') + ' unsafe-eval', /'unsafe-eval'/.test(hget('Content-Security-Policy', headersFor(p))) === debe);
  }
  check('script-src permite en línea (arranques de tema e idioma)', /script-src[^;]*'unsafe-inline'/.test(CSP));
  check('style-src permite en línea', /style-src[^;]*'unsafe-inline'/.test(CSP));
  check('img-src permite blob: (exportar PNG)', /img-src[^;]*blob:/.test(CSP));
  check('img-src permite data:', /img-src[^;]*data:/.test(CSP));
  check('img-src permite las fotos de Google', /img-src[^;]*googleusercontent/.test(CSP));
  check('connect-src apunta a Supabase', /connect-src[^;]*supabase\.co/.test(CSP));
  check('las fuentes son de casa', /font-src\s+'self'/.test(CSP));
  check('no se puede enmarcar desde fuera', /frame-ancestors\s+'self'/.test(CSP));
  check('sin object/embed', /object-src\s+'none'/.test(CSP));

  /* ---------- B · las once páginas con la CSP puesta ---------- */
  const browser = await chromium.launch({ channel: 'chrome' });
  /* Sin service worker: lo que sirve el worker no pasa por `page.route` y
     la cabecera no llegaría a aplicarse (la prueba no probaría nada). */
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' });

  console.log('\nB · las once páginas con la CSP aplicada');
  for (const p of PAGES) {
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await page.addInitScript(() => {
      try {
        localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
        localStorage.setItem('wireboard.lang.v1', 'es');
      } catch (_) {}
    });
    /* La cabecera, tal cual la mandará Vercel. */
    await page.route('**/*', async route => {
      const req = route.request();
      if (req.resourceType() !== 'document') { await route.continue(); return; }
      try {
        const res = await route.fetch();
        const h = Object.assign({}, res.headers());
        const nombre = new URL(req.url()).pathname.split('/').pop() || 'home.html';
        for (const item of headersFor(nombre)) h[item.key.toLowerCase()] = item.value;
        await route.fulfill({ response: res, headers: h });
      } catch (_) { await route.continue(); }
    });

    await page.goto(BASE + '/' + p, { waitUntil: 'load' });
    await page.waitForTimeout(1100);

    const refused = errs.filter(e => /Refused to|Content Security Policy/i.test(e));
    const cuerpo = await page.evaluate(() => {
      const b = document.body;
      return b ? (b.innerText || '').trim().length : 0;
    });

    check(p + ' · sin violaciones de CSP', refused.length === 0, refused[0] || '');
    check(p + ' · sin errores de consola', errs.length === 0, errs[0] || '');
    check(p + ' · la página pinta', cuerpo > 40, cuerpo + ' caracteres');
    await page.close();
  }

  /* ---------- C · el micro de Arduino sigue ARRANCANDO ----------
     Es el único sitio del proyecto que usa `new Function` (al arrancar el
     sketch, no al compilarlo): si la CSP de digital.html se apretara, esto
     es lo primero que se rompería, y en silencio. Por eso aquí se compila
     Y se ejecuta, y se lee lo que imprime por el puerto serie. */
  console.log('\nC · el micro de Arduino bajo CSP');
  {
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await page.route('**/*', async route => {
      const req = route.request();
      if (req.resourceType() !== 'document') { await route.continue(); return; }
      try {
        const res = await route.fetch();
        const h = Object.assign({}, res.headers());
        const nombre = new URL(req.url()).pathname.split('/').pop() || 'home.html';
        for (const item of headersFor(nombre)) h[item.key.toLowerCase()] = item.value;
        await route.fulfill({ response: res, headers: h });
      } catch (_) { await route.continue(); }
    });
    await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const comp = await page.evaluate(async () => {
      try {
        const { compile } = await import('./js/digital/arduino/compiler.js');
        const { createMcu } = await import('./js/digital/arduino/runtime.js');
        const res = compile('void setup(){ Serial.begin(9600); Serial.println(42); }\nvoid loop(){}');
        if (!res.ok) return { ok: false, why: JSON.stringify(res.errors) };
        let out = '';
        const m = createMcu(res, { serial: s => { out += s; }, read: () => 0 });
        m.reset();
        m.run(20);
        return { ok: out.trim() === '42' && m.state !== 'error', why: m.state === 'error' ? JSON.stringify(m.error) : out };
      } catch (e) { return { ok: false, why: String(e && e.message) }; }
    });
    check('compila y ARRANCA un sketch (new Function) e imprime 42', comp.ok, comp.why || '');
    const refused = errs.filter(e => /Refused to|Content Security Policy/i.test(e));
    check('sin violaciones al compilar y arrancar', refused.length === 0, refused[0] || '');
    await page.close();
  }

  /* Y la otra cara: con la política estricta, `new Function` está
     prohibido de verdad, y con la de digital.html no. Se mide con una
     página sintética servida con cada cabecera, cuyo propio <script> lo
     intenta al cargar: el código que mete Playwright (evaluate, o un
     <script> añadido desde evaluate) cuenta como del depurador y se salta
     la CSP, así que no serviría para medir esto. */
  for (const [nombre, hs, espera] of [['estricta', headersFor('home.html'), 'bloqueado'], ['de digital.html', headersFor('digital.html'), 'permitido']]) {
    const page = await ctx.newPage();
    const valor = hget('Content-Security-Policy', hs);
    await page.route('**/csp-prueba.html', route => route.fulfill({
      status: 200, contentType: 'text/html',
      headers: { 'content-security-policy': valor },
      body: "<!doctype html><title>csp</title><script>try { new Function('return 1')(); window.__r = 'permitido'; } catch (e) { window.__r = 'bloqueado'; }</script>"
    }));
    await page.goto(BASE + '/csp-prueba.html');
    const r = await page.evaluate(() => window.__r);
    check('con la política ' + nombre + ', new Function queda ' + espera, r === espera, r);
    await page.close();
  }

  await browser.close();
  console.log('\n' + (fallos ? 'FALLOS: ' + fallos : 'todo ok') + '  (' + ok + ' ok, ' + fallos + ' fallos)');
  process.exit(fallos ? 1 : 0);
})();
