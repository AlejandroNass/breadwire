/* Sonda de los estados vacíos (plan 09 · IF-03 y plan 08 · C-02).

   Nadie entra a una pantalla vacía sin saber qué hacer:
     · el esquema vacío enseña «Empieza por aquí» con cuatro salidas, y
       cada botón hace lo que dice;
     · la protoboard vacía (2D y 3D) enseña una tarjeta CENTRADA con un
       ejemplo ya montado a un clic.

   Uso: BW_URL=http://127.0.0.1:3000 node tools/t-empty.cjs  (el host) */
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

/* Navegador limpio: sin esquema guardado y sin tutorial. */
const seed = () => {
  try {
    if (!sessionStorage.getItem('bw-sembrado')) {
      sessionStorage.setItem('bw-sembrado', '1');
      for (const k of Object.keys(localStorage)) if (k.startsWith('wireboard.')) localStorage.removeItem(k);
    }
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
  } catch (_) { /* nada */ }
};

const centered = sel => {
  const el = document.querySelector(sel);
  if (!el) return { ok: false, why: 'no está' };
  const r = el.getBoundingClientRect();
  const parent = el.offsetParent ? el.offsetParent.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const dx = Math.abs(r.left + r.width / 2 - (parent.left + parent.width / 2));
  const dy = Math.abs(r.top + r.height / 2 - (parent.top + parent.height / 2));
  const shown = getComputedStyle(el).display !== 'none' && r.width > 100;
  return { ok: shown && dx < 4 && dy < 4, dx: Math.round(dx), dy: Math.round(dy), w: Math.round(r.width), shown };
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const errs = [];
  const nuevo = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    await ctx.addInitScript(seed);
    const page = await ctx.newPage();
    page.on('pageerror', e => { if (!esRuidoDeNavegacion(e && e.message)) errs.push(String(e)); });
    return { ctx, page };
  };

  /* ---------- 1 · esquema vacío ---------- */
  {
    const { ctx, page } = await nuevo();
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(800);
    const c = await page.evaluate(centered, '#emptyStart');
    check('el esquema vacío enseña «Empieza por aquí», centrado', c.ok, c);
    const n = await page.evaluate(() => document.querySelectorAll('#emptyStart [data-empty]').length);
    check('con sus cuatro salidas', n === 4, n);

    await page.click('#emptyStart [data-empty="led"]');
    await page.waitForTimeout(500);
    const led = await page.evaluate(() => ({
      comps: document.querySelectorAll('#svg .comp:not(.ghost)').length,
      hidden: document.getElementById('emptyStart').hidden
    }));
    check('«Abrir el ejemplo del LED» pone el circuito y quita la tarjeta', led.comps === 3 && led.hidden, led);

    /* Deshacer devuelve el lienzo vacío… y la tarjeta. */
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    const back = await page.evaluate(() => !document.getElementById('emptyStart').hidden);
    check('al deshacer, el lienzo vacío vuelve a tener su tarjeta', back);

    await page.click('#emptyStart [data-empty="draw"]');
    await page.waitForTimeout(300);
    const draw = await page.evaluate(() => ({
      hidden: document.getElementById('emptyStart').hidden,
      focus: document.activeElement && document.activeElement.id
    }));
    check('«Empezar a dibujar» quita la tarjeta y lleva al buscador de piezas', draw.hidden && draw.focus === 'paletteSearch', draw);
    await ctx.close();
  }

  /* Las otras dos salidas de la tarjeta, cada una en su lienzo limpio: el
     divisor tiene que dejar su circuito montado, y el asistente abrirse.
     La auditoría de botones no las alcanza —cuando recarga, el editor ya
     tiene circuito y la tarjeta no está— y son las dos únicas que se
     quedaban sin probar. */
  {
    const { ctx, page } = await nuevo();
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(800);
    await page.click('#emptyStart [data-empty="divisor"]');
    await page.waitForTimeout(600);
    const div = await page.evaluate(() => ({
      comps: document.querySelectorAll('#svg .comp:not(.ghost)').length,
      hidden: document.getElementById('emptyStart').hidden
    }));
    check('«Divisor de tensión» monta el divisor y quita la tarjeta', div.comps >= 3 && div.hidden, div);
    await ctx.close();
  }
  {
    const { ctx, page } = await nuevo();
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(800);
    await page.click('#emptyStart [data-empty="bot"]');
    await page.waitForTimeout(900);
    const bot = await page.evaluate(() => {
      /* El asistente es un panel que se abre: se busca algo visible que
         antes no estuviera (el propio panel o su caja de texto). */
      const vis = el => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.width > 40 && r.height > 40;
      };
      const cand = [...document.querySelectorAll('[class*="assist"], [id*="assist"], [class*="chat"], [id*="chat"], textarea')];
      return { abiertos: cand.filter(vis).length, hidden: document.getElementById('emptyStart').hidden };
    });
    check('«Pedírselo al asistente» abre el asistente', bot.abiertos > 0, bot);
    await ctx.close();
  }

  /* ---------- 2 · protoboard vacía, 2D y 3D ---------- */
  for (const [pagina, destino] of [['protoboard.html', /protoboard\.html$/], ['protoboard3d.html', /protoboard3d\.html$/]]) {
    const { ctx, page } = await nuevo();
    await page.goto(BASE + '/' + pagina, { waitUntil: 'load' });
    await page.waitForTimeout(pagina.includes('3d') ? 2500 : 1200);
    const c = await page.evaluate(centered, '#emptyNotice');
    check(`${pagina} vacía enseña su tarjeta en el centro`, c.ok, c);
    await page.click('#emptyNotice .empty-act-main');
    await page.waitForURL(destino, { timeout: 15000 }).catch(() => null);
    await page.waitForTimeout(pagina.includes('3d') ? 3500 : 2000);
    const r = await page.evaluate(() => ({
      url: location.pathname,
      refs: (JSON.parse(localStorage.getItem('wireboard.netlist.v1') || 'null') || { components: [] }).components.map(x => x.ref),
      notice: getComputedStyle(document.getElementById('emptyNotice')).display
    }));
    check(`«Ver un ejemplo montado» vuelve a ${pagina} con el LED montado`, destino.test(r.url) && r.refs.length === 3 && r.notice === 'none', r);
    await ctx.close();
  }

  check('0 errores de página', errs.length === 0, errs.slice(0, 3));
  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
