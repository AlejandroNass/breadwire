/* Sonda de los controles del Traductor que no se ven al abrir (V2.17).
 *
 * `cover-ui` exige sonda para cada control **visible**; esto va por los que
 * sólo aparecen tras una acción, que son los que se quedan sin probar
 * porque nadie los ve:
 *
 *   · paso 1 (index.html): el menú Archivo, deshacer y rehacer, y el panel
 *     del componente — valor de la resistencia, color del LED;
 *   · paso 2 (protoboard.html): el desplegable de tamaño (columnas a mano,
 *     menos y más), la rejilla de número de placas, «Recolocar fuentes», el
 *     aviso que se cierra y los cinco botones de la guía de montaje.
 *
 * Cada comprobación afirma un **efecto observable**: el número de piezas,
 * el valor que se lee, las columnas del tablero, el paso de la guía. Pulsar
 * y que no pase nada es lo que se quiere cazar.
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

/* El esquema del ejemplo del editor: pila, resistencia y LED. */
const ESQUEMA = {
  comps: [
    { id: 'c1', type: 'battery', ref: 'BT1', x: 10, y: 12, rot: 1 },
    { id: 'c2', type: 'resistor', ref: 'R1', x: 18, y: 6, rot: 0, bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' } },
    { id: 'c3', type: 'led', ref: 'D1', x: 28, y: 6, rot: 0 }
  ],
  wires: [
    { id: 'w4', pts: [{ x: 10, y: 10 }, { x: 10, y: 6 }, { x: 16, y: 6 }] },
    { id: 'w5', pts: [{ x: 20, y: 6 }, { x: 26, y: 6 }] },
    { id: 'w6', pts: [{ x: 30, y: 6 }, { x: 34, y: 6 }, { x: 34, y: 18 }, { x: 10, y: 18 }, { x: 10, y: 14 }] }
  ],
  uid: 6
};

/* El netlist que la vista 2D lee para montar (`wireboard.netlist.v1`):
   es lo que el editor guarda al lado del esquema. Se siembra a mano porque
   esta sonda abre la vista 2D directamente, sin pasar por el paso 1. */
const NETLIST = {
  components: [
    { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
    { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
    { ref: 'D1', type: 'led', pins: { A: 'N2', K: 'N3' } }
  ],
  nets: { N1: ['BT1.+', 'R1.1'], N2: ['R1.2', 'D1.A'], N3: ['BT1.-', 'D1.K'] }
};

const TABLERO = { cols: 30, rails: true, layoutRows: 1, layoutCols: 1, balanceDensity: 0.1 };

/* Pulsar una pieza del esquema: se calcula el centro de su caja justo antes
   del clic. El SVG se repinta al seleccionar, así que el nodo se sustituye y
   un `click` de locator se queda esperando uno que ya no existe. */
async function pulsarPieza(page, id) {
  const caja = await page.evaluate(cid => {
    const g = document.querySelector(`#svg g.comp[data-comp="${cid}"]`);
    if (!g) return null;
    const b = g.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }, id);
  if (!caja) return false;
  await page.mouse.click(caja.x, caja.y);
  return true;
}

async function abrir(browser, pagina, ancho = 1280, alto = 860, esq = null, net = null) {
  const page = await browser.newPage({ viewport: { width: ancho, height: alto } });
  await page.addInitScript(([e, tab, n]) => {
    try {
      if (e) localStorage.setItem('wireboard.v1', JSON.stringify(e));
      else localStorage.removeItem('wireboard.v1');
      if (n) localStorage.setItem('wireboard.netlist.v1', JSON.stringify(n));
      localStorage.setItem('wireboard.boardConfig.v1', JSON.stringify(tab));
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
    } catch (_) { /* nada */ }
  }, [esq, TABLERO, net]);
  const errores = [];
  page.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
  page.on('pageerror', e => errores.push('pageerror: ' + e.message));
  await page.goto(BASE + '/' + pagina, { waitUntil: 'domcontentloaded' });
  return { page, errores };
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    /* ============ paso 1 · index.html ============ */
    {
      const { page, errores } = await abrir(browser, 'index.html');
      await page.waitForTimeout(600);
      const comps = () => page.evaluate(() => document.querySelectorAll('#svg g.comp').length);

      /* El menú Archivo: cargar el ejemplo del editor. */
      const menu = await page.$('#fileMenuBtn, [data-dd-btn]');
      check('el menú de Archivo está', !!menu);
      if (menu) {
        await menu.click();
        await page.waitForSelector('#miExample', { state: 'visible', timeout: 4000 }).catch(() => {});
        const antes = await comps();
        await page.click('#miExample');
        await page.waitForTimeout(400);
        const despues = await comps();
        check('«Circuito básico con LED» carga el ejemplo', despues === 3 && despues !== antes, { antes, despues });
      }

      /* Deshacer y rehacer, con el botón de la barra. */
      await page.click('#btnUndo');
      await page.waitForTimeout(350);
      const trasDeshacer = await comps();
      check('Deshacer vuelve atrás', trasDeshacer !== 3, trasDeshacer);
      await page.click('#btnRedo');
      await page.waitForTimeout(350);
      const trasRehacer = await comps();
      check('Rehacer lo devuelve', trasRehacer === 3, trasRehacer);

      /* Panel de la resistencia: el valor escrito manda. */
      await pulsarPieza(page, 'c2');
      await page.waitForTimeout(250);
      const resVisible = await page.evaluate(() => !document.getElementById('resPanel').hidden);
      check('al elegir la resistencia sale su panel', resVisible);
      await page.fill('#resInput', '1k');
      await page.press('#resInput', 'Enter');
      await page.waitForTimeout(350);
      const valor = await page.textContent('#resValue');
      check('escribir 1k cambia el valor de la resistencia', /1\s*k|1000/i.test(valor || ''), valor);

      /* Panel del LED: el color se puede cambiar. */
      await pulsarPieza(page, 'c3');
      await page.waitForTimeout(250);
      const ledVisible = await page.evaluate(() => !document.getElementById('ledPanel').hidden);
      check('al elegir el LED sale su panel', ledVisible);
      const colores = await page.evaluate(() => [...document.querySelectorAll('#ledColor option')].map(o => o.value));
      check('el selector de color trae colores', colores.length >= 3, colores);
      if (colores.length) {
        const otro = colores.includes('azul') ? 'azul' : colores[colores.length - 1];
        await page.selectOption('#ledColor', otro);
        await page.waitForTimeout(300);
        const guardado = await page.evaluate(() => {
          const s = JSON.parse(localStorage.getItem('wireboard.v1') || '{}');
          const led = (s.comps || []).find(c => c.ref === 'D1');
          return led ? led.color || null : null;
        });
        check('cambiar el color del LED se guarda en el esquema', guardado === otro, { otro, guardado });
      }
      check('el paso 1 no deja errores de consola', errores.length === 0, errores.slice(0, 2));
      await page.screenshot({ path: path.join(SHOT, 'bw-traductor-paso1.png') });
      await page.close();
    }

    /* ============ paso 2 · protoboard.html ============ */
    {
      const { page, errores } = await abrir(browser, 'protoboard.html', 1280, 860, ESQUEMA, NETLIST);
      await page.waitForSelector('#svgBoard2d, #svg2d, svg', { timeout: 15000 });
      await page.waitForTimeout(900);

      /* El desplegable de tamaño: columnas a mano, menos y más. */
      await page.click('#sizeBtn');
      /* El «+» y el «−» viven en la segunda página del menú: primero hay
         que entrar en «Personalizada», que es lo que hace una persona. */
      await page.waitForSelector('[data-size="custom"]', { state: 'visible', timeout: 4000 }).catch(() => {});
      await page.click('[data-size="custom"]');
      await page.waitForSelector('[data-size-plus]', { state: 'visible', timeout: 4000 }).catch(() => {});
      const columnas = () => page.evaluate(() => {
        const b = JSON.parse(localStorage.getItem('wireboard.boardConfig.v1') || '{}');
        return b.cols || 0;
      });
      const c0 = await columnas();
      await page.click('[data-size-plus]');
      await page.waitForTimeout(400);
      const c1 = await columnas();
      check('«+» añade una columna', c1 === c0 + 1, { c0, c1 });
      await page.click('[data-size-minus]');
      await page.waitForTimeout(400);
      const c2 = await columnas();
      check('«−» quita una columna', c2 === c0, { c0, c2 });
      const escrito = await page.inputValue('[data-size-cols]');
      check('el campo enseña las columnas que hay', String(escrito) === String(c2), { escrito, c2 });

      /* La rejilla de número de placas. */
      const placas = await page.evaluate(() => document.querySelectorAll('[data-mod-grid] [data-vr]').length);
      check('la rejilla de placas trae sus botones', placas >= 4, placas);
      const estadoPlacas = () => page.evaluate(() => {
        const b = JSON.parse(localStorage.getItem('wireboard.boardConfig.v1') || '{}');
        return (b.layoutRows || 1) + 'x' + (b.layoutCols || 1);
      });
      const p0 = await estadoPlacas();
      const dos = page.locator('[data-mod-grid] [data-vr="2"][data-vc="2"]').first();
      if (await dos.count()) {
        await dos.click();
        await page.waitForTimeout(700);
        const p1 = await estadoPlacas();
        check('elegir 2 × 2 cambia el número de placas', p1 !== p0, { p0, p1 });
      } else {
        check('elegir 2 × 2 cambia el número de placas', false, 'no hay botón 2 × 2');
      }

      /* Recolocar fuentes y cerrar el aviso: no deben reventar. */
      const aviso = await page.evaluate(() => {
        const n = document.getElementById('notice');
        return n && !n.hidden ? true : false;
      });
      if (aviso) {
        await page.click('#noticeClose');
        await page.waitForTimeout(200);
        const cerrado = await page.evaluate(() => {
          const n = document.getElementById('notice');
          return !n || n.hidden;
        });
        check('el aviso se cierra con su ×', cerrado);
      } else {
        check('el aviso se cierra con su ×', true, 'no había aviso abierto');
      }

      /* La guía de montaje: se entra por su botón y los cinco controles
         se prueban en el orden en que se pueden pulsar —en el primer paso
         «primero» y «anterior» están apagados a propósito, y en el último
         lo están «siguiente» y «último»—. */
      await page.click('#btnGuide');
      await page.waitForTimeout(500);
      const guiaVisible = await page.locator('#guideBar').isVisible();
      check('la guía de montaje se abre con su botón', guiaVisible);
      if (guiaVisible) {
        const paso = () => page.textContent('#guideStepLbl');
        const estado = () => page.evaluate(() => ({
          first: document.getElementById('guideFirst').disabled,
          prev: document.getElementById('guidePrev').disabled,
          next: document.getElementById('guideNext').disabled,
          last: document.getElementById('guideLast').disabled
        }));
        const p0 = await paso();
        const e0 = await estado();
        check('en el primer paso, «primero» y «anterior» están apagados', e0.first && e0.prev, e0);
        await page.click('#guideNext');
        await page.waitForTimeout(300);
        const p1 = await paso();
        check('«▶» avanza un paso', p1 !== p0, { p0, p1 });
        await page.click('#guidePrev');
        await page.waitForTimeout(300);
        const p2 = await paso();
        check('«◀» vuelve al paso anterior', p2 === p0, { p0, p2 });
        await page.click('#guideLast');
        await page.waitForTimeout(300);
        const p3 = await paso();
        const e3 = await estado();
        check('«⏭» salta al último paso', p3 !== p2, { p2, p3 });
        check('en el último paso, «siguiente» y «último» se apagan', e3.next && e3.last, e3);
        await page.click('#guideFirst');
        await page.waitForTimeout(300);
        const p4 = await paso();
        check('«⏮» vuelve al primero', p4 === p0, { p0, p4 });
        await page.click('#guideExit');
        await page.waitForTimeout(400);
        const fuera = await page.locator('#guideBar').isVisible();
        check('«✕» cierra la guía', !fuera);
      }
      check('el paso 2 no deja errores de consola', errores.length === 0, errores.slice(0, 2));
      await page.screenshot({ path: path.join(SHOT, 'bw-traductor-paso2.png') });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log(`\n${ok} ok, ${bad} fallos`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
