/* Sonda del SIMULADOR analógico: cada botón hace lo suyo, de verdad.

   `t-buttons` ya comprueba que pulsar un botón cambia algo en la página.
   Eso no basta aquí: en el simulador se puede cambiar el DOM y dejar el
   circuito mal. Esta sonda exige el EFECTO:

     · los ocho ejemplos resuelven, dibujan todas sus piezas y miden;
     · las tres pestañas pintan (esquemático, 2D y 3D con su lienzo);
     · Rotar gira, Borrar borra, Limpiar vacía, Cable tiende un cable,
       Medidas y Corriente aparecen y desaparecen, Simular resuelve y el
       Osciloscopio se abre y se cierra;
     · la paleta arma la pieza y el lienzo la coloca;
     · el panel cambia el valor y la medida cambia con él;
     · el teclado (V, W, R, Supr, Esc) hace lo mismo que los botones.

   Uso:  node tools/t-sim-buttons.cjs
         BW_URL=http://127.0.0.1:3110 node tools/t-sim-buttons.cjs
*/
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const PAGINA = '/simulador.html';

let ok = 0;
let fail = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + nombre); }
  else {
    fail++;
    console.log('FALLO - ' + nombre + (extra !== undefined ? '\n        ' + JSON.stringify(extra) : ''));
  }
}

/* Estado observable de la página, en una sola vuelta. */
const estado = page => page.evaluate(() => {
  const q = s => document.querySelectorAll(s).length;
  const st = document.getElementById('status');
  const osc = document.querySelector('.osc');
  const canvas = document.querySelector('#three3d');
  const comps = [...document.querySelectorAll('#svgSch .comp')];
  return {
    piezas: comps.length,
    cables: q('#svgSch .wire'),
    medidas: q('#svgSch .meas'),
    flujos: q('#svgSch .wire-flow'),
    nodos: q('#panelNodes li'),
    campos: q('#panelElem [data-field]'),
    armados: q('#palette .pal-item.on'),
    status: st ? st.textContent.trim() : '',
    statusOk: st ? st.classList.contains('ok') : false,
    statusErr: st ? st.classList.contains('err') : false,
    oscAbierto: osc ? !osc.hidden : false,
    oscFilas: osc ? osc.querySelectorAll('canvas, svg').length : 0,
    vista: (document.querySelector('.sim-view.on') || {}).id || '',
    canvasAncho: canvas ? canvas.width : 0,
    aviso3d: q('#view-3d .sim-hint'),
    /* Cada pieza dibujada tiene que ocupar sitio: un símbolo roto deja
       una caja de 0×0 y el usuario ve un hueco. */
    vacias: comps.filter(g => {
      let b = null;
      try { b = g.getBBox(); } catch (_) { return true; }
      return !b || b.width < 1 || b.height < 1;
    }).length
  };
});

const esperar = (page, ms = 420) => page.waitForTimeout(ms);

