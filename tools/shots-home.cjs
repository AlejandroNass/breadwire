/* Capturas de la portada (plan 09 · IF-01).

   Saca una imagen real de cada entorno, con un ejemplo montado, y la
   guarda en `img/home/` como JPEG ligero: es lo que enseñan las tres
   tarjetas de `home.html`. Volver a correrla cuando cambie el aspecto
   de un entorno, para que la portada no enseñe una versión vieja.

     node tools/serve.js &
     BW_URL=http://127.0.0.1:3000 node tools/shots-home.cjs

   Usa `BW_URL` como host. */
const fs = require('fs');
const path = require('path');
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const OUT = path.join(__dirname, '..', 'img', 'home');

const SHOTS = [
  {
    file: 'traductor.jpg',
    clip: { x: 230, y: 190, width: 720, height: 405 },
    /* El LED de ejemplo, cargado por el mismo enlace que usa la portada. */
    go: async p => {
      await p.goto(BASE + '/index.html?ejemplo=led&ir=3d', { waitUntil: 'load' });
      await p.waitForURL(/protoboard3d\.html/, { timeout: 15000 });
      await p.waitForTimeout(6500);
    }
  },
  {
    file: 'digital.jpg',
    clip: { x: 222, y: 242, width: 696, height: 392 },
    go: async p => {
      await p.goto(BASE + '/digital.html', { waitUntil: 'load' });
      await p.waitForTimeout(1500);
      await p.click('#tab3d');
      await p.waitForTimeout(4500);
    }
  },
  {
    file: 'simulador.jpg',
    clip: { x: 219, y: 141, width: 688, height: 387 },
    go: async p => {
      await p.goto(BASE + '/simulador.html', { waitUntil: 'load' });
      await p.waitForTimeout(1500);
    }
  }
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
    } catch (_) { /* sin almacén: se captura igual */ }
  });
  let bad = 0;
  for (const s of SHOTS) {
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    try {
      await s.go(p);
      const file = path.join(OUT, s.file);
      await p.screenshot({ path: file, type: 'jpeg', quality: 74, clip: s.clip });
      const kb = Math.round(fs.statSync(file).size / 1024);
      console.log(`ok  - ${s.file}  ${kb} KB${errs.length ? '  (errores: ' + errs.length + ')' : ''}`);
      if (errs.length) bad++;
    } catch (e) {
      bad++;
      console.log(`FALLO - ${s.file}  ${e.message}`);
    }
    await p.close();
  }
  await browser.close();
  if (bad) process.exitCode = 1;
})();
