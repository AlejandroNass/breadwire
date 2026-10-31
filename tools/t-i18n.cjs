#!/usr/bin/env node
/* ============================================================
   t-i18n · el texto, en los tres idiomas, sin cortarse
   ------------------------------------------------------------
   Traducir cambia la longitud: «Guardar» son siete letras y «Save» cuatro;
   «Configuración» son trece y «設定» dos. Un botón que cabe en español se
   queda corto en inglés o se desborda en japonés, y el texto se corta sin
   que nadie lo note hasta que lo ve.

   Este auditor abre las once páginas **en cada idioma** y busca lo que no
   cabe en su caja:

   - `scrollWidth > clientWidth`: el texto es más ancho que la caja y se
     está cortando (pasa con `overflow:hidden`, `text-overflow` y en las
     cajas de ancho fijo).
   - `scrollHeight > clientHeight`: más alto que la caja, con `overflow`
     que recorta.

   Se mira sólo lo que se pinta y tiene caja propia: un `<span>` en línea
   dentro de un párrafo no recorta nada —el navegador lo parte en dos
   líneas— y contarlo daría cien falsos positivos.

   Y se comprueba lo que de verdad importa: que el idioma **cambie**. Si
   una página sale idéntica en los tres, la prueba no está midiendo nada.

   Uso:
     node tools/t-i18n.cjs                 los tres idiomas
     node tools/t-i18n.cjs --lang=ja
     node tools/t-i18n.cjs --page=digital.html
     node tools/t-i18n.cjs --json
   ============================================================ */
'use strict';

const pw = require('./_pw.cjs');

const BASE = process.env.BW_BASE || 'http://localhost:3000';

const PAGINAS = ['home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html'];

const IDIOMAS = ['es', 'en', 'ja'];

const ANCHOS = [{ n: '1280', w: 1280, h: 800 }, { n: '375', w: 375, h: 812 }];

/* ---------- lo que corre en la página ---------- */

/* Se corta cuando el contenido no cabe y el desbordamiento se recorta. Un
   elemento en línea no recorta: el navegador lo parte. Se exige caja. */
function buscarCortes() {
  const out = [];
  const visible = el => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const quien = el => {
    const id = el.id ? '#' + el.id : '';
    const cl = el.className && typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/)[0] : '';
    return el.tagName.toLowerCase() + id + cl;
  };
  const propio = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1);

  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg')) continue;                 // el dibujo no es texto de interfaz
    if (!propio(el) || !visible(el)) continue;
    const s = getComputedStyle(el);
    if (s.display === 'inline') continue;            // se parte en líneas, no recorta
    if (!(el.clientWidth > 0)) continue;
    const ancho = el.scrollWidth > el.clientWidth + 1;
    const alto = el.scrollHeight > el.clientHeight + 1 &&
      s.overflowY !== 'visible' && s.overflowY !== 'auto' && s.overflowY !== 'scroll';
    if (!ancho && !alto) continue;
    out.push({
      quien: quien(el),
      texto: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
      caja: Math.round(el.clientWidth) + '×' + Math.round(el.clientHeight),
      necesita: Math.round(el.scrollWidth) + '×' + Math.round(el.scrollHeight),
      eje: ancho ? (alto ? 'ancho y alto' : 'ancho') : 'alto',
      recorte: s.overflowX + '/' + s.overflowY,
      ellipsis: s.textOverflow
    });
  }
  return out;
}

/* Una huella del texto visible: sirve para comprobar que el idioma cambió
   de verdad y no estamos midiendo tres veces la misma página. */
function huella() {
  const t = (document.body.innerText || '').replace(/\s+/g, ' ').trim();
  let x = 2166136261;
  for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); }
  return { hash: (x >>> 0).toString(16), largo: t.length };
}

/* ---------- el banco ---------- */