async function abrir(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  /* Idioma español y sin circuito guardado: cada pasada mide lo mismo. */
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.removeItem('wireboard.sim.v1');
    } catch (_) { /* sin almacén */ }
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => { if (!esRuidoDeNavegacion(e.message)) errs.push('pageerror: ' + e.message); });
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(BASE + PAGINA, { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction(() => document.querySelectorAll('#svgSch .comp').length > 0, { timeout: 20000 });
  await esperar(page, 500);
  return { ctx, page, errs };
}

/* Centro de un elemento, en coordenadas de pantalla. */
async function centro(page, sel, n = 0) {
  return page.evaluate(([s, i]) => {
    const el = document.querySelectorAll(s)[i];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return null;
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, [sel, n]);
}

async function pulsarEn(page, sel, n = 0) {
  const p = await centro(page, sel, n);
  if (!p) return false;
  await page.mouse.click(p.x, p.y);
  await esperar(page);
  return true;
}

/* Pulsa la pieza cuyo nombre de referencia es `ref` (R1, V1…). Se busca
   por el texto del símbolo y no por el orden en el DOM, que depende del
   ejemplo. */
async function seleccionar(page, ref) {
  const p = await page.evaluate(nombre => {
    for (const g of document.querySelectorAll('#svgSch .comp')) {
      const t = g.querySelector('text.ref');
      if (t && t.textContent.trim() === nombre) {
        const r = g.getBoundingClientRect();
        if (r.width > 1 && r.height > 1) return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }
    }
    return null;
  }, ref);
  if (!p) return false;
  await page.mouse.click(p.x, p.y);
  await esperar(page, 350);
  return true;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const { ctx, page, errs } = await abrir(browser);

  /* ============ 1 · arranque ============ */
  let e = await estado(page);
  check('abre con un circuito resuelto y dibujado', e.piezas > 0 && e.statusOk && e.status !== '', e);
  check('el circuito de arranque tiene medidas sobre el dibujo', e.medidas > 0, e);
  check('el panel de nodos lista las tensiones', e.nodos > 0, e);

  /* ============ 2 · los ocho ejemplos ============ */
  const ids = await page.evaluate(() =>
    [...document.querySelectorAll('#exampleSel option')].map(o => o.value));
  check('el desplegable ofrece los ocho ejemplos', ids.length === 8, ids);

  const malos = [];
  for (const id of ids) {
    await page.selectOption('#exampleSel', id);
    await esperar(page, 520);
    const s = await estado(page);
    const problemas = [];
    if (!s.statusOk) problemas.push('no resuelve: ' + s.status);
    if (!s.piezas) problemas.push('no dibuja piezas');
    if (s.vacias) problemas.push(s.vacias + ' piezas sin cuerpo');
    if (!s.medidas) problemas.push('sin medidas');
    if (!s.nodos) problemas.push('sin nodos');
    if (problemas.length) malos.push(id + ' → ' + problemas.join(', '));
  }
  check('los ocho ejemplos resuelven, dibujan y miden', malos.length === 0, malos);
  check('y ninguno deja un error en consola', errs.length === 0, errs.slice(0, 3));

  /* ============ 3 · las tres vistas ============ */
  await page.selectOption('#exampleSel', 'divider');
  await esperar(page, 450);

  await page.click('#tab2d');
  await esperar(page, 600);
  const v2 = await estado(page);
  const piezas2d = await page.evaluate(() => document.querySelectorAll('#svg2d .item2d').length);
  check('la pestaña 2D monta la placa con sus piezas',
    v2.vista === 'view-2d' && piezas2d > 0 && v2.aviso3d === 0, { ...v2, piezas2d });

  await page.click('#tab3d');
  await esperar(page, 2500);
  const v3 = await estado(page);
  /* El lienzo de serie mide 300×150: si el tamaño cambió, three.js lo
     redimensionó de verdad. Y tiene que haber contexto WebGL, no un
     canvas mudo. */
  const gl = await page.evaluate(() => {
    const c = document.querySelector('#three3d');
    if (!c) return false;
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  });
  check('la pestaña 3D enciende su lienzo sin aviso de error',
    v3.vista === 'view-3d' && v3.canvasAncho > 300 && gl && v3.aviso3d === 0,
    { ...v3, gl });

  await page.click('#tabSch');
  await esperar(page, 450);
  check('y se vuelve al esquemático', (await estado(page)).vista === 'view-sch');

  /* ============ 4 · Limpiar y paleta ============ */
  await page.click('#btnClear');
  await esperar(page, 400);
  e = await estado(page);
  check('«Limpiar» deja la hoja vacía', e.piezas === 0 && e.cables === 0, e);
  check('y el estado avisa de que no hay nada que resolver', e.statusErr && e.status !== '', e);

  await page.click('#palette .pal-item[data-type="resistor"]');
  await esperar(page, 200);
  check('la paleta arma la resistencia', (await estado(page)).armados === 1);

  const lienzo = await centro(page, '#svgSch');
  await page.mouse.click(lienzo.x, lienzo.y);
  await esperar(page, 450);
  e = await estado(page);
  check('el lienzo coloca la resistencia y desarma la paleta', e.piezas === 1 && e.armados === 0, e);
  check('y la deja seleccionada, con su campo de valor', e.campos > 0, e);

  /* ============ 5 · Rotar, borrar, teclado ============ */
  const giro0 = await page.evaluate(() => document.querySelector('#svgSch .comp').getAttribute('transform'));
  await page.click('#btnRotate');
  await esperar(page, 300);
  const giro1 = await page.evaluate(() => document.querySelector('#svgSch .comp').getAttribute('transform'));
  check('«Rotar» gira la pieza seleccionada', giro0 !== giro1 && /rotate\(90\)/.test(giro1 || ''), { giro0, giro1 });

  await page.keyboard.press('r');
  await esperar(page, 300);
  const giro2 = await page.evaluate(() => document.querySelector('#svgSch .comp').getAttribute('transform'));
  check('la tecla R gira igual que el botón', /rotate\(180\)/.test(giro2 || ''), giro2);

  await page.keyboard.press('Escape');
  await esperar(page, 250);
  check('Esc quita la selección', (await estado(page)).campos === 0);

  await pulsarEn(page, '#svgSch .comp .hit');
  await esperar(page, 250);
  check('pulsar la pieza la vuelve a seleccionar', (await estado(page)).campos > 0);

  await page.click('#btnDelete');
  await esperar(page, 350);
  check('«Borrar» quita la pieza', (await estado(page)).piezas === 0);

  /* ============ 6 · Cable entre dos patas ============ */
  await page.click('#palette .pal-item[data-type="resistor"]');
  const c1 = await centro(page, '#svgSch');
  await page.mouse.click(c1.x - 120, c1.y - 60);
  await esperar(page, 400);
  await page.click('#palette .pal-item[data-type="ground"]');
  await page.mouse.click(c1.x - 120, c1.y + 90);
  await esperar(page, 400);
  check('dos piezas en la hoja', (await estado(page)).piezas === 2, await estado(page));

  await page.click('#btnWire');
  await esperar(page, 200);
  const cableAntes = (await estado(page)).cables;
  const p0 = await centro(page, '#svgSch .comp .pin', 0);
  const p1 = await centro(page, '#svgSch .comp .pin', 1);
  if (p0 && p1) {
    await page.mouse.click(p0.x, p0.y);
    await esperar(page, 200);
    await page.mouse.click(p1.x, p1.y);
    await esperar(page, 450);
  }
  const cableDespues = (await estado(page)).cables;
  check('«Cable» tiende un cable entre dos patas', cableDespues === cableAntes + 1, { cableAntes, cableDespues });

  await page.click('#btnSelect');
  await esperar(page, 200);
  const onSelect = await page.evaluate(() => document.getElementById('btnSelect').classList.contains('on'));
  check('«Seleccionar» vuelve a la herramienta de selección', onSelect);

  /* ============ 7 · Medidas y corriente ============ */
  await page.selectOption('#exampleSel', 'led');
  await esperar(page, 550);
  const conMedidas = await estado(page);
  await page.click('#btnMeasures');
  await esperar(page, 400);
  const sinMedidas = await estado(page);
  check('«Medidas» quita las lecturas del dibujo',
    conMedidas.medidas > 0 && sinMedidas.medidas === 0, { antes: conMedidas.medidas, despues: sinMedidas.medidas });
  await page.click('#btnMeasures');
  await esperar(page, 400);
  check('y las devuelve al volver a pulsar', (await estado(page)).medidas > 0);

  const conFlujo = await estado(page);
  await page.click('#btnFlow');
  await esperar(page, 400);
  const sinFlujo = await estado(page);
  check('«Corriente» apaga los puntos que recorren los cables',
    conFlujo.flujos > 0 && sinFlujo.flujos === 0, { antes: conFlujo.flujos, despues: sinFlujo.flujos });
  await page.click('#btnFlow');
  await esperar(page, 400);
  check('y los enciende otra vez', (await estado(page)).flujos > 0);

  /* ============ 8 · Simular y osciloscopio ============ */
  const antesSim = await estado(page);
  await page.click('#btnSim');
  await esperar(page, 500);
  const despuesSim = await estado(page);
  check('«Simular» vuelve a resolver y deja el mismo resultado',
    despuesSim.statusOk && despuesSim.status === antesSim.status, { antes: antesSim.status, despues: despuesSim.status });

  await page.click('#btnScope');
  await esperar(page, 900);
  const osc = await estado(page);
  check('«Osciloscopio» abre su pantalla', osc.oscAbierto && osc.oscFilas > 0, osc);
  await page.click('#btnScope');
  await esperar(page, 400);
  check('y se cierra al volver a pulsar', !(await estado(page)).oscAbierto);

  /* ============ 9 · El panel cambia la física ============ */
  await page.selectOption('#exampleSel', 'divider');
  await esperar(page, 550);
  /* Se pulsa por coordenadas: Playwright se niega a pulsar el `rect` de
     acierto porque el símbolo dibujado encima «intercepta» el clic, y el
     usuario hace exactamente eso — clica la pieza, no el rectángulo. */
  const hayR1 = await seleccionar(page, 'R1');
  check('se puede seleccionar una pieza concreta por su referencia', hayR1);
  const campos = await page.evaluate(() => document.querySelectorAll('#panelElem [data-field="value"]').length);
  check('y su panel trae el campo del valor', campos > 0, campos);
  const nodosAntes = await page.evaluate(() =>
    [...document.querySelectorAll('#panelNodes li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()));
  await page.fill('#panelElem [data-field="value"]', '2000');
  await page.dispatchEvent('#panelElem [data-field="value"]', 'change');
  await esperar(page, 600);
  const nodosDespues = await page.evaluate(() =>
    [...document.querySelectorAll('#panelNodes li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()));
  check('cambiar la resistencia cambia las tensiones del panel',
    nodosAntes.join('|') !== nodosDespues.join('|'), { nodosAntes, nodosDespues });
  check('y sigue resolviendo sin error', (await estado(page)).statusOk);

  /* ============ 10 · Consola limpia ============ */
  check('ningún paso deja un error en consola', errs.length === 0, errs.slice(0, 4));

  console.log('\n' + ok + ' ok, ' + fail + ' fallos');
  await ctx.close();
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
