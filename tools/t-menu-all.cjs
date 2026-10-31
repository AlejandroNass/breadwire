/* Sonda de TODAS las entradas de menú del entorno digital, una por una.

   La tabla de `menu-tree.js` dice en qué estado está cada entrada, y
   `tests/menu-tree.test.js` comprueba que la tabla está
   completa y que cada acción «hecho» tiene su `case` en el despachador.
   Lo que ninguna de las dos puede comprobar es lo que pasa al PULSARLA:
   que la barra la pinte, que el clic llegue, y que no reviente ni
   conteste «esa acción todavía no hace nada».

   Eso es lo que hace esto, en Chrome y con clics de verdad: recarga la
   página antes de cada entrada (para que una acción no deje el estado
   roto para la siguiente), abre su menú, pulsa la fila y mira el aviso de
   estado. Las «no aplica» se comprueban al revés: tienen que estar
   apagadas y decir por qué.

   Además prueba a fondo lo que se añadió el 24 oct por la tarde:
   exportar el proyecto (que el archivo lleve todas las hojas), los puntos
   de control del símbolo y la disposición de las patas.

   Uso:  node tools/t-menu-all.cjs
         BW_URL=http://127.0.0.1:3110/digital.html node tools/t-menu-all.cjs
*/
const fs = require('node:fs');
const { chromium } = require('./_pw.cjs');

const URL = (process.env.BW_URL || 'http://localhost:3000/digital.html').replace(/\/+$/, '');

let ok = 0;
let fail = 0;
function check(name, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { fail++; console.log('FALLO - ' + name + (extra ? '\n        ' + extra : '')); }
}

const VACIO = ['todavía no hace nada', 'does nothing yet'];

async function abrirMenu(page, menu) {
  await page.click(`#digMenu .mb-menu[data-menu="${menu}"] .mb-top`);
  await page.waitForTimeout(40);
}

async function cerrarMenu(page) {
  /* Escape cierra el menú… y también borra la selección del plano (es la
     tecla de «nada marcado»). Sólo se pulsa si de verdad hay un menú
     abierto: si no, la pieza elegida se perdería entre dos comprobaciones
     y el panel del símbolo se quedaría en blanco. */
  const abierto = await page.evaluate(() => !!(window.__bwmenu && window.__bwmenu.bar.isOpen()));
  if (!abierto) return;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(30);
}

