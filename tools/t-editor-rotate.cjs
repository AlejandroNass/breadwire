/* ============================================================
   La pieza girada en el editor (V8.12)
   ------------------------------------------------------------
   `rotate.test.js` prueba el giro en el modelo y en la placa. El del
   **editor** no se puede probar desde Node: el giro no es una función que
   se llame, es un `transform="rotate(90)"` que se escribe en el SVG
   (`compMarkup`, en `js/editor/rendering.js`). Así que se mide en el DOM,
   que es donde ocurre.

   Se monta **una vez** un esquema con los 34 tipos del editor, cada uno
   cuatro veces, con los cuatro giros, y se comparan entre sí. Una carga,
   no 136.

   Qué se exige, por tipo:

     · que el giro de 90° **cambie ancho por alto** y no deforme: el ancho
       girado es el alto sin girar, y al revés (±0,6 px, que es el redondeo
       del navegador);
     · que 180° deje la pieza **del mismo tamaño** que sin girar, y 270°
       del tamaño de 90°;
     · que el giro sea **sobre el centro de la pieza**: el centro de la
       caja girada 180° es el simétrico del de 0° respecto al ancla, y el
       de 270° el simétrico del de 90°. Si el símbolo se dibujara alrededor
       de otro punto, la pieza se iría de su sitio al girar;
     · que la pieza **se dibuje**: caja con área y más de un nodo.

   Uso:
     node tools/t-editor-rotate.cjs            los 34
     node tools/t-editor-rotate.cjs led mcu    sólo esos
   ============================================================ */

const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.join(__dirname, '..');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const pedidas = process.argv.slice(2).filter(a => !a.startsWith('--'));

const TOL = 0.6;      /* redondeo de píxeles del navegador */
const TOL_C = 1.5;    /* centro: el mismo redondeo, acumulado */

