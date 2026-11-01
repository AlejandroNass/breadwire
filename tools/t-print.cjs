'use strict';

/* Imprimir (V1.22). Las 13 páginas, en modo «print», con papel de verdad.
 * ------------------------------------------------------------------
 * Chrome **no imprime los fondos** salvo que se le pida. La app es un tema
 * oscuro: `--text` es casi blanco (`#eef3ff`) sobre un sustrato casi negro.
 * Sin fondo, eso es **texto blanco sobre papel blanco**: la página sale en
 * blanco y el que la imprime cree que su impresora está rota.
 *
 * Qué se mide, en cada una de las 13 páginas y con `media: 'print'` puesto:
 *
 *  1. **El papel es claro**: el fondo que se va a imprimir (el de `html` o,
 *     si es transparente, el de `body`) es claro. No basta con que la app
 *     «se vea bien»: lo que se mide es lo que sale por la impresora.
 *  2. **Se lee**: el color del texto contra ese papel llega a AA (4,5:1).
 *     Ésta es la que caza el texto blanco sobre blanco.
 *  3. **La cabecera no se rompe**: nada `fixed` ni `sticky` se imprime
 *     encima del contenido —el engranaje, la barra de estado, las tarjetas
 *     flotantes y los lienzos de fondo son de pantalla, no de papel—.
 *  4. **No se sale a lo ancho**: sin desplazamiento horizontal en papel.
 *  5. **Sale un PDF**: se genera el PDF de cada página (A4) y se comprueba
 *     que es un PDF con al menos una página, no un archivo vacío.
 *
 * Se corre contra el servidor local (`node tools/serve.js`, puerto 3000). */
const fs = require('node:fs');
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const SHOT = process.env.BW_SHOT || 'shots';
const PAGINAS = ['home.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html', 'start.html', 'login.html', '404.html'];

let ok = 0, ko = 0;
const check = (name, cond, extra = '') => {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { ko++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
};

/* La luminancia relativa (WCAG) de un color `rgb(...)`/`rgba(...)`. */
const LUM = c => {
  const m = String(c).match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/i);
  if (!m) return null;
  if (m[4] !== undefined && Number(m[4]) === 0) return null;   // transparente
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(+m[1]) + 0.7152 * lin(+m[2]) + 0.0722 * lin(+m[3]);
};
const CONTRASTE = (a, b) => {
  const [x, y] = [a, b].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

(async () => {
  fs.mkdirSync(SHOT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();

  const oscuras = [];      // papel oscuro
  const ilegibles = [];    // texto sin contraste contra el papel
  const flotantes = [];    // fixed/sticky que se imprimirían encima
  const anchas = [];       // desborde horizontal
  const sinPdf = [];

  for (const pg of PAGINAS) {
    await page.goto(BASE + '/' + pg, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(400);
    await page.emulateMedia({ media: 'print' });
    await page.waitForTimeout(150);

    const r = await page.evaluate(() => {
      const html = getComputedStyle(document.documentElement);
      const body = getComputedStyle(document.body);
      /* El papel es el primer fondo opaco: el de `html`, y si no, el de
         `body`. Si los dos son transparentes, el papel es blanco (que es lo
         que pone la impresora). */
      const fondo = (c => {
        const m = String(c).match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/i);
        return m ? c : null;
      });
      const papel = fondo(html.backgroundColor) || fondo(body.backgroundColor) || 'rgb(255, 255, 255)';
      const tinta = body.color;

      /* Lo que se imprimiría **encima** del contenido: lo que no está en el
         flujo. `sticky` no cuenta: sigue en su sitio del flujo (una cabecera
         de tabla pegajosa se imprime donde toca, y eso está bien). */
      const fixed = [...document.querySelectorAll('*')].filter(e => {
        const s = getComputedStyle(e);
        if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
        if (s.position !== 'fixed') return false;
        const b = e.getBoundingClientRect();
        if (b.width < 8 || b.height < 8) return false;
        return (e.innerText || '').trim().length > 0;
      }).map(e => e.tagName.toLowerCase() + '[class="' + String(e.className) + '"]').slice(0, 8);

      const de = document.documentElement;
      return { papel, tinta, fixed, scroll: de.scrollWidth, W: window.innerWidth,
        titulo: document.title, letras: (document.body.innerText || '').trim().length };
    });

    const lPapelOpaco = LUM(r.papel);
    const lTinta = LUM(r.tinta);
    /* Si no se pinta ningún fondo, el papel es el blanco de la impresora. */
    const lPapel = lPapelOpaco === null ? 1 : lPapelOpaco;
    const contraste = (lTinta !== null) ? CONTRASTE(lPapel, lTinta) : null;
    const oscuro = lPapelOpaco !== null && lPapelOpaco < 0.7;
    const mal = contraste === null || contraste < 4.5;
    console.log(pg.padEnd(20) + ' papel ' + r.papel + ' · tinta ' + r.tinta +
      ' · contraste ' + (contraste === null ? '?' : contraste.toFixed(2)) +
      (r.scroll > r.W + 1 ? ' · ancho ' + r.scroll + '>' + r.W : ''));
    if (r.fixed.length) console.log('      flotantes: ' + r.fixed.join(' · '));
    if (oscuro) oscuras.push([pg, r.papel]);
    if (mal) ilegibles.push([pg, { papel: r.papel, tinta: r.tinta, contraste }]);
    if (r.fixed.length) flotantes.push([pg, r.fixed]);
    if (r.scroll > r.W + 1) anchas.push([pg, r.scroll, r.W]);

    /* El PDF, con el aspecto impreso y sin fondos (que es como imprime
       Chrome por defecto). */
    const pdf = SHOT + '/print-' + pg.replace('.html', '') + '.pdf';
    try {
      await page.pdf({ path: pdf, format: 'A4', printBackground: false });
      const b = fs.readFileSync(pdf);
      const esPdf = b.slice(0, 4).toString('ascii') === '%PDF';
      const paginas = (b.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
      if (!esPdf || paginas < 1) sinPdf.push([pg, { esPdf, paginas, bytes: b.length }]);
    } catch (e) { sinPdf.push([pg, String(e).slice(0, 80)]); }

    await page.emulateMedia({ media: 'screen' });
  }

  check('el papel que sale de la impresora es claro en las 13 páginas', oscuras.length === 0, oscuras);
  check('el texto se lee sobre el papel (AA, 4,5:1) en las 13', ilegibles.length === 0, ilegibles);
  check('nada flotante se imprime encima del contenido', flotantes.length === 0, flotantes);
  check('ninguna página se sale a lo ancho en papel', anchas.length === 0, anchas);
  check('las 13 páginas generan un PDF con al menos una página', sinPdf.length === 0, sinPdf);

  await browser.close();
  console.log('');
  console.log('Resultado: ' + ok + ' ok, ' + ko + ' fallos');
  if (ko) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
