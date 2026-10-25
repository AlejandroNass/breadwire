/* Sonda del osciloscopio de señales digitales (el `ScopeBox` de CRUMB).

   Monta dos 7400 con un cable entre ellos y, en el 2D:
     1. botón derecho sobre el cable → «Añadir al osciloscopio»;
     2. la ventana aparece con un canal y su leyenda;
     3. «Paso» unas cuantas veces → la onda crece y tiene flancos;
     4. se arrastra por la cabecera, se encoge y se estira;
     5. CSV descarga un fichero;
     6. se cierra.

   Usa `BW_URL` (por defecto el 3000). */
const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

(async () => {
  const E = await at('js/digital/lab/engine.js');
  const T = await at('js/digital/lab/tocircuit.js');

  const lab = E.createLab();
  const a = E.addChip(lab, '7400', 4, true);
  const b = E.addChip(lab, '7400', 24, true);
  /* Un cable de verdad entre los dos: es lo que se pulsa con el botón
     derecho para meterlo en el osciloscopio. */
  E.addWire(lab, { comp: a.id, pin: 3 }, { comp: b.id, pin: 1 });
  const { circuit } = T.labToCircuit(lab);

  const savedLab = {
    v: 1,
    comps: lab.comps.map(c => { const o = {}; for (const k of Object.keys(c)) if (k.charAt(0) !== '_') o[k] = c[k]; return o; }),
    wires: lab.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b }, via: [] })),
    counters: { ...lab.counters }, seq: lab.seq
  };
  const savedCircuit = { v: 1, comps: circuit.comps, wires: circuit.wires, seq: 0 };

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await page.addInitScript(({ lab, circ }) => {
    if (localStorage.getItem('wireboard.digital.lab.v1')) return;
    localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(lab));
    localStorage.setItem('wireboard.digital.circuit.v1', JSON.stringify(circ));
    localStorage.setItem('wireboard.tutorial.v1', '1');
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.sound.v1', '0');
    localStorage.removeItem('wireboard.digital.scope.v1');
  }, { lab: savedLab, circ: savedCircuit });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.click('#tab2d');
  await page.waitForTimeout(800);

  /* 1 · botón derecho sobre el cable. El punto se saca del MEDIO DEL
     TRAZO (`getPointAtLength`), no del centro de su caja: el cable es un
     arco y el centro de la caja cae en el hueco de debajo, donde no hay
     nada que pulsar. */
  const wireAt = await page.evaluate(() => {
    const el = document.querySelector('#svgBoard2d .d2-wirehit[data-wire]');
    if (!el) return null;
    const p = el.getPointAtLength(el.getTotalLength() / 2);
    const m = el.getScreenCTM();
    if (!m) return null;
    const q = new DOMPoint(p.x, p.y).matrixTransform(m);
    return { x: q.x, y: q.y };
  });
  check('el 2D dibuja el cable que se va a mirar', !!wireAt, wireAt);
  if (!wireAt) {
    await browser.close();
    console.log(`\nResultado: ${ok} ok, ${bad} fallidos`);
    process.exitCode = 1;
    return;
  }
  await page.mouse.click(wireAt.x, wireAt.y, { button: 'right' });
  await page.waitForTimeout(300);
  const menu = await page.evaluate(() =>
    [...document.querySelectorAll('.ctx-item')].map(b => b.textContent.trim()));
  check('el menú del cable ofrece añadirlo al osciloscopio',
    menu.some(x => /osciloscopio/i.test(x)), menu);

  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.ctx-item')]
      .find(x => /osciloscopio/i.test(x.textContent));
    if (b) b.click();
  });
  await page.waitForTimeout(400);

  /* 2 · la ventana, con su canal. */
  const win = await page.evaluate(() => {
    const w = document.querySelector('.dg-scope-win');
    if (!w) return null;
    return {
      visible: !w.hidden,
      lanes: w.querySelectorAll('.dg-sc-lane').length,
      title: (w.querySelector('.dg-sc-title') || {}).textContent || '',
      badge: (w.querySelector('.dg-sc-badge') || {}).textContent || '',
      chans: window.__bwscope ? window.__bwscope.channels().map(c => c.net) : null
    };
  });
  check('la ventana del osciloscopio se abre', !!win && win.visible, win);
  check('con un carril por canal', !!win && win.lanes === 1, win);
  check('el canal es la RED del cable, no el cable', !!win && win.chans && win.chans.length === 1, win);
  check('y dice que trabaja en 1 y 0, sin tensiones',
    !!win && /1/.test(win.badge) && /0/.test(win.badge), win);

  /* 3 · la onda crece al dar pasos. */
  for (let i = 0; i < 6; i++) {
    await page.click('#btnStep');
    await page.waitForTimeout(120);
  }
  const traza = await page.evaluate(() => {
    const c = window.__bwscope.channels()[0];
    const p = document.querySelector('.dg-scope-win .dg-sc-trace');
    return {
      muestras: c ? c.series.length : 0,
      solo01: c ? c.series.every(v => v === 0 || v === 1) : false,
      d: p ? p.getAttribute('d') : '',
      stats: (document.querySelector('.dg-sc-stats') || {}).textContent || ''
    };
  });
  check('cada Paso guarda una muestra', traza.muestras >= 6, traza);
  check('y sólo hay 1 y 0, ni un decimal', traza.solo01, traza);
  check('la onda se dibuja escalonada', /L/.test(traza.d), traza.d);
  check('la leyenda da las medidas del canal', /flanco/i.test(traza.stats), traza.stats);

  /* 4 · arrastrar, encoger, estirar. */
  const before = await page.evaluate(() => {
    const r = document.querySelector('.dg-scope-win').getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
  });
  const head = await page.evaluate(() => {
    const r = document.querySelector('.dg-scope-win .dg-sc-title').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.move(head.x, head.y);
  await page.mouse.down();
  await page.mouse.move(head.x - 120, head.y - 80, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  const moved = await page.evaluate(() => {
    const r = document.querySelector('.dg-scope-win').getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y) };
  });
  check('la ventana se arrastra por la cabecera',
    Math.abs(moved.x - before.x) > 60 && Math.abs(moved.y - before.y) > 30, { before, moved });

  await page.click('.dg-scope-win [data-sc="fold"]');
  await page.waitForTimeout(250);
  const folded = await page.evaluate(() => {
    const w = document.querySelector('.dg-scope-win');
    const body = w.querySelector('.dg-sc-body');
    return { clase: w.classList.contains('folded'), altoBody: body.getBoundingClientRect().height };
  });
  check('«Encoger» esconde el cuerpo', folded.clase && folded.altoBody === 0, folded);
  await page.click('.dg-scope-win [data-sc="fold"]');
  await page.waitForTimeout(250);

  const grip = await page.evaluate(() => {
    const r = document.querySelector('.dg-scope-win .dg-sc-grip').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  const w0 = await page.evaluate(() => Math.round(document.querySelector('.dg-scope-win').getBoundingClientRect().width));
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x + 90, grip.y + 40, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  const w1 = await page.evaluate(() => Math.round(document.querySelector('.dg-scope-win').getBoundingClientRect().width));
  check('la esquina estira la ventana', w1 > w0 + 40, { w0, w1 });

  /* 5 · CSV. */
  const descarga = page.waitForEvent('download', { timeout: 6000 }).catch(() => null);
  await page.click('.dg-scope-win [data-sc="csv"]');
  const dl = await descarga;
  check('CSV descarga un fichero', !!dl && /\.csv$/i.test(dl.suggestedFilename()),
    dl ? dl.suggestedFilename() : null);

  /* 6 · cerrar. */
  await page.click('.dg-scope-win [data-sc="close"]');
  await page.waitForTimeout(250);
  const cerrada = await page.evaluate(() => {
    const w = document.querySelector('.dg-scope-win');
    return w ? w.hidden : null;
  });
  check('la cruz cierra la ventana', cerrada === true, cerrada);

  check('0 errores de consola', errs.length === 0, errs.slice(0, 3));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