/* Abre el menú, pulsa la fila y devuelve el aviso de estado de después. */
async function pulsar(page, item) {
  await abrirMenu(page, item.menu);
  await page.click(`#digMenu .mb-item[data-item="${item.id}"]`);
  await page.waitForTimeout(160);
  const after = await page.evaluate(() => document.querySelector('#status').textContent || '');
  await page.evaluate(() => {
    const d = window.__bwmenu && window.__bwmenu.bar && window.__bwmenu.bar.dialog;
    if (d && d.isOpen()) d.close();
  });
  await cerrarMenu(page);
  return after;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 }, acceptDownloads: true });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  const ir = async () => {
    await page.goto(URL, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__bwmenu, null, { timeout: 8000 });
    await page.waitForTimeout(120);
  };

  await ir();

  /* ---------- 1 · la tabla y la barra ---------- */

  const stats = await page.evaluate(() => window.__bwmenu.stats());
  check('la tabla tiene las 58 entradas de menú', stats.total === 58, JSON.stringify(stats));
  check('las 58 se pueden pulsar', stats.hecho === 58, 'son ' + stats.hecho);
  check('ninguna queda apagada como «no aplica»', stats.na === 0, 'son ' + stats.na);

  const items = await page.evaluate(() => window.__bwmenu.items());
  const menus = await page.evaluate(() =>
    [...document.querySelectorAll('#digMenu .mb-menu')].map(w => w.dataset.menu));
  check('la barra pinta los cinco menús', menus.length === 5, menus.join(','));

  /* Cada menú, abierto de verdad: filas pintadas y «no aplica» apagadas. */
  let filas = 0;
  let apagadas = 0;
  for (const id of menus) {
    await abrirMenu(page, id);
    const r = await page.evaluate(mid => {
      const panel = document.querySelector(`#digMenu .mb-menu[data-menu="${mid}"] .mb-panel`);
      if (!panel) return null;
      const rows = [...panel.querySelectorAll('.mb-item')];
      return {
        total: rows.length,
        na: rows.filter(b => b.disabled).length,
        sinMotivo: rows.filter(b => b.disabled && !(b.getAttribute('title') || '').trim()).length
      };
    }, id);
    await cerrarMenu(page);
    const esperado = items.filter(i => i.menu === id).length;
    check(`el menú «${id}» pinta sus ${esperado} filas`, r && r.total === esperado,
      r ? `pinta ${r.total}` : 'no hay panel');
    check(`las «no aplica» de «${id}» están apagadas y explican por qué`,
      r && r.sinMotivo === 0, r ? r.sinMotivo + ' sin motivo' : '');
    filas += r ? r.total : 0;
    apagadas += r ? r.na : 0;
  }
  check('entre los cinco menús salen las 58 filas', filas === 58, 'salen ' + filas);
  check('y ninguna sale apagada', apagadas === 0, 'salen ' + apagadas);

  /* ---------- 2 · cada entrada «hecho», pulsada ---------- */

  const hechas = items.filter(i => i.st === 'hecho' && i.act && !i.dyn);
  const rotas = [];
  for (const item of hechas) {
    await ir();
    errs.length = 0;
    let after = '';
    try {
      after = await pulsar(page, item);
    } catch (e) {
      rotas.push(item.id + ': no se pudo pulsar (' + e.message.split('\n')[0] + ')');
      continue;
    }
    const mudo = VACIO.some(v => after.includes(v));
    if (mudo) rotas.push(item.id + ': dice «' + after + '»');
    else if (errs.length) rotas.push(item.id + ': ' + errs[0]);
  }
  check(`las ${hechas.length} entradas con acción se pulsan y hacen algo`, rotas.length === 0,
    rotas.join('\n        '));

  /* ---------- 2 bis · «Acerca de» dice qué versión es ---------- */

  /* La versión está en `APP_VERSION`, dentro de `app.js`, y en ningún otro
     sitio del código. Se lee de ahí —y no se escribe aquí otra vez— para que
     la sonda no se quede con una copia vieja el día que se suba la versión. */
  const srcApp = fs.readFileSync(
    require('node:path').join(__dirname, '..', 'js', 'digital', 'app.js'), 'utf8');
  const mVer = srcApp.match(/APP_VERSION\s*=\s*'([^']+)'/);
  check('«APP_VERSION» está declarada una sola vez en app.js', !!mVer,
    mVer ? '' : 'no encuentro `APP_VERSION = \'…\'`');

  await ir();
  await abrirMenu(page, 'help');
  await page.click('#digMenu .mb-item[data-item="about"]');
  await page.waitForTimeout(200);
  const about = await page.evaluate(() => {
    const d = window.__bwmenu && window.__bwmenu.bar && window.__bwmenu.bar.dialog;
    if (!d || !d.isOpen()) return null;
    const b = d.body();
    return {
      texto: b.textContent || '',
      filas: b.querySelectorAll('tr').length,
      vacias: [...b.querySelectorAll('td')].filter(td => !td.textContent.trim()).length
    };
  });
  check('«Acerca de» abre su diálogo', !!about);
  if (about) {
    check('el diálogo dice la versión de la app',
      !!mVer && about.texto.includes(mVer[1]), about.texto.slice(0, 90));
    /* Cuatro filas: entradas, hechas, integrados y piezas. La de «no
       aplican» sólo sale si hay alguna (hoy ninguna). */
    check('y trae la tabla de cobertura sin celdas vacías',
      about.filas >= 4 && about.vacias === 0,
      about.filas + ' filas, ' + about.vacias + ' celdas vacías');
  }
  await page.evaluate(() => {
    const d = window.__bwmenu && window.__bwmenu.bar && window.__bwmenu.bar.dialog;
    if (d && d.isOpen()) d.close();
  });

  /* Los submenús dinámicos: se despliegan y traen filas (o su aviso). */
  await ir();
  const dyn = items.filter(i => i.dyn);
  const dynMal = [];
  for (const item of dyn) {
    await abrirMenu(page, item.menu);
    await page.click(`#digMenu .mb-item[data-item="${item.id}"]`);
    await page.waitForTimeout(60);
    const r = await page.evaluate(() =>
      !!document.querySelector('#digMenu .mb-subpanel, #digMenu .mb-subpanel .mb-empty'));
    if (!r) dynMal.push(item.id);
    await cerrarMenu(page);
  }
  check(`los ${dyn.length} submenús se despliegan`, dynMal.length === 0, dynMal.join(','));

  /* ---------- 3 · exportar el proyecto ---------- */

  await ir();
  const descarga = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await abrirMenu(page, 'file');
  await page.click('#digMenu .mb-item[data-item="exportProject"]');
  const dl = await descarga;
  check('«Exportar proyecto» descarga un archivo', !!dl, 'no ha habido descarga');
  if (dl) {
    const ruta = await dl.path();
    let data = null;
    try { data = JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch (_) { /* se avisa abajo */ }
    check('el archivo es JSON de proyecto', !!data && data.project === true);
    check('lleva el mapa de hojas', !!data && !!data.sheets && typeof data.sheets === 'object');
    check('lleva la tabla y el circuito abierto', !!data && !!data.table && !!data.circuit);
    check('y dice cuál es la principal y cuál estaba abierta',
      !!data && typeof data.main === 'string' && typeof data.open === 'string');
    check('el nombre del archivo acaba en .json', /\.json$/i.test(dl.suggestedFilename()),
      dl.suggestedFilename());
  }

  /* ---------- 3 bis · generar el VHDL ---------- */

  await ir();
  const dlVhdl = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await abrirMenu(page, 'simulate');
  await page.click('#digMenu .mb-item[data-item="genVhdl"]');
  const vhdl = await dlVhdl;
  check('«Generar ficheros de simulación VHDL» descarga un archivo', !!vhdl, 'no ha habido descarga');
  if (vhdl) {
    check('el archivo acaba en .vhd', /\.vhd$/i.test(vhdl.suggestedFilename()), vhdl.suggestedFilename());
    let txt = '';
    try { txt = fs.readFileSync(await vhdl.path(), 'utf8'); } catch (_) { /* se avisa abajo */ }
    check('el VHDL trae entidad y arquitectura', /entity \w+ is/.test(txt) && /architecture rtl of/.test(txt));
    check('y las dos bibliotecas del estándar',
      txt.includes('ieee.std_logic_1164.all') && txt.includes('ieee.numeric_std.all'));
    const estado = await page.evaluate(() => {
      const el = document.getElementById('status');
      return el ? el.textContent.trim() : '';
    });
    check('el aviso dice cuántas piezas se tradujeron', /VHDL/i.test(estado), estado);
  }

  /* ---------- 4 · el símbolo del subcircuito: puntos de control ---------- */

  await ir();
  await page.evaluate(() => { window.prompt = () => 'SUM1'; });
  await page.click('#tabSch');
  await page.waitForTimeout(200);
  await page.click('#btnSubSave');
  await page.waitForTimeout(200);
  /* Guardar una hoja como subcircuito **pide el nombre** en un diálogo de la
     página (antes era un `prompt()` del navegador, que una sonda no puede
     contestar). Sin responderlo no se guarda nada y el diálogo se queda
     abierto tapando los clics siguientes. */
  const pideNombre = await page.$('dialog.bw-ask[open] input');
  if (pideNombre) {
    await pideNombre.fill('SUM1');
    await page.click('dialog.bw-ask [value="ok"]');
    await page.waitForTimeout(400);
  }
  const enPaleta = await page.evaluate(() => !!document.querySelector('#palette [data-sub="SUM1"]'));
  check('la hoja se guarda como subcircuito y sale en la paleta', enPaleta);

  /* Colocarlo en el plano: primero la herramienta, luego un clic. */
  if (enPaleta) {
    await page.click('#palette [data-sub="SUM1"]');
    await page.waitForTimeout(80);
    const caja = await page.evaluate(() => {
      const r = document.querySelector('#svgSch').getBoundingClientRect();
      return { x: r.x + r.width * 0.55, y: r.y + r.height * 0.55 };
    });
    await page.mouse.click(caja.x, caja.y);
    await page.waitForTimeout(200);
  }

  const idSub = await page.evaluate(() => {
    const c = window.__bwsch.comps().find(x => x.lib === 'sub');
    return c ? c.id : null;
  });
  check('el subcircuito se coloca y queda seleccionado', !!idSub);

  if (idSub) {
    const tabs = await page.evaluate(() => [...document.querySelectorAll('#side .sd-tab')].map(b => b.dataset.artTab));
    check('el panel del subcircuito trae las dos pestañas', tabs.join(',') === 'lay,art', tabs.join(','));

    /* Escribir un trazo con vértices y añadirle un punto con el menú. */
    await page.fill('#artText', 'poly 10 10 90 10 90 50');
    await page.waitForTimeout(120);
    const item = items.find(i => i.id === 'addControl');
    await pulsar(page, item);
    const tras = await page.inputValue('#artText');
    check('«Añadir punto de control» mete el vértice en medio del segmento',
      tras === 'poly 10 10 50 10 90 10 90 50', tras);

    const puntos = await page.evaluate(() => document.querySelectorAll('#side .sd-cp').length);
    check('el dibujo enseña un tirador por vértice', puntos === 4, 'hay ' + puntos);

    await pulsar(page, items.find(i => i.id === 'remControl'));
    const volvio = await page.inputValue('#artText');
    check('«Quitar punto de control» lo saca', volvio === 'poly 10 10 90 10 90 50', volvio);

    /* Aplicar y comprobar que el plano dibuja el trazo en vez de la caja. */
    await page.click('#side [data-art-apply]');
    await page.waitForTimeout(200);
    const conArte = await page.evaluate(id =>
      !!document.querySelector(`#svgSch [data-comp="${id}"].dg-libart`), idSub);
    check('al aplicar, la pieza se dibuja con su trazo', conArte);
  }

  /* ---------- 5 · la disposición de las patas ---------- */

  if (idSub) {
    await page.click('#side .sd-tab[data-art-tab="lay"]');
    await page.waitForTimeout(120);
    const filasLay = await page.evaluate(() => document.querySelectorAll('#side .sd-lay li').length);
    check('la pestaña de disposición lista todas las patas', filasLay >= 3, 'hay ' + filasLay);

    const antes = await page.evaluate(id => window.__bwsch.pin(id, 0), idSub);
    await page.click('#side .sd-lay [data-lay="side"][data-lay-i="0"]');
    await page.waitForTimeout(200);
    const despues = await page.evaluate(id => window.__bwsch.pin(id, 0), idSub);
    check('«cambiar de lado» mueve la pata de sitio', !!antes && !!despues && antes.x !== despues.x,
      JSON.stringify({ antes, despues }));

    const lado = await page.evaluate(id => {
      const c = window.__bwsch.comps().find(x => x.id === id);
      return c && c.pinLayout ? c.pinLayout : null;
    }, idSub);
    check('la disposición queda guardada en la instancia', !!lado && Array.isArray(lado.left) && Array.isArray(lado.right));

    /* Y el menú «Alternar disposición y apariencia» cambia de pestaña. */
    await pulsar(page, items.find(i => i.id === 'toggleAppearance'));
    const tabAhora = await page.evaluate(() =>
      (document.querySelector('#side .sd-tab.on') || {}).dataset
        ? document.querySelector('#side .sd-tab.on').dataset.artTab : null);
    check('«Alternar disposición y apariencia» cambia de pestaña', tabAhora === 'art', String(tabAhora));
  }

  /* ---------- 6 · sin errores de consola ---------- */

  check('sin errores de consola en toda la sonda', errs.length === 0, errs.slice(0, 4).join('\n        '));

  console.log('\n' + ok + ' ok, ' + fail + ' fallos');
  await browser.close();
  if (fail) process.exitCode = 1;
})().catch(e => {
  console.error(e);
  process.exit(1);
});
