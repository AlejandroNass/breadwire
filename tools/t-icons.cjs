#!/usr/bin/env node
/* ============================================================
   t-icons · los iconos: uno por acción, del mismo juego, con nombre
   ------------------------------------------------------------
   `docs/DISENO.md` §5 dice cómo es un icono aquí: `viewBox="0 0 24 24"`,
   `fill="none"`, `stroke="currentColor"`, **`stroke-width="1.8"`** (1,9 en
   las barras muy densas), extremos y uniones redondeados, y entre 18 y 22 px
   de pintado. Los decorativos van con `aria-hidden="true"`; los que son el
   único contenido de un botón, con nombre.

   Un juego de iconos se rompe de tres maneras, y las tres se ven:

   - **Uno distinto**: el mismo botón con otro trazo o otro tamaño al lado de
     los demás.
   - **Sin nombre**: un botón que sólo tiene un dibujo y ni `aria-label` ni
     `title`; quien usa un lector de pantalla oye «botón».
   - **Estirado**: un `<svg>` sin tamaño, que se come el contenedor.

   Qué cuenta como icono: un `svg` **dentro de un control** (`button`, `a`,
   `[role="button"]`) que se pinta a 32 px o menos. Lo que se pinta más
   grande es una ilustración —la vista previa de un tema, el dibujo de una
   pieza—, y no se le pide el juego de iconos. Lo que está fuera de un
   control es el lienzo: dibujo, tampoco.

   Uso:
     node tools/t-icons.cjs
     node tools/t-icons.cjs --page=digital.html
     node tools/t-icons.cjs --json
   ============================================================ */
'use strict';

const pw = require('./_pw.cjs');

const BASE = process.env.BW_BASE || 'http://localhost:3000';

const PAGINAS = ['home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html'];

/* El juego, transcrito de `docs/DISENO.md` §5. */
const JUEGO = {
  viewBox: '0 0 24 24',
  trazo: ['1.8', '1.9'],
  minimo: 14,
  maximo: 32
};

/* ---------- lo que corre en la página ---------- */

function recogerIconos() {
  const out = [];
  const nombreDe = el => {
    if (!el) return '';
    const propio = el.getAttribute('aria-label') || el.getAttribute('title') || '';
    if (propio.trim()) return propio.trim();
    /* Un botón con texto visible no necesita `aria-label`: ya tiene nombre. */
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  };

  for (const svg of document.querySelectorAll('svg')) {
    const dueno = svg.closest('button, a, [role="button"], [role="tab"], [role="radio"], [role="menuitem"]');
    if (!dueno) continue;                       // fuera de un control: dibujo
    const r = svg.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const lado = Math.max(r.width, r.height);
    if (lado > 32) continue;                    // ilustración, no icono

    const cs = getComputedStyle(svg);
    const quien = dueno.tagName.toLowerCase() +
      (dueno.id ? '#' + dueno.id : '') +
      (dueno.className && typeof dueno.className === 'string' && dueno.className.trim()
        ? '.' + dueno.className.trim().split(/\s+/)[0] : '');

    out.push({
      quien,
      nombre: nombreDe(dueno),
      /* El nombre puede estar en el botón (aria-label) o en el propio svg. */
      nombreSvg: (svg.getAttribute('aria-label') || svg.querySelector('title') ? 'sí' : ''),
      viewBox: svg.getAttribute('viewBox') || '',
      fill: svg.getAttribute('fill') || cs.fill,
      stroke: svg.getAttribute('stroke') || cs.stroke,
      trazo: svg.getAttribute('stroke-width') || cs.strokeWidth,
      cap: svg.getAttribute('stroke-linecap') || cs.strokeLinecap,
      join: svg.getAttribute('stroke-linejoin') || cs.strokeLinejoin,
      lado: Math.round(lado * 10) / 10,
      oculto: svg.getAttribute('aria-hidden') === 'true'
    });
  }
  return out;
}

/* ---------- el banco ---------- */

