/* Móvil y tableta: 390×844 con táctil. Comprueba que la página no se
 * desborda, que los botones se pueden pulsar con el dedo y que los gestos
 * de la placa (un dedo mueve, dos dedos acercan) hacen lo que dicen.
 *
 * Trampas de esta sonda (leer antes de tocarla):
 *  1. `page.touchscreen` sólo sabe tocar. Para dos dedos hay que ir por CDP
 *     (`Input.dispatchTouchEvent`), que es lo único que manda varios puntos
 *     a la vez y en el mismo instante.
 *  2. El gesto se mide por lo que **se ve**: `#zoomLevel` y el `transform`
 *     de `#canvasInner`. La app no expone su estado, y añadirle un global
 *     para la sonda sería cambiar el producto para que pase la prueba.
 *  3. Un enlace dentro de un párrafo (los legales) no es un botón: no se le
 *     piden 40 px. Sólo se miden `button`, `[role=button]` y los `.chip` de
 *     la paleta.
 */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
let ok = 0, bad = 0;
const check = (n, c, i) => { if (c) { ok++; console.log('ok  - ' + n); }
  else { bad++; console.log('FALLO - ' + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); } };

const PAGINAS = ['index.html', 'protoboard.html', 'protoboard3d.html', 'digital.html',
  'home.html', 'start.html', 'login.html', 'projects.html', 'privacidad.html',
  'condiciones.html', 'simulador.html'];

/* Botones que a propósito son más pequeños que un dedo (los de cerrar un
   aviso, la «×»): se declaran aquí y la sonda los informa pero no falla. */
const PEQUENOS_A_PROPOSITO = ['notice-close', 'sb-close', 'sp-close'];

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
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
      /* Un elemento que se sale **dentro** de una caja que recorta o que
       * desplaza no desborda la página: el lienzo de la placa se sale a
       * propósito (se mueve y se acerca) y la tira de la paleta se
       * desplaza en horizontal. Sólo cuenta lo que se sale del flujo de la
       * página. */
      const recortado = e => {
        for (let n = e.parentElement; n && n.nodeType === 1; n = n.parentElement) {
          const ox = getComputedStyle(n).overflowX;
          if (ox !== 'visible') return true;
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
       `innerWidth` no ve nada. Hay que comparar con el ancho pedido (390). */
    if (r.scroll > r.ancho + 1 || r.ancho > 391 || r.anchos.length) desbordes.push([pg, r]);
  }
  check('ninguna página se desborda a lo ancho en un móvil', desbordes.length === 0,
    desbordes.map(([pg, r]) => [pg, 'ventana ' + r.ancho, r.anchos]));

  /* ---------- 2 · botones que se pueden pulsar con el dedo ---------- */
  const pequenos = [];
  for (const pg of ['protoboard.html', 'index.html', 'digital.html', 'home.html']) {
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
        /* 40 px en el lado corto; se redondea porque un 39,6 por subpíxel
           no es un problema de diseño. */
        if (Math.min(b.width, b.height) < 39.5) {
          out.push({ id: e.id || null, cls: String(e.className).slice(0, 30),
            w: Math.round(b.width), h: Math.round(b.height),
            txt: (e.textContent || '').trim().slice(0, 18) });
        }
      }
      return { total: cand.length, out: out.slice(0, 8), n: out.length };
    }, PEQUENOS_A_PROPOSITO);
    console.log(pg + ': ' + r.total + ' controles, ' + r.n + ' por debajo de 40 px');
    if (r.n) pequenos.push([pg, r.out]);
  }
  check('los botones llegan a 40 px en el lado corto', pequenos.length === 0, pequenos);

  /* ---------- 3 · gestos en la placa 2D ---------- */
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

  check('la consola quedó limpia', errs.length === 0, errs.slice(0, 3));

  await b.close();
  console.log('\n' + ok + ' ok, ' + bad + ' fallos');
  process.exitCode = bad ? 1 : 0;
})();
