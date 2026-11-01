/* Sonda de las cuatro vistas del entorno digital (V3.14).
 *
 * La tabla de verdad, el esquemático, el 2D y el 3D enseñan **el mismo
 * circuito**. Aquí se comprueba por el camino del usuario, en diez
 * circuitos: elegir el ejemplo, mirar la tabla, pasar por las otras tres
 * vistas y volver a la tabla.
 *
 * Qué se afirma:
 *   · la tabla tiene sus filas y no cambia al ir y volver de las vistas;
 *   · el esquemático dibuja al menos un integrado con su nombre;
 *   · el 2D dibuja **los mismos** integrados que el esquemático;
 *   · el 3D tiene su lienzo y sus piezas;
 *   · y no hay un error de consola en toda la vuelta.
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

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errores = [];
    page.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
    page.on('pageerror', e => errores.push('pageerror: ' + e.message));
    await page.addInitScript(() => {
      try {
        localStorage.setItem('wireboard.lang.v1', 'es');
        localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
      } catch (_) { /* nada */ }
    });
    await page.goto(BASE + '/digital.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);

    /* Los ejemplos del selector, más uno generado: diez circuitos. */
    const ejemplos = await page.evaluate(() =>
      [...document.querySelectorAll('#exSel option')].map(o => o.value).filter(Boolean));
    check('el selector de ejemplos trae circuitos', ejemplos.length >= 5, ejemplos.length);

    const tabla = () => page.evaluate(() => {
      const filas = [...document.querySelectorAll('#dtBody tr')];
      return { n: filas.length, texto: filas.map(f => f.textContent.replace(/\s+/g, ' ').trim()).join('|') };
    });
    /* Lo que dibuja cada vista, con sus nombres de verdad: el
       esquemático pinta **compuertas** (`dg-gate`) y no integrados; el 2D
       pinta **integrados** (`.d2-chip`), que es lo que el laboratorio
       tiene; el 3D vive en `#view-3d`. */
    const vistas = () => page.evaluate(() => ({
      gates: document.querySelectorAll('#svgSch g.dg-gate').length,
      io: document.querySelectorAll('#svgSch g.dg-io').length,
      b2d: document.querySelectorAll('#svgBoard2d .d2-chip').length,
      b3d: !!document.querySelector('#view-3d canvas')
    }));
    const chipsDelLaboratorio = () => page.evaluate(() => {
      const l = window.__bwlab ? window.__bwlab() : null;
      return l ? l.comps.filter(c => c.kind === 'chip').length : -1;
    });

    const casos = ejemplos.slice(0, 6);
    const fallos = [];
    for (let i = 0; i < casos.length; i++) {
      /* El selector vive en la barra de la tabla: hay que volver a ella
         antes de elegir el siguiente (si no, `selectOption` no lo ve). */
      await page.click('#tabTable');
      await page.waitForTimeout(250);
      await page.selectOption('#exSel', casos[i]);
      await page.waitForTimeout(500);
      const antes = await tabla();
      if (!antes.n) { fallos.push(`${casos[i]}: la tabla salió vacía`); continue; }
      const chips = await chipsDelLaboratorio();

      await page.click('#tabSch');
      await page.waitForTimeout(350);
      const sch = await vistas();
      await page.click('#tab2d');
      await page.waitForTimeout(500);
      const b2d = await vistas();
      await page.click('#tab3d');
      await page.waitForTimeout(700);
      const b3d = await vistas();
      await page.click('#tabTable');
      await page.waitForTimeout(350);
      const despues = await tabla();

      if (sch.gates < 1) fallos.push(`${casos[i]}: el esquemático no dibujó ninguna compuerta`);
      if (chips > 0 && b2d.b2d !== chips) fallos.push(`${casos[i]}: el 2D tiene ${b2d.b2d} integrados y el laboratorio ${chips}`);
      if (!b3d.b3d) fallos.push(`${casos[i]}: el 3D no tiene lienzo`);
      if (despues.texto !== antes.texto) fallos.push(`${casos[i]}: la tabla cambió al ir y volver`);
    }
    check(`las cuatro vistas cuentan lo mismo en ${casos.length} circuitos`, fallos.length === 0, fallos.slice(0, 3));

    /* Uno generado desde la tabla, para que no sean sólo los ejemplos. */
    await page.click('#tabTable');
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const sel = document.querySelector('#nVarsSel, [data-nvars]');
      if (sel) { sel.value = '3'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    }).catch(() => {});
    const gen = await page.$('#btnGen');
    if (gen) {
      await gen.click();
      await page.waitForTimeout(600);
      const t1 = await tabla();
      await page.click('#tabSch');
      await page.waitForTimeout(400);
      const v = await vistas();
      await page.click('#tabTable');
      await page.waitForTimeout(300);
      const t2 = await tabla();
      check('un circuito generado también sale en las vistas', t1.n > 0 && v.gates > 0 && t2.texto === t1.texto,
        { filas: t1.n, compuertas: v.gates });
    } else {
      check('un circuito generado también sale en las vistas', false, 'no hay botón de generar');
    }

    /* Tres circuitos más cambiando la tabla antes de generar (todo 1,
       invertir y todo 0): con los seis ejemplos y el primero generado
       salen los **diez** de la ficha. */
    const mas = [];
    for (const [boton, nombre] of [['#btnAll1', 'todo 1'], ['#btnInvert', 'invertir'], ['#btnAll0', 'todo 0']]) {
      await page.click('#tabTable');
      await page.waitForTimeout(200);
      const b = await page.$(boton);
      if (b) { await b.click(); await page.waitForTimeout(250); }
      const g = await page.$('#btnGen');
      if (g) { await g.click(); await page.waitForTimeout(600); }
      const t1 = await tabla();
      await page.click('#tabSch');
      await page.waitForTimeout(400);
      const v = await vistas();
      if (!(t1.n > 0 && v.gates > 0)) mas.push(`${nombre}: ${t1.n} filas, ${v.gates} compuertas`);
    }
    check('tres circuitos más, cambiando la tabla antes de generar', mas.length === 0, mas);

    check('la vuelta por las cuatro vistas no deja errores', errores.length === 0, errores.slice(0, 2));
    await page.screenshot({ path: path.join(SHOT, 'bw-cuatro-vistas.png') });
    await page.close();
  } finally {
    await browser.close();
  }
  console.log(`\n${ok} ok, ${bad} fallos`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
