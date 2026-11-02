/* ============================================================
   Dos piezas del montaje, ¿se pisan? (V8.14)
   ------------------------------------------------------------
   V8.13 hizo que cada pieza se dibuje con el cuerpo de su ficha. Al
   hacerlo apareció lo que el dibujo tapaba: **el reparto del traductor
   reserva el rectángulo de las patas, no el cuerpo**, así que dos piezas
   que no comparten ni un agujero pueden quedar dibujadas una encima de
   otra. Un condensador electrolítico de 5 mm ocupa dos filas de agujeros
   y se coloca como si ocupara una.

   Esta sonda mide eso y nada más: **lo que se ve**. Abre el montaje con
   circuitos de verdad, toma el cuerpo dibujado de cada pieza —la figura
   de mayor área de las que llevan `body`, `board`, `base` o `pcb` en la
   clase, la misma regla que `t-model-dims-piezas.cjs`— y cuenta las
   parejas que se solapan.

   Tres decisiones que hay que poder defender:

     · **La escala se mide, no se escribe.** El montaje va a `P = 26`
       unidades por paso y el tablero del entorno digital a 15: dos vistas,
       dos escalas (Anexo H, trampa 25). Aquí se lee el paso de la propia
       página —la distancia entre los agujeros `1a` y `2a`— y con eso se
       pasa a milímetros.

     · **Se mide el rectángulo en pantalla**, no el `getBBox()` del SVG: un
       `g` puede venir con transformación y el `bbox` local no se puede
       comparar con el de otra pieza. `getBoundingClientRect()` ya trae la
       transformación aplicada.

     · **Hay un umbral de 0,3 mm por eje.** El rectángulo de pantalla
       incluye el trazo, y dos piezas pegadas —que es lo correcto— se
       tocan por el borde. Un solape de menos de 0,3 mm en algún eje es
       trazo, no cuerpo. El peor solape medido el día que se abrió esta
       tarea era de 80 % del área de la pieza pequeña: no hay duda de qué
       lado cae cada caso.

   Uso:
     node tools/t-mount-overlap.cjs              los cuatro circuitos
     node tools/t-mount-overlap.cjs phaseMeter   sólo ese

   Sale 1 si hay algún solape: la primera medida que tiene que dar esta
   sonda es **0**.
   ============================================================ */