(async () => {
  const argv = process.argv.slice(2);
  const json = argv.includes('--json');
  const soloPagina = (argv.find(a => a.startsWith('--page=')) || '').split('=')[1] || null;
  const soloIdioma = (argv.find(a => a.startsWith('--lang=')) || '').split('=')[1] || null;

  const paginas = soloPagina ? [soloPagina] : PAGINAS;
  const idiomas = soloIdioma ? [soloIdioma] : IDIOMAS;

  const browser = await pw.chromium.launch({ channel: 'chrome' });
  const fallos = [];
  const bien = [];
  const notas = [];

  for (const nombre of paginas) {
    for (const ancho of ANCHOS) {
      const huellas = {};
      for (const idioma of idiomas) {
        const ctx = await browser.newContext({ viewport: { width: ancho.w, height: ancho.h } });
        await ctx.addInitScript(l => {
          try { localStorage.setItem('wireboard.lang.v1', l); } catch (_) { /* nada */ }
        }, idioma);
        const page = await ctx.newPage();
        const errores = [];
        page.on('pageerror', e => errores.push(String(e.message).slice(0, 80)));

        await page.goto(BASE + '/' + nombre, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
        await page.evaluate(() => { try { localStorage.clear(); } catch (_) { /* nada */ } }).catch(() => {});
        await page.goto(BASE + '/' + nombre, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
        await page.waitForTimeout(nombre === 'digital.html' ? 1100 : 800);

        const lang = await page.evaluate(() => document.documentElement.lang);
        if (lang !== idioma) {
          fallos.push({ pagina: nombre, ancho: ancho.n, idioma, prueba: 'el idioma se aplica', detalle: `html lang="${lang}"` });
        }

        huellas[idioma] = await page.evaluate(huella);
        const cortes = await page.evaluate(buscarCortes);

        for (const c of cortes) {
          fallos.push({
            pagina: nombre, ancho: ancho.n, idioma, prueba: 'no se corta',
            detalle: `${c.quien} · «${c.texto}» · caja ${c.caja} / necesita ${c.necesita} (${c.eje}, ${c.recorte}${c.ellipsis !== 'clip' ? ', ' + c.ellipsis : ''})`
          });
        }
        if (!cortes.length) bien.push({ pagina: nombre, ancho: ancho.n, idioma, prueba: 'no se corta' });

        if (errores.length) {
          fallos.push({ pagina: nombre, ancho: ancho.n, idioma, prueba: 'sin errores', detalle: errores.slice(0, 2).join(' | ') });
        }

        /* Captura por idioma: la evidencia de que se miró, y el material
           para comparar a ojo cuando algo se corte. */
        await page.screenshot({ path: `shots/i18n-${nombre.replace('.html', '')}-${idioma}-${ancho.n}.png` }).catch(() => {});
        await ctx.close();
      }

      /* Los tres idiomas tienen que dar textos distintos: si dos huellas
         coinciden, esa página no está traduciendo. */
      if (idiomas.length > 1) {
        const vistas = new Map();
        for (const [l, h] of Object.entries(huellas)) {
          if (vistas.has(h.hash)) {
            fallos.push({
              pagina: nombre, ancho: ancho.n, idioma: l, prueba: 'el idioma cambia el texto',
              detalle: `«${l}» y «${vistas.get(h.hash)}» pintan lo mismo (${h.largo} caracteres)`
            });
          } else {
            vistas.set(h.hash, l);
          }
        }
      }
    }
  }

  await browser.close();

  const cortes = fallos.filter(f => f.prueba === 'no se corta');
  const otros = fallos.filter(f => f.prueba !== 'no se corta');

  if (json) {
    console.log(JSON.stringify({ bien, fallos, notas }, null, 2));
  } else {
    console.log(`\nTextos: ${bien.length} combinación(es) sin cortes · ${cortes.length} corte(s) · ${otros.length} otro(s) fallo(s)`);
    const porIdioma = {};
    for (const c of cortes) porIdioma[c.idioma] = (porIdioma[c.idioma] || 0) + 1;
    if (cortes.length) console.log('  por idioma: ' + Object.entries(porIdioma).map(([l, n]) => l + ' ' + n).join(' · '));
    for (const c of cortes.slice(0, 40)) console.log(`  CORTA   ${c.pagina.padEnd(16)} ${c.ancho} ${c.idioma}  ${c.detalle}`);
    for (const o of otros) console.log(`  FALLO   ${o.pagina.padEnd(16)} ${o.ancho} ${o.idioma}  ${o.prueba}: ${o.detalle}`);
  }
  process.exitCode = fallos.length ? 1 : 0;
})().catch(e => {
  console.error('t-i18n:', e && e.message);
  process.exitCode = 1;
});
