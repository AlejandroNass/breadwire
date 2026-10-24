/* Importar un `.circ` de Logisim desde la interfaz de verdad.
 *
 * Lo que se comprueba:
 *   · que el botón abre el selector y el fichero llega al importador;
 *   · que el sumador de ejemplo queda dibujado (10 piezas, 5 compuertas)
 *     y la tabla se reconstruye con sus 3 variables y sus 2 salidas;
 *   · que la comprobación «la tabla y el circuito coinciden» dice que sí,
 *     que es la prueba de que las patas quedaron bien cableadas;
 *   · que un fichero con varias hojas deja las demás como subcircuitos en
 *     la paleta;
 *   · que no hay ni un error de consola.
 *
 * Uso:  node tools/t-circ.cjs          (necesita `node tools/serve.js`)
 *       BW_URL=http://127.0.0.1:3110 node tools/t-circ.cjs
 */
const { chromium } = require('./_pw.cjs');
const path = require('node:path');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const EJEMPLOS = path.resolve(__dirname, '..', 'SimuladorDigital_097', 'LogisimApp_desencriptado',
  'recursos', 'sitio', 'examples');

let ok = 0, bad = 0;
const check = (n, c, i) => {
  if (c) { ok++; console.log('ok  - ' + n); }
  else { bad++; console.log('FALLO - ' + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); }
};

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  await p.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await p.waitForTimeout(900);
  await p.click('#tabSch');
  await p.waitForTimeout(300);

  check('el botón de importar está', await p.isVisible('#btnCircImport'));
  check('el selector de fichero está en el DOM', await p.locator('#circFile').count() === 1);

  /* --- el sumador --- */
  await p.setInputFiles('#circFile', path.join(EJEMPLOS, 'Adder Example.circ'));
  await p.waitForTimeout(900);

  const estado = await p.evaluate(() => {
    const gs = [...document.querySelectorAll('#svgSch g.dg-comp, #svgSch g[data-comp]')];
    return {
      piezas: gs.length,
      compuertas: document.querySelectorAll('#svgSch g.dg-gate').length,
      cables: document.querySelectorAll('#svgSch path.dg-wire, #svgSch line.dg-wire').length,
      filas: document.querySelectorAll('#dtBody tr').length,
      columnas: document.querySelectorAll('#dtHead th').length,
      vars: document.getElementById('varSel').value,
      outs: document.getElementById('outSel').value,
      check: (document.getElementById('dtCheck') || {}).textContent || '',
      estado: (document.getElementById('status') || {}).textContent || ''
    };
  });
  console.log('  ' + JSON.stringify(estado));

  check('entran las 10 piezas del sumador', estado.piezas === 10, estado.piezas);
  check('se dibujan las 5 compuertas', estado.compuertas === 5, estado.compuertas);
  check('la tabla queda con 3 variables', estado.vars === '3', estado.vars);
  check('la tabla queda con 2 salidas', estado.outs === '2', estado.outs);
  check('la tabla tiene 8 filas', estado.filas === 8, estado.filas);
  check('la comprobación dice que coinciden',
    /coinciden|coincide/i.test(estado.check), estado.check);
  check('el aviso nombra el fichero importado',
    /importado/i.test(estado.estado), estado.estado);

  /* La tabla tiene que ser la de un sumador completo, no ceros. Cada fila
     lleva además la etiqueta del minterm al final (`m0`, `m1`…), así que
     se miran las cinco primeras columnas: tres entradas y dos salidas. */
  const filas = await p.evaluate(() => [...document.querySelectorAll('#dtBody tr')]
    .map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent.trim()).join('')));
  const cinco = filas.map(f => f.replace(/\s+/g, '').slice(0, 5));
  check('la tabla del sumador es la de un sumador completo',
    cinco.join(' ') === '00000 00110 01010 01101 10010 10101 11001 11111', cinco.join(' '));

  await p.screenshot({ path: 'shots/circ-import-sumador.png', fullPage: false });

  /* --- un fichero con varias hojas --- */
  await p.setInputFiles('#circFile', path.join(EJEMPLOS, 'Multiplexer and Demultiplexer Example.circ'));
  await p.waitForTimeout(900);
  const subs = await p.evaluate(() => [...document.querySelectorAll('#palette [data-sub]')]
    .map(e => e.getAttribute('data-sub')));
  check('las otras hojas quedan como subcircuitos',
    subs.includes('Multiplexer Example') && subs.includes('Demultiplexer Example'), subs);

  const estado2 = await p.evaluate(() => (document.getElementById('status') || {}).textContent || '');
  check('el aviso cuenta las hojas guardadas', /subcircuito/i.test(estado2), estado2);

  /* Las instancias de hoja se tienen que ver cableadas: Logisim coloca
     sus patas con la apariencia por defecto, y si no se recalcula sale
     todo suelto (el dibujo avisa «no está conectada»). */
  const sueltas = await p.evaluate(() => (document.getElementById('dtCheck') || {}).textContent || '');
  check('la hoja principal queda cableada', !/no está conectada/i.test(sueltas), sueltas);

  /* --- el árbol de hojas --- */
  const hojas = await p.evaluate(() => ({
    nombres: [...document.querySelectorAll('#side [data-sheet]')].map(b => b.getAttribute('data-sheet')),
    etiqueta: (document.querySelector('#side .sd-sheet-main') || {}).textContent || ''
  }));
  check('el panel lista las tres hojas', hojas.nombres.length === 3, hojas.nombres);
  check('la principal va primero y marcada',
    hojas.nombres[0] === 'main' && /principal/i.test(hojas.etiqueta), hojas);

  /* Abrir otra hoja: el circuito cambia y la principal NO. */
  await p.click('#side [data-sheet="Multiplexer Example"]');
  await p.waitForTimeout(600);
  const trasAbrir = await p.evaluate(() => ({
    abierta: (document.querySelector('#side .sd-sheet.on [data-sheet]') || {}).textContent || '',
    compuertas: document.querySelectorAll('#svgSch g.dg-gate').length,
    piezas: document.querySelectorAll('#svgSch g.dg-comp, #svgSch g[data-comp]').length,
    check: (document.getElementById('dtCheck') || {}).textContent || '',
    estado: (document.getElementById('status') || {}).textContent || ''
  }));
  check('abrir una hoja la deja marcada como abierta',
    /Multiplexer/.test(trasAbrir.abierta), trasAbrir.abierta);
  check('la hoja abierta se dibuja con sus piezas', trasAbrir.piezas >= 14, trasAbrir.piezas);
  check('la hoja abierta se comprueba contra la tabla',
    /coinciden/i.test(trasAbrir.check), trasAbrir.check);

  /* Marcar como principal. */
  await p.click('#side [data-sheet-main]');
  await p.waitForTimeout(500);
  const principal = await p.evaluate(() => ({
    fila: (document.querySelector('#side .sd-sheet.on .sd-sheet-main') || {}).textContent || '',
    estado: (document.getElementById('status') || {}).textContent || ''
  }));
  check('marcar principal pone la etiqueta en la hoja abierta',
    /principal/i.test(principal.fila), principal);
  check('y lo dice en el aviso', /principal/i.test(principal.estado), principal.estado);

  /* Añadir una hoja en blanco: la anterior no se pierde. */
  await p.click('#side [data-sheet-new]');
  await p.waitForTimeout(600);
  const nueva = await p.evaluate(() => ({
    hojas: [...document.querySelectorAll('#side [data-sheet]')].map(b => b.getAttribute('data-sheet')),
    piezas: document.querySelectorAll('#svgSch g.dg-comp, #svgSch g[data-comp]').length
  }));
  check('añadir hoja deja cuatro en el árbol', nueva.hojas.length === 4, nueva.hojas);
  check('la hoja nueva está vacía', nueva.piezas === 0, nueva.piezas);

  /* Y volver a la principal recupera su circuito. */
  await p.click('#side [data-sheet="main"]');
  await p.waitForTimeout(700);
  const vuelta = await p.evaluate(() =>
    document.querySelectorAll('#svgSch g.dg-comp, #svgSch g[data-comp]').length);
  check('volver a la principal recupera sus piezas', vuelta >= 10, vuelta);

  /* --- la apariencia del subcircuito --- */
  /* Se pincha la instancia de hoja del plano y se le pone un símbolo. */
  const caja = await p.evaluate(() => {
    const g = document.querySelector('#svgSch g.dg-lib[data-comp]');
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  check('hay una instancia de hoja en el plano', !!caja, caja);
  if (caja) {
    await p.mouse.click(caja.x, caja.y);
    await p.waitForTimeout(400);
    const panel = await p.evaluate(() => ({
      hay: !!document.getElementById('artText'),
      nota: (document.querySelector('#side .sd-sec .sd-note') || {}).textContent || ''
    }));
    check('al elegir la hoja sale el panel de apariencia', panel.hay, panel);

    await p.fill('#artText', 'rect 8 8 84 44\ntext 50 38 SUM');
    await p.waitForTimeout(200);
    const previo = await p.evaluate(() =>
      (document.querySelector('.sd-artpreview .sd-art') || {}).innerHTML || '');
    check('la vista previa se dibuja al escribir', previo.includes('<rect'), previo.slice(0, 60));

    await p.click('[data-art-apply]');
    await p.waitForTimeout(600);
    const aplicado = await p.evaluate(() => ({
      dibujo: document.querySelectorAll('#svgSch g.dg-libart .dg-art').length,
      trazos: document.querySelectorAll('#svgSch g.dg-libart .dg-art rect').length,
      texto: (document.querySelector('#svgSch g.dg-libart .dg-art text') || {}).textContent || '',
      estado: (document.getElementById('status') || {}).textContent || ''
    }));
    check('la pieza se dibuja con su símbolo', aplicado.dibujo >= 1, aplicado);
    check('el símbolo lleva los trazos', aplicado.trazos >= 1, aplicado);
    check('el símbolo lleva el rótulo', aplicado.texto === 'SUM', aplicado.texto);
    check('el aviso dice a qué hoja se aplicó', /SUM|aplicada/i.test(aplicado.estado), aplicado.estado);

    /* Y un trazo mal escrito no se aplica. */
    await p.fill('#artText', 'rect 0 0 10 10\nnoexiste 1 2');
    await p.click('[data-art-apply]');
    await p.waitForTimeout(400);
    const malo = await p.evaluate(() => (document.getElementById('status') || {}).textContent || '');
    check('un trazo mal escrito se rechaza con su línea', /línea 2/.test(malo), malo);

    await p.click('[data-art-clear]');
    await p.waitForTimeout(500);
    const limpio = await p.evaluate(() => document.querySelectorAll('#svgSch g.dg-libart').length);
    check('quitar la apariencia devuelve la caja', limpio === 0, limpio);
  }

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3));

  await p.screenshot({ path: 'shots/circ-import-hojas.png', fullPage: false });
  await b.close();

  console.log('\n' + ok + ' ok, ' + bad + ' fallos');
  if (bad) process.exitCode = 1;
})();
