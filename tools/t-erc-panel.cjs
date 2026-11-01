/* Sonda del panel de revisión (V2.15).
 *
 * Lo que se comprueba:
 *
 *   · el aviso **dice dónde y por qué**: nombra la pieza (D1) y explica
 *     el motivo (va directo a la fuente, sin resistencia);
 *   · **pulsar el aviso lleva a la pieza**: al pulsar su referencia, el
 *     editor la selecciona —el grupo SVG se queda con la clase `sel`— y
 *     la vista se mueve hasta ella;
 *   · y lo mismo con doble clic sobre el aviso entero, que es el gesto
 *     que hace quien no ve el botón pequeño;
 *   · a 375 px el panel abre igual y el aviso sigue llevando a la pieza.
 *
 * El esquema se siembra en `localStorage` antes de cargar: una pila y un
 * LED **sin resistencia**, que es el fallo que la revisión tiene que
 * cazar. No se pulsa nada para construirlo —el editor lo lee al
 * arrancar— porque lo que se prueba es el aviso, no el editor.
 *
 * No levanta servidor: usa `BW_URL` (por defecto el 3000).
 */
const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const os = require('node:os');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const SHOT = process.env.BW_SHOT || os.tmpdir();

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

/* Pila + LED, unidos por dos cables: el LED queda entre + y − sin nada
   que limite la corriente. Misma geometría que el ejemplo del editor
   (`loadExample`), con la resistencia fuera. */
const ESQUEMA = {
  comps: [
    { id: 'c1', type: 'battery', ref: 'BT1', x: 10, y: 12, rot: 1 },
    { id: 'c3', type: 'led', ref: 'D1', x: 28, y: 6, rot: 0 }
  ],
  wires: [
    { id: 'w1', pts: [{ x: 10, y: 10 }, { x: 10, y: 6 }, { x: 26, y: 6 }] },
    { id: 'w2', pts: [{ x: 30, y: 6 }, { x: 34, y: 6 }, { x: 34, y: 18 }, { x: 10, y: 18 }, { x: 10, y: 14 }] }
  ],
  uid: 4
};

async function abrir(browser, ancho, alto) {
  const page = await browser.newPage({ viewport: { width: ancho, height: alto } });
  await page.addInitScript(s => {
    try {
      localStorage.setItem('wireboard.v1', JSON.stringify(s));
      localStorage.setItem('wireboard.lang.v1', 'es');
      /* El tutorial se abre solo en la primera visita y tapa la pastilla:
         esta sonda prueba el panel de revisión, no el tutorial. */
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
    } catch (_) { /* nada */ }
  }, ESQUEMA);
  await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#svg g.comp', { timeout: 15000 });
  /* La pastilla la crea `initDesignPanel` un poco después de que el editor
     monte, así que esperar sólo al dibujo deja una carrera: en una tanda
     larga la primera comprobación caía («el panel de Diseño está en la
     página») y a 375 no había pastilla que pulsar. Se espera a las dos. */
  await page.waitForSelector('#bwDesignChip', { timeout: 15000 }).catch(() => {});
  return page;
}

