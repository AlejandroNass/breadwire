'use strict';
/* ============================================================
   Auditoría en navegador, página por página.
   ------------------------------------------------------------
   Las sondas prueban funciones concretas. Esto prueba la BANDEJA: que
   cada una de las páginas del programa carga sin un solo error de
   consola, sin una sola petición que devuelva 404, y que pinta lo suyo
   (no se queda en blanco).

   Arranca su propio servidor en el 3210 y lo apaga al terminar.
   ============================================================ */
const { spawn } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');
const pw = require('./_pw.cjs');

const RAIZ = path.resolve(__dirname, '..');
const PUERTO = 3210;

/* Cada página, con la marca que demuestra que pintó lo suyo. */
const PAGINAS = [
  ['home.html',        'la portada con el menú de los tres entornos', '#hero, .lnd-mark, .mark'],
  ['index.html',       'el traductor · esquemático',                  'svg, canvas, #palette, #stage'],
  ['protoboard.html',  'el traductor · montaje 2D',                   'svg, canvas, #board'],
  ['protoboard3d.html','el traductor · montaje 3D',                   'canvas'],
  ['simulador.html',   'el simulador analógico',                      'svg, canvas'],
  ['digital.html',     'el entorno digital',                          'svg, canvas, #palette'],
  ['circuitos.html',   'el análisis de circuitos',                    'svg, canvas, #palette'],
  ['projects.html',    'Mis proyectos',                               'body'],
  ['login.html',       'la entrada',                                  'body'],
  ['privacidad.html',  'privacidad',                                  'body'],
  ['condiciones.html', 'condiciones',                                 'body'],
  ['clase.html',       'el paquete de clase',                         'body'],
  ['start.html',       'el arranque',                                 'body'],
];

function esperar(url, intentos = 60) {
  return new Promise((res, rej) => {
    const tick = n => {
      http.get(url, r => { r.resume(); res(); })
        .on('error', () => (n <= 0 ? rej(new Error('el servidor no arranca')) : setTimeout(() => tick(n - 1), 200)));
    };
    tick(intentos);
  });
}

(async () => {
  const srv = spawn(process.execPath, [path.join(RAIZ, 'tools', 'serve.js'), String(PUERTO)], {
    cwd: RAIZ, stdio: 'ignore'
  });
  const cerrar = () => { try { srv.kill(); } catch (_) {} };
  process.on('exit', cerrar);

  await esperar(`http://127.0.0.1:${PUERTO}/home.html`);

  const nav = await pw.chromium.launch({ channel: 'chrome' });
  const fallos = [];
  const resumen = [];

  for (const [pagina, nombre, selector] of PAGINAS) {
    const ctx = await nav.newContext();
    const page = await ctx.newPage();
    const errores = [];
    const malas = [];

    page.on('console', m => { if (m.type() === 'error') errores.push('consola: ' + m.text()); });
    page.on('pageerror', e => errores.push('excepción: ' + (e && e.message ? e.message : e)));
    page.on('requestfailed', r => {
      const u = r.url();
      if (!/favicon/.test(u)) errores.push('petición fallida: ' + u.replace(`http://127.0.0.1:${PUERTO}`, ''));
    });
    page.on('response', r => {
      if (r.status() >= 400) malas.push(r.status() + ' ' + r.url().replace(`http://127.0.0.1:${PUERTO}`, ''));
    });

    let pintado = false;
    try {
      await page.goto(`http://127.0.0.1:${PUERTO}/${pagina}`, { waitUntil: 'load', timeout: 45000 });
      await page.waitForTimeout(1200);
      pintado = await page.evaluate(sel => !!document.querySelector(sel), selector);
      const nodos = await page.evaluate(() => document.querySelectorAll('*').length);
      resumen.push(`${pagina.padEnd(20)} ${nombre.padEnd(34)} ${nodos} nodos`);
      if (nodos < 20) fallos.push(`${pagina}: la página quedó casi vacía (${nodos} nodos)`);
    } catch (e) {
      fallos.push(`${pagina}: no carga — ${e.message.split('\n')[0]}`);
    }

    if (!pintado) fallos.push(`${pagina}: no aparece lo suyo (buscaba «${selector}»)`);
    for (const m of malas) fallos.push(`${pagina}: ${m}`);
    for (const e of errores) fallos.push(`${pagina}: ${e}`);

    await ctx.close();
  }

  await nav.close();
  cerrar();

  for (const r of resumen) console.log('  ' + r);
  console.log('');
  if (fallos.length) {
    console.log('--- FALLOS (' + fallos.length + ') ---');
    for (const f of fallos) console.log('  ✗ ' + f);
    process.exit(1);
  }
  console.log('PÁGINAS: ' + PAGINAS.length + '/' + PAGINAS.length + ' en verde · 0 errores de consola · 0 peticiones 404');
})().catch(e => { console.error('la auditoría se rompió:', e); process.exit(2); });
