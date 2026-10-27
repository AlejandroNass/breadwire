/* Todos los integrados del catálogo, a la vez sobre la placa: que se
   dibujen, que ninguno se salga y que no haya un solo error de consola.
   No forma parte del producto: sirve para sacar una captura del catálogo
   entero y mirarla.

   Los identificadores se piden a la propia página (`#chipSelSch`), no al
   texto de los ficheros del catálogo: cuando el catálogo se reparte en
   cinco ficheros y se aplican parches encima, leer dos y contar 88 cuando
   hay 119 es la clase de número que nadie vuelve a revisar. */
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://localhost:3000').replace(/\/+$/, '');
const OUT = 'shots/2026-10-19';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  const ids = await page.evaluate(() =>
    [...document.querySelectorAll('#chipSelSch option')].map(o => o.value).filter(Boolean));
  console.log('integrados en el catálogo:', ids.length);

  /* La placa tiene seis calles: se reparten en tandas de 20, que es lo que
     cabe, y cada tanda es una carga limpia. */
  const TANDA = 20;
  for (let desde = 0; desde < ids.length; desde += TANDA) {
    const tanda = ids.slice(desde, desde + TANDA);
    const comps = tanda.map((id, k) => ({
      id: 'U' + (desde + k + 1), kind: 'chip', type: id, col: 2 + (k % 4) * 13,
      band: Math.floor(k / 4), manual: true, state: null
    }));
    const counters = { U: ids.length };

    await page.evaluate(data => localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(data)),
      { v: 1, comps, wires: [], counters, seq: comps.length });
    await page.reload({ waitUntil: 'networkidle' });
    await page.click('#tab2d');
    await page.waitForTimeout(1200);

    const info = await page.evaluate(() => {
      const svg = document.getElementById('svgBoard2d');
      const vb = svg.getAttribute('viewBox').split(' ').map(Number);
      const chips = [...svg.querySelectorAll('.d2-chip')];
      const boxes = chips.map(g => { const b = g.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
      return {
        chips: chips.length,
        vb,
        outside: boxes.filter(b => b.x < vb[0] - 1 || b.y < vb[1] - 1 ||
          b.x + b.w > vb[0] + vb[2] + 1 || b.y + b.h > vb[1] + vb[3] + 1).length,
        bands: [...new Set(boxes.map(b => Math.round(b.y)))].length
      };
    });
    console.log(`tanda ${desde / TANDA + 1}: ${info.chips}/${tanda.length} chips`
      + ` · fuera: ${info.outside} · filas: ${info.bands}`);
    await page.screenshot({ path: `${OUT}/catalogo-${desde / TANDA + 1}-2d.png`, fullPage: false });
  }

  await page.click('#tab3d');
  await page.waitForTimeout(3500);
  await page.screenshot({ path: OUT + '/catalogo-3d.png' });
  console.log('errores:', errors.length);
  for (const e of errors.slice(0, 5)) console.log('  !', e);
  await browser.close();
})();
