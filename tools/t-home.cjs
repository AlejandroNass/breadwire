/* Sonda de la portada (plan 09 · IF-01).

   Lo que tiene que cumplir `home.html`, medido en Chrome de verdad:
     · el nombre, el titular y los dos botones se VEN (opacidad y tamaño),
       también con la animación sin arrancar;
     · la escena recorre sus pasos y vuelve a empezar, y la tira de
       pasos sigue a la escena;
     · con movimiento reducido no se anima nada y se ve el final;
     · «Probar con un ejemplo» lleva a un circuito montado en el 3D;
     · las cuatro tarjetas de entorno llevan su captura y su enlace;
     · «Ver las plantillas» abre el selector;
     · sin desbordamiento lateral en un móvil y sin errores de consola.

   Uso: BW_URL=http://127.0.0.1:3000 node tools/t-home.cjs  (el host) */
const fs = require('fs');
const path = require('path');
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const SHOTS = path.join(__dirname, '..', 'shots');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

const seed = () => {
  try {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
  } catch (_) { /* nada */ }
};

/* ¿Se ve? Opacidad efectiva (con los padres), tamaño y dentro de la ventana. */
const visible = sel => {
  const el = document.querySelector(sel);
  if (!el) return { ok: false, why: 'no está' };
  const r = el.getBoundingClientRect();
  let op = 1;
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) op *= Number(getComputedStyle(n).opacity);
  return { ok: op > 0.9 && r.width > 10 && r.height > 10 && r.bottom > 0 && r.top < innerHeight, op: +op.toFixed(2), w: Math.round(r.width), h: Math.round(r.height) };
};

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });

  /* ---------- 1 · escritorio, con movimiento ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    await ctx.addInitScript(seed);
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(BASE + '/home.html', { waitUntil: 'load' });
    await page.waitForTimeout(300);

    for (const [sel, name] of [['.lnd-name', 'el nombre'], ['.lnd-lead', 'el titular'], ['#btnPlay', 'el botón Empezar'], ['#lndTry', '«Probar con un ejemplo»']]) {
      const v = await page.evaluate(visible, sel);
      check(name + ' se ve nada más cargar', v.ok, v);
    }
    /* El nombre tiene que tener color de verdad. Con `background-clip:text`
       el texto es transparente y lo pinta el degradado; los temas Arcilla y
       Marfil lo pintan sólido con `-webkit-text-fill-color`. Una de las dos
       cosas tiene que estar, en todos los temas. */
    const temas = ['default', 'ivory', 'dark', 'light', 'toast', 'midnight', 'neon', 'sepia'];
    const sinColor = [];
    for (const tema of temas) {
      const r = await page.evaluate(tm => {
        document.documentElement.setAttribute('data-theme', tm);
        const cs = getComputedStyle(document.querySelector('.lnd-name'));
        const fill = cs.webkitTextFillColor || cs.color;
        const transparente = /rgba\([^)]*,\s*0\)|transparent/.test(fill);
        return { tm, fill, grad: /linear-gradient/.test(cs.backgroundImage), ok: !transparente || /linear-gradient/.test(cs.backgroundImage) };
      }, tema);
      if (!r.ok) sinColor.push(r);
    }
    check('el nombre tiene color en los ocho temas', sinColor.length === 0, sinColor);
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'default'));

    /* La escena: desde el 26 oct la portada rota entre cuatro escenas
       (una por entorno) y la que se va se queda terminada, así que ya no
       se mira `#lndStage` sino el paso de la escena ACTIVA, que el
       contenedor lleva en `data-step` (0…5 en cada entorno). Un
       observador dentro de la página apunta cada cambio: el paso 0 dura
       0,4 s y un muestreo cada 250 ms podía saltárselo. */
    await page.evaluate(() => {
      const w = document.getElementById('lndStageWrap');
      window.__steps = new Set([w.dataset.step]);
      window.__pills = new Set();
      const note = () => {
        window.__steps.add(w.dataset.step);
        const now = document.querySelector('.lnd-steps-bar li.now');
        if (now) window.__pills.add(now.dataset.s);
      };
      new MutationObserver(note).observe(w, { attributes: true, attributeFilter: ['data-step'] });
      note();
    });
    /* Algo más de un ciclo completo de un entorno (12,5 s): seguro que
       empieza uno nuevo y pasa por el 0. */
    await page.waitForTimeout(14000);
    const seen = new Set((await page.evaluate(() => [...window.__steps])).map(Number));
    const pillNow = new Set(await page.evaluate(() => [...window.__pills]));
    check('la escena recorre todos sus pasos (0…5)', [0, 1, 2, 3, 4, 5].every(n => seen.has(n)), [...seen].sort());
    check('la tira de pasos sigue a la escena', ['1', '3', '4', '5'].every(s => pillNow.has(s)), [...pillNow]);

    /* Al final del paso 5 el LED tiene que estar encendido DE VERDAD (la
       transición ha corrido): se mira la opacidad pintada del halo. */
    await page.waitForFunction(() => document.getElementById('lndStage').classList.contains('on5'), null, { timeout: 12000 });
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOTS, 'home-escena-final.png') });
    const glow = await page.evaluate(() => Number(getComputedStyle(document.querySelector('.ls-led-glow')).opacity));
    check('con la escena terminada el LED brilla', glow > 0.8, glow);
    const pinned = await page.evaluate(() => getComputedStyle(document.querySelector('.ls-draw')).strokeDashoffset);
    check('y el esquema está dibujado entero', parseFloat(pinned) === 0, pinned);

    /* Tarjetas de entorno */
    const envs = await page.evaluate(() => [...document.querySelectorAll('.lnd-env')].map(a => ({
      href: a.getAttribute('href'),
      img: a.querySelector('img') && a.querySelector('img').getAttribute('src'),
      t: (a.querySelector('.lnd-env-t') || {}).textContent
    })));
    check('cuatro tarjetas de entorno', envs.length === 4, envs);
    check('cada una lleva a su entorno', ['index.html', 'digital.html', 'simulador.html', 'circuitos.html'].every(h => envs.some(e => e.href === h)), envs.map(e => e.href));
    await page.evaluate(() => document.querySelector('.lnd-envs').scrollIntoView());
    await page.waitForTimeout(800);
    const imgs = await page.evaluate(() => [...document.querySelectorAll('.lnd-env img')].map(i => ({ src: i.getAttribute('src'), w: i.naturalWidth })));
    check('y su captura carga', imgs.every(i => i.w > 300), imgs);

    /* Plantillas */
    await page.click('#btnTemplatesMain');
    await page.waitForTimeout(700);
    const dlg = await page.evaluate(() => ({ open: !!(document.getElementById('tplDlg') || {}).open, n: document.querySelectorAll('.tpl-card').length }));
    check('«Ver las plantillas» abre el selector con sus tarjetas', dlg.open && dlg.n >= 1, dlg);
    await page.keyboard.press('Escape');

    /* El cajón de siempre sigue abriéndose desde Empezar. */
    await page.evaluate(() => scrollTo(0, 0));
    await page.click('#btnPlay');
    await page.waitForTimeout(500);
    const menu = await page.evaluate(() => document.getElementById('lndMenu').classList.contains('open'));
    check('«Empezar» abre el menú de entornos', menu);

    check('0 errores de consola en la portada', errs.length === 0, errs.slice(0, 3));
    await ctx.close();
  }

  /* ---------- 2 · «Probar con un ejemplo» ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
    await ctx.addInitScript(seed);
    const page = await ctx.newPage();
    await page.goto(BASE + '/home.html', { waitUntil: 'load' });
    await page.evaluate(() => { localStorage.removeItem('wireboard.v1'); localStorage.removeItem('wireboard.netlist.v1'); });
    await page.click('#lndTry');
    await page.waitForURL(/protoboard3d\.html/, { timeout: 15000 }).catch(() => null);
    const res = await page.evaluate(() => ({
      url: location.pathname,
      refs: (JSON.parse(localStorage.getItem('wireboard.netlist.v1') || 'null') || { components: [] }).components.map(c => c.ref)
    }));
    check('«Probar con un ejemplo» acaba en el 3D', /protoboard3d\.html$/.test(res.url), res);
    check('con el LED de ejemplo montado (pila, R y LED)', ['BT1', 'R1', 'D1'].every(r => res.refs.includes(r)), res.refs);
    await ctx.close();
  }

  /* ---------- 3 · movimiento reducido ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
    await ctx.addInitScript(seed);
    const page = await ctx.newPage();
    await page.goto(BASE + '/home.html', { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => ({
      cls: document.getElementById('lndStage').getAttribute('class'),
      anims: document.getAnimations().length
    }));
    check('con movimiento reducido la escena está terminada', /on5/.test(r.cls), r.cls);
    check('y no hay animaciones corriendo', r.anims === 0, r.anims);
    await ctx.close();
  }

  /* ---------- 4 · móvil ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(seed);
    const page = await ctx.newPage();
    await page.goto(BASE + '/home.html', { waitUntil: 'load' });
    await page.waitForTimeout(800);
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth }));
    check('en un móvil no hay desbordamiento lateral', m.sw <= m.w, m);
    for (const sel of ['#btnPlay', '#lndTry']) {
      const v = await page.evaluate(visible, sel);
      check(sel + ' se ve en el móvil', v.ok, v);
    }
    const small = await page.evaluate(() => [...document.querySelectorAll('.lnd-page a, .lnd-page button, .lnd-head button')]
      .filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 40; })
      .map(e => e.id || e.className));
    check('ningún control de la portada mide menos de 40 px de alto', small.length === 0, small);
    await page.screenshot({ path: path.join(SHOTS, 'home-movil.png'), fullPage: true });
    await ctx.close();
  }

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
