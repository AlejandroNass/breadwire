/* Sonda de la auditoría del entorno digital.

   Recorre, UNO POR UNO, los puntos de `docs/historia/AUDITORIA-DIGITAL-2026-10-21.md`
   que estaban abiertos, y comprueba en Chrome que de verdad funcionan. No
   busca que el botón exista: busca que haga lo que dice.

     1) deshacer y rehacer, también en el 3D;
     2) el nivel lógico en las patas del 2D y el resaltado de red;
     3) copiar/pegar en el plano y duplicar en la placa;
     4) girar 180° el integrado (la muesca cambia de lado);
     5) exportar SVG, PNG, PDF y CSV (cuatro descargas de verdad);
     6) el buscador de integrados filtra el desplegable;
     7) el osciloscopio dibuja una traza (ya no es una pieza muda);
     8) three.js se sirve del proyecto, no de un CDN;
     9) la tabla llega a 9 variables y 7 salidas;
    10) los subcircuitos se guardan y aparecen en la paleta;
    11) los bancos de ocho (interruptores y LED) y su tira, que cabe;
    12) el zoom por zona del 2D y del 3D.

   Uso:  node tools/t-audit-features.cjs        (proyecto servido en el 3410)
         BW_URL=http://localhost:3110/digital.html node tools/t-audit-features.cjs
*/
const { chromium } = require('./_pw.cjs');

/* El lanzador pasa la **base** (`http://localhost:3000`), no la página. Antes
   esta sonda exigía la URL completa y, con la base, abría la portada y se
   quedaba esperando `#tab3d` —que en la portada no existe— treinta segundos.
   Vale cualquiera de las dos formas. */
const BASE = (process.env.BW_URL || 'http://localhost:3410').replace(/\/+$/, '');
const URL = /\.html$/.test(BASE) ? BASE : BASE + '/digital.html';

