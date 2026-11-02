/* Móvil de verdad (V1.17): la app se usa con el pulgar.
 * ------------------------------------------------------------------
 * 375 px de ancho (un móvil de verdad, no el 390 de la maqueta), y cuatro
 * cosas que se miden sobre lo que **se pinta**:
 *
 *  1. Nada se sale de la pantalla (ni scroll lateral ni una caja que cruce
 *     el borde de la maquetación).
 *  2. Todo objetivo mide **≥ 44 px** en su lado corto —la talla del pulgar,
 *     más exigente que los 40 de `DISENO.md` §4: manda la ficha V1.17—.
 *  3. **Nada al borde**: ningún control queda pegado al canto de la pantalla
 *     (a menos de 2 px), fuera de los carruseles que recortan a propósito.
 *  4. Un **recorrido completo**: abrir un ejemplo, cambiar de vista, mover el
 *     zoom, generar el digital y abrir la tuerca, comprobando tras cada paso
 *     que lo que aparece (menús, paneles, diálogos) cae **dentro** de la
 *     ventana y que la consola sigue limpia.
 *
 * Trampas de esta sonda (leer antes de tocarla):
 *  1. `page.touchscreen` sólo sabe tocar. Para dos dedos hay que ir por CDP
 *     (`Input.dispatchTouchEvent`), que es lo único que manda varios puntos
 *     a la vez y en el mismo instante.
 *  2. El gesto se mide por lo que **se ve**: `#zoomLevel` y el `transform`
 *     de `#canvasInner`. La app no expone su estado, y añadirle un global
 *     para la sonda sería cambiar el producto para que pase la prueba.
 *  3. Un enlace dentro de un párrafo (los legales) no es un botón: no se le
 *     piden 44 px. Sólo se miden `button`, `[role=button]` y los `.chip` y
 *     `.step-tab` de la paleta y la navegación.
 *  4. Un control que se sale **dentro** de una caja que recorta o desplaza no
 *     está «al borde»: el carrusel de la paleta se desplaza a propósito. Sólo
 *     cuenta lo que se sale del flujo de la página.
 *  5. Los botones de cerrar un aviso (`.notice-close`, `.sb-close`,
 *     `.sp-close`) se quedan pequeños a propósito: van en una esquina y hacen
 *     falta. Se declaran y la sonda los informa, pero no falla por ellos.
 */
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const SHOT = process.env.BW_SHOT || 'shots';
const ANCHO = 375, ALTO = 720;
const MIN = 44;

let ok = 0, bad = 0;
const check = (n, c, i) => { if (c) { ok++; console.log('ok  - ' + n); }
  else { bad++; console.log('FALLO - ' + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); } };

const PAGINAS = ['index.html', 'protoboard.html', 'protoboard3d.html', 'digital.html',
  'home.html', 'start.html', 'login.html', 'projects.html', 'privacidad.html',
  'condiciones.html', 'simulador.html', 'clase.html'];

/* Botones que a propósito son más pequeños que un dedo (los de cerrar un
   aviso, la «×»): se declaran aquí y la sonda los informa pero no falla. */
