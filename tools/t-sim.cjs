/* ============================================================
   t-sim.cjs — V4.12: las cuatro vistas, con el mismo estado
   ------------------------------------------------------------
   Diez circuitos —los **ocho ejemplos** que trae la aplicación y dos
   montados a mano con la paleta— y, en cada uno:

     · el **esquemático** dibuja sus piezas;
     · el **2D** dibuja **las mismas** (ni una menos: quedarse con el
       circuito anterior es el fallo clásico de una vista);
     · el **3D** tiene lienzo con tamaño de verdad;
     · y la **traza** (el osciloscopio) se abre y tiene su pantalla.

   Se monta **por la interfaz**, no sembrando el almacén: `t-sim-store`
   ya aprendió que escribir el `localStorage` a mano prueba el formato y
   no la aplicación.

   Usa `BW_URL` como host (compone `BASE + '/simulador.html'`). */

const { chromium } = require('./_pw.cjs');
const path = require('node:path');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

const cuenta = (page, sel) => page.evaluate(s => document.querySelectorAll(s).length, sel);

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errores = [];
  page.on('pageerror', e => errores.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errores.push('console: ' + m.text()); });

  await page.goto(BASE + '/simulador.html', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.removeItem('wireboard.sim.v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(700);

  /* Los ocho ejemplos, tal cual los carga la aplicación. */
  const opciones = await page.evaluate(() =>
    [...document.querySelectorAll('#exampleSel option')].map(o => o.value));
  check('el selector trae los ocho ejemplos', opciones.length >= 8, opciones.length);

  const casos = [];
  for (const valor of opciones) {
    await page.selectOption('#exampleSel', valor);
    await page.waitForTimeout(500);
    const sch = await cuenta(page, '#svgSch .comp');
    await page.click('#tab2d');
    await page.waitForTimeout(300);
    const dosD = await cuenta(page, '#svg2d .item2d');
    await page.click('#tab3d');
    await page.waitForTimeout(400);
    const tresD = await page.evaluate(() => {
      const c = document.querySelector('#view-3d canvas');
      return c ? { w: c.width, h: c.height, visible: c.offsetWidth > 0 } : null;
    });
    casos.push({ valor, sch, dosD, tresD });
    await page.click('#tabSch');
    await page.waitForTimeout(200);
  }

  /* Dos montados a mano: uno y tres resistencias. */
  for (const n of [1, 3]) {
    await page.click('#btnClear');
    await page.waitForTimeout(250);
    for (let i = 0; i < n; i++) {
      await page.click('#palette .pal-item[data-type="resistor"]');
      const caja = await page.evaluate(() => {
        const r = document.querySelector('#svgSch').getBoundingClientRect();
        return { x: r.x + 80 + Math.random() * (r.width - 160), y: r.y + 80 + Math.random() * (r.height - 160) };
      });
      await page.mouse.click(caja.x, caja.y);
      await page.waitForTimeout(250);
    }
    const sch = await cuenta(page, '#svgSch .comp');
    await page.click('#tab2d');
    await page.waitForTimeout(300);
    const dosD = await cuenta(page, '#svg2d .item2d');
    await page.click('#tab3d');
    await page.waitForTimeout(400);
    const tresD = await page.evaluate(() => {
      const c = document.querySelector('#view-3d canvas');
      return c ? { w: c.width, h: c.height, visible: c.offsetWidth > 0 } : null;
    });
    casos.push({ valor: `montado con ${n} resistencias`, sch, dosD, tresD });
    await page.click('#tabSch');
    await page.waitForTimeout(200);
  }

  /* Las comprobaciones, circuito a circuito. */
  check('los diez circuitos tienen piezas en el esquemático', casos.length === 10 && casos.every(c => c.sch > 0),
    casos.map(c => c.sch));
  const desiguales = casos.filter(c => c.dosD !== c.sch);
  check('el 2D tiene las mismas piezas que el esquemático en los diez', desiguales.length === 0,
    desiguales.map(c => ({ q: c.valor, sch: c.sch, dosD: c.dosD })));
  const sin3d = casos.filter(c => !c.tresD || !(c.tresD.w > 0) || !(c.tresD.h > 0));
  check('el 3D tiene lienzo en los diez', sin3d.length === 0, sin3d.map(c => c.valor));

  /* Las tres pestañas cambian de vista de verdad. */
  const vistas = await page.evaluate(() => ['sch', '2d', '3d'].map(v => {
    const b = document.querySelector(`.sim-tab[data-view="${v}"]`);
    return b ? b.getAttribute('aria-selected') : null;
  }));
  check('hay tres pestañas y una sola activa', vistas.filter(t => t === 'true').length === 1, vistas);

  /* La traza: el osciloscopio se abre y tiene pantalla. */
  await page.click('#btnScope');
  await page.waitForTimeout(500);
  const traza = await page.evaluate(() => {
    const c = document.querySelector('.osc-screen');
    return c ? { w: c.width, h: c.height, visible: c.offsetWidth > 0 } : null;
  });
  check('la traza tiene su pantalla', !!traza && traza.w > 0 && traza.visible, traza);

  /* Y a 375, que es donde una vista se queda sin sitio. Se mira lo mismo:
     que las piezas están y que el 2D cuenta las mismas. */
  await page.setViewportSize({ width: 375, height: 700 });
  await page.selectOption('#exampleSel', 'divider');
  await page.waitForTimeout(600);
  const sch375 = await cuenta(page, '#svgSch .comp');
  await page.click('#tab2d');
  await page.waitForTimeout(350);
  const dosD375 = await cuenta(page, '#svg2d .item2d');
  check('a 375 el esquemático dibuja y el 2D cuenta lo mismo', sch375 > 0 && dosD375 === sch375,
    { sch375, dosD375 });
  const alto = await page.evaluate(() => document.querySelector('#svg2d').getBoundingClientRect().height);
  check('a 375 el 2D tiene alto de verdad', alto > 40, alto);

  /* F1.17 · exportar (D-19). No basta con que el botón esté: se pulsa, se
     captura la descarga y se mira el nombre. El del esquema y el del montaje
     son los estables de la casa, no los que salgan del navegador. */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click('#tabSch');
  await page.waitForTimeout(300);
  const esperaSvg = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  await page.click('#btnExportSvg');
  const dlSvg = await esperaSvg;
  check('«Esquema SVG» descarga el esquema', !!dlSvg, dlSvg ? dlSvg.suggestedFilename() : 'sin descarga');
  if (dlSvg) {
    check('con el nombre estable', dlSvg.suggestedFilename() === 'breadwire-simulador-esquema.svg', dlSvg.suggestedFilename());
    const ruta = await dlSvg.path();
    let texto = '';
    try { texto = require('node:fs').readFileSync(ruta, 'utf8'); } catch (_) { texto = ''; }
    check('y por dentro es un SVG con sus estilos', /^<\?xml/.test(texto) && /<style/.test(texto), texto.slice(0, 40));
  }

  await page.click('#tab2d');
  await page.waitForTimeout(400);
  const esperaPng = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
  await page.click('#btnExportPng');
  const dlPng = await esperaPng;
  check('«Montaje PNG» descarga el montaje', !!dlPng, dlPng ? dlPng.suggestedFilename() : 'sin descarga');
  if (dlPng) check('con el nombre estable del montaje', dlPng.suggestedFilename() === 'breadwire-simulador-montaje.png', dlPng.suggestedFilename());

  const esperaCsv = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  await page.click('#btnExportCsv');
  const dlCsv = await esperaCsv;
  check('«Tabla CSV» descarga las medidas', !!dlCsv, dlCsv ? dlCsv.suggestedFilename() : 'sin descarga');
  if (dlCsv) {
    check('con el nombre estable', dlCsv.suggestedFilename() === 'breadwire-simulador-tabla.csv', dlCsv.suggestedFilename());
    const rutaC = await dlCsv.path();
    let textoC = '';
    try { textoC = require('node:fs').readFileSync(rutaC, 'utf8'); } catch (_) { textoC = ''; }
    check('y lleva una fila por pieza con sus columnas',
      /pieza;tipo;tensión;corriente;potencia/.test(textoC) && textoC.trim().split('\r\n').length > 1,
      textoC.slice(0, 60));
  }

  /* F1.17 · el PDF de la hoja: esquema, montaje y medidas. Se descarga y se
     cuenta lo que el archivo dice de sí mismo. */
  const esperaHoja = page.waitForEvent('download', { timeout: 60000 }).catch(() => null);
  await page.click('#btnExportPdf');
  const dlHoja = await esperaHoja;
  check('«PDF de la hoja» descarga', !!dlHoja, dlHoja ? dlHoja.suggestedFilename() : 'sin descarga');
  if (dlHoja) {
    check('con el nombre estable', dlHoja.suggestedFilename() === 'breadwire-simulador-hoja.pdf', dlHoja.suggestedFilename());
    const rutaH = await dlHoja.path();
    let bytesH = '';
    try { bytesH = require('node:fs').readFileSync(rutaH, 'latin1'); } catch (_) { bytesH = ''; }
    const hojas = Number((/\/Count (\d+)/.exec(bytesH) || [])[1]);
    check('y lleva al menos tres hojas (esquema, montaje, medidas)', hojas >= 3, hojas);
  }

  check('0 errores de consola', errores.length === 0, errores.slice(0, 3));

  await browser.close();
  console.log('');
  console.log(`${ok} ok, ${bad} fallos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