(async () => {
  /* La lista de tipos sale del propio editor, no de una copia: si mañana
     entra un tipo nuevo, esta sonda lo mide sin que nadie se acuerde. */
  const { DEFS } = await import(pathToFileURL(path.join(RAIZ, 'js', 'editor', 'components.js')).href);
  const tipos = (pedidas.length ? pedidas : Object.keys(DEFS));
  const desconocidos = tipos.filter(t => !DEFS[t]);
  if (desconocidos.length) {
    console.log('tipos que el editor no conoce: ' + desconocidos.join(', '));
    process.exit(1);
  }

  /* El esquema: cuatro copias de cada tipo, una por giro, en rejilla. */
  const comps = [];
  tipos.forEach((tipo, i) => {
    for (let k = 0; k < 4; k++) {
      comps.push({
        id: 'r' + i + '_' + k, type: tipo, ref: 'Q' + (i + 1),
        x: 12 + (i % 6) * 16 + k * 3, y: 8 + Math.floor(i / 6) * 10, rot: k
      });
    }
  });

  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(s => {
    try {
      localStorage.setItem('wireboard.v1', JSON.stringify(s));
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
    } catch (_) { /* nada */ }
  }, { comps, wires: [], uid: comps.length + 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto(BASE + '/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  const medidas = await page.evaluate(ids => {
    const svg = document.getElementById('svg') || document.querySelector('svg');
    const ctm = svg && svg.getScreenCTM ? svg.getScreenCTM() : null;
    const out = {};
    ids.forEach(id => {
      const g = document.querySelector(`g.comp[data-comp="${id}"]`);
      if (!g) { out[id] = null; return; }
      const env = g.firstElementChild;
      if (!env) { out[id] = null; return; }
      /* La caja en pantalla: es la única medida que ya lleva aplicado el
         giro, sin depender de qué devuelve `getBBox` con transform. */
      const r = env.getBoundingClientRect();
      /* El ancla del giro, tal como está escrita en el atributo. Va en el
         espacio del **padre** (el `g.comp`), así que se pasa a pantalla con
         el CTM del padre: el lienzo puede estar dentro de una capa con su
         propio zoom o desplazamiento, y el CTM de la raíz no lo sabría. */
      const m = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)\s*\)/.exec(env.getAttribute('transform') || '');
      let ancla = null;
      const ctmPadre = g.getScreenCTM ? g.getScreenCTM() : ctm;
      if (m && ctmPadre) {
        const p = new DOMPoint(Number(m[1]), Number(m[2])).matrixTransform(ctmPadre);
        ancla = { x: p.x, y: p.y };
      }
      out[id] = {
        x: r.x, y: r.y, w: r.width, h: r.height,
        cx: r.x + r.width / 2, cy: r.y + r.height / 2,
        ancla, nodos: env.querySelectorAll('*').length
      };
    });
    return out;
  }, comps.map(c => c.id));

  await browser.close();

  /* ---------- el parte ---------- */
  const problemas = [];
  let medidasOk = 0;
  const filas = [];

  tipos.forEach((tipo, i) => {
    const m = [0, 1, 2, 3].map(k => medidas['r' + i + '_' + k]);
    if (m.some(x => !x)) { problemas.push(`${tipo}: no se dibuja en alguno de los cuatro giros`); return; }
    if (m.some(x => !(x.w > 1 && x.h > 1))) { problemas.push(`${tipo}: caja vacía en algún giro`); return; }
    if (m.some(x => x.nodos < 2)) { problemas.push(`${tipo}: ${m.map(x => x.nodos).join('/')} nodos, casi vacío`); return; }

    const [a0, a90, a180, a270] = m;
    const cerca = (u, v) => Math.abs(u - v) <= TOL;
    if (!cerca(a90.w, a0.h) || !cerca(a90.h, a0.w)) {
      problemas.push(`${tipo}: 90° mide ${a90.w.toFixed(1)}×${a90.h.toFixed(1)} y 0° ${a0.w.toFixed(1)}×${a0.h.toFixed(1)}`);
      return;
    }
    if (!cerca(a180.w, a0.w) || !cerca(a180.h, a0.h)) {
      problemas.push(`${tipo}: 180° mide ${a180.w.toFixed(1)}×${a180.h.toFixed(1)} y 0° ${a0.w.toFixed(1)}×${a0.h.toFixed(1)}`);
      return;
    }
    if (!cerca(a270.w, a90.w) || !cerca(a270.h, a90.h)) {
      problemas.push(`${tipo}: 270° mide ${a270.w.toFixed(1)}×${a270.h.toFixed(1)} y 90° ${a90.w.toFixed(1)}×${a90.h.toFixed(1)}`);
      return;
    }
    /* El giro tiene que ser **rígido**: la caja gira con la pieza alrededor
       de su ancla, no se va ni se estira. Se compara el vector del ancla al
       centro de la caja sin girar con el del giro correspondiente; si el
       símbolo estuviera dibujado fuera de su ancla, ese vector cambiaría de
       largo y la pieza se saldría de su sitio al girar. */
    const vec = p => ({ x: p.cx - p.ancla.x, y: p.cy - p.ancla.y });
    const gira = (v, grados) => {
      const r = grados * Math.PI / 180;
      return { x: v.x * Math.cos(r) - v.y * Math.sin(r), y: v.x * Math.sin(r) + v.y * Math.cos(r) };
    };
    const v0 = vec(a0);
    for (const [k, pieza] of [[1, a90], [2, a180], [3, a270]]) {
      const v = vec(pieza), esperado = gira(v0, k * 90);
      const d = Math.hypot(v.x - esperado.x, v.y - esperado.y);
      if (d > TOL_C) {
        problemas.push(`${tipo}: a ${k * 90}° la caja se va ${d.toFixed(1)} px de donde le toca`);
        return;
      }
    }

    medidasOk++;
    filas.push(`${tipo}: ${a0.w.toFixed(0)}×${a0.h.toFixed(0)} → 90° ${a90.w.toFixed(0)}×${a90.h.toFixed(0)}`);
  });

  console.log(`Tipos del editor: ${tipos.length} · ${comps.length} piezas montadas (cuatro giros cada una)`);
  if (filas.length && filas.length <= 40) filas.forEach(f => console.log('  ' + f));
  console.log(`\ngiro comprobado: ${medidasOk}/${tipos.length}`);

  if (errs.length) {
    console.log(`\n${errs.length} error(es) de consola:`);
    for (const e of errs.slice(0, 5)) console.log('  · ' + e);
  }
  if (problemas.length) {
    console.log(`\n${problemas.length} problema(s):`);
    for (const p of problemas.slice(0, 20)) console.log('  · ' + p);
  }
  const ok = problemas.length === 0 && errs.length === 0 && medidasOk === tipos.length;
  console.log(`\nresultado: ${ok ? 'los ' + tipos.length + ' tipos giran sin deformarse y sobre su centro' : 'REVISAR'}`);
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error('t-editor-rotate:', e && e.message); process.exit(1); });
