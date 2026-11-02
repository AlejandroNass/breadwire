/* ============================================================
   Medir el modelo contra la ficha mecánica (V8.02 y V8.03)
   ------------------------------------------------------------
   La ficha (`tests/fixtures/hojas/<pieza>.json`, bloque `mecanica`) dice
   lo que mide la pieza según su hoja o su norma. Aquí se mide **lo que el
   2D pinta de verdad** —el SVG, no una función— y se compara:

     · el cuerpo: largo × ancho, en mm, contra `mecanica.cuerpo`;
     · el paso entre patas: 2,54 mm exactos, sin tolerancia;
     · la punta de cada pata: en el centro de su agujero (±0,1 pasos).

   Se mide el dibujo y no la caja lógica a propósito: `model-2d.test.js` ya
   comprueba la función; esto comprueba que la función es la que se pinta.

   Uso:
     node tools/t-model-dims.cjs                 los 119 integrados
     node tools/t-model-dims.cjs 7400 74138      sólo esos
     node tools/t-model-dims.cjs --shots         y guarda las capturas
   ============================================================ */

const { chromium } = require('./_pw.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.join(__dirname, '..');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const HOJAS = path.join(RAIZ, 'tests', 'fixtures', 'hojas');

const PITCH_MM = 2.54;
const PASO_UNIDADES = 15;                    /* `BOARD.pitch` */
const U = PASO_UNIDADES / PITCH_MM;          /* unidades por milímetro */
const TOL_CUERPO = 0.2;
const TOL_PATA = 0.1;                        /* en pasos */

const SHOTS = process.argv.includes('--shots');
const pedidas = process.argv.slice(2).filter(a => !a.startsWith('--'));

const leerFicha = id => {
  const ruta = path.join(HOJAS, id + '.json');
  if (!fs.existsSync(ruta)) return null;
  return JSON.parse(fs.readFileSync(ruta, 'utf8'));
};

(async () => {
  /* Las piezas cuya ficha no cabe en la placa, declaradas en el módulo de
     encapsulados: no se cuentan como desviación, se cuentan como lo que son. */
  const { NO_ENTRA_EN_LA_PLACA } = await import(
    pathToFileURL(path.join(RAIZ, 'js', 'parts', 'packages.js')).href);

  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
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

  /* Seis por carga: dos filas de tres, que caben en la placa sin solaparse
     (un DIP-14 ocupa 7 columnas y el cuerpo 19,3 mm). */
  const TANDA = 6;
  const medidas = [];
  /* De qué lado cae la pata 1 de cada integrado, medido en el 2D y usado
     luego para juzgar la muesca del 3D: son dos medidas independientes. */
  const pin1Lado = new Map();
  const problemas = [];
  let declaradas = 0;

  for (let desde = 0; desde < ids.length; desde += TANDA) {
    const tanda = ids.slice(desde, desde + TANDA);
    const comps = tanda.map((id, k) => ({
      id: 'U' + (desde + k + 1), kind: 'chip', type: id,
      col: 3 + (k % 3) * 14, band: Math.floor(k / 3) * 2, manual: true, state: null,
      /* Uno de cada cinco, girado 180°: la marca de orientación tiene que
         acompañarlo en las dos vistas. */
      rot: (desde + k) % 5 === 4 ? 180 : 0
    }));
    await page.evaluate(d => localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(d)),
      { v: 1, comps, wires: [], counters: { U: ids.length }, seq: comps.length });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(500);

    for (let k = 0; k < tanda.length; k++) {
      const id = tanda[k];
      const comp = 'U' + (desde + k + 1);
      const m = await page.evaluate(cid => {
        const g = [...document.querySelectorAll('g.d2-chip')].find(x => x.dataset.chip === cid);
        if (!g) return null;
        const b = g.querySelector('.d2-body');
        const caja = {
          x: +b.getAttribute('x'), y: +b.getAttribute('y'),
          w: +b.getAttribute('width'), h: +b.getAttribute('height')
        };
        /* El color con el que ha quedado pintado el cuerpo, tal y como lo
           resuelve el navegador: es lo que se ve, no lo que dice el código. */
        const relleno = getComputedStyle(b).fill;
        const patas = [...g.querySelectorAll('.d2-pin[data-pin]')].map(c => ({
          n: +c.dataset.pin, x: +c.getAttribute('cx'), y: +c.getAttribute('cy')
        })).sort((a, b) => a.n - b.n);
        /* Los rabos de las patas, que son otra cosa que el punto sensible:
           uno sale del canto del cuerpo y tiene que llegar al agujero. */
        const rabos = [...g.querySelectorAll('.d2-leg')].map(l => ({
          x: +l.getAttribute('x1'), y1: +l.getAttribute('y1'), y2: +l.getAttribute('y2')
        }));
        const nums = [...g.querySelectorAll('.d2-pnum')].length;
        const muesca = !!g.querySelector('.d2-notch');
        /* Dónde ha quedado la marca de orientación. La muesca se mide sobre
           su propio `d` y no con `getBBox`: el SVG del 2D puede estar
           oculto —se mide igual— y un elemento oculto devuelve una caja de
           ceros, que pasaría por buena. El `d` es `M x y a r r 0 0 s 0 2r`:
           el arranque dice el canto y `s` hacia dónde entra el arco. */
        const nm = g.querySelector('.d2-notch');
        const pt = g.querySelector('.d2-dot');
        let recorte = null, punto = null;
        const dd = nm && (nm.getAttribute('d') || '').match(/^M\s*(-?[\d.]+)\s+(-?[\d.]+)\s+a\s*([\d.]+)\s+([\d.]+)\s+0\s+0\s+([01])\s+0\s+([\d.]+)$/);
        if (dd) {
          const nx = +dd[1], r = +dd[3], sentido = +dd[5];
          recorte = sentido === 1
            ? { x: nx, w: r }
            : { x: nx - r, w: r };
        }
        if (pt) punto = { x: +pt.getAttribute('cx'), y: +pt.getAttribute('cy') };
        /* Las piezas viven en una capa trasladada (`translate(86 12)`) y los
           agujeros están en la raíz del SVG: sin sumar la traslación, cada
           pata sale 86 unidades a la izquierda de su agujero. */
        let dx = 0, dy = 0;
        for (let n = g; n && n.tagName !== 'svg'; n = n.parentElement) {
          const t = n.getAttribute && n.getAttribute('transform');
          const mm = t && t.match(/translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/);
          if (mm) { dx += +mm[1]; dy += +mm[2]; }
        }
        /* Los agujeros de la placa, que es contra lo que se mide la punta
           de cada pata: `data-col` y `data-row` los pone el dibujo. */
        const huecos = [];
        for (const h of document.querySelectorAll('.d2-hole[data-col]')) {
          huecos.push({
            x: +h.getAttribute('x') + (+h.getAttribute('width')) / 2,
            y: +h.getAttribute('y') + (+h.getAttribute('height')) / 2
          });
        }
        return { caja, relleno, patas, rabos, nums, muesca, recorte, punto, huecos, dx, dy };
      }, comp);

      if (!m) { problemas.push(`${id}: no se dibuja`); continue; }
      const ficha = leerFicha(id);
      const mech = ficha && ficha.mecanica;
      if (!mech) { problemas.push(`${id}: sin bloque «mecanica» en su ficha`); continue; }

      const largo = m.caja.w / U;
      const ancho = m.caja.h / U;
      const patas = m.patas.length;
      const mitad = patas / 2;

      /* Paso entre patas contiguas de la misma fila. Se toma en valor
         absoluto: con el integrado girado 180°, la pata 1 cae al otro
         extremo y la resta sale negativa, que no es una medida de nada. */
      const paso = patas > 2 ? Math.abs(m.patas[1].x - m.patas[0].x) / U : PITCH_MM;
      /* La punta de cada pata, en el centro de un agujero de la placa. Se
         busca el agujero más cercano y se mide la distancia: 0,1 pasos son
         1,5 unidades de dibujo. */
      const lejos = m.patas.filter(p => {
        let min = Infinity;
        for (const h of m.huecos) {
          const d2 = (h.x - (p.x + m.dx)) ** 2 + (h.y - (p.y + m.dy)) ** 2;
          if (d2 < min) min = d2;
        }
        return Math.sqrt(min) > TOL_PATA * PASO_UNIDADES;
      });

      medidas.push({ id, patas, largo, ancho, paso, nums: m.nums, muesca: m.muesca, mech });

      const dl = largo - mech.cuerpo.largo_mm;
      const da = ancho - mech.cuerpo.ancho_mm;
      const declarada = NO_ENTRA_EN_LA_PLACA[id];
      if (declarada) declaradas++;
      if (Math.abs(dl) > TOL_CUERPO) problemas.push(`${id}: largo ${largo.toFixed(2)} ≠ ${mech.cuerpo.largo_mm} (${dl > 0 ? '+' : ''}${dl.toFixed(2)})`);
      if (!declarada && Math.abs(da) > TOL_CUERPO) problemas.push(`${id}: ancho ${ancho.toFixed(2)} ≠ ${mech.cuerpo.ancho_mm} (${da > 0 ? '+' : ''}${da.toFixed(2)})`);
      if (Math.abs(paso - PITCH_MM) > 0.05) problemas.push(`${id}: paso ${paso.toFixed(3)} ≠ 2,54`);
      if (lejos.length) problemas.push(`${id}: ${lejos.length} pata(s) fuera del centro de su agujero`);
      if (m.nums !== patas) problemas.push(`${id}: ${m.nums} números de pata para ${patas} patas`);
      if (!m.muesca) problemas.push(`${id}: sin muesca de la pata 1`);
      /* El rabo de cada pata: arranca en el canto del cuerpo y termina en el
         agujero. Es lo que separa «el integrado está montado» de «el
         integrado está dibujado encima de la placa»: un rabo que se queda
         corto no toca nada, y uno que arranca por dentro del cuerpo está
         dibujado debajo del plástico. */
      if (m.rabos.length !== patas) {
        problemas.push(`${id}: ${m.rabos.length} rabo(s) para ${patas} patas`);
      }
      const cantoArriba = m.caja.y, cantoAbajo = m.caja.y + m.caja.h;
      const rabosMalos = m.rabos.filter(r => {
        const enCanto = Math.min(Math.abs(r.y1 - cantoArriba), Math.abs(r.y1 - cantoAbajo));
        if (enCanto > 0.5) return true;                 /* no sale del canto */
        let min = Infinity;
        for (const h of m.huecos) {
          const d2 = (h.x - (r.x + m.dx)) ** 2 + (h.y - (r.y2 + m.dy)) ** 2;
          if (d2 < min) min = d2;
        }
        return Math.sqrt(min) > TOL_PATA * PASO_UNIDADES; /* no llega al agujero */
      });
      if (rabosMalos.length) problemas.push(`${id}: ${rabosMalos.length} pata(s) cuyo rabo no va del canto al agujero`);

      /* V8.05 · La marca de orientación. La muesca tiene que ser un recorte
         DENTRO del cuerpo y en el extremo del pin 1; el punto, en su
         esquina. Antes la muesca se dibujaba con el arco al revés y salía
         5 unidades por fuera: un saliente que no marca nada. */
      const pin1 = m.patas[0];
      /* De qué lado cae la pata 1 en el dibujo: es la referencia contra la
         que se mide la marca en las dos vistas. */
      pin1Lado.set(comp, pin1.x < m.caja.x + m.caja.w / 2 ? 'izquierda' : 'derecha');
      if (!m.recorte) {
        problemas.push(`${id}: sin muesca`);
      } else {
        const fuera = m.recorte.x < m.caja.x - 0.5 || m.recorte.x + m.recorte.w > m.caja.x + m.caja.w + 0.5;
        if (fuera) problemas.push(`${id}: la muesca se sale del cuerpo (${m.recorte.x.toFixed(1)} … ${(m.recorte.x + m.recorte.w).toFixed(1)} contra ${m.caja.x.toFixed(1)} … ${(m.caja.x + m.caja.w).toFixed(1)})`);
        const centroMuesca = m.recorte.x + m.recorte.w / 2;
        if (Math.abs(centroMuesca - pin1.x) > PASO_UNIDADES * 1.2) {
          problemas.push(`${id}: la muesca está en ${centroMuesca.toFixed(1)} y la pata 1 en ${pin1.x.toFixed(1)}`);
        }
      }
      if (!m.punto) problemas.push(`${id}: sin punto de la pata 1`);
      else if (Math.hypot(m.punto.x - pin1.x, m.punto.y - pin1.y) > PASO_UNIDADES * 1.2) {
        problemas.push(`${id}: el punto está lejos de la pata 1 (${Math.hypot(m.punto.x - pin1.x, m.punto.y - pin1.y).toFixed(1)} unidades)`);
      }

      /* V8.06 · El color del plástico. Se compara el relleno que resuelve el
         navegador con el que dice la ficha: el mismo integrado se pintaba de
         tres negros distintos según la vista. */
      if (mech.color && mech.color.cuerpo) {
        const hex = (m.relleno.match(/(\d+),\s*(\d+),\s*(\d+)/) || [])
          .slice(1).map(n => (+n).toString(16).padStart(2, '0'));
        const pintado = hex.length === 3 ? '#' + hex.join('') : m.relleno;
        if (pintado.toLowerCase() !== mech.color.cuerpo.toLowerCase()) {
          problemas.push(`${id}: el cuerpo se pinta ${pintado} y la ficha dice ${mech.color.cuerpo}`);
        }
      }
      /* El cuerpo tiene que cubrir su tira de patas: si no, las patas salen
         de la nada. */
      const tira = (mitad - 1) * PITCH_MM;
      if (largo < tira - TOL_CUERPO) problemas.push(`${id}: el cuerpo (${largo.toFixed(2)}) no cubre la tira (${tira.toFixed(2)})`);
    }
  }

  /* ---------- V8.03: el 3D, medido sobre la malla ---------- */
  /* El 2D se mide por el DOM porque es SVG. El 3D es WebGL: no hay nodo que
     consultar, así que se pregunta a `__bw3d.chipSizeMm`, que saca el `Box3`
     del cuerpo de verdad. Es lo que distingue «la tabla dice 3,3» de «la
     escena mide 3,3»: la tabla puede estar bien y la escena no usarla. */
  const medidas3d = [];
  const problemas3d = [];
  let declaradas3d = 0;

  for (let desde = 0; desde < ids.length; desde += TANDA) {
    const tanda = ids.slice(desde, desde + TANDA);
    const comps = tanda.map((id, k) => ({
      id: 'U' + (desde + k + 1), kind: 'chip', type: id,
      col: 3 + (k % 3) * 14, band: Math.floor(k / 3) * 2, manual: true, state: null,
      /* Uno de cada cinco, girado 180°: la marca de orientación tiene que
         acompañarlo en las dos vistas. */
      rot: (desde + k) % 5 === 4 ? 180 : 0
    }));
    await page.evaluate(d => localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(d)),
      { v: 1, comps, wires: [], counters: { U: ids.length }, seq: comps.length });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(400);
    await page.click('#tab3d');
    /* El módulo del 3D se carga la primera vez que se pide la pestaña. */
    await page.waitForFunction(() => !!window.__bw3d, null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(500);

    for (let k = 0; k < tanda.length; k++) {
      const id = tanda[k];
      const comp = 'U' + (desde + k + 1);
      const caja = await page.evaluate(c => (window.__bw3d ? window.__bw3d.chipSizeMm(c) : null), comp);
      /* Y de qué lado está la muesca en la cara impresa del 3D: se lee el
         color del píxel donde está pintada. */
      const caras = await page.evaluate(c => (window.__bw3d ? window.__bw3d.chipFaceNotch(c) : null), comp);
      const ficha = leerFicha(id);
      const mech = ficha && ficha.mecanica;
      if (!mech) continue;
      if (!caja) { problemas3d.push(`${id}: no está en la escena del 3D`); continue; }

      if (caras) {
        const esperado = pin1Lado.get(comp) || (caras.girado ? 'derecha' : 'izquierda');
        if (caras.lado !== esperado) {
          problemas3d.push(`${id}: la muesca del 3D está a la ${caras.lado} y la pata 1 a la ${esperado} `
            + `(muesca ${caras.muesca} · otro extremo ${caras.otro} · girado ${caras.girado})`);
        }
      } else {
        problemas3d.push(`${id}: el 3D no dice dónde tiene la muesca`);
      }

      medidas3d.push({ id, ...caja, mech });
      const declarada = NO_ENTRA_EN_LA_PLACA[id];
      if (declarada) declaradas3d++;
      const dl = caja.largo - mech.cuerpo.largo_mm;
      const da = caja.ancho - mech.cuerpo.ancho_mm;
      const dh = caja.alto - mech.cuerpo.alto_mm;
      if (Math.abs(dl) > TOL_CUERPO) problemas3d.push(`${id}: 3D largo ${caja.largo.toFixed(2)} ≠ ${mech.cuerpo.largo_mm} (${dl > 0 ? '+' : ''}${dl.toFixed(2)})`);
      if (!declarada && Math.abs(da) > TOL_CUERPO) problemas3d.push(`${id}: 3D ancho ${caja.ancho.toFixed(2)} ≠ ${mech.cuerpo.ancho_mm} (${da > 0 ? '+' : ''}${da.toFixed(2)})`);
      if (Math.abs(dh) > TOL_CUERPO) problemas3d.push(`${id}: 3D alto ${caja.alto.toFixed(2)} ≠ ${mech.cuerpo.alto_mm} (${dh > 0 ? '+' : ''}${dh.toFixed(2)})`);
    }
  }

  if (SHOTS) {
    fs.mkdirSync(path.join(RAIZ, 'shots'), { recursive: true });
    /* La pestaña del 2D: el SVG se mide igual estando oculto, pero la
       captura tiene que enseñar la vista, no la tabla de verdad. */
    await page.click('#tab2d');
    await page.waitForTimeout(500);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(RAIZ, 'shots', 'model-2d-1280.png'), fullPage: false });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(RAIZ, 'shots', 'model-2d-375.png'), fullPage: false });
    await page.setViewportSize({ width: 1280, height: 900 });
    /* Y el 3D, que es lo que se acaba de medir: una caja de 3,3 mm se tiene
       que ver como una caja y no como una lámina. */
    await page.click('#tab3d');
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(RAIZ, 'shots', 'model-3d-1280.png'), fullPage: false });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(RAIZ, 'shots', 'model-3d-375.png'), fullPage: false });
    await page.setViewportSize({ width: 1280, height: 900 });
  }

  /* ---------- el parte ---------- */
  const porPatas = new Map();
  for (const m of medidas) {
    const k = m.patas + ' patas';
    if (!porPatas.has(k)) porPatas.set(k, []);
    porPatas.get(k).push(m);
  }
  console.log(`Medidos ${medidas.length} integrado(s) en el 2D de verdad (${BASE})` + (declaradas ? ` · ${declaradas} declarado(s) fuera de la placa` : ''));
  for (const [k, v] of [...porPatas].sort()) {
    const l = v[0].largo.toFixed(2), a = v[0].ancho.toFixed(2), p = v[0].paso.toFixed(3);
    console.log(`  ${k.padEnd(9)} ${String(v.length).padStart(3)} · ${l} × ${a} mm · paso ${p}`);
  }

  if (errs.length) {
    console.log(`\n${errs.length} error(es) de consola:`);
    for (const e of errs.slice(0, 5)) console.log('  · ' + e);
  }
  if (problemas.length) {
    console.log(`\n${problemas.length} desviación(es) contra la ficha:`);
    for (const p of problemas.slice(0, 25)) console.log('  · ' + p);
    if (problemas.length > 25) console.log(`  … y ${problemas.length - 25} más`);
  } else {
    console.log('\nTodos los cuerpos y todas las patas, dentro de la ficha.');
  }

  if (medidas3d.length) {
    const altos = [...new Set(medidas3d.map(m => m.alto.toFixed(2)))].sort();
    console.log(`Medidos ${medidas3d.length} integrado(s) en el 3D de verdad, sobre el Box3 de la malla`
      + (declaradas3d ? ` · ${declaradas3d} declarado(s) fuera de la placa` : ''));
    console.log(`  alto del plástico en la escena: ${altos.join(' / ')} mm`);
    if (problemas3d.length) {
      console.log(`\n${problemas3d.length} desviación(es) del 3D contra la ficha:`);
      for (const p of problemas3d.slice(0, 25)) console.log('  · ' + p);
      if (problemas3d.length > 25) console.log(`  … y ${problemas3d.length - 25} más`);
    } else {
      console.log('  El 3D mide lo mismo que la ficha, alto incluido.');
    }
  }

  await browser.close();
  process.exit(problemas.length || problemas3d.length || errs.length ? 1 : 0);
})().catch(e => { console.error('t-model-dims:', e && e.message); process.exit(1); });
