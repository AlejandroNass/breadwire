/* ============================================================
   Lo que se dibuja a la izquierda de la placa, ¿cabe en el lienzo? (V8.13)
   ------------------------------------------------------------
   El Arduino no va sobre la protoboard: va **al lado**, en una franja que
   se reserva a la izquierda (`BX_LEFT = 120` en `external-components.js`).
   Esa franja estaba fija en `LEFT_SPACE = 250` unidades, y el número venía
   de la placa dibujada antes: 210 × 140 unidades escritas a mano.

   Al pasar el Arduino a los 68,6 × 53,4 mm de su ficha (V8.13) mide 705
   unidades de ancho. Con el centro en 120, su borde izquierdo cae en
   −232: **fuera del `viewBox`, que empieza en 0**. La mitad de la placa se
   recortaba sin que ninguna prueba lo dijera, porque `t-model-dims-piezas`
   mide el cuerpo —que mide bien— y no dónde queda.

   Esta sonda mide eso y nada más: con el Arduino en el circuito, el
   rectángulo de todo lo que se dibuja tiene que caber dentro del `viewBox`
   del SVG (con un margen de trazo). Y lo mismo a la derecha y abajo, donde
   ya había `RIGHT_SPACE` y `BOTTOM_SPACE` fijos.

   Uso:
     node tools/t-canvas.cjs            el Arduino y una fuente
   Sale 1 si algo se sale del lienzo.
   ============================================================ */

const { chromium } = require('./_pw.cjs');
const { circuito } = require('./_tipos-traductor.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

/* Trazo y redondeo: 2 unidades de las 26 de un paso son 0,2 mm. */
const MARGEN = 2;

/* El circuito que hace falta: un Arduino con algo conectado. Se pide el
   Arduino como pieza y una resistencia, que es lo mínimo para que el
   traductor lo coloque y le lleve un cable. */
const TIPOS = ['mcu', 'resistor'];

(async () => {
  const nl = circuito(TIPOS, true);
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.addInitScript(n => {
    try {
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.netlist.v1', JSON.stringify(n));
    } catch (_) { /* nada */ }
  }, nl);
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto(BASE + '/protoboard.html', { waitUntil: 'load', timeout: 150000 });
  await page.waitForTimeout(1500);

  const res = await page.evaluate(() => {
    /* La página lleva muchos `<svg>` de iconos; el del montaje es el que
       tiene los agujeros de la placa. Buscar el primero de la página daba
       un viewBox de 48 × 48 y una sonda que medía el icono equivocado. */
    const svg = [...document.querySelectorAll('svg')].find(s => s.querySelector('rect.hole'));
    if (!svg) return { no: 'no hay svg con agujeros (el montaje no se pintó)' };
    const vb = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    let cajaMcU = null;
    const board = svg.querySelector('.mcu-board');
    if (board) {
      const bb = board.getBBox();
      cajaMcU = { x: bb.x, y: bb.y, w: bb.width, h: bb.height };
    }
    /* El rectángulo de TODO lo dibujado dentro del svg. */
    const todo = svg.getBBox();
    return {
      viewBox: { x: vb[0], y: vb[1], w: vb[2], h: vb[3] },
      cajaMcU,
      todo: { x: todo.x, y: todo.y, w: todo.width, h: todo.height },
      paso: (() => {
        const h1 = svg.querySelector('rect.hole[data-id="1a"]');
        const h2 = svg.querySelector('rect.hole[data-id="2a"]');
        return h1 && h2 ? Math.abs(+h2.getAttribute('x') - +h1.getAttribute('x')) : 0;
      })()
    };
  });

  await ctx.close();
  await browser.close();

  if (res.no) { console.log('t-canvas: ' + res.no); process.exit(1); }
  const U = 2.54 / (res.paso || 1);
  const f = n => n.toFixed(1);

  console.log(`viewBox ${f(res.viewBox.x)} ${f(res.viewBox.y)} ${f(res.viewBox.w)} × ${f(res.viewBox.h)}`);
  console.log(`paso ${U > 0 ? (1 / U).toFixed(0) : '?'} unid = 2,54 mm (1 unid = ${U.toFixed(5)} mm)`);

  const problemas = [];
  if (!res.cajaMcU) problemas.push('no se dibuja el Arduino (no hay .mcu-board)');
  else {
    const c = res.cajaMcU;
    console.log(`Arduino  x ${f(c.x)} … ${f(c.x + c.w)}  (${f(c.w)} unid = ${f(c.w * U)} mm de ancho)`);
    if (c.x < res.viewBox.x + MARGEN) {
      problemas.push(`el Arduino se sale por la izquierda: empieza en ${f(c.x)} y el lienzo en ${f(res.viewBox.x)}`);
    }
    if (c.x + c.w > res.viewBox.x + res.viewBox.w - MARGEN) {
      problemas.push(`el Arduino se sale por la derecha: acaba en ${f(c.x + c.w)} y el lienzo en ${f(res.viewBox.x + res.viewBox.w)}`);
    }
    /* El ancho tiene que ser el de la ficha: 68,6 mm. Si un día el dibujo
       vuelve a llevar números a mano, esto lo dice sin depender del otro
       sondeo. */
    const anchoMM = c.w * U;
    if (Math.abs(anchoMM - 68.6) > 0.2) {
      problemas.push(`el Arduino mide ${f(anchoMM)} mm de ancho y su ficha dice 68,6`);
    }
  }

  const t = res.todo;
  console.log(`dibujado x ${f(t.x)} … ${f(t.x + t.w)} · y ${f(t.y)} … ${f(t.y + t.h)}`);
  if (t.x < res.viewBox.x - MARGEN) {
    problemas.push(`algo se dibuja antes del origen: x = ${f(t.x)}`);
  }
  if (t.x + t.w > res.viewBox.x + res.viewBox.w + MARGEN) {
    problemas.push(`algo se dibuja más allá del ancho: acaba en ${f(t.x + t.w)}, lienzo ${f(res.viewBox.w)}`);
  }
  if (t.y + t.h > res.viewBox.y + res.viewBox.h + MARGEN) {
    problemas.push(`algo se dibuja más allá del alto: acaba en ${f(t.y + t.h)}, lienzo ${f(res.viewBox.h)}`);
  }

  if (errs.length) {
    console.log(`\n${errs.length} error(es) de consola:`);
    for (const e of errs.slice(0, 5)) console.log('  · ' + e);
  }
  if (problemas.length) {
    console.log(`\n${problemas.length} problema(s):`);
    for (const p of problemas) console.log('  · ' + p);
  }
  const ok = problemas.length === 0 && errs.length === 0;
  console.log(`\nresultado: ${ok ? 'todo lo dibujado cabe en el lienzo' : 'REVISAR'}`);
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error('t-canvas:', e && e.message); process.exit(1); });
