'use strict';

/* Auditoría de la fase 1 (V1.24): las 24 capturas, una a una.
 * ------------------------------------------------------------------
 * La ficha pide «captura de las 12 páginas en 3 anchos y 2 temas, revisadas
 * una a una» y dejar 24 capturas con su fila. Los tres anchos ya están
 * medidos por su cuenta —`t-anchos` barre **7 anchos × 11 páginas** y
 * `t-mobile` recorre a 375 con el pulgar—, así que lo que aquí se abre son
 * las **12 páginas × 2 temas** = 24 capturas, a 1280.
 *
 * Lo que esta herramienta puede decir de cada captura, y lo que no:
 *
 *   · **Sí**: que existe, que la página tenía contenido de verdad (texto y
 *     controles), que no se sale a lo ancho, y que el tema cambió el dibujo
 *     (las dos capturas de la misma página no son iguales).
 *   · **No**: si se ve bonita. Eso lo mira una persona, y queda apuntado
 *     como «sin verificar» con ese motivo, no como aprobado.
 *
 * Deja las 24 en `shots/auditoria/` y una tabla lista para el registro.
 * Se corre contra el servidor local (`node tools/serve.js`, puerto 3000).
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('./_pw.cjs');
const { comparePng } = require('./visual-diff.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const OUT = path.join(path.resolve(__dirname, '..'), 'shots', 'auditoria');

/* Las doce páginas que se publican menos `start.html`, que sólo redirige. */
const PAGINAS = ['home.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html', 'login.html', '404.html'];
const TEMAS = [
  { nombre: 'oscuro', base: 'default' },
  { nombre: 'papel', base: 'light' }
];

let ok = 0, ko = 0;
const check = (n, c, i) => {
  if (c) { ok++; console.log('ok  - ' + n); }
  else { ko++; console.log('FALLO - ' + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); }
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const filas = [];
  const vacias = [];
  const anchas = [];
  const iguales = [];
  const huellas = new Map();

  for (const pg of PAGINAS) {
    for (const tema of TEMAS) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
      const p = await ctx.newPage();
      await p.addInitScript(t => {
        try {
          localStorage.setItem('wireboard.lang.v1', 'es');
          localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
          localStorage.setItem('wireboard.theme.v1', JSON.stringify({ base: t }));
        } catch (_) { /* nada */ }
      }, tema.base);
      await p.goto(BASE + '/' + pg, { waitUntil: 'load', timeout: 30000 });
      await p.waitForTimeout(700);

      const m = await p.evaluate(() => {
        const de = document.documentElement;
        const visible = e => {
          const s = getComputedStyle(e);
          return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) !== 0;
        };
        const controles = [...document.querySelectorAll('button,a[href],input,select,textarea,[role="button"]')]
          .filter(visible).length;
        return {
          letras: (document.body.innerText || '').replace(/\s+/g, ' ').trim().length,
          controles,
          desborde: de.scrollWidth - window.innerWidth,
          fondo: getComputedStyle(document.body).backgroundColor,
          temaAplicado: document.documentElement.getAttribute('data-theme')
        };
      });

      const rel = 'auditoria/' + pg.replace('.html', '') + '-' + tema.nombre + '.png';
      const abs = path.join(OUT, pg.replace('.html', '') + '-' + tema.nombre + '.png');
      await p.screenshot({ path: abs, fullPage: true });
      await ctx.close();

      const huella = crypto.createHash('sha1').update(fs.readFileSync(abs)).digest('hex').slice(0, 12);
      huellas.set(pg + '/' + tema.nombre, { abs, huella });
      filas.push([rel, pg, tema.nombre, m.letras, m.controles, m.temaAplicado, huella]);

      if (!m.letras || !m.controles || m.temaAplicado !== tema.base) {
        vacias.push([pg, tema.nombre, { letras: m.letras, controles: m.controles, temaAplicado: m.temaAplicado, esperado: tema.base }]);
      }
      if (m.desborde > 1) anchas.push([pg, tema.nombre, m.desborde]);
      console.log('  ' + rel.padEnd(42) + ' ' + String(m.letras).padStart(5) + ' letras · ' +
        String(m.controles).padStart(3) + ' controles · tema ' + m.temaAplicado + ' · fondo ' + m.fondo);
    }
    /* Las dos capturas de la misma página tienen que ser distintas: si el
       tema no cambia nada, la captura del tema no está midiendo el tema. */
    const a = huellas.get(pg + '/oscuro').abs, b = huellas.get(pg + '/papel').abs;
    const d = comparePng(fs.readFileSync(a), fs.readFileSync(b), { tolerance: 0, channel: 0 });
    if (d.ok) iguales.push([pg, 'los dos temas dibujan lo mismo']);
    else console.log('      ' + pg.replace('.html', '') + ': los dos temas se distinguen (' +
      (100 * d.ratio).toFixed(1) + ' % de píxeles)');
  }

  console.log('');
  check('las 24 capturas traen contenido y su tema aplicado', vacias.length === 0, vacias);
  check('ninguna de las 24 se sale a lo ancho', anchas.length === 0, anchas);
  check('los dos temas se dibujan distintos en las doce', iguales.length === 0, iguales);

  console.log('\n| Captura | Página | Tema | Letras | Controles | data-theme |');
  console.log('| --- | --- | --- | --- | --- | --- |');
  for (const [rel, pg, tema, letras, controles, aplicado] of filas) {
    console.log('| `' + rel + '` | `' + pg + '` | ' + tema + ' | ' + letras + ' | ' + controles + ' | `' + aplicado + '` |');
  }

  console.log('\n' + ok + ' ok, ' + ko + ' fallos');
  await browser.close();
  if (ko) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