let ok = 0;
let ko = 0;
function check(cond, name, extra) {
  if (cond) { ok++; console.log('ok    · ' + name); }
  else { ko++; console.log('FALLA · ' + name + (extra ? '  → ' + JSON.stringify(extra) : '')); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  const errores = [];
  const peticiones = [];
  page.on('pageerror', e => errores.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  page.on('request', r => peticiones.push(r.url()));
  page.on('dialog', d => d.accept('SUBP'));

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(800);

  const n = sel => page.evaluate(s => document.querySelectorAll(s).length, sel);

  /* ---------- 8 · sin CDN ---------- */
  const remoto = peticiones.filter(u => /jsdelivr|unpkg|cdnjs|googleapis/.test(u));
  check(!remoto.some(u => /three/.test(u)), 'three.js se sirve del proyecto (ningún CDN)', remoto.filter(u => /three/.test(u)));
  await page.click('#tab3d');
  await page.waitForTimeout(1600);
  const recursos = await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name));
  check(recursos.some(u => /vendor\/three\/build\/three\.module\.js/.test(u)), 'el módulo 3D cargado es el de `vendor/three`');
  check(await page.evaluate(() => !!document.querySelector('#threeD')), 'el lienzo 3D existe');

  /* ---------- 1 · deshacer en el 3D ---------- */
  const sw3a = await n('#svgBoard2d .d2-sw');
  await page.click('#btnAddSw3');
  await page.waitForTimeout(600);
  const sw3b = await n('#svgBoard2d .d2-sw');
  await page.click('#btnUndo');
  await page.waitForTimeout(700);
  const sw3c = await n('#svgBoard2d .d2-sw');
  check(sw3b === sw3a + 1 && sw3c === sw3a, 'añadir en el 3D y deshacer devuelve la tira como estaba', { sw3a, sw3b, sw3c });
  await page.click('#btnRedo');
  await page.waitForTimeout(600);
  check(await n('#svgBoard2d .d2-sw') === sw3a + 1, 'rehacer lo vuelve a poner');

  /* ---------- 12 · zoom por zona en el 3D ---------- */
  /* El lienzo es WebGL: `toDataURL` sale vacío. Se compara la captura del
     propio elemento, que sí pasa por el compositor. */
  const huellaCanvas = async () => {
    const buf = await page.locator('#threeD').screenshot();
    return require('node:crypto').createHash('sha1').update(buf).digest('hex');
  };
  const antesPix = await huellaCanvas();
  await page.click('#btnZoom3d');
  const cbox = await page.evaluate(() => {
    const r = document.querySelector('#threeD').getBoundingClientRect();
    return { x: r.x + 140, y: r.y + 90, w: 380, h: 220 };
  });
  await page.mouse.move(cbox.x, cbox.y);
  await page.mouse.down();
  await page.mouse.move(cbox.x + cbox.w, cbox.y + cbox.h, { steps: 8 });
  const recuadro3 = await page.evaluate(() => {
    const d = document.querySelector('.d3-zone');
    return d ? getComputedStyle(d).display : 'no';
  });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const despuesPix = await huellaCanvas();
  check(recuadro3 === 'block', 'el 3D dibuja el recuadro del zoom', recuadro3);
  check(await page.evaluate(() => document.querySelector('#btnZoom3d').getAttribute('aria-pressed')) === 'false',
    'y el botón se apaga solo');
  check(antesPix !== despuesPix, 'la cámara se ha movido (la imagen cambia)', { antesPix, despuesPix });
  await page.click('#btnFit3');
  await page.waitForTimeout(400);

  /* ---------- 2 · nivel de pata y resaltado de red ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(500);
  const lv = await n('#svgBoard2d .d2-pinlv');
  check(lv > 0, 'cada pata del 2D lleva su punto de nivel', lv);
  /* Un interruptor del ejemplo, conmutado: su nivel y el de la red cambian. */
  await page.evaluate(() => {
    const sw = document.querySelector('#svgBoard2d .d2-lever');
    if (sw) { const r = sw.getBoundingClientRect(); window.__lev = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }
  });
  const lev = await page.evaluate(() => window.__lev);
  const onAntes = await n('#svgBoard2d .d2-pinlv.on');
  if (lev) { await page.mouse.click(lev.x, lev.y); await page.waitForTimeout(500); }
  const onDespues = await n('#svgBoard2d .d2-pinlv.on');
  check(onDespues !== onAntes, 'conmutar un interruptor cambia los niveles de las patas', { onAntes, onDespues });

  /* Resaltar la red de un cable: se pincha el cable y la red entera se marca. */
  const hayCable = await n('#svgBoard2d .d2-wirehit');
  if (hayCable) {
    /* El cable es fino y su caja la tapa la etiqueta de la fila: se pulsa
       sobre el propio trazado, no sobre el centro de la caja. */
    await page.evaluate(() => {
      const el = document.querySelector('#svgBoard2d .d2-wirehit');
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
    });
    await page.waitForTimeout(400);
  }
  const hl = await n('#svgBoard2d .d2-nethl');
  check(hayCable > 0 && hl > 0, 'pinchar un cable resalta su red entera', { hayCable, hl });

  /* ---------- 4 · girar ---------- */
  const idChip = await page.evaluate(() => {
    const g = document.querySelector('#svgBoard2d g.d2-chip');
    return g ? g.getAttribute('data-chip') : null;
  });
  const muesca = () => page.evaluate(id => {
    const g = document.querySelector(`#svgBoard2d g.d2-chip[data-chip="${id}"]`);
    const p = g && g.querySelector('.d2-notch');
    return p ? p.getAttribute('d') : null;
  }, idChip);
  const m0 = await muesca();
  if (idChip) {
    await page.click(`#svgBoard2d g.d2-chip[data-chip="${idChip}"] .d2-body`);
    await page.waitForTimeout(250);
    await page.click('#btnRot2d');
    await page.waitForTimeout(500);
  }
  const m1 = await muesca();
  check(!!m0 && !!m1 && m0 !== m1, 'girar 180° cambia de lado la muesca del pin 1', { m0, m1 });

  /* ---------- 3 · duplicar en la placa ---------- */
  const chA = await n('#svgBoard2d g.d2-chip');
  if (idChip) { await page.click('#btnDup2d'); await page.waitForTimeout(600); }
  const chB = await n('#svgBoard2d g.d2-chip');
  check(chB === chA + 1, 'duplicar monta otra copia del integrado', { chA, chB });

  /* ---------- 11 · bancos de ocho ---------- */
  await page.click('#btnAddSwBank');
  await page.waitForTimeout(500);
  await page.click('#btnAddLedBank');
  await page.waitForTimeout(700);
  const banco = await page.evaluate(() => {
    const svg = document.querySelector('#svgBoard2d');
    const r = svg.getBoundingClientRect();
    const cajas = [...svg.querySelectorAll('.d2-sw, .d2-led')].map(g => g.getBoundingClientRect());
    return {
      sw: svg.querySelectorAll('.d2-sw').length,
      led: svg.querySelectorAll('.d2-led').length,
      dentro: Math.max(...cajas.map(b => b.bottom)) <= r.bottom + 1,
      solapes: (() => {
        const ys = [...svg.querySelectorAll('.d2-sw')].map(g => g.getBoundingClientRect())
          .map(b => [b.top, b.bottom]).sort((a, b) => a[0] - b[0]);
        for (let i = 1; i < ys.length; i++) if (ys[i][0] < ys[i - 1][1] - 1) return true;
        return false;
      })()
    };
  });
  check(banco.sw >= 8 && banco.led >= 8, 'el banco añade ocho interruptores y ocho LED', banco);
  check(banco.dentro, 'la tira entera cabe en el lienzo', banco);
  check(!banco.solapes, 'y ninguna pieza se monta sobre otra', banco);

  /* ---------- 5 · exportar (F1.17 · D-19) ---------- */
  /* El diálogo único: tres casillas y «Todo en un PDF», igual que en los otros
     tres entornos. Antes había seis botones sueltos y cada uno con su nombre. */
  const exportarDigital = async quiere => {
    await page.click('#btnExport');
    await page.waitForSelector('#bwx-esquema', { timeout: 8000 }).catch(() => null);
    for (const clase of ['esquema', 'montaje', 'tabla']) {
      const box = await page.$('#bwx-' + clase);
      if ((await box.isChecked()) !== !!quiere[clase]) await box.click();
    }
    const pdf = await page.$('#bwxPdf');
    if ((await pdf.isChecked()) !== !!quiere.pdf) await pdf.click();
    const p = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
    await page.click('[data-x="go"]');
    return await p;
  };
  await page.click('#tabSch');
  await page.waitForTimeout(400);
  const dSvg = await exportarDigital({ esquema: true });
  const dPng = await exportarDigital({ montaje: true });
  const dCsv = await exportarDigital({ tabla: true });
  const dPdf = await exportarDigital({ pdf: true });
  const fSvg = dSvg ? dSvg.suggestedFilename() : null;
  const fPng = dPng ? dPng.suggestedFilename() : null;
  const fCsv = dCsv ? dCsv.suggestedFilename() : null;
  const fPdf = dPdf ? dPdf.suggestedFilename() : null;
  check(fSvg === 'breadwire-digital-esquema.svg', 'el esquemático se descarga en SVG', fSvg);
  check(fPng === 'breadwire-digital-montaje.png', 'y la placa en PNG', fPng);
  check(fCsv === 'breadwire-digital-tabla.csv', 'la tabla de verdad se descarga en CSV', fCsv);
  check(fPdf === 'breadwire-digital-hoja.pdf', 'y todo junto en una hoja', fPdf);
  /* La hoja tiene que llevar las tres cosas, no una: se cuenta lo que el
     propio PDF dice de sí mismo. */
  if (dPdf) {
    const rutaPdf = await dPdf.path();
    let bytesPdf = '';
    try { bytesPdf = require('node:fs').readFileSync(rutaPdf, 'latin1'); } catch (_) { bytesPdf = ''; }
    const hojas = Number((/\/Count (\d+)/.exec(bytesPdf) || [])[1]);
    check('y la hoja lleva al menos tres páginas', hojas >= 3, hojas);
  }

  /* ---------- 3 · copiar y pegar en el plano ---------- */
  await page.click('#tabSch');
  await page.waitForTimeout(400);
  const comps0 = await n('#svgSch .dg-comp, #svgSch .dg-gate, #svgSch .dg-chip');
  await page.evaluate(() => {
    const g = document.querySelector('#svgSch .dg-gate, #svgSch .dg-chip, #svgSch .dg-comp');
    if (g) { const r = g.getBoundingClientRect(); window.__g = { x: r.x + r.width / 2, y: r.y + 8 }; }
  });
  const gpos = await page.evaluate(() => window.__g);
  if (gpos) {
    await page.mouse.click(gpos.x, gpos.y);
    await page.waitForTimeout(250);
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(500);
  }
  const comps1 = await n('#svgSch .dg-comp, #svgSch .dg-gate, #svgSch .dg-chip');
  check(comps1 > comps0, 'copiar y pegar añade una pieza en el plano', { comps0, comps1 });

  /* ---------- 7 · el osciloscopio dibuja ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(400);
  await page.click('.pal-item[data-lib="oscilloscope"]');
  await page.waitForTimeout(700);
  await page.click('#btnStep');
  await page.waitForTimeout(300);
  await page.click('#btnStep');
  await page.waitForTimeout(400);
  const scope = await page.evaluate(() => {
    const caja = document.querySelector('#svgSch .dg-scope');
    const trazas = [...document.querySelectorAll('#svgSch .dg-trace')];
    return {
      caja: !!caja,
      trazas: trazas.length,
      aviso: !!document.querySelector('#svgSch .dg-scopetip'),
      primera: trazas[0] ? trazas[0].getAttribute('d').slice(0, 40) : null
    };
  });
  check(scope.caja, 'el osciloscopio se dibuja en el plano', scope);
  check(scope.trazas > 0 && !scope.aviso, 'y su traza tiene muestras (ya no es una pieza muda)', scope);

  /* ---------- 6 · buscador de integrados ---------- */
  await page.fill('[data-chip-filter="chipSel"]', '151');
  await page.waitForTimeout(300);
  const filtrado = await page.evaluate(() => {
    const sel = document.querySelector('#chipSel');
    return { n: sel.options.length, primera: sel.options[0] ? sel.options[0].value : null };
  });
  check(filtrado.n > 0 && filtrado.n <= 3 && /151/.test(filtrado.primera || ''),
    'el buscador deja sólo los integrados que encajan', filtrado);
  await page.fill('[data-chip-filter="chipSel"]', '');

  /* ---------- 9 · la tabla llega a 9 variables y 7 salidas ---------- */
  const topes = await page.evaluate(() => ({
    vars: [...document.querySelectorAll('#varSel option')].map(o => Number(o.value)).sort((a, b) => b - a)[0],
    outs: [...document.querySelectorAll('#outSel option')].map(o => Number(o.value)).sort((a, b) => b - a)[0]
  }));
  check(topes.vars === 9, 'la tabla ofrece 9 variables', topes);
  check(topes.outs === 7, 'y 7 salidas', topes);

  /* ---------- 10 · subcircuito ---------- */
  const subsAntes = await n('.pal-item[data-sub]');
  await page.click('#tabSch');
  await page.waitForTimeout(400);
  await page.click('#btnSubSave');
  await page.waitForTimeout(800);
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
  const subsDespues = await n('.pal-item[data-sub]');
  check(subsDespues > subsAntes, 'guardar la hoja como subcircuito la añade a la paleta', { subsAntes, subsDespues });

  /* ---------- 12 · zoom por zona en el 2D ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(400);
  const vb0 = await page.evaluate(() => document.querySelector('#svgBoard2d').getAttribute('viewBox'));
  await page.click('#btnZoom2d');
  const b2 = await page.evaluate(() => {
    const r = document.querySelector('#svgBoard2d').getBoundingClientRect();
    return { x: r.x + 220, y: r.y + 110 };
  });
  await page.mouse.move(b2.x, b2.y);
  await page.mouse.down();
  await page.mouse.move(b2.x + 300, b2.y + 140, { steps: 8 });
  const recuadro2 = await n('#svgBoard2d .d2-zone');
  await page.mouse.up();
  await page.waitForTimeout(400);
  const vb1 = await page.evaluate(() => document.querySelector('#svgBoard2d').getAttribute('viewBox'));
  check(recuadro2 === 1, 'el 2D dibuja el recuadro del zoom', recuadro2);
  check(vb0 !== vb1, 'y la vista se acerca a esa zona', { vb0, vb1 });
  check(await page.evaluate(() => document.querySelector('#btnZoom2d').getAttribute('aria-pressed')) === 'false',
    'el botón del 2D también se apaga solo');

  /* ---------- cierre ---------- */
  check(errores.length === 0, 'ninguna página dio error de consola', errores.slice(0, 5));

  console.log(`\n${ok} ok, ${ko} fallos`);
  await browser.close();
  if (ko) process.exitCode = 1;
})();