const { chromium } = require('./_pw.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { circuito, NO_FUENTES } = require('./_tipos-traductor.cjs');

const RAIZ = path.join(__dirname, '..');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const CIRCUITOS = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tests', 'fixtures', 'translator-circuits.json'), 'utf8'));

const MM_PASO = 2.54;

/* Trazo, no cuerpo (ver arriba). */
const UMBRAL_MM = 0.3;

/* Los circuitos que se miran: los cuatro de los ejemplos —los mismos que
   congela el golden del traductor, con 3, 3, 12 y 42 piezas— y el banco de
   los 28 tipos con su carga, que es el que más aprieta (57 piezas). El
   pequeño dice si el reparto se rompe; el grande, cuánto. */
const CASOS = [
  { id: 'led', nl: CIRCUITOS.led },
  { id: 'divider', nl: CIRCUITOS.divider },
  { id: 'esquema1', nl: CIRCUITOS.esquema1 },
  { id: 'phaseMeter', nl: CIRCUITOS.phaseMeter },
  { id: 'todos', nl: circuito(NO_FUENTES, true) }
];

const pedidos = process.argv.slice(2).filter(a => !a.startsWith('--'));
const casos = pedidos.length ? CASOS.filter(c => pedidos.includes(c.id)) : CASOS;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const problemas = [];
  let totalSolapes = 0;
  let totalPiezas = 0;

  console.log('circuito      piezas  parejas  solapes  peor (mm²)  peor (%)  ');
  console.log('-------------  ------  -------  -------  ----------  --------  ');

  for (const caso of casos) {
    const esperadas = caso.nl.components.filter(c => !/^V\d+$/.test(c.ref)).length;
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 940 } });
    await ctx.addInitScript(n => {
      try {
        localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
        localStorage.setItem('wireboard.lang.v1', 'es');
        localStorage.setItem('wireboard.netlist.v1', JSON.stringify(n));
      } catch (_) { /* nada */ }
    }, caso.nl);
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await page.goto(BASE + '/protoboard.html', { waitUntil: 'load', timeout: 150000 });

    /* Se espera a que el montaje tenga sus piezas: la traducción de 57
       piezas no cabe en un `waitForTimeout` fijo. */
    let dibujadas = 0;
    for (let i = 0; i < 120; i++) {
      dibujadas = await page.evaluate(() => document.querySelectorAll('g[data-comp]').length);
      if (dibujadas >= esperadas) break;
      await page.waitForTimeout(500);
    }

    const res = await page.evaluate(() => {
      const h1 = document.querySelector('rect.hole[data-id="1a"]');
      const h2 = document.querySelector('rect.hole[data-id="2a"]');
      const paso = h1 && h2
        ? Math.abs(h2.getBoundingClientRect().left - h1.getBoundingClientRect().left)
        : 0;
      const piezas = [];
      document.querySelectorAll('g[data-comp]').forEach(g => {
        let best = null;
        g.querySelectorAll('rect,circle,ellipse,polygon,path').forEach(el => {
          const cls = el.getAttribute('class') || '';
          if (!/body|board|base|pcb/.test(cls)) return;
          const r = el.getBoundingClientRect();
          const a = r.width * r.height;
          if (!best || a > best.a) best = { a, x: r.left, y: r.top, w: r.width, h: r.height, cls };
        });
        if (best) piezas.push({ ref: g.getAttribute('data-comp'), ...best });
      });
      return { paso, piezas };
    });

    if (!res.paso) {
      problemas.push(`${caso.id}: no se pudo medir el paso de la placa`);
      await ctx.close();
      continue;
    }
    const U = MM_PASO / res.paso;          /* mm por píxel de pantalla */

    let parejas = 0, solapes = 0, peor = 0, peorPct = 0;
    for (let i = 0; i < res.piezas.length; i++) {
      for (let j = i + 1; j < res.piezas.length; j++) {
        const a = res.piezas[i], b = res.piezas[j];
        parejas++;
        const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ix <= 0 || iy <= 0) continue;
        const ixmm = ix * U, iymm = iy * U;
        if (ixmm <= UMBRAL_MM || iymm <= UMBRAL_MM) continue;
        const area = ixmm * iymm;
        const menor = Math.min(a.w * a.h, b.w * b.h) * U * U;
        const pct = menor > 0 ? (100 * area) / menor : 0;
        solapes++;
        if (area > peor) { peor = area; peorPct = pct; }
        if (solapes <= 6) {
          console.log(`   · ${a.ref} (${a.cls}) pisa a ${b.ref} (${b.cls}): `
            + `${ixmm.toFixed(2)} × ${iymm.toFixed(2)} mm = ${area.toFixed(2)} mm² `
            + `(${pct.toFixed(0)} % del menor)`);
        }
      }
    }
    totalSolapes += solapes;
    totalPiezas += res.piezas.length;
    console.log(`${caso.id.padEnd(13)} ${String(res.piezas.length).padStart(6)}`
      + `  ${String(parejas).padStart(7)}  ${String(solapes).padStart(7)}`
      + `  ${peor.toFixed(2).padStart(10)}  ${peorPct.toFixed(0).padStart(8)}`);

    if (dibujadas < esperadas) {
      problemas.push(`${caso.id}: se esperaban ${esperadas} piezas y se dibujaron ${dibujadas}`);
    }
    if (errs.length) {
      problemas.push(`${caso.id}: ${errs.length} error(es) de consola (${errs[0]})`);
    }
    await ctx.close();
  }
  await browser.close();

  if (problemas.length) {
    console.log(`\n${problemas.length} problema(s) de la carga:`);
    for (const p of problemas.slice(0, 10)) console.log('  · ' + p);
  }
  const ok = totalSolapes === 0 && problemas.length === 0;
  console.log(`\n${totalPiezas} piezas medidas · ${totalSolapes} solape(s) de más de ${UMBRAL_MM} mm`);
  console.log(`resultado: ${ok ? 'ninguna pieza pisa a otra' : 'REVISAR'}`);
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error('t-mount-overlap:', e && e.message); process.exit(1); });
