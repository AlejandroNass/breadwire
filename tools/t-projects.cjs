/* Sonda de «Mis proyectos» (plan 01, L-11 y L-12).
   ============================================================
   La rejilla de la cuenta no se puede probar de verdad sin un Supabase
   detrás, así que aquí se simulan las dos piezas que hablan con la red:
   la sesión (una entrada en `localStorage` como la que deja el SDK) y
   las respuestas REST/Storage. Todo lo demás es la app real: `cloud.js`,
   `projects-page.js`, el DOM y el CSS.

   Lo que se mide:

   A · SIN configuración: la puerta, sin descargar el SDK y sin errores.
   B · CON configuración y sin sesión: la puerta ofrece entrar y lleva a
       `login.html?next=projects.html`.
   C · CON sesión: la rejilla pinta las tarjetas, el buscador, el filtro
       y las carpetas filtran, «⋯» abre el menú, renombrar escribe en la
       nube y borrar se puede deshacer.
   D · La vista pública (`?p=<id>`) enseña el proyecto y ofrece copiarlo.
   E · En los tres idiomas, y a 360 px sin scroll horizontal.

   Trampa: cada apartado estrena **contexto**. El `localStorage` es por
   origen, así que reutilizar el contexto deja la sesión del apartado C
   metida en el E y la puerta se comprueba sin querer sobre una página
   que ya está en la rejilla.

   Uso:  node tools/t-projects.cjs        (host en BW_URL o :3000) */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const REF = 'demo-breadwire';

let ok = 0;
let fallos = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('  ok   ' + nombre + (extra ? '  · ' + extra : '')); }
  else { fallos++; console.log('  FALLA ' + nombre + (extra ? '  · ' + extra : '')); }
}

const FAKE = { url: 'https://' + REF + '.supabase.co', anonKey: 'anon-de-mentira' };

/* Miniatura de verdad (PNG de 1×1) para que el <img> cargue. */
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/* ---------- la nube de mentira ----------
   Una sola ruta para todo el host de mentira: así también se contestan
   las llamadas de `auth/v1` que el SDK pueda hacer por su cuenta y no
   queda ninguna petición real saliendo a internet. */
