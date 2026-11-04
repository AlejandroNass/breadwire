/* Sonda del entorno de ANÁLISIS: la única pantalla de la app que no tenía
   una prueba de navegador propia (V0.10 de `planes/PLAN-VERIFICACION.md`).

   Las suites de `tests/circuitos*` prueban el motor, que es puro. Esto
   prueba la PÁGINA: que abra, que las cuatro vistas pinten, que la paleta
   coloque, que el panel diga V, I, Z y S, que cambiar la frecuencia cambie
   el resultado y que a 375 px no se rompa nada.

   Uso:  node tools/t-circuitos.cjs
         BW_URL=http://127.0.0.1:3110 node tools/t-circuitos.cjs
*/
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const PAGINA = '/circuitos.html';

let ok = 0;
let fail = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + nombre); }
  else {
    fail++;
    console.log('FALLO - ' + nombre + (extra !== undefined ? '\n        ' + JSON.stringify(extra) : ''));
  }
}

const esperar = (page, ms) => page.waitForTimeout(ms);

/* Estado observable de la página en una sola vuelta. */
const estado = page => page.evaluate(() => {
  const q = s => document.querySelectorAll(s).length;
  const st = document.getElementById('status');
  return {
    comps: q('#svgSch .comp'),
    status: (st && st.textContent || '').replace(/\s+/g, ' ').trim(),
    statusOk: !!(st && !/error|no hay|no tiene|falla/i.test(st.textContent || '')),
    lectura: (document.getElementById('elemRead') || {}).textContent || '',
    fasSvg: q('#fasSvg *'),
    bodeMag: q('#bodeMag *'),
    bodePh: q('#bodePh *'),
    calcOut: (document.getElementById('calcOut') || {}).textContent || '',
    scrollX: document.documentElement.scrollWidth > window.innerWidth + 2
  };
});

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error' && !esRuidoDeNavegacion(m.text())) errs.push(m.text().slice(0, 120)); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + String(e.message).slice(0, 120)));

  await page.goto(BASE + PAGINA, { waitUntil: 'networkidle' });
  await esperar(page, 900);

  /* ============ 1 · Abre y resuelve ============ */
  let e = await estado(page);
  check('la página abre y dibuja el circuito por omisión', e.comps > 0, e.comps);
  check('el análisis resuelve sin error', e.statusOk && e.status.length > 0, e.status);
  /* V5.11: la barra dice el factor de potencia de la carga. */
  /* La app arranca en inglés (`DEFAULT_LANG = 'en'`), así que la barra dice
     «pf»; en español dice «fp». Se aceptan las dos. */
  check('la barra dice el factor de potencia', /\bfp\b|\bpf\b/i.test(e.status), e.status.slice(0, 120));

  /* ============ 2 · Las cuatro vistas pintan ============ */
  await page.click('[data-view="fas"]');
  await esperar(page, 600);
  e = await estado(page);
  check('la vista de fasores dibuja', e.fasSvg > 3, e.fasSvg);

  /* V5.16: cada fasor dice su ángulo y la escala es un número redondo. */
  const fas = await page.evaluate(() => {
    const svg = document.getElementById('fasSvg');
    const textos = svg ? [...svg.querySelectorAll('text')].map(x => x.textContent || '') : [];
    const esc = document.querySelector('#view-fas .ca-ax-s');
    return { textos, escala: esc ? (esc.textContent || '') : '' };
  });
  check('cada fasor dice su ángulo', fas.textos.some(x => /∠/.test(x)), fas.textos.slice(0, 5));
  const numEsc = Number((fas.escala.match(/[0-9.]+/) || [0])[0]);
  const dec = Math.pow(10, Math.floor(Math.log10(numEsc || 1)));
  const mant = numEsc / dec;
  check('la escala del diagrama es 1, 2 o 5 por década',
    [1, 2, 5].some(v => Math.abs(mant - v) < 1e-9), { escala: fas.escala, mant });

  await page.click('[data-view="bode"]');
  await esperar(page, 900);
  e = await estado(page);
  check('la vista de Bode dibuja magnitud y fase', e.bodeMag > 0 && e.bodePh > 0, { mag: e.bodeMag, ph: e.bodePh });

  /* V5.17: el cursor del Bode lee en cualquier frecuencia, y se mueve. */
  const curAntes = await page.evaluate(() => (document.getElementById('bodeCurRead') || {}).textContent || '');
  await page.evaluate(() => {
    const el = document.getElementById('bodeCur');
    if (el) { el.value = '820'; el.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  await esperar(page, 400);
  const curDespues = await page.evaluate(() => (document.getElementById('bodeCurRead') || {}).textContent || '');
  check('el cursor del Bode da frecuencia, dB y fase, y se mueve',
    /dB/.test(curDespues) && /°/.test(curDespues) && curAntes !== curDespues,
    { antes: curAntes.replace(/\s+/g, ' ').slice(0, 60), despues: curDespues.replace(/\s+/g, ' ').slice(0, 60) });

  await page.click('[data-view="calc"]');
  await esperar(page, 400);
  await page.fill('#calcIn', '10+3j');
  await page.click('#calcGo');
  await esperar(page, 400);
  e = await estado(page);
  check('la calculadora compleja calcula', /10|3/.test(e.calcOut) && e.calcOut.trim().length > 0, e.calcOut.slice(0, 40));

  /* ============ 2 ter · El cuadripolo (V5.08) ============ */
  /* La T de 4/3, 110/3, 1/30 y 5/3 con 50 Ω de carga: Zin = 31 Ω y la red
     es recíproca. Las casillas vienen rellenas con esas expresiones. */
  await page.click('#qpGo').catch(() => {});
  await esperar(page, 400);
  const qp = await page.evaluate(() => (document.getElementById('qpOut') || {}).textContent || '');
  check('el cuadripolo da Z, Y, h, si es recíproca y su Zin con carga',
    /31/.test(qp) && /Rec/.test(qp) && /Zin/.test(qp), qp.replace(/\s+/g, ' ').slice(0, 100));

  /* ============ 2 quater · Polos y ceros (V5.12) ============ */
  /* El RC que viene por defecto (1e-3, 1) tiene un polo en −1000 y es
     estable; a 60 Hz, H(jω) ≈ 1. */
  await page.click('#lapGo').catch(() => {});
  await esperar(page, 400);
  const lap = await page.evaluate(() => (document.getElementById('lapOut') || {}).textContent || '');
  check('los polos y ceros se calculan y dicen si es estable',
    /-1|−1/.test(lap) && /Estable|Stable/i.test(lap), lap.replace(/\s+/g, ' ').slice(0, 100));

  /* ============ 2 quinquies · Las plantillas de filtro (V5.13) ============ */
  await page.selectOption('#lapPlantilla', 'pb-banda').catch(() => {});
  await esperar(page, 600);
  const denTxt = await page.evaluate(() => (document.getElementById('lapDen') || {}).value || '');
  const lap2 = await page.evaluate(() => (document.getElementById('lapOut') || {}).textContent || '');
  check('la plantilla de filtro rellena D(s) y recalcula',
    denTxt.split(',').length === 3 && /Amortiguamiento|Damping/i.test(lap2),
    { den: denTxt, salida: lap2.replace(/\s+/g, ' ').slice(0, 80) });

  /* ============ 2 sexies · Cómo se resuelve (V5.15) ============ */
  await page.click('#explGo').catch(() => {});
  await esperar(page, 600);
  const expl = await page.evaluate(() => (document.getElementById('explOut') || {}).textContent || '');
  check('«cómo se resuelve» enseña los cinco pasos',
    /1\./.test(expl) && /5\./.test(expl) && /Balance|Soluci/i.test(expl), expl.replace(/\s+/g, ' ').slice(0, 120));

  /* ============ 2 septies · Exportar (V5.21 · F1.17) ============ */
  /* El diálogo único (D-19): tres casillas y «Todo en un PDF», igual que en
     los otros tres entornos. Se pulsa, se captura la descarga y se mira el
     archivo; que el botón exista no prueba nada. */
  const abrirDialogo = async () => {
    await page.click('#btnExport');
    await page.waitForSelector('#bwx-esquema', { timeout: 5000 });
  };
  const exportar = async quiere => {
    await abrirDialogo();
    for (const clase of ['esquema', 'montaje', 'tabla']) {
      const box = await page.$('#bwx-' + clase);
      if ((await box.isChecked()) !== !!quiere[clase]) await box.click();
    }
    const pdf = await page.$('#bwxPdf');
    if ((await pdf.isChecked()) !== !!quiere.pdf) await pdf.click();
    const espera = page.waitForEvent('download', { timeout: 60000 }).catch(() => null);
    await page.click('[data-x="go"]');
    return espera;
  };

  await abrirDialogo();
  const cajas = await page.evaluate(() => ({
    esquema: !!document.querySelector('#bwx-esquema'),
    montaje: !!document.querySelector('#bwx-montaje'),
    tabla: !!document.querySelector('#bwx-tabla'),
    pdf: !!document.querySelector('#bwxPdf'),
    marcadas: [...document.querySelectorAll('.bwx-row input')].filter(i => i.checked).length
  }));
  check('el diálogo trae las tres casillas y la de «Todo en un PDF»',
    cajas.esquema && cajas.montaje && cajas.tabla && cajas.pdf, cajas);
  check('y las tres vienen marcadas', cajas.marcadas === 3, cajas.marcadas);
  await page.click('[data-x="cancel"]');

  /* El «montaje» de este entorno no es una placa: es el esquema con el nombre
     y la tensión de cada nodo. Si fuera el mismo dibujo con otro nombre, no
     sería una función; por eso se comprueba lo que dibuja. */
  const etiquetasNodo = await page.evaluate(() => {
    const s = window.__bwan.conNodos();
    return [...s.querySelectorAll('.node-label')].map(n => n.textContent);
  });
  check('la vista con sus nodos etiqueta cada nodo con su tensión',
    etiquetasNodo.length >= 2 && etiquetasNodo.some(x => /^N\d+/.test(x)) && etiquetasNodo.some(x => /V$/.test(x)),
    etiquetasNodo.slice(0, 5));

  const dlSvg = await exportar({ esquema: true });
  check('«Esquema» descarga el esquema', !!dlSvg, dlSvg ? dlSvg.suggestedFilename() : 'sin descarga');
  if (dlSvg) {
    check('con el nombre estable', dlSvg.suggestedFilename() === 'breadwire-analisis-esquema.svg', dlSvg.suggestedFilename());
    const rutaS = await dlSvg.path();
    let textoS = '';
    try { textoS = require('node:fs').readFileSync(rutaS, 'utf8'); } catch (_) { textoS = ''; }
    check('y por dentro es un SVG con sus estilos', /^<\?xml/.test(textoS) && /<style/.test(textoS), textoS.slice(0, 40));
  }

  const dlPng = await exportar({ montaje: true });
  check('«Montaje» descarga la vista con sus nodos', !!dlPng, dlPng ? dlPng.suggestedFilename() : 'sin descarga');
  if (dlPng) check('con el nombre estable del montaje', dlPng.suggestedFilename() === 'breadwire-analisis-montaje.png', dlPng.suggestedFilename());

  const dlCsv = await exportar({ tabla: true });
  check('«Tabla» descarga V, I, Z y fase', !!dlCsv, dlCsv ? dlCsv.suggestedFilename() : 'sin descarga');
  if (dlCsv) {
    check('con el nombre estable', dlCsv.suggestedFilename() === 'breadwire-analisis-tabla.csv', dlCsv.suggestedFilename());
    const rutaC = await dlCsv.path();
    let textoC = '';
    try { textoC = require('node:fs').readFileSync(rutaC, 'utf8'); } catch (_) { textoC = ''; }
    const cab = (textoC.replace('\uFEFF', '').split('\r\n')[0] || '');
    check('y la cabecera lleva impedancia y fase, no sólo V e I',
      /\|Z\|/.test(cab) && /fase/.test(cab) && /\|V\|/.test(cab) && /\|I\|/.test(cab), cab);
  }

  /* El PDF de la hoja: esquema, vista con sus nodos y tabla. Se descarga y se
     cuenta lo que el propio PDF dice de sí mismo. */
  const dlHoja = await exportar({ pdf: true });
  check('«Todo en un PDF» descarga la hoja', !!dlHoja, dlHoja ? dlHoja.suggestedFilename() : 'sin descarga');
  if (dlHoja) {
    check('con el nombre estable', dlHoja.suggestedFilename() === 'breadwire-analisis-hoja.pdf', dlHoja.suggestedFilename());
    const ruta = await dlHoja.path();
    let bytes = '';
    try { bytes = require('node:fs').readFileSync(ruta, 'latin1'); } catch (_) { bytes = ''; }
    const hojas = Number((/\/Count (\d+)/.exec(bytes) || [])[1]);
    check('y lleva al menos tres hojas', hojas >= 3, hojas);
  }

  /* El netlist de ngspice no es una de las tres cosas: sigue con su botón. */
  const esperaAc = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
  await page.click('#expAc');
  const dlAc = await esperaAc;
  check('el netlist .ac se sigue descargando aparte', !!dlAc, dlAc ? dlAc.suggestedFilename() : 'sin descarga');

  await page.click('[data-view="sch"]');
  await esperar(page, 500);

  /* ============ 3 · La paleta coloca una pieza ============ */
  const antes = (await estado(page)).comps;
  await page.click('.pal-item[data-type="resistor"]');
  const caja = await page.locator('#svgSch').boundingBox();
  if (caja) await page.mouse.click(caja.x + caja.width * 0.55, caja.y + caja.height * 0.62);
  await esperar(page, 700);
  const despues = (await estado(page)).comps;
  check('la paleta arma una resistencia y el lienzo la coloca', despues > antes, { antes, despues });

  /* ============ 4 · Seleccionar da V, I, Z y S ============ */
  /* La primera pieza del dibujo puede ser una FUENTE, y una fuente no tiene
     impedancia: se busca una pasiva, que es la que tiene que dar las cuatro. */
  const comps = page.locator('#svgSch .comp');
  const total = await comps.count();
  let lee = '';
  for (let i = 0; i < total && i < 12; i++) {
    await comps.nth(i).click({ force: true }).catch(() => {});
    await esperar(page, 350);
    lee = (await estado(page)).lectura;
    if (/\bZ\b/.test(lee)) break;
  }
  /* Se comprueba por UNIDADES, no por letras sueltas: en el panel el valor va
     pegado a la etiqueta («I9.146 A»), así que `\bI\b` no casa. */
  check('el panel de una pieza pasiva da tensión, corriente, impedancia y potencia',
    /\d\s*V\b/.test(lee) && /\d\s*A\b/.test(lee) && /Ω/.test(lee) && /(VA|var|\bW\b)/.test(lee),
    lee.replace(/\s+/g, ' ').slice(0, 90));

  /* ============ 4 ter · El valor instantáneo (V5.09) ============ */
  /* Con una sola frecuencia es √2·|V|·cos(ωt+φ); con varias, la suma en el
     tiempo. Aquí basta con ver que el instante cambia la lectura: la cuenta
     fina la prueba `superposicion.test.js`. */
  const supAntes = await page.evaluate(() => (document.getElementById('supVal') || {}).textContent || '');
  await page.fill('#supT', '0.002').catch(() => {});
  await esperar(page, 350);
  const supDespues = await page.evaluate(() => (document.getElementById('supVal') || {}).textContent || '');
  check('el instante del valor instantáneo cambia la lectura',
    !!supAntes && !!supDespues && supAntes !== supDespues, { antes: supAntes, despues: supDespues });

  /* ============ 5 · Cambiar la frecuencia cambia el resultado ============ */
  const antesFreq = (await estado(page)).lectura;
  await page.fill('#caFreq', '5000');
  await page.dispatchEvent('#caFreq', 'change');
  await esperar(page, 700);
  const despuesFreq = (await estado(page)).lectura;
  check('cambiar la frecuencia cambia la lectura', antesFreq !== despuesFreq,
    { antes: antesFreq.slice(0, 40), despues: despuesFreq.slice(0, 40) });

  /* ============ 6 · CC y CA ============ */
  await page.click('#caMode [data-mode="dc"]').catch(() => {});
  await esperar(page, 600);
  e = await estado(page);
  check('el modo continuo resuelve o avisa con motivo', e.status.length > 0, e.status);
  await page.click('#caMode [data-mode="ac"]').catch(() => {});
  await esperar(page, 500);

  /* ============ 7 · Thévenin desde una pieza ============ */
  const th = page.locator('#btnThevComp');
  if (await th.count()) {
    await th.click().catch(() => {});
    await esperar(page, 700);
    const panel = await page.evaluate(() => {
      const p = document.getElementById('panelThev');
      return p ? (p.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) : '';
    });
    check('el Thévenin visto desde una pieza se calcula', /th|V|Ω/i.test(panel) && panel.length > 4, panel);
  } else {
    check('el botón de Thévenin existe con una pieza seleccionada', false, 'no hay #btnThevComp');
  }

  /* ============ 7 ter · Las etiquetas de nodo se eligen ============ */
  /* Sólo existen cuando hay un circuito resuelto con nodos: por eso su
     prueba vive aquí y no en la sonda genérica de controles. */
  const nodos = await page.evaluate(() =>
    [...document.querySelectorAll('[data-node]')].map(e => e.dataset.node).filter(n => n !== '0'));
  for (const n of nodos) {
    await page.locator(`[data-node="${n}"]`).click({ force: true }).catch(() => {});
    await esperar(page, 350);
    const elegido = await page.evaluate(num => {
      const li = document.querySelector('[data-node="' + num + '"]');
      return !!li && /(^|\s)on(\s|$)/.test(li.className || '');
    }, n);
    check(`la etiqueta del nodo ${n} se puede elegir`, elegido, '');
  }

  /* ============ 8 · A 375 px no se desborda ============ */
  await page.setViewportSize({ width: 375, height: 720 });
  await esperar(page, 600);
  e = await estado(page);
  check('a 375 px no hay scroll horizontal', !e.scrollX, e.scrollX);
  await page.screenshot({ path: 'shots/circuitos-375.png' }).catch(() => {});
  await page.setViewportSize({ width: 1280, height: 800 });
  await esperar(page, 400);
  await page.screenshot({ path: 'shots/circuitos-1280.png' }).catch(() => {});

  /* ============ 8 ter · Los elementos nuevos (V5.04 y V5.06) ============ */
  /* No se busca que resuelvan —eso lo prueba `tests/elements.test.js`, que
     compara contra la cuenta hecha a mano—: se busca que **el botón de la
     paleta arme la pieza, el lienzo la coloque y el panel la reconozca**.
     Además de probarlo, esto es lo que deja en la evidencia del grabador
     que estos seis botones los pulsa esta sonda, que es lo que pide el
     inventario de controles (I-2). */
  const nuevos = ['admittance', 'vcvs', 'vccs', 'ccvs', 'cccs', 'opamp', 'transformer', 'trifasica', 'meter'];
  const caja2 = await page.locator('#svgSch').boundingBox();
  for (let i = 0; i < nuevos.length; i++) {
    const tipo = nuevos[i];
    const antesN = (await estado(page)).comps;
    await page.click(`.pal-item[data-type="${tipo}"]`);
    if (caja2) {
      await page.mouse.click(
        caja2.x + 70 + (i % 3) * 130,
        caja2.y + 90 + Math.floor(i / 3) * 150);
    }
    await esperar(page, 450);
    const despuesN = (await estado(page)).comps;
    check(`la paleta coloca «${tipo}» y el lienzo lo dibuja`, despuesN > antesN, { antesN, despuesN });
  }
  const nombrePanel = await page.evaluate(() => {
    const h = document.querySelector('#panelElem .elem-head');
    return h ? (h.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  check('el panel reconoce la última pieza colocada', nombrePanel.length > 2, nombrePanel.slice(0, 60));

  /* ============ 9 · Consola limpia ============ */
  check('ningún paso deja un error en consola', errs.length === 0, errs.slice(0, 4));

  console.log('\n' + ok + ' ok, ' + fail + ' fallos');
  await ctx.close();
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
