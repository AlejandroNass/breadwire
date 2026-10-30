/* Capturas de la portada en cada tema secreto (29 oct).

   La portada y la puerta enseñan capturas reales de la aplicación, y las
   de `img/home/` están sacadas con el tema de siempre (azul marino). En un
   tema secreto —WorkBuddy, DeepSeek, Claude o Japón— eso es una ventana
   azul en una página blanca, menta o tinta: la portada dice una cosa y
   las capturas otra. Esta herramienta vuelve a sacar las mismas 17
   imágenes con cada tema y las deja en `img/home/temas/<tema>/`, con el
   mismo nombre relativo; `js/theme-shots.js` las cambia según el tema.

     node tools/serve.js &
     BW_URL=http://127.0.0.1:3000 node tools/shots-temas.cjs [tema…]

   Sin argumentos saca los cuatro. Volver a correrla cuando cambie el
   aspecto de un entorno (igual que `shots-home.cjs`). */
const fs = require('fs');
const path = require('path');
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const OUT = path.join(__dirname, '..', 'img', 'home', 'temas');
const THEMES = ['workbuddy', 'deepseek', 'ivory', 'japan'];

const wait = ms => p => p.waitForTimeout(ms);
const open = (url, ms) => async p => { await p.goto(BASE + url, { waitUntil: 'load' }); await p.waitForTimeout(ms); };
const toPage = (url, re, ms) => async p => {
  await p.goto(BASE + url, { waitUntil: 'load' });
  await p.waitForURL(re, { timeout: 20000 });
  await p.waitForTimeout(ms);
};
const click = (sel, ms) => async p => { await p.click(sel); await p.waitForTimeout(ms); };
const seq = (...fs) => async p => { for (const f of fs) await f(p); };

/* El tamaño de cada una es el de su original: la portada las recorta con
   `--z`/`--o` contando con esas proporciones. */
const FULL = { w: 1200, h: 720 };
const SHOTS = [
  { file: 'guia/traductor-1.jpg', vp: FULL, go: open('/index.html?ejemplo=led', 2500) },
  { file: 'guia/traductor-2.jpg', vp: FULL, go: toPage('/index.html?ejemplo=led&ir=2d', /protoboard\.html/, 4500) },
  { file: 'guia/traductor-3.jpg', vp: FULL, go: toPage('/index.html?ejemplo=led&ir=3d', /protoboard3d\.html/, 7000) },
  { file: 'guia/digital-1.jpg', vp: FULL, go: open('/digital.html', 2000) },
  { file: 'guia/digital-2.jpg', vp: FULL, go: seq(open('/digital.html', 1500), click('#tabSch', 2000)) },
  { file: 'guia/digital-3.jpg', vp: FULL, go: seq(open('/digital.html', 1500), click('#tab3d', 5000)) },
  { file: 'guia/simulador-1.jpg', vp: FULL, go: open('/simulador.html?ejemplo=led', 2500) },
  { file: 'guia/simulador-2.jpg', vp: FULL, go: seq(open('/simulador.html?ejemplo=led', 2000), click('#tab2d', 2500)) },
  { file: 'guia/simulador-3.jpg', vp: FULL, go: seq(open('/simulador.html?ejemplo=rcCharge', 2000), click('#btnScope', 3500)) },
  { file: 'guia/circuitos-1.jpg', vp: FULL, go: open('/circuitos.html?ejemplo=rlc', 2500) },
  { file: 'guia/circuitos-2.jpg', vp: FULL, go: seq(open('/circuitos.html?ejemplo=rlc', 2000), click('[data-view="fas"]', 2000)) },
  { file: 'guia/circuitos-3.jpg', vp: FULL, go: seq(open('/circuitos.html?ejemplo=rlc', 2000), click('[data-view="calc"]', 2000)) },
  { file: 'digital-3d.jpg', vp: { w: 1500, h: 980 }, go: seq(open('/digital.html', 1500), click('#tab3d', 5500)) },
  /* Las tarjetas pequeñas: el mismo encuadre que `shots-home.cjs`. */
  { file: 'traductor.jpg', vp: { w: 1200, h: 700 }, clip: { x: 230, y: 190, width: 720, height: 405 },
    go: toPage('/index.html?ejemplo=led&ir=3d', /protoboard3d\.html/, 7000) },
  { file: 'digital.jpg', vp: { w: 1200, h: 700 }, clip: { x: 222, y: 242, width: 696, height: 392 },
    go: seq(open('/digital.html', 1500), click('#tab3d', 5000)) },
  { file: 'simulador.jpg', vp: { w: 1200, h: 700 }, clip: { x: 219, y: 141, width: 688, height: 387 },
    go: open('/simulador.html?ejemplo=led', 2500) },
  { file: 'circuitos.jpg', vp: { w: 1200, h: 700 }, clip: { x: 219, y: 141, width: 688, height: 387 },
    go: open('/circuitos.html?ejemplo=rlc', 2500) }
];

(async () => {
  const want = process.argv.slice(2).filter(a => THEMES.includes(a));
  const themes = want.length ? want : THEMES;
  const browser = await chromium.launch({ channel: 'chrome' });
  let bad = 0;
  for (const theme of themes) {
    for (const s of SHOTS) {
      /* Un contexto por captura: cada entorno arranca sin lo que guardó
         el anterior, como lo vería alguien que llega por primera vez. */
      const ctx = await browser.newContext({ viewport: { width: s.vp.w, height: s.vp.h }, deviceScaleFactor: 1 });
      await ctx.addInitScript(th => {
        try {
          localStorage.setItem('wireboard.lang.v1', 'es');
          localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
          localStorage.setItem('wireboard.theme.v1', JSON.stringify({ base: th }));
        } catch (_) { /* sin almacén: se captura igual */ }
      }, theme);
      const p = await ctx.newPage();
      const errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      const file = path.join(OUT, theme, s.file);
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        await s.go(p);
        const got = await p.evaluate(() => document.documentElement.getAttribute('data-theme'));
        if (got !== theme) throw new Error('la página está en «' + got + '», no en «' + theme + '»');
        await p.screenshot({ path: file, type: 'jpeg', quality: 72, ...(s.clip ? { clip: s.clip } : {}) });
        const kb = Math.round(fs.statSync(file).size / 1024);
        console.log(`ok  - ${theme}/${s.file}  ${kb} KB${errs.length ? '  (errores: ' + errs.join(' · ').slice(0, 200) + ')' : ''}`);
        if (errs.length) bad++;
      } catch (e) {
        bad++;
        console.log(`FALLO - ${theme}/${s.file}  ${e.message.split('\n')[0]}`);
      }
      await ctx.close();
    }
  }
  await browser.close();
  if (bad) process.exitCode = 1;
})();
