/* Sonda de la barra de menús (paridad con Logisim) y del monoestable 74123.

   Comprueba en Chrome lo que las pruebas de node no pueden: que la barra
   se pinta, que las cinco cabeceras abren su panel, que las filas que no
   aplican salen deshabilitadas CON su motivo escrito, que el buscador
   encuentra acciones, y que el 74123 se puede coger de la paleta, montar,
   seleccionar y ajustar su RC desde el panel.

   Uso:  node tools/t-menu.cjs
         BW_URL=http://127.0.0.1:3110/digital.html node tools/t-menu.cjs
*/
const { chromium } = require('./_pw.cjs');

const URL = (process.env.BW_URL || 'http://localhost:3000/digital.html').replace(/\/+$/, '');

let ok = 0;
let fail = 0;
function check(name, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { fail++; console.log('FALLO - ' + name + (extra ? '\n        ' + extra : '')); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);

  /* ---------- 1 · la barra está y tiene los cinco menús ---------- */

  const tops = await page.$$eval('#digMenu .mb-top', els => els.map(e => e.textContent.trim()));
  check('la barra tiene cinco menús', tops.length === 5, 'hay ' + tops.length + ': ' + tops.join(' | '));

  const resumen = await page.evaluate(() => window.__bwmenu.summary());
  check('Archivo tiene 13 entradas', resumen.file.total === 13, JSON.stringify(resumen.file));
  check('Edición tiene 17', resumen.edit.total === 17, JSON.stringify(resumen.edit));
  check('Proyecto tiene 19', resumen.project.total === 19, JSON.stringify(resumen.project));
  check('Simular tiene 14', resumen.simulate.total === 14, JSON.stringify(resumen.simulate));
  check('Ayuda tiene 6', resumen.help.total === 6, JSON.stringify(resumen.help));

  const total = Object.values(resumen).reduce((a, m) => a + m.total, 0);
  const hecho = Object.values(resumen).reduce((a, m) => a + m.hecho, 0);
  const na = Object.values(resumen).reduce((a, m) => a + m.na, 0);
  check('suman 69 entradas de Logisim', total === 69, 'total ' + total);
  check('todas están decididas (hecho + no aplica)', hecho + na === 69, hecho + ' + ' + na);
  check('la mayoría se pueden pulsar', hecho >= 50, hecho + ' hechas, ' + na + ' no aplica');

  /* ---------- 2 · abrir cada menú pinta sus filas ---------- */

  for (const [id, esperadas] of Object.entries({ file: 13, edit: 17, project: 19, simulate: 14, help: 6 })) {
    await page.click(`#digMenu .mb-menu[data-menu="${id}"] .mb-top`);
    await page.waitForTimeout(120);
    const filas = await page.$$eval(`#digMenu .mb-menu[data-menu="${id}"] .mb-panel .mb-item`, els => els.length);
    check('«' + id + '» abre y pinta sus ' + esperadas + ' filas', filas === esperadas,
      'pintó ' + filas);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
  }

  /* ---------- 3 · lo que no aplica se explica ---------- */

  await page.click('#digMenu .mb-menu[data-menu="file"] .mb-top');
  await page.waitForTimeout(120);
  const naFila = await page.evaluate(() => {
    const b = document.querySelector('#digMenu [data-item="quit"]');
    if (!b) return null;
    return { disabled: b.disabled, title: b.getAttribute('title') || '', tag: (b.querySelector('.mb-na') || {}).textContent || '' };
  });
  check('«Salir» está deshabilitado', naFila && naFila.disabled === true, JSON.stringify(naFila));
  check('y dice por qué, no sólo que no', naFila && naFila.title.length > 20, naFila && naFila.title);
  check('y lleva la etiqueta «no aplica»', naFila && naFila.tag.trim().length > 0, naFila && naFila.tag);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(80);

  /* ---------- 4 · una acción de verdad: deshacer ---------- */

  await page.click('#tabSch');
  await page.waitForTimeout(200);
  const antes = await page.evaluate(() =>
    document.querySelectorAll('#svgSch .dg-lib, #svgSch .dg-chip, #svgSch .dg-gate').length);
  /* Colocar una compuerta desde la paleta, que es una acción con historial. */
  await page.click('#palette [data-lib="and"], #palette [data-gate="and"]').catch(() => {});
  await page.waitForTimeout(150);
  const tras = await page.evaluate(() =>
    document.querySelectorAll('#svgSch .dg-lib, #svgSch .dg-chip, #svgSch .dg-gate').length);

  await page.click('#digMenu .mb-menu[data-menu="edit"] .mb-top');
  await page.waitForTimeout(120);
  const deshacerOn = await page.evaluate(() => {
    const b = document.querySelector('#digMenu [data-item="undo"]');
    return b ? !b.disabled : null;
  });
  check('«Deshacer» está disponible después de tocar el plano', deshacerOn === true,
    'antes ' + antes + ', después ' + tras);
  await page.click('#digMenu [data-item="undo"]');
  await page.waitForTimeout(300);
  const trasUndo = await page.evaluate(() =>
    document.querySelectorAll('#svgSch .dg-lib, #svgSch .dg-chip, #svgSch .dg-gate').length);
  check('deshacer desde el menú devuelve el plano a como estaba', trasUndo === antes,
    antes + ' → ' + tras + ' → ' + trasUndo);

  /* ---------- 5 · el buscador (Ayuda → Buscar) ---------- */

  await page.keyboard.press('Control+k');
  await page.waitForTimeout(250);
  const hayDialogo = await page.evaluate(() => !!document.querySelector('.mb-dialog'));
  check('Ctrl+K abre el buscador', hayDialogo);
  if (hayDialogo) {
    await page.fill('#mbSearchBox', 'deshacer');
    await page.waitForTimeout(200);
    const hits = await page.$$eval('#mbResults .mb-result', els => els.length);
    check('«deshacer» encuentra algo', hits > 0, hits + ' resultados');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const cerrado = await page.evaluate(() => {
      const back = document.querySelector('.mb-back');
      return !!back && back.hidden;
    });
    check('Escape cierra el buscador', cerrado);
  }

  /* ---------- 6 · el 74123: paleta, montaje, RC ---------- */

  /* Los integrados están en la paleta del montaje (2D/3D), no en la del
     plano, que es la que se ve en la pestaña Esquema. */
  await page.click('#tab2d');
  await page.waitForTimeout(300);

  const enPaleta = await page.evaluate(() => !!document.querySelector('#palette [data-chip="74123"]'));
  check('el 74123 está en la paleta', enPaleta);

  if (enPaleta) {
    await page.click('#palette [data-chip="74123"]');
    await page.waitForTimeout(500);

    /* Al montarlo queda seleccionado, así que su panel sale solo; se
       vuelve a pinchar en su fila para comprobar que también se llega
       por ahí y no sólo por el camino corto. */
    const montado = await page.evaluate(() => {
      const li = [...document.querySelectorAll('#side [data-chip]')]
        .find(e => /123/.test(e.textContent));
      if (!li) return null;
      li.click();
      return li.getAttribute('data-chip');
    });
    await page.waitForTimeout(300);
    check('el 74123 se monta y aparece en la lista de integrados', !!montado, String(montado));

    const rc = await page.$$eval('#side [data-rc]', els => els.map(e => e.getAttribute('data-rc')));
    check('su panel trae los cuatro valores de RC', rc.length === 4, rc.join(','));
    check('y son R1, C1, R2 y C2',
      ['r1', 'c1', 'r2', 'c2'].every(k => rc.includes(k)), rc.join(','));

    const anchoAntes = await page.evaluate(() => {
      const p = [...document.querySelectorAll('#side .sd-note')].find(e => /tick/i.test(e.textContent));
      return p ? p.textContent.trim() : '';
    });
    check('el panel dice cuánto dura el pulso en ticks', /tick/i.test(anchoAntes), anchoAntes);

    /* La cuenta es la de Logisim: t = 0,45·R·C, en ticks, mínimo uno. Con
       los valores por defecto (10 kΩ y 100 nF) y el reloj a 1 Hz el pulso
       es 1 tick suba lo que suba la R, y eso NO es un fallo: es lo que
       hace Logisim. Para ver el recálculo hay que dar tiempo de verdad
       (1 MΩ × 10 µF = 0,45 s → 5 ticks a 1 Hz). */
    const notaTicks = () => page.evaluate(() => {
      const p = [...document.querySelectorAll('#side .sd-note')].find(e => /tick/i.test(e.textContent));
      return p ? p.textContent.trim() : '';
    });
    const numTicks = s => Number((String(s).match(/(\d+)/) || [])[1] || 0);

    await page.fill('#side [data-rc="r1"]', '1000');
    await page.press('#side [data-rc="r1"]', 'Tab');
    await page.waitForTimeout(250);
    const conR = await notaTicks();
    check('con 1 MΩ y 100 nF el pulso sigue en un tick, como en Logisim',
      numTicks(conR) === 1, conR);

    await page.fill('#side [data-rc="c1"]', '10000000');
    await page.press('#side [data-rc="c1"]', 'Tab');
    await page.waitForTimeout(300);
    const anchoDespues = await notaTicks();
    check('subir C a 10 µF alarga el pulso a cinco ticks',
      numTicks(anchoDespues) === 5, anchoDespues);
  }

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  await browser.close();
  console.log('\n' + ok + ' ok, ' + fail + ' fallos');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
