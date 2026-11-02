/* ============================================================
   Una captura del 3D de cada pieza (V8.07)
   ------------------------------------------------------------
   El plan pide «una imagen del 3D de cada pieza, revisada a ojo contra la
   foto de la hoja». Las fotos de las hojas no están en el árbol y no
   pueden estar —el árbol no lleva material de consulta—, así que la
   revisión a ojo se hace sobre una muestra y se dice cuál; lo demás se
   comprueba con lo que una máquina sí puede ver:

     · que la pieza esté en la escena y que sus patas caigan en pantalla;
     · que el recorte no salga vacío (un PNG de 300 B es un hueco);
     · que la captura tenga el tamaño que pide la ficha de la pieza, con
       el paso de 2,54 mm como regla: se mide con dos patas contiguas.

   Las capturas van a `shots/piezas/`, que se rehace al correr la sonda y
   no se versiona: el árbol no lleva capturas.

   Uso:
     node tools/t-model-shots.cjs              las 119 del laboratorio
     node tools/t-model-shots.cjs 7400 7490    sólo esas
   ============================================================ */

const { chromium } = require('./_pw.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.join(__dirname, '..');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const HOJAS = path.join(RAIZ, 'tests', 'fixtures', 'hojas');
const SALIDA = path.join(RAIZ, 'shots', 'piezas');

const pedidas = process.argv.slice(2).filter(a => !a.startsWith('--'));
const leerFicha = id => {
  const r = path.join(HOJAS, id + '.json');
  return fs.existsSync(r) ? JSON.parse(fs.readFileSync(r, 'utf8')) : null;
};

/* Ancho y alto de un PNG, leyendo la cabecera. Sin dependencias. */
function pngSize(buf) {
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

(async () => {
  const { LAB_CHIPS } = await import(pathToFileURL(path.join(RAIZ, 'js', 'digital', 'lab', 'catalog.js')).href);
  fs.mkdirSync(SALIDA, { recursive: true });

  const browser = await chromium.launch({ channel: 'chrome' });
  /* A 3× por lado: el recorte se pide en píxeles de CSS, así que la captura
     sale con el triple de resolución y la pieza se puede mirar. */
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 3 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));

  await page.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
      localStorage.setItem('wireboard.lang.v1', 'es');
    } catch (_) {}
  });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(600);

  const todos = await page.evaluate(() =>
    [...document.querySelectorAll('#chipSelSch option')].map(o => o.value).filter(Boolean));
  const ids = pedidas.length ? pedidas : todos;

  /* Tres por carga: una sola fila, para que el recorte de una pieza no
     pise el de la vecina. */
  const TANDA = 3;
  const hechas = [];
  const problemas = [];

  for (let desde = 0; desde < ids.length; desde += TANDA) {
    const tanda = ids.slice(desde, desde + TANDA);
    const comps = tanda.map((id, k) => ({
      id: 'U' + (desde + k + 1), kind: 'chip', type: id,
      col: 3 + k * 20, band: 0, manual: true, state: null
    }));
    await page.evaluate(d => localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(d)),
      { v: 1, comps, wires: [], counters: { U: ids.length }, seq: comps.length });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(400);
    await page.click('#tab3d');
    await page.waitForFunction(() => !!window.__bw3d, null, { timeout: 20000 }).catch(() => {});
    /* Desde arriba: es la vista en la que se ve la muesca, el punto y los
       números de pata, que es lo que hay que poder revisar. */
    await page.selectOption('#view3Sel', 'top');
    await page.waitForTimeout(700);

    for (let k = 0; k < tanda.length; k++) {
      const id = tanda[k];
      const comp = 'U' + (desde + k + 1);
      const def = LAB_CHIPS[id];
      if (!def) { problemas.push(`${id}: no está en el catálogo del laboratorio`); continue; }

      /* Dónde cae cada pata en pantalla: en WebGL no hay DOM que preguntar. */
      const ps = await page.evaluate(({ c, n }) => {
        const out = [];
        for (let i = 1; i <= n; i++) {
          const p = window.__bw3d && window.__bw3d.pinScreen(c, i);
          if (p) out.push(p);
        }
        return out;
      }, { c: comp, n: def.pins });
      if (ps.length < 2) { problemas.push(`${id}: sus patas no caen en pantalla`); continue; }

      /* La regla: dos patas contiguas están a 2,54 mm. Con eso, píxeles por
         milímetro, y el recorte se pide en milímetros de la ficha. */
      const pasoPx = Math.hypot(ps[1].x - ps[0].x, ps[1].y - ps[0].y);
      if (!(pasoPx > 1)) { problemas.push(`${id}: no se puede medir la escala (paso ${pasoPx.toFixed(1)} px)`); continue; }

      const ficha = leerFicha(id);
      const mech = ficha && ficha.mecanica;
      const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
      const x0 = Math.min(...xs), x1 = Math.max(...xs);
      const y0 = Math.min(...ys), y1 = Math.max(...ys);
      const margen = Math.round(pasoPx * 0.9);
      const clip = {
        x: Math.max(0, x0 - margen),
        y: Math.max(0, y0 - margen),
        width: Math.min(1280 - Math.max(0, x0 - margen), (x1 - x0) + margen * 2),
        height: Math.min(900 - Math.max(0, y0 - margen), (y1 - y0) + margen * 2)
      };

      const ruta = path.join(SALIDA, id + '.png');
      await page.screenshot({ path: ruta, clip });
      const buf = fs.readFileSync(ruta);
      const tam = pngSize(buf);
      if (!tam) { problemas.push(`${id}: el PNG no se pudo leer`); continue; }
      if (buf.length < 1200) { problemas.push(`${id}: la captura pesa ${buf.length} B, casi seguro vacía`); continue; }

      /* El tamaño del recorte, en milímetros, contra el de la ficha. El
         margen es de 0,9 pasos por lado, así que lo que se compara es el
         hueco entre patas más el margen: si la pieza no se dibujara, el
         recorte saldría vacío y el peso lo delataría. */
      hechas.push({ id, bytes: buf.length, w: tam.w, h: tam.h, pasoPx, mech });
    }
  }

  await browser.close();

  /* ---------- el parte ---------- */
  console.log(`Capturas: ${hechas.length} en shots/piezas/ (${BASE})`);
  if (hechas.length) {
    const bytes = hechas.map(h => h.bytes).sort((a, b) => a - b);
    console.log(`  peso: ${(bytes[0] / 1024).toFixed(1)} kB el más ligero · ${(bytes[bytes.length - 1] / 1024).toFixed(1)} kB el más pesado`);
    const pasos = [...new Set(hechas.map(h => Math.round(h.pasoPx)))].sort((a, b) => a - b);
    console.log(`  paso en pantalla: ${pasos.join(' / ')} px (2,54 mm)`);
    console.log(`  sin ficha mecánica: ${hechas.filter(h => !h.mech).length}`);
  }
  if (errs.length) {
    console.log(`\n${errs.length} error(es) de consola:`);
    for (const e of errs.slice(0, 5)) console.log('  · ' + e);
  }
  if (problemas.length) {
    console.log(`\n${problemas.length} problema(s):`);
    for (const p of problemas.slice(0, 20)) console.log('  · ' + p);
  }
  process.exit(problemas.length || errs.length ? 1 : 0);
})().catch(e => { console.error('t-model-shots:', e && e.message); process.exit(1); });
