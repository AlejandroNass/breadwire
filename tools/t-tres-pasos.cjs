/* Sonda de los tres pasos, ida y vuelta (V2.20).
 *
 * El traductor son tres páginas: esquema → 2D → 3D. Se puede ir hacia
 * atrás con las pestañas de paso, y eso tiene que **no romper nada**: el
 * esquema que se guardó sigue siendo el mismo, y el montaje se vuelve a
 * calcular igual.
 *
 * Qué se hace, veinte veces, con veinte esquemas distintos:
 *
 *   sembrar el esquema → abrir el paso 1 → paso 2 → paso 3 → paso 2 →
 *   paso 1 → comparar lo guardado con lo sembrado
 *
 * Se compara el **JSON entero** (piezas, cables y `uid`), no el número de
 * piezas: un id que cambia o un cable que pierde un punto también es
 * pérdida. Y se exige que el 2D y el 3D **hayan dibujado algo**: si no,
 * «no se rompió nada» sería cierto porque no pasó nada.
 *
 * Los veinte esquemas salen de un generador con semilla (`mulberry32`): si
 * falla el 13, se puede volver a él.
 *
 * No levanta servidor: usa `BW_URL` (por defecto el 3000).
 */
const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const os = require('node:os');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const SHOT = process.env.BW_SHOT || os.tmpdir();
const N = Number(process.env.BW_CASOS || 20);

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const BANDAS = [
  { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' },
  { d1: 'marron', d2: 'negro', mult: 'naranja', tol: 'oro' },
  { d1: 'naranja', d2: 'naranja', mult: 'rojo', tol: 'oro' },
  { d1: 'amarillo', d2: 'violeta', mult: 'rojo', tol: 'oro' },
  { d1: 'verde', d2: 'azul', mult: 'marron', tol: 'oro' }
];
const COLORES = ['rojo', 'verde', 'amarillo', 'naranja', 'azul', 'blanco'];

/* El ejemplo del editor, movido y con otras bandas y color: la geometría
   sigue siendo válida porque cables y piezas se desplazan juntos. */
function esquema(i, rand) {
  const dx = 2 + ((rand() * 6) | 0);
  const dy = 1 + ((rand() * 4) | 0);
  const mv = pts => pts.map(p => ({ x: p.x + dx, y: p.y + dy }));
  return {
    comps: [
      { id: 'c1', type: 'battery', ref: 'BT1', x: 10 + dx, y: 12 + dy, rot: 1 },
      { id: 'c2', type: 'resistor', ref: 'R1', x: 18 + dx, y: 6 + dy, rot: 0, bands: BANDAS[i % BANDAS.length] },
      { id: 'c3', type: 'led', ref: 'D1', x: 28 + dx, y: 6 + dy, rot: 0, color: COLORES[i % COLORES.length] }
    ],
    wires: [
      { id: 'w4', pts: mv([{ x: 10, y: 10 }, { x: 10, y: 6 }, { x: 16, y: 6 }]) },
      { id: 'w5', pts: mv([{ x: 20, y: 6 }, { x: 26, y: 6 }]) },
      { id: 'w6', pts: mv([{ x: 30, y: 6 }, { x: 34, y: 6 }, { x: 34, y: 18 }, { x: 10, y: 18 }, { x: 10, y: 14 }]) }
    ],
    uid: 6
  };
}

const TABLERO = { cols: 30, rails: true, layoutRows: 1, layoutCols: 1, balanceDensity: 0.1 };

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const rand = mulberry32(20261031);
  const fallos = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errores = [];
    page.on('pageerror', e => errores.push('pageerror: ' + e.message));
    /* Una carga para tener el origen: a partir de aquí se siembra desde la
       propia página. Sembrar con `addInitScript` no vale: el guion se
       ejecuta en CADA navegación y borraría el netlist que el editor acaba
       de guardar al salir del paso 1 (el 2D se quedaba con el tablero
       vacío, que es justo lo que esta sonda tiene que no permitir). */
    await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });

    for (let i = 0; i < N; i++) {
      const esq = esquema(i, rand);
      await page.evaluate(([e, tab]) => {
        localStorage.setItem('wireboard.v1', JSON.stringify(e));
        localStorage.setItem('wireboard.boardConfig.v1', JSON.stringify(tab));
        localStorage.setItem('wireboard.lang.v1', 'es');
        localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
        localStorage.removeItem('wireboard.netlist.v1');
      }, [esq, TABLERO]);

      /* Ida: paso 1 → 2 → 3. Vuelta: 3 → 2 → 1. */
      await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#svg g.comp', { timeout: 15000 });
      const comps1 = await page.evaluate(() => document.querySelectorAll('#svg g.comp').length);

      await page.goto(BASE + '/protoboard.html', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(900);
      const montaje = await page.evaluate(() => {
        const t = document.getElementById('summary');
        return t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
      });

      await page.goto(BASE + '/protoboard3d.html', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1400);
      const tresD = await page.evaluate(() => {
        const v = document.getElementById('view3d');
        return !!(v && v.querySelector('canvas'));
      });

      await page.goto(BASE + '/protoboard.html', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(700);
      await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#svg g.comp', { timeout: 15000 });

      const guardado = await page.evaluate(() => localStorage.getItem('wireboard.v1'));
      const igual = guardado === JSON.stringify(esq);
      const comps2 = await page.evaluate(() => document.querySelectorAll('#svg g.comp').length);
      const hayMontaje = /componente|pieza/i.test(montaje) && !/^0 /.test(montaje);

      if (!(igual && comps1 === 3 && comps2 === 3 && hayMontaje && tresD)) {
        fallos.push({ i, igual, comps1, comps2, montaje, tresD });
      }
      if (i === 0) await page.screenshot({ path: path.join(SHOT, 'bw-tres-pasos.png') });
    }

    check(`los ${N} esquemas vuelven intactos de 3D a 2D a esquema`,
      fallos.length === 0, fallos.slice(0, 3));
    check('el 2D montó algo en cada vuelta', fallos.every(f => f.montaje), fallos.slice(0, 2));
    check('el 3D dibujó su lienzo en cada vuelta', fallos.every(f => f.tresD), fallos.slice(0, 2));
    check('ninguna página lanzó un error de JavaScript', errores.length === 0, errores.slice(0, 2));
  } finally {
    await browser.close();
  }
  console.log(`\n${ok} ok, ${bad} fallos`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