function fakeCloud() {
  const now = Date.now();
  const iso = ms => new Date(ms).toISOString();
  const rows = [
    { id: 'p-1', owner: 'u-1', kind: 'analog', title: 'Divisor de tensión', folder: null,
      thumb_path: 'u-1/p-1.webp', is_public: false, remix_of: null,
      updated_at: iso(now - 60_000), created_at: iso(now - 900_000),
      data: { app: 'breadwire', format: 1, kind: 'analog', title: 'Divisor de tensión', analog: {} } },
    { id: 'p-2', owner: 'u-1', kind: 'digital', title: 'Contador binario', folder: 'Clase',
      thumb_path: null, is_public: true, remix_of: null,
      updated_at: iso(now - 3_600_000), created_at: iso(now - 7_200_000),
      data: { app: 'breadwire', format: 1, kind: 'digital', title: 'Contador binario', digital: { pinmap: null } } },
    { id: 'p-3', owner: 'u-1', kind: 'analog', title: 'Parpadeo con 555', folder: 'Clase',
      thumb_path: null, is_public: false, remix_of: null,
      updated_at: iso(now - 86_400_000), created_at: iso(now - 86_400_000),
      data: { app: 'breadwire', format: 1, kind: 'analog', title: 'Parpadeo con 555', analog: {} } },
    /* Público y de OTRA persona: la RLS lo deja leer, así que la nube de
       verdad lo devolvería en un listado sin `owner=eq.`. No puede salir
       en «Mis proyectos» ni en «Exportar mis datos». */
    { id: 'p-9', owner: 'u-otro', kind: 'analog', title: 'Proyecto ajeno', folder: null,
      thumb_path: null, is_public: true, remix_of: null,
      updated_at: iso(now - 30_000), created_at: iso(now - 30_000),
      data: { app: 'breadwire', format: 1, kind: 'analog', title: 'Proyecto ajeno', analog: {} } }
  ];
  const calls = [];

  const LIST_COLS = ['id', 'owner', 'kind', 'title', 'folder', 'thumb_path', 'is_public', 'remix_of', 'updated_at', 'created_at'];
  const brief = r => { const o = {}; for (const k of LIST_COLS) o[k] = r[k]; return o; };

  function route(page) {
    return page.route('**://' + REF + '.supabase.co/**', async r => {
      const req = r.request();
      const url = new URL(req.url());
      const method = req.method();
      calls.push(method + ' ' + url.pathname + (url.search || ''));
      const json = (status, body) => r.fulfill({
        status,
        contentType: 'application/json',
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
          'access-control-expose-headers': 'Content-Range'
        },
        body: body === null ? '' : JSON.stringify(body)
      });

      if (method === 'OPTIONS') return json(204, null);

      /* Miniaturas: URL firmada que apunta a un PNG diminuto. */
      if (url.pathname.startsWith('/storage/v1/')) {
        return json(200, { signedURL: PIXEL, Key: url.pathname.split('/').pop() });
      }

      if (url.pathname !== '/rest/v1/projects') {
        /* auth/v1 y cualquier otra cosa: respuesta vacía y a seguir. */
        return json(200, {});
      }

      const idFilter = url.searchParams.get('id');
      const id = idFilter ? idFilter.replace(/^eq\./, '') : null;
      const select = url.searchParams.get('select') || '';

      if (method === 'GET') {
        if (select === '*') {
          const row = rows.find(x => x.id === id);
          return json(200, row ? [row] : []);
        }
        /* Como la RLS real: lo propio y lo público de cualquiera. */
        let out = rows.filter(x => x.owner === 'u-1' || x.is_public);
        const owner = url.searchParams.get('owner');
        if (owner) out = out.filter(x => x.owner === owner.replace(/^eq\./, ''));
        const kind = url.searchParams.get('kind');
        if (kind) out = out.filter(x => x.kind === kind.replace(/^eq\./, ''));
        const folder = url.searchParams.get('folder');
        if (folder) out = out.filter(x => x.folder === folder.replace(/^eq\./, ''));
        const title = url.searchParams.get('title');
        if (title) {
          const q = title.replace(/^ilike\./, '').replace(/%/g, '').toLowerCase();
          out = out.filter(x => String(x.title).toLowerCase().includes(q));
        }
        out.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
        const limit = Number(url.searchParams.get('limit')) || out.length;
        const offset = Number(url.searchParams.get('offset')) || 0;
        return json(200, out.slice(offset, offset + limit).map(brief));
      }

      if (method === 'PATCH') {
        const row = rows.find(x => x.id === id);
        if (!row) return json(200, []);
        Object.assign(row, JSON.parse(req.postData() || '{}'), { updated_at: new Date().toISOString() });
        return json(200, [brief(row)]);
      }

      if (method === 'POST') {
        const body = JSON.parse(req.postData() || '{}');
        const row = Object.assign({
          folder: null, is_public: false, thumb_path: null, remix_of: null,
          created_at: new Date().toISOString()
        }, body, { updated_at: new Date().toISOString() });
        if (!row.id) row.id = 'p-new-' + (rows.length + 1);
        rows.push(row);
        return json(201, row);
      }

      if (method === 'DELETE') {
        const i = rows.findIndex(x => x.id === id);
        if (i >= 0) rows.splice(i, 1);
        return json(204, null);
      }

      return json(200, {});
    });
  }

  return { rows, calls, route };
}

/* ---------- una página con (o sin) sesión ---------- */
async function newPage(browser, opts = {}) {
  /* Contexto nuevo por apartado: el `localStorage` no se hereda. */
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 860 } });
  const p = await ctx.newPage();
  const errs = [];
  const sdk = [];
  const outside = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('request', r => {
    const u = r.url();
    if (/\/vendor\/supabase-js\//.test(u)) sdk.push(u);
    if (!/^https?:/i.test(u)) return;
    if (/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/i.test(u)) return;
    if (u.includes(REF + '.supabase.co')) return;
    outside.push(u.replace(/\?.*$/, ''));
  });
  await p.addInitScript(([lang, fake, ref, withSession]) => {
    try {
      localStorage.setItem('wireboard.lang.v1', lang);
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
      if (withSession) {
        /* Lo que deja el SDK tras entrar: un JWT con la caducidad lejos y
           el usuario dentro. `getSession()` no llama a nadie. */
        const b64 = o => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        const exp = Math.floor(Date.now() / 1000) + 3600;
        const token = b64({ alg: 'HS256', typ: 'JWT' }) + '.' +
          b64({ sub: 'u-1', exp, role: 'authenticated', email: 'ana@ejemplo.com' }) + '.firma';
        localStorage.setItem('sb-' + ref + '-auth-token', JSON.stringify({
          access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r-1',
          user: {
            id: 'u-1', aud: 'authenticated', role: 'authenticated', email: 'ana@ejemplo.com',
            app_metadata: { provider: 'google' }, user_metadata: { full_name: 'Ana Pérez' }
          }
        }));
      }
    } catch (_) {}
    if (fake) window.__BW_SUPABASE__ = fake;
  }, [opts.lang || 'es', opts.fake ? FAKE : null, REF, !!opts.session]);
  return { ctx, p, errs, sdk, outside };
}

