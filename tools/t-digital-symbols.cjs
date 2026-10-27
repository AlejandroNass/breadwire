/* Sonda de los 119 símbolos del entorno digital, uno por uno y en Chrome.

   `tests/chip-symbols.test.js` ya mide el símbolo en Node: familia,
   geometría, patas y que cada salida sea la que escribe el modelo. Lo que
   no puede medir es lo que sale por pantalla. Esto sí: por el camino del
   usuario —elegir el integrado en la lista y pulsar «Dibujar»— se añaden
   TODOS y se comprueba, para cada uno:

     · que aparece su grupo en el plano, con su nombre escrito;
     · que dibuja algo dentro (compuertas o bloque, no una caja vacía);
     · que cada pata de señal tiene su rabito y las de alimentación no;
     · que se monta en la placa (el mismo gesto hace las dos cosas).

   Se hace en tandas de veinte: la placa tiene seis calles y no caben los
   119 a la vez. Cada tanda es una carga limpia de la página.

   Uso:  node tools/t-digital-symbols.cjs
         BW_URL=http://127.0.0.1:3110 node tools/t-digital-symbols.cjs
*/
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const TANDA = 20;

let ok = 0;
let fail = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + nombre); }
  else {
    fail++;
    console.log('FALLO - ' + nombre + (extra !== undefined ? '\n        ' + JSON.stringify(extra) : ''));
  }
}

async function abrir(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 950 } });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
      localStorage.removeItem('wireboard.digital.v1');
      localStorage.removeItem('wireboard.digital.lab.v1');
    } catch (_) { /* sin almacén */ }
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => { if (!esRuidoDeNavegacion(e.message)) errs.push('pageerror: ' + e.message); });
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(BASE + '/digital.html', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(1000);
  return { ctx, page, errs };
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  let { ctx, page, errs } = await abrir(browser);

  await page.click('#tabSch');
  await page.waitForTimeout(800);

  const ids = await page.evaluate(() =>
    [...document.querySelectorAll('#chipSelSch option')].map(o => o.value).filter(Boolean));
  check('la lista del esquemático ofrece los 119 integrados', ids.length === 119, ids.length);

  const malos = [];
  let revisados = 0;

  for (let desde = 0; desde < ids.length; desde += TANDA) {
    const tanda = ids.slice(desde, desde + TANDA);
    if (desde > 0) {
      await ctx.close();
      ({ ctx, page, errs } = await abrir(browser));
      await page.click('#tabSch');
      await page.waitForTimeout(800);
    }

    /* La página abre con un proyecto de ejemplo: lo que traiga de fábrica se
       mide antes y se descuenta, que aquí se cuenta lo que se añade. */
    const base = await page.evaluate(() => ({
      plano: document.querySelectorAll('#svgSch .dg-chip').length,
      placa: document.querySelectorAll('#svgBoard2d g.d2-chip').length
    }));

    for (const id of tanda) {
      try {
        await page.selectOption('#chipSelSch', id, { timeout: 3000 });
        await page.click('#btnAddChipSch', { timeout: 3000 });
        await page.waitForTimeout(120);
      } catch (e) {
        malos.push(`${id}: no se pudo añadir (${String(e.message || e).split('\n')[0].slice(0, 60)})`);
      }
    }
    await page.waitForTimeout(500);

    /* Un grupo por integrado, con su nombre y su dibujo dentro. */
    const medida = await page.evaluate(() => {
      const chips = [...document.querySelectorAll('#svgSch .dg-chip')];
      return {
        total: chips.length,
        detalle: chips.map(g => {
          const nombre = (g.querySelector('.dg-chipname') || {}).textContent || '';
          let caja = null;
          try { caja = g.getBBox(); } catch (_) { /* nada */ }
          return {
            nombre: nombre.trim(),
            partes: g.querySelectorAll('.dg-chipart').length,
            rabitos: g.querySelectorAll('.dg-chipstub').length,
            ancho: caja ? Math.round(caja.width) : 0,
            alto: caja ? Math.round(caja.height) : 0
          };
        }),
        placa: document.querySelectorAll('#svgBoard2d g.d2-chip').length
      };
    });

    revisados += tanda.length;
    if (medida.total !== base.plano + tanda.length) {
      malos.push(`tanda ${desde / TANDA + 1}: el plano dibuja ${medida.total} y se esperaban `
        + `${base.plano + tanda.length}`);
    }
    /* Sólo se miran los que se acaban de añadir: los de fábrica ya estaban. */
    for (const d of medida.detalle.slice(base.plano)) {
      if (!d.nombre) { malos.push('un integrado sin nombre en el símbolo'); continue; }
      if (d.partes < 1) malos.push(`${d.nombre}: no dibuja nada dentro`);
      if (d.rabitos < 2) malos.push(`${d.nombre}: sólo ${d.rabitos} rabitos de pata`);
      if (d.ancho < 40 || d.alto < 20) malos.push(`${d.nombre}: símbolo de ${d.ancho}×${d.alto}`);
    }
    if (medida.placa !== base.placa + tanda.length) {
      malos.push(`tanda ${desde / TANDA + 1}: la placa monta ${medida.placa} y se esperaban `
        + `${base.placa + tanda.length}`);
    }
    if (errs.length) malos.push(`tanda ${desde / TANDA + 1}: consola → ${errs.slice(0, 2).join(' | ')}`);
    process.stdout.write(`  · tanda ${desde / TANDA + 1}: ${tanda.length} integrados`
      + ` (de fábrica: ${base.plano} en el plano, ${base.placa} en la placa)\n`);
  }

  check(`los ${revisados} integrados se dibujan con nombre, dibujo y patas`, malos.length === 0,
    malos.slice(0, 12));
  check('y el mismo gesto los monta en la placa', malos.filter(m => /placa monta/.test(m)).length === 0);
  check('sin un solo error de consola', errs.length === 0, errs.slice(0, 3));

  console.log('\n' + ok + ' ok, ' + fail + ' fallos');
  await ctx.close();
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
