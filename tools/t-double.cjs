/* Sonda del doble clic y del doble envío (V1.16).
   ============================================================
   Lo que se mide, y por qué así:

   Un clic de más no puede hacer el trabajo dos veces. La línea que
   separa lo que se prueba de lo que no es **si la acción cuenta o no**:

     · **Acciones que no cuentan** (abrir, generar, enviar): pulsarlas
       dos veces seguidas tiene que dejar **lo mismo** que pulsarlas una.
       Cargar un ejemplo dos veces no deja seis piezas, deja tres; abrir
       un cuadro de diálogo dos veces no deja dos diálogos, deja uno.
       Son las que dan «duplicados».

     · **Acciones que sí cuentan** (añadir una pieza): dos clics son dos
       piezas, y eso es correcto. Lo que no puede pasar es que un clic
       añada dos —un oyente enganchado dos veces, un botón dentro de
       otro—, así que aquí se mide que **un clic = una pieza** y se
       comprueba con dos clics seguidos: dos, ni una ni cuatro.

   Qué se abre:

     A · el Traductor  — doble clic en un ejemplo del menú Archivo.
     B · el Digital    — doble clic en «Generar circuito» y en «Añadir LED».
     C · Mis proyectos — doble clic en «Proyecto nuevo» (abre un diálogo).
     D · la entrada    — **sin verificar**: `login.html` está en vuelo de la
         otra mano (COORDINACION.md §3) y no se toca ni se mide.

   No levanta servidor: usa `BW_URL` (por defecto el 3000).
*/
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const SHOT = process.env.BW_SHOT || 'shots';
const REF = 'demo-breadwire';

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

/* Abre una página con idioma y tutorial sembrados (el tutorial se abre solo
   en la primera visita y tapa la esquina). La puerta la siembra `_pw.cjs`. */
async function abrir(browser, ruta, ancho = 1280, alto = 800, extraInit) {
  const page = await browser.newPage({ viewport: { width: ancho, height: alto } });
  await page.addInitScript(extraInit || (() => {}));
  await page.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
    } catch (_) { /* nada */ }
  });
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  await page.goto(BASE + ruta, { waitUntil: 'domcontentloaded' });
  return { page, errores };
}

/* Sesión de mentira, como la que deja el SDK: hace falta para que la rejilla
   de «Mis proyectos» sustituya a la puerta y el botón exista. */
const SEMBRAR_SESION = ([ref]) => {
  try {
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
    window.__BW_SUPABASE__ = { url: 'https://' + ref + '.supabase.co', anonKey: 'anon-de-mentira' };
  } catch (_) { /* nada */ }
};