const PEQUENOS_A_PROPOSITO = ['notice-close', 'sb-close', 'sp-close'];

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({
    viewport: { width: ANCHO, height: ALTO },
    screen: { width: ANCHO, height: ALTO },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
    localStorage.setItem('wireboard.tutorial.home.v1', '1');
  });

  /* ---------- 1 · nada se sale de la pantalla ---------- */
  const desbordes = [];
  for (const pg of PAGINAS) {
    await p.goto(BASE + '/' + pg, { waitUntil: 'load' });
    await p.waitForTimeout(pg === 'digital.html' ? 1000 : 400);
    const r = await p.evaluate(() => {
      const de = document.documentElement;
      const ancho = window.innerWidth;
      const recortado = e => {
        for (let n = e.parentElement; n && n.nodeType === 1; n = n.parentElement) {
          if (getComputedStyle(n).overflowX !== 'visible') return true;
        }
        return false;
      };
      const anchos = [...document.querySelectorAll('body *')]
        .filter(e => {
          const s = getComputedStyle(e);
          if (s.display === 'none' || s.visibility === 'hidden') return false;
          if (e.closest('[hidden]')) return false;
          const b = e.getBoundingClientRect();
          return b.width > 0 && b.right > ancho + 1 && !recortado(e);
        })
        .map(e => ({ sel: (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0]),
          der: Math.round(e.getBoundingClientRect().right) }));
      return { scroll: de.scrollWidth, ancho, anchos: anchos.slice(0, 5) };
    });
    console.log(pg + ': scrollWidth ' + r.scroll + ' / ventana ' + r.ancho
      + (r.anchos.length ? ' · se salen ' + JSON.stringify(r.anchos) : ''));
    /* `window.innerWidth` es el viewport de **maquetación**: si algo no cabe,
       Chrome lo ensancha en vez de desbordar, y comparar `scrollWidth` con
       `innerWidth` no ve nada. Hay que comparar con el ancho pedido. */
    if (r.scroll > r.ancho + 1 || r.ancho > ANCHO + 1 || r.anchos.length) desbordes.push([pg, r]);
  }
  check('ninguna página se desborda a lo ancho en un móvil de 375', desbordes.length === 0,
    desbordes.map(([pg, r]) => [pg, 'ventana ' + r.ancho, r.anchos]));

  /* ---------- 2 · objetivos del tamaño del pulgar (≥ 44 px) ---------- */
  const pequenos = [];
  for (const pg of PAGINAS) {
    await p.goto(BASE + '/' + pg, { waitUntil: 'load' });
    await p.waitForTimeout(pg === 'digital.html' ? 1000 : 400);
    const r = await p.evaluate(excluir => {
      const out = [];
      const cand = [...document.querySelectorAll('button,[role=button],.chip,.step-tab')];
      for (const e of cand) {
        const s = getComputedStyle(e);
        if (s.display === 'none' || s.visibility === 'hidden') continue;
        if (e.closest('[hidden]')) continue;
        const b = e.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) continue;
        if (excluir.some(c => e.classList.contains(c))) continue;
        if (Math.min(b.width, b.height) < 43.5) {
          out.push({ id: e.id || null, cls: String(e.className).slice(0, 30),
            w: Math.round(b.width), h: Math.round(b.height),
            txt: (e.textContent || '').trim().slice(0, 18) });
        }
      }
      return { total: cand.length, out: out.slice(0, 8), n: out.length };
    }, PEQUENOS_A_PROPOSITO);
    console.log(pg + ': ' + r.total + ' controles, ' + r.n + ' por debajo de ' + MIN + ' px');
    if (r.n) pequenos.push([pg, r.out]);
  }
  check('los objetivos llegan a ' + MIN + ' px en el lado corto', pequenos.length === 0, pequenos);

  /* ---------- 3 · nada pegado al canto de la pantalla ---------- */
  const alBorde = [];
  for (const pg of PAGINAS) {
    await p.goto(BASE + '/' + pg, { waitUntil: 'load' });
    await p.waitForTimeout(pg === 'digital.html' ? 1000 : 400);
    const r = await p.evaluate(excluir => {
      const W = window.innerWidth, out = [];
      const recortado = e => {
        for (let n = e.parentElement; n && n.nodeType === 1; n = n.parentElement) {
          if (getComputedStyle(n).overflowX !== 'visible') return true;
        }
        return false;
      };
      const cand = [...document.querySelectorAll('button,[role=button],.chip,.step-tab')];
      for (const e of cand) {
        const s = getComputedStyle(e);
        if (s.display === 'none' || s.visibility === 'hidden') continue;
        if (e.closest('[hidden]')) continue;
        const b = e.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) continue;
        if (excluir.some(c => e.classList.contains(c))) continue;
        if (recortado(e)) continue;
        if (b.left < 2 || b.right > W - 2) {
          out.push({ id: e.id || null, cls: String(e.className).slice(0, 30),
            l: Math.round(b.left), r: Math.round(b.right), txt: (e.textContent || '').trim().slice(0, 16) });
        }
      }
      return { out: out.slice(0, 8), n: out.length };
    }, PEQUENOS_A_PROPOSITO);
    if (r.n) alBorde.push([pg, r.out]);
  }
  check('ningún control queda pegado al canto de la pantalla', alBorde.length === 0, alBorde);

  /* ---------- 4 · gestos en la placa 2D ---------- */
  await p.goto(BASE + '/protoboard.html', { waitUntil: 'load' });
  await p.waitForTimeout(700);
  const cdp = await ctx.newCDPSession(p);
  const toque = async (tipo, puntos) => {
    await cdp.send('Input.dispatchTouchEvent', {
      type: tipo,
      touchPoints: puntos.map((q, i) => ({ x: q.x, y: q.y, id: i + 1, radiusX: 12, radiusY: 12, force: 1 }))
    });
  };
  const caja = await p.evaluate(() => {
    const r = document.getElementById('canvasWrap').getBoundingClientRect();
    return { cx: Math.round(r.x + r.width / 2), cy: Math.round(r.y + r.height / 2) };
  });
  const estado = () => p.evaluate(() => ({
    zoom: (document.getElementById('zoomLevel') || {}).textContent || '',
    tr: document.getElementById('canvasInner').style.transform || ''
  }));

  const antes = await estado();

  /* Pellizco: dos dedos que se separan 120 px. */
  await toque('touchStart', [{ x: caja.cx - 30, y: caja.cy }, { x: caja.cx + 30, y: caja.cy }]);
  await p.waitForTimeout(40);
  for (let i = 1; i <= 6; i++) {
    const d = 30 + i * 10;
    await toque('touchMove', [{ x: caja.cx - d, y: caja.cy }, { x: caja.cx + d, y: caja.cy }]);
    await p.waitForTimeout(30);
  }
  await toque('touchEnd', []);
  await p.waitForTimeout(200);
  const trasPellizco = await estado();
  console.log('pellizco: ' + JSON.stringify(antes.zoom) + ' → ' + JSON.stringify(trasPellizco.zoom));
  check('el pellizco de dos dedos hace zoom', trasPellizco.zoom !== antes.zoom,
    { antes: antes.zoom, despues: trasPellizco.zoom });

  /* Un dedo: arrastre horizontal, la vista se desplaza. */
  const antesArrastre = await estado();
  await toque('touchStart', [{ x: caja.cx, y: caja.cy }]);
  await p.waitForTimeout(40);
  for (let i = 1; i <= 5; i++) {
    await toque('touchMove', [{ x: caja.cx + i * 14, y: caja.cy + i * 8 }]);
    await p.waitForTimeout(30);
  }
  await toque('touchEnd', []);
  await p.waitForTimeout(200);
  const trasArrastre = await estado();
  console.log('arrastre: ' + antesArrastre.tr + '  →  ' + trasArrastre.tr);
  check('un dedo arrastra la vista', trasArrastre.tr !== antesArrastre.tr,
    { antes: antesArrastre.tr, despues: trasArrastre.tr });

  /* La página no debe desplazarse mientras se arrastra la placa. */
  const tactil = await p.evaluate(() => getComputedStyle(document.getElementById('canvasWrap')).touchAction);
  console.log('touch-action del lienzo: ' + tactil);
  check('el lienzo se queda los gestos (touch-action)', tactil === 'none', tactil);

  /* ---------- 5 · recorrido completo a 375 ---------- */
  /* Lo que aparece al pulsar (panel, menú, diálogo) tiene que caer **dentro**
     de la ventana a lo ancho. Es lo que un móvil rompe: un panel `fixed` que se
     resuelve contra un lienzo con `transform` y se sale por un lado. El
     desplazamiento **vertical** no cuenta: una página larga se desplaza, eso es
     normal; lo que no puede es salirse por los lados. */
  const fuera = async () => p.evaluate(() => {
    const W = window.innerWidth, out = [];
    const recortado = e => {
      for (let n = e.parentElement; n && n.nodeType === 1; n = n.parentElement) {
        if (getComputedStyle(n).overflowX !== 'visible') return true;
      }
      return false;
    };
    const cand = [...document.querySelectorAll('button,[role=button],.chip,.step-tab,dialog,[class*=menu],[class*=panel],[class*=dd-]')];
    for (const e of cand) {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || s.pointerEvents === 'none') continue;
      if (e.closest('[hidden]')) continue;
      const b = e.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) continue;
      if (recortado(e)) continue;
      if (b.left < -1 || b.right > W + 1) {
        out.push({ id: e.id || null, cls: String(e.className).slice(0, 26),
          l: Math.round(b.left), r: Math.round(b.right) });
      }
    }
    return out.slice(0, 6);
  });
  const paso = async (nombre, fn) => {
    await fn();
    await p.waitForTimeout(350);
    const malos = await fuera();
    check('recorrido · ' + nombre, malos.length === 0, malos);
  };

  await p.goto(BASE + '/index.html', { waitUntil: 'load' });
  await p.waitForTimeout(600);
  await paso('el ejemplo del menú Archivo carga en el esquema', async () => {
    await p.locator('#btnFile').click();
    await p.locator('#miExample').click();
  });
  const piezas = await p.locator('#svg g.comp').count();
  check('recorrido · el ejemplo deja 3 piezas', piezas === 3, piezas);
  await p.screenshot({ path: SHOT + '/t-mobile-walk-esquema.png' });

  await paso('la paleta abre y se puede buscar', async () => {
    await p.locator('#paletteSearch').click();
    await p.locator('#paletteSearch').fill('res');
  });

  await paso('la tuerca abre el panel de configuración', async () => {
    await p.locator('#themeGear').click();
  });
  await p.screenshot({ path: SHOT + '/t-mobile-walk-tuerca.png' });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(250);

  await paso('la vista 2D del traductor', async () => {
    await p.locator('.step-tab', { hasText: '2D' }).first().click();
  });
  await p.waitForTimeout(700);
  await paso('el zoom de la placa', async () => {
    await p.locator('#zoomIn').click();
  });
  await p.screenshot({ path: SHOT + '/t-mobile-walk-2d.png' });

  await p.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await p.waitForTimeout(1000);
  await paso('el digital genera el circuito', async () => {
    await p.locator('#btnAll1').click();
    await p.locator('#btnGen').click();
  });
  await p.waitForTimeout(600);
  const comps = await p.evaluate(() => (window.__bwsch && window.__bwsch.comps ? window.__bwsch.comps().length : -1));
  check('recorrido · el digital monta piezas', comps > 0, comps);
  await paso('la vista 2D del digital', async () => {
    await p.locator('#tab2d').click();
  });
  await p.screenshot({ path: SHOT + '/t-mobile-walk-digital.png' });

  check('la consola quedó limpia durante el recorrido', errs.length === 0, errs.slice(0, 3));

  await b.close();
  console.log('\n' + ok + ' ok, ' + bad + ' fallos');
  process.exitCode = bad ? 1 : 0;
})();