const hscroll = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });

  /* ---------- A · sin configuración ---------- */
  console.log('\nA · sin configuración');
  {
    const { ctx, p, errs, sdk, outside } = await newPage(browser, { lang: 'es' });
    await p.goto(BASE + '/projects.html', { waitUntil: 'load' });
    await p.waitForTimeout(900);
    check('se enseña la puerta', await p.locator('#pjGate').isVisible());
    check('la rejilla no se enseña', !(await p.locator('#pjMain').isVisible()));
    const txt = (await p.locator('#pjGateText').textContent() || '').trim();
    check('dice que no hay cuenta', /no está disponible/i.test(txt), txt);
    const href = await p.locator('#pjGateBtn').getAttribute('href');
    check('el botón vuelve a la portada', href === 'home.html', href);
    check('el SDK no se descarga', sdk.length === 0, sdk.length + ' peticiones');
    check('sin peticiones fuera de casa', outside.length === 0, outside.slice(0, 2).join(' '));
    check('sin errores de consola', errs.length === 0, errs[0] || '');
    await ctx.close();
  }

  /* ---------- B · con configuración y sin sesión ---------- */
  console.log('\nB · con configuración, sin sesión');
  {
    const { ctx, p, errs } = await newPage(browser, { lang: 'es', fake: true });
    await p.goto(BASE + '/projects.html', { waitUntil: 'load' });
    await p.waitForTimeout(1200);
    check('se enseña la puerta', await p.locator('#pjGate').isVisible());
    const txt = (await p.locator('#pjGateText').textContent() || '').trim();
    check('pide entrar', /Entra en tu cuenta/i.test(txt), txt);
    const btn = p.locator('#pjGateBtn');
    check('el botón dice «Iniciar sesión»', (await btn.textContent() || '').trim() === 'Iniciar sesión');
    check('y lleva a login.html con la vuelta', (await btn.getAttribute('href')) === 'login.html?next=projects.html');
    check('sin errores de consola', errs.length === 0, errs[0] || '');
    await ctx.close();
  }

  /* ---------- C · con sesión: la rejilla de verdad ---------- */
  console.log('\nC · con sesión (REST simulado)');
  {
    const cloud = fakeCloud();
    const { ctx, p, errs } = await newPage(browser, { lang: 'es', fake: true, session: true });
    await cloud.route(p);
    await p.goto(BASE + '/projects.html', { waitUntil: 'load' });
    await p.waitForSelector('.pj-card', { timeout: 8000 });
    check('la rejilla sustituye a la puerta', !(await p.locator('#pjGate').isVisible()));
    check('pinta las tres tarjetas', await p.locator('.pj-card').count() === 3);
    const titulos = await p.locator('.pj-title').allTextContents();
    check('con sus títulos', titulos.includes('Divisor de tensión') && titulos.includes('Contador binario'), titulos.join(' / '));
    check('la primera es la más reciente', titulos[0] === 'Divisor de tensión', titulos[0]);
    check('no se cuela el proyecto público de otra persona', !titulos.includes('Proyecto ajeno'));
    check('el listado pide solo lo propio (owner=eq.)', cloud.calls.some(c => /\/rest\/v1\/projects\?.*owner=eq\.u-1/.test(c)));
    check('quién ha entrado', /Ana Pérez/.test(await p.locator('#pjWho').textContent() || ''));
    check('la miniatura carga', await p.locator('.pj-card[data-id="p-1"] img.pj-img').count() === 1);
    check('sin miniatura, el hueco con dibujo', await p.locator('.pj-card[data-id="p-2"] .pj-ph svg').count() === 1);
    check('marca el proyecto público', await p.locator('.pj-card[data-id="p-2"] .pj-pub').count() === 1);
    check('cuenta los proyectos', /\d+ proyectos/.test(await p.locator('#pjCount').textContent() || ''));
    check('las carpetas se pintan', await p.locator('#pjFolders button[data-folder="Clase"]').count() === 1);

    /* filtro por tipo */
    await p.selectOption('#pjFilter', 'digital');
    await p.waitForTimeout(500);
    check('el filtro deja los digitales', await p.locator('.pj-card').count() === 1);
    await p.selectOption('#pjFilter', 'all');
    await p.waitForTimeout(500);

    /* buscador */
    await p.fill('#pjSearch', '555');
    await p.waitForTimeout(800);
    check('el buscador encuentra por nombre', await p.locator('.pj-card').count() === 1);
    check('y es el que toca', (await p.locator('.pj-title').textContent() || '').includes('555'));
    await p.fill('#pjSearch', '');
    await p.waitForTimeout(800);
    check('al vaciar vuelven todos', await p.locator('.pj-card').count() === 3);

    /* carpetas */
    await p.locator('#pjFolders button[data-folder="Clase"]').click();
    await p.waitForTimeout(300);
    check('la carpeta filtra', await p.locator('.pj-card').count() === 2);
    await p.locator('#pjFolders button[data-folder=""]').click();
    await p.waitForTimeout(300);

    /* menú «⋯» */
    await p.locator('.pj-card[data-id="p-1"] .pj-more').click();
    await p.waitForTimeout(200);
    check('el menú de la tarjeta se abre', await p.locator('.pj-card[data-id="p-1"] .pj-pop').isVisible());
    check('con sus seis acciones', await p.locator('.pj-card[data-id="p-1"] .pj-pop button').count() === 6);

    /* renombrar */
    await p.locator('.pj-card[data-id="p-1"] [data-act="rename"]').click();
    await p.waitForSelector('.pj-ask');
    await p.fill('#pjAskInput', 'Divisor nuevo');
    await p.locator('.pj-ask button[type="submit"]').click();
    await p.waitForTimeout(900);
    check('renombrar se ve en la tarjeta', (await p.locator('.pj-card[data-id="p-1"] .pj-title').textContent() || '').trim() === 'Divisor nuevo');
    check('y viaja a la nube', cloud.calls.some(c => c.startsWith('PATCH')), (cloud.calls.find(c => c.startsWith('PATCH')) || '').slice(0, 48));

    /* borrar + deshacer */
    await p.locator('.pj-card[data-id="p-3"] .pj-more').click();
    await p.locator('.pj-card[data-id="p-3"] [data-act="del"]').click();
    await p.waitForTimeout(700);
    check('borrar quita la tarjeta', await p.locator('.pj-card[data-id="p-3"]').count() === 0);
    check('y ofrece deshacer', await p.locator('#pjToast [data-undo]').isVisible());
    await p.locator('#pjToast [data-undo]').click();
    await p.waitForTimeout(1400);
    check('deshacer la devuelve', await p.locator('.pj-card[data-id="p-3"]').count() === 1);
    check('sin errores de consola', errs.length === 0, errs[0] || '');
    await ctx.close();
  }

  /* ---------- D · la vista pública ---------- */
  console.log('\nD · vista pública (?p=)');
  {
    const cloud = fakeCloud();
    const { ctx, p, errs } = await newPage(browser, { lang: 'es', fake: true, session: true });
    await cloud.route(p);
    await p.goto(BASE + '/projects.html?p=p-2', { waitUntil: 'load' });
    await p.waitForTimeout(1500);
    check('se enseña la vista pública', await p.locator('#pjPublic').isVisible());
    check('la rejilla no', !(await p.locator('#pjMain').isVisible()));
    const h = (await p.locator('#pjPublic h2').textContent() || '').trim();
    check('con el título del proyecto', h === 'Contador binario', h);
    check('y el botón de copiar', await p.locator('#pjPublic [data-pub="copy"]').count() === 1);
    check('sin errores de consola', errs.length === 0, errs[0] || '');
    await ctx.close();
  }

  /* ---------- E · idiomas y móvil ---------- */
  console.log('\nE · idiomas y 360 px');
  for (const [lang, puerta, entrar] of [
    ['es', 'Entra en tu cuenta', 'Iniciar sesión'],
    ['en', 'Sign in to your account', 'Sign in'],
    ['ja', 'アカウントにサインイン', 'ログイン']
  ]) {
    const { ctx, p, errs } = await newPage(browser, { lang, fake: true });
    await p.goto(BASE + '/projects.html', { waitUntil: 'load' });
    await p.waitForTimeout(1100);
    check(lang + ' · la puerta está traducida', await p.locator('#pjGate').isVisible());
    const txt = (await p.locator('#pjGateText').textContent() || '').trim();
    check(lang + ' · el texto también', txt.includes(puerta), txt);
    const b = (await p.locator('#pjGateBtn').textContent() || '').trim();
    check(lang + ' · el botón también', b === entrar, b);
    await p.setViewportSize({ width: 360, height: 720 });
    await p.waitForTimeout(250);
    const sc = await hscroll(p);
    check(lang + ' · 360 px sin scroll horizontal', sc <= 1, sc + ' px');
    check(lang + ' · sin errores', errs.length === 0, errs[0] || '');
    await ctx.close();
  }

  /* La rejilla también se traduce: se comprueba en inglés, con sesión. */
  {
    const cloud = fakeCloud();
    const { ctx, p, errs } = await newPage(browser, { lang: 'en', fake: true, session: true });
    await cloud.route(p);
    await p.goto(BASE + '/projects.html', { waitUntil: 'load' });
    await p.waitForSelector('.pj-card', { timeout: 8000 });
    check('en · el tipo de proyecto se traduce', (await p.locator('.pj-card[data-id="p-1"] .pj-kind').textContent() || '').trim() === 'Analog');
    check('en · «editado» se traduce', /edited/.test(await p.locator('.pj-card[data-id="p-1"] .pj-when').textContent() || ''));
    check('en · el público se traduce', (await p.locator('.pj-card[data-id="p-2"] .pj-pub').textContent() || '').trim() === 'Public');
    await p.setViewportSize({ width: 360, height: 720 });
    await p.waitForTimeout(300);
    const sc = await hscroll(p);
    check('en · rejilla a 360 px sin scroll', sc <= 1, sc + ' px');
    check('en · sin errores', errs.length === 0, errs[0] || '');
    await ctx.close();
  }

  /* ---------- F · la miniatura: dibujo y subida ---------- */
  console.log('\nF · miniatura (L-12)');
  {
    const cloud = fakeCloud();
    const { ctx, p, errs } = await newPage(browser, { lang: 'es', fake: true, session: true });
    await cloud.route(p);
    await p.goto(BASE + '/projects.html', { waitUntil: 'load' });
    await p.waitForTimeout(900);

    /* El lienzo se pinta de verdad: más de un color en los píxeles. */
    const pintado = await p.evaluate(async () => {
      const m = await import('./js/auth/thumb.js');
      const proj = { kind: 'analog', analog: { editor: {
        comps: [{ x: 0, y: 0, type: 'resistor' }, { x: 40, y: 20, type: 'dip' }],
        wires: [{ pts: [{ x: 0, y: 0 }, { x: 40, y: 20 }] }]
      } } };
      const cv = document.createElement('canvas');
      const okDraw = m.drawThumb(cv, m.thumbShapes(proj), 480, 300);
      const g = cv.getContext('2d');
      const d = g.getImageData(0, 0, 480, 300).data;
      const cols = new Set();
      for (let i = 0; i < d.length; i += 4 * 97) cols.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
      return { okDraw, colors: cols.size };
    });
    check('el lienzo se pinta', pintado.okDraw === true);
    check('y no sale en blanco', pintado.colors > 3, pintado.colors + ' colores');

    /* La miniatura sale como Blob de imagen y se puede subir. */
    const subida = await p.evaluate(async () => {
      const { session } = await import('./js/auth/session.js');
      const { cloud, setCloudUser } = await import('./js/auth/cloud.js');
      const { renderThumb } = await import('./js/auth/thumb.js');
      await session.ready();
      setCloudUser(session.currentUser());
      const proj = {
        app: 'breadwire', format: 1, kind: 'analog', title: 'Con miniatura',
        analog: { editor: {
          comps: [{ x: 0, y: 0, type: 'resistor' }, { x: 40, y: 20, type: 'dip' }],
          wires: [{ pts: [{ x: 0, y: 0 }, { x: 40, y: 20 }] }]
        } }
      };
      const blob = await renderThumb(proj);
      const res = await cloud().saveProject({ title: 'Con miniatura', kind: 'analog', project: proj, thumbBlob: blob });
      return { type: blob ? blob.type : null, size: blob ? blob.size : 0, ok: res.ok, id: res.id || null };
    });
    check('la miniatura es una imagen', /^image\/(webp|png)$/.test(subida.type || ''), subida.type);
    check('y no está vacía', subida.size > 100, subida.size + ' bytes');
    check('el proyecto se guarda', subida.ok === true, subida.id || '');
    check('la miniatura se sube al almacén',
      cloud.calls.some(c => /POST \/storage\/v1\/object\/thumbs\//.test(c)),
      (cloud.calls.find(c => /object\/thumbs\//.test(c)) || '').slice(0, 64));
    check('y queda apuntada en la fila',
      cloud.calls.some(c => c.startsWith('PATCH')), 'PATCH tras la subida');
    check('sin errores de consola', errs.length === 0, errs[0] || '');
    await ctx.close();
  }

  /* ---------- G · el bloque «Tu cuenta» con sesión (L-14) ---------- */
  console.log('\nG · «Tu cuenta» con sesión');
  {
    const cloud = fakeCloud();
    const { ctx, p, errs } = await newPage(browser, { lang: 'es', fake: true, session: true });
    await cloud.route(p);
    await p.goto(BASE + '/projects.html', { waitUntil: 'load' });
    await p.waitForSelector('.pj-card', { timeout: 8000 });
    await p.locator('#themeGear').click();
    await p.waitForSelector('[data-group="account"]', { timeout: 5000 });
    await p.locator('[data-group="account"] .sp-group-head').click();
    await p.waitForTimeout(250);

    const acts = await p.locator('[data-group="account"] [data-acc]').evaluateAll(
      els => els.map(e => e.getAttribute('data-acc')));
    check('ofrece «Mis proyectos»', acts.includes('projects'), acts.join(','));
    check('ofrece exportar', acts.includes('export'));
    check('ofrece cerrar sesión', acts.includes('signout'));
    check('ofrece borrar la cuenta', acts.includes('delete'));
    check('y no ofrece entrar', !acts.includes('signin'));
    const quien = (await p.locator('[data-group="account"] .sp-acc-txt b').textContent() || '').trim();
    check('enseña quién ha entrado', quien === 'Ana Pérez', quien);
    check('el botón de borrar va marcado como peligro',
      await p.locator('[data-group="account"] [data-acc="delete"].danger').count() === 1);

    /* Borrar la cuenta: primero pide el correo, y un correo que no
       coincide no borra nada. */
    await p.locator('[data-group="account"] [data-acc="delete"]').click();
    await p.waitForSelector('#bwDelMail', { timeout: 4000 });
    check('pide el correo para confirmar', await p.locator('#bwDelMail').isVisible());
    await p.fill('#bwDelMail', 'otro@ejemplo.com');
    await p.locator('.bw-cloud-card button[type="submit"]').click();
    await p.waitForTimeout(600);
    const nota = (await p.locator('[data-group="account"] .sp-acc-note').textContent() || '').trim();
    check('un correo que no coincide no borra', /no coincide/i.test(nota), nota);
    check('y no se llamó a la función de borrado',
      !cloud.calls.some(c => /functions\/v1\/delete-account/.test(c)));
    check('sin errores de consola', errs.length === 0, errs[0] || '');
    await ctx.close();
  }

  await browser.close();
  console.log('\n' + (fallos ? 'FALLOS: ' + fallos : 'todo ok') + '  (' + ok + ' ok, ' + fallos + ' fallos)');
  process.exit(fallos ? 1 : 0);
})();
