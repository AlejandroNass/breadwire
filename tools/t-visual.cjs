'use strict';

/* Sonda visual (plan 05 · U-07).
   Las demás sondas comprueban que un botón existe y responde; ésta mira la
   PINTURA. Ocho pantallas fijas a 1366×768 y 390×844 contra una referencia
   PNG; falla si más del 0,5 % de los píxeles cambia.

   La primera vez no hay referencias: se crean con
     BW_VISUAL_UPDATE=1 node tools/t-visual.cjs
   y después se ejecuta normal. `BW_VISUAL_BREAK=1` invierte los colores a
   propósito para comprobar que la sonda caza un CSS roto.

   Para mirar sólo algunas pantallas —mientras una está en obras y las demás
   no— se filtran por nombre, separadas por comas:
     BW_VISUAL_ONLY=index,simulador node tools/t-visual.cjs
     BW_VISUAL_UPDATE=1 BW_VISUAL_ONLY=index,protoboard node tools/t-visual.cjs
   Las que no se nombran ni se miran ni se tocan. Un nombre que no existe es
   un error, no un «no hay nada que hacer»: si no, una errata daría verde.

   El fondo animado de la portada se oculta y las animaciones/transiciones
   se desactivan: una sonda que falla porque el degradado iba por otro píxel
   no sirve para nada. */

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('./_pw.cjs');
const { comparePng } = require('./visual-diff.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const ROOT = path.resolve(__dirname, '..');
const BASE_DIR = path.join(ROOT, 'tests', 'visual-baseline');
const DIFF_DIR = path.join(ROOT, 'shots', 'diff');
const UPDATE = process.env.BW_VISUAL_UPDATE === '1' || process.argv.includes('--update');
const BREAK = process.env.BW_VISUAL_BREAK === '1';

const VIEWPORTS = [
  { width: 1366, height: 768, mobile: false },
  { width: 390, height: 844, mobile: true }
];

const SCREENS = [
  { name: 'home', path: '/home.html', wait: 900 },
  { name: 'home-menu', path: '/home.html', wait: 700, after: p => p.click('#btnPlay') },
  { name: 'login', path: '/login.html?gate=1', wait: 900 },
  { name: 'index', path: '/index.html', wait: 900 },
  { name: 'protoboard', path: '/protoboard.html', wait: 1200 },
  { name: 'protoboard3d', path: '/protoboard3d.html', wait: 2200 },
  { name: 'digital', path: '/digital.html', wait: 1200 },
  { name: 'digital2d', path: '/digital.html', wait: 1400, after: p => p.click('#tab2d') },
  { name: 'simulador', path: '/simulador.html', wait: 1200 }
];

/* `BW_VISUAL_ONLY=index,simulador` mira sólo esas. Sin la variable, las ocho. */
const ONLY = (process.env.BW_VISUAL_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
const desconocidas = ONLY.filter(n => !SCREENS.some(s => s.name === n));
if (desconocidas.length) {
  console.error('BW_VISUAL_ONLY tiene nombres que no existen: ' + desconocidas.join(', '));
  console.error('Las que hay: ' + SCREENS.map(s => s.name).join(', '));
  process.exit(1);
}
const ELEGIDAS = ONLY.length ? SCREENS.filter(s => ONLY.includes(s.name)) : SCREENS;

const STYLE = `*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}
#lndBg{visibility:hidden!important}` + (BREAK ? '\nhtml{filter:invert(1)!important}' : '');

let ok = 0;
let ko = 0;
let created = 0;

function pass(msg) { ok++; console.log('ok  - ' + msg); }
function fail(msg) { ko++; console.log('FALLO - ' + msg); }

(async () => {
  fs.mkdirSync(BASE_DIR, { recursive: true });
  fs.mkdirSync(DIFF_DIR, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
      isMobile: vp.mobile,
      hasTouch: vp.mobile,
      colorScheme: 'light'
    });
    await context.addInitScript(() => {
      try {
        localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
        localStorage.setItem('wireboard.lang.v1', 'es');
      } catch (_) { /* almacenamiento bloqueado: da igual */ }
    });
    const page = await context.newPage();

    for (const s of ELEGIDAS) {
      const file = path.join(BASE_DIR, s.name + '-' + vp.width + '.png');
      const diffFile = path.join(DIFF_DIR, s.name + '-' + vp.width + '.png');
      try {
        await page.goto(BASE + s.path, { waitUntil: 'load', timeout: 30000 });
        await page.addStyleTag({ content: STYLE });
        await page.evaluate(() => (document.fonts ? document.fonts.ready : null)).catch(() => {});
        if (s.after) { await s.after(page); }
        await page.waitForTimeout(s.wait || 800);
        const shot = await page.screenshot({ fullPage: false, animations: 'disabled' });

        const missing = !fs.existsSync(file);
        if (UPDATE || missing) {
          fs.writeFileSync(file, shot);
          if (missing) created++;
          pass(s.name + ' ' + vp.width + '×' + vp.height + ' · referencia guardada');
          continue;
        }

        const ref = fs.readFileSync(file);
        const r = comparePng(ref, shot);
        const pct = (r.ratio * 100).toFixed(2);
        if (r.ok) pass(s.name + ' ' + vp.width + '×' + vp.height + ' · ' + pct + ' %');
        else {
          if (r.png) fs.writeFileSync(diffFile, r.png);
          fail(s.name + ' ' + vp.width + '×' + vp.height + ' · ' + pct + ' % (' + r.diff + ' px) · ' +
            path.relative(ROOT, diffFile));
        }
      } catch (e) {
        fail(s.name + ' ' + vp.width + '×' + vp.height + ' · ' + (e && e.message));
      }
    }
    await context.close();
  }

  await browser.close();
  if (created && !UPDATE) fail('faltaban referencias: ejecuta BW_VISUAL_UPDATE=1');
  console.log('');
  console.log('Resultado: ' + ok + ' ok, ' + ko + ' fallos' + (created ? ' · ' + created + ' referencias' : ''));
  if (ko) process.exitCode = 1;
})();