async function abrirPanel(page) {
  /* La pastilla la crea `initDesignPanel` cuando el editor ya está montado,
     así que en una tanda larga puede llegar un instante después del
     `networkidle`. Mirar una sola vez hacía que la sonda se cayera **sólo
     a 375 y sólo en la tanda** (12/12 sola, 8/12 en las 111): era una
     carrera de arranque, no un defecto del producto. Se espera. */
  const chip = await page.waitForSelector('#bwDesignChip', { timeout: 10000 }).catch(() => null);
  if (!chip) {
    console.log('        (sin pastilla en ' + page.url() + ' · título: ' + await page.title() + ')');
    return false;
  }
  await chip.click();
  await page.waitForFunction(() => {
    const p = document.getElementById('bwDesignPanel');
    return p && !p.hidden;
  }, { timeout: 5000 });
  return true;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await abrir(browser, 1280, 800);
    check('el panel de Diseño está en la página', !!(await page.$('#bwDesignChip')));
    check('el panel abre al pulsar su pastilla', await abrirPanel(page));

    /* El aviso: sale, nombra la pieza y dice el motivo. */
    const aviso = await page.evaluate(() => {
      const li = document.querySelector('#bwDesignPanel .dz-issue');
      if (!li) return null;
      const ref = li.querySelector('.dz-ref');
      return {
        texto: li.textContent.replace(/\s+/g, ' ').trim(),
        clase: li.className,
        ref: ref ? ref.getAttribute('data-refs') : null,
        refTexto: ref ? ref.textContent.trim() : null
      };
    });
    check('el aviso del LED sin resistencia aparece', !!aviso, aviso);
    check('dice dónde: nombra la pieza D1', !!aviso && /D1/.test(aviso.texto), aviso && aviso.texto);
    check('dice por qué: explica que va sin resistencia',
      !!aviso && /resistencia/i.test(aviso.texto), aviso && aviso.texto);
    check('el aviso es un error, no una nota',
      !!aviso && /\berror\b/.test(aviso.clase), aviso && aviso.clase);

    /* Pulsar la referencia lleva a la pieza. */
    await page.click('#bwDesignPanel .dz-ref[data-refs="D1"]');
    await page.waitForFunction(() => !!document.querySelector('#svg g.comp.sel'), { timeout: 3000 }).catch(() => {});
    const sel = await page.evaluate(() => {
      const g = document.querySelector('#svg g.comp.sel');
      return g ? g.getAttribute('data-comp') : null;
    });
    check('pulsar la referencia selecciona D1 en el dibujo', sel === 'c3', sel);

    /* Doble clic sobre el aviso: el mismo viaje, sin apuntar al botón. */
    await page.evaluate(() => {
      const g = document.querySelector('#svg g.comp.sel');
      if (g) g.classList.remove('sel');
      const li = document.querySelector('#bwDesignPanel .dz-issue');
      if (li) li.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    await page.waitForFunction(() => !!document.querySelector('#svg g.comp.sel'), { timeout: 3000 }).catch(() => {});
    const sel2 = await page.evaluate(() => {
      const g = document.querySelector('#svg g.comp.sel');
      return g ? g.getAttribute('data-comp') : null;
    });
    check('doble clic sobre el aviso también lleva a la pieza', sel2 === 'c3', sel2);
    await page.screenshot({ path: path.join(SHOT, 'bw-erc-panel-1280.png') });

    /* A 375: el panel abre y el aviso sigue llevando a la pieza. */
    const movil = await abrir(browser, 375, 720);
    const abreMovil = await abrirPanel(movil);
    check('a 375 el panel abre', abreMovil);
    const avisoMovil = await movil.evaluate(() => {
      const li = document.querySelector('#bwDesignPanel .dz-issue');
      return li ? li.textContent.replace(/\s+/g, ' ').trim() : null;
    });
    check('a 375 el aviso sigue nombrando la pieza', !!avisoMovil && /D1/.test(avisoMovil), avisoMovil);
    const refMovil = movil.locator('#bwDesignPanel .dz-ref[data-refs="D1"]').first();
    const cuantos = await movil.locator('#bwDesignPanel .dz-ref[data-refs="D1"]').count();
    const visible = await refMovil.isVisible().catch(() => false);
    check('a 375 la referencia del aviso está a la vista', cuantos === 1 && visible, { cuantos, visible });
    await refMovil.click({ timeout: 8000 }).catch(async e => {
      console.log('        (el clic falló: ' + String(e && e.message).split('\n')[0] + ')');
    });
    await movil.waitForFunction(() => !!document.querySelector('#svg g.comp.sel'), { timeout: 3000 }).catch(() => {});
    const selMovil = await movil.evaluate(() => {
      const g = document.querySelector('#svg g.comp.sel');
      return g ? g.getAttribute('data-comp') : null;
    });
    check('a 375 pulsar el aviso lleva a la pieza', selMovil === 'c3', selMovil);
    await movil.screenshot({ path: path.join(SHOT, 'bw-erc-panel-375.png') });
  } finally {
    await browser.close();
  }
  console.log(`\n${ok} ok, ${bad} fallos`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