(async () => {
  const argv = process.argv.slice(2);
  const json = argv.includes('--json');
  const soloPagina = (argv.find(a => a.startsWith('--page=')) || '').split('=')[1] || null;
  const paginas = soloPagina ? [soloPagina] : PAGINAS;

  /* Páginas que ahora mismo está reescribiendo la otra mano: se miden y se
     declaran, pero un trazo de 1,75 en una portada que se está rehaciendo no
     se arregla por cuenta propia — se avisa. */
  const EN_OBRAS = { 'home.html': 'la portada se está reescribiendo (otra mano)' };

  const browser = await pw.chromium.launch({ channel: 'chrome' });
  const fallos = [];
  const notas = [];
  let iconos = 0;

  for (const nombre of paginas) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(BASE + '/' + nombre, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    await page.evaluate(() => { try { localStorage.clear(); } catch (_) { /* nada */ } }).catch(() => {});
    await page.goto(BASE + '/' + nombre, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(nombre === 'digital.html' ? 1100 : 800);

    /* El panel de configuración tiene sus propios iconos y sólo se ven al
       abrirlo: sin esto, media docena de iconos no se mirarían. */
    const lista = await page.evaluate(() => {
      const g = document.getElementById('themeGear');
      if (g) { g.click(); }
      return true;
    });
    if (lista) await page.waitForTimeout(250);
    const iconosPagina = await page.evaluate(recogerIconos);
    /* Y los de dentro del panel desplegado. */
    await page.evaluate(() => {
      for (const h of document.querySelectorAll('#settingsPop .sp-group-head[aria-expanded="false"]')) h.click();
    });
    await page.waitForTimeout(250);
    const dentro = await page.evaluate(recogerIconos);

    const vistos = new Map();
    for (const i of iconosPagina.concat(dentro)) {
      const k = i.quien + '|' + i.viewBox + '|' + i.trazo + '|' + i.lado;
      if (!vistos.has(k)) vistos.set(k, i);
    }

    /* Dos familias conviven a propósito y las dos son legítimas:
       **de trazo** (`fill:none` + `stroke:currentColor`, el juego de la
       interfaz) y **rellenas** (la marca, un triángulo de reproducir). Lo
       que se exige a todas por igual es lo que se puede exigir a todas: que
       el botón diga qué hace, que se pinten a un tamaño de icono y —si son
       de trazo— que el trazo sea el del juego. El `viewBox` y el `fill` de
       una ilustración pequeña no se juzgan aquí: se cuentan. */
    for (const ic of vistos.values()) {
      iconos++;
      const deTrazo = ic.stroke && ic.stroke !== 'none';
      /* El estilo computado llega como «1.8px» y el atributo como «1.8»: se
         comparan como números. */
      const trazo = String(ic.trazo || '').replace('px', '').trim();
      ic.trazo = trazo;
      if (deTrazo && JUEGO.trazo.indexOf(ic.trazo) < 0 && EN_OBRAS[nombre]) {
        notas.push({ pagina: nombre, quien: ic.quien, prueba: 'trazo', detalle: `«${ic.trazo}» · ${EN_OBRAS[nombre]}` });
      } else if (deTrazo && JUEGO.trazo.indexOf(ic.trazo) < 0) {
        fallos.push({ pagina: nombre, quien: ic.quien, prueba: 'trazo', detalle: `stroke-width «${ic.trazo}» fuera de ${JUEGO.trazo.join('/')}` });
      }
      if (deTrazo && ic.viewBox !== JUEGO.viewBox) {
        notas.push({ pagina: nombre, quien: ic.quien, prueba: 'viewBox', detalle: `«${ic.viewBox || 'sin viewBox'}» en vez de «${JUEGO.viewBox}»` });
      }
      if (!deTrazo && ic.fill !== 'none') {
        notas.push({ pagina: nombre, quien: ic.quien, prueba: 'relleno', detalle: `icono relleno («${ic.fill}»)` });
      }
      if (ic.lado < JUEGO.minimo || ic.lado > JUEGO.maximo) {
        fallos.push({ pagina: nombre, quien: ic.quien, prueba: 'tamaño', detalle: `${ic.lado} px, fuera de ${JUEGO.minimo}–${JUEGO.maximo}` });
      }
      if (!ic.nombre) {
        fallos.push({ pagina: nombre, quien: ic.quien, prueba: 'nombre', detalle: 'el botón no dice qué hace' });
      }
    }

    await ctx.close();
  }

  await browser.close();

  const porPrueba = {};
  for (const f of fallos) porPrueba[f.prueba] = (porPrueba[f.prueba] || 0) + 1;

  if (json) {
    console.log(JSON.stringify({ iconos, fallos, notas }, null, 2));
  } else {
    console.log(`\nIconos: ${iconos} distintos en ${paginas.length} página(s) · ${fallos.length} problema(s) · ${notas.length} nota(s)`);
    if (fallos.length) console.log('  ' + Object.entries(porPrueba).map(([k, n]) => k + ' ' + n).join(' · '));
    const vistos = new Set();
    for (const f of fallos) {
      const k = f.pagina + '|' + f.quien + '|' + f.prueba;
      if (vistos.has(k)) continue;
      vistos.add(k);
      console.log(`  ${f.prueba.padEnd(9)} ${f.pagina.padEnd(16)} ${f.quien.padEnd(26)} ${f.detalle}`);
    }
    const porPagina = {};
    for (const n of notas) porPagina[n.pagina] = (porPagina[n.pagina] || 0) + 1;
    for (const [p, n] of Object.entries(porPagina)) console.log(`  nota · ${p}: ${n} icono(s) fuera del juego de 24×24 (se cuentan, no se suspenden)`);
  }
  process.exitCode = fallos.length ? 1 : 0;
})().catch(e => {
  console.error('t-icons:', e && e.message);
  process.exitCode = 1;
});