/* La nube de mentira: sólo hay que contestar la lista de proyectos. */
async function nubeVacia(page) {
  await page.route('**://' + REF + '.supabase.co/**', r => {
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'access-control-expose-headers': 'Content-Range'
    };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors, body: '' });
    return r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: '[]' });
  });
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    /* ---------- A · el Traductor ---------- */
    console.log('\nA · el Traductor: cargar un ejemplo dos veces');
    {
      const { page, errores } = await abrir(browser, '/index.html');
      await page.waitForSelector('#svg', { timeout: 15000 });
      await page.locator('#btnFile').click();
      await page.waitForSelector('#miExample', { state: 'visible', timeout: 5000 });
      await page.locator('#miExample').dblclick();
      await page.waitForTimeout(400);
      const comps = await page.locator('#svg g.comp').count();
      check('A · el ejemplo cargado dos veces tiene 3 piezas, no 6', comps === 3, comps);
      await page.screenshot({ path: SHOT + '/t-double-a-1280.png' });

      /* A 375 px, lo mismo: doble clic en «Limpiar todo» no deja el
         esquema a medias ni revienta. */
      await page.setViewportSize({ width: 375, height: 720 });
      await page.waitForTimeout(250);
      await page.evaluate(() => document.getElementById('btnClear').click());
      await page.waitForTimeout(80);
      await page.evaluate(() => document.getElementById('btnClear').click());
      await page.waitForTimeout(300);
      const tras = await page.locator('#svg g.comp').count();
      check('A · a 375, dos clics en «Limpiar todo» dejan el esquema vacío', tras === 0, tras);
      await page.screenshot({ path: SHOT + '/t-double-a-375.png' });
      check('A · sin errores de consola', errores.length === 0, errores[0] || '');
    }

    /* ---------- B · el Digital ---------- */
    console.log('\nB · el Digital: generar y añadir');
    {
      const { page, errores } = await abrir(browser, '/digital.html');
      await page.waitForFunction(() => window.__bwsch && window.__bwlab, { timeout: 15000 });

      /* Lo que no cuenta: «Generar circuito» dos veces deja el mismo
         circuito que una. Con la tabla a unos se ve que hay circuito. */
      await page.locator('#btnAll1').click();
      await page.waitForTimeout(150);
      await page.locator('#btnGen').click();
      await page.waitForTimeout(300);
      const n1 = await page.evaluate(() => window.__bwsch.comps().length);
      await page.locator('#btnGen2').dblclick();
      await page.waitForTimeout(300);
      const n2 = await page.evaluate(() => window.__bwsch.comps().length);
      check('B · el circuito generado tiene piezas (la prueba no es vacía)', n1 > 0, n1);
      check('B · generar dos veces seguidas no duplica el circuito', n2 === n1, { unClic: n1, dosClics: n2 });

      /* Lo que cuenta: un clic en «Añadir LED» añade un LED. Con dos clics
         seguidos tienen que ser dos, nunca cuatro. */
      await page.locator('#tab2d').click();
      await page.waitForSelector('#btnAddLed', { state: 'visible', timeout: 5000 });
      const leds = () => page.evaluate(() => window.__bwlab().comps.filter(c => c.kind === 'led').length);
      const antes = await leds();
      await page.locator('#btnAddLed').dblclick();
      await page.waitForTimeout(250);
      const despues = await leds();
      check('B · dos clics en «Añadir LED» añaden 2 LED (no 1, no 4)', despues - antes === 2, despues - antes);
      await page.screenshot({ path: SHOT + '/t-double-b-1280.png' });
      check('B · sin errores de consola', errores.length === 0, errores[0] || '');
    }

    /* ---------- C · Mis proyectos ---------- */
    console.log('\nC · Mis proyectos: «Proyecto nuevo» dos veces');
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.addInitScript(SEMBRAR_SESION, [REF]);
      await page.addInitScript(() => {
        try {
          localStorage.setItem('wireboard.lang.v1', 'es');
          localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
        } catch (_) { /* nada */ }
      });
      const errores = [];
      page.on('pageerror', e => errores.push(e.message));
      await nubeVacia(page);
      await page.goto(BASE + '/projects.html', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#pjNewAnalog', { state: 'visible', timeout: 10000 });

      await page.locator('#pjNewAnalog').dblclick();
      await page.waitForTimeout(400);
      const dialogos = await page.locator('.pj-ask').count();
      check('C · doble clic en «Proyecto nuevo» abre un solo diálogo', dialogos === 1, dialogos);
      await page.screenshot({ path: SHOT + '/t-double-c-1280.png' });

      /* La convención sigue en pie: un clic suelto fuera del cuadro cancela.
         Si el arreglo se hubiera pasado de frenada, aquí quedaría abierto. */
      await page.locator('.bw-cloud-dlg').click({ position: { x: 20, y: 400 } });
      await page.waitForTimeout(250);
      check('C · un clic suelto fuera del cuadro sí cancela', (await page.locator('.pj-ask').count()) === 0);

      /* La página tocada, también a 375. */
      await page.setViewportSize({ width: 375, height: 720 });
      await page.waitForTimeout(250);
      await page.locator('#pjNewAnalog').dblclick();
      await page.waitForTimeout(400);
      check('C · a 375, el doble clic abre un solo diálogo', (await page.locator('.pj-ask').count()) === 1);
      await page.screenshot({ path: SHOT + '/t-double-c-375.png' });
      check('C · sin errores de consola', errores.length === 0, errores[0] || '');
    }

    /* ---------- D · la entrada ---------- */
    console.log('\nD · la entrada');
    console.log('sin verificar - login.html está en vuelo de la otra mano (COORDINACION.md §3)');
  } finally {
    await browser.close();
  }

  console.log('\n' + ok + ' ok, ' + bad + ' fallos');
  process.exit(bad ? 1 : 0);
})();
