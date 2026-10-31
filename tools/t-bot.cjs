/* Sonda del asistente (plan 04) en Chrome.
   El proveedor de IA no se llama: `/api/bot` se intercepta con
   `page.route` y contesta lo que haría un modelo (primero con un
   error, para ver el bucle de corrección; luego bien). Lo que se
   comprueba es todo lo de breadwire:
     A · sin servidor configurado, el panel lo dice (503)
     B · Ctrl+K abre el panel; sugerencias; aviso de privacidad
     C · pedir un LED: 1.er intento con patas mal → corrige → tarjeta
     D · Aplicar al lienzo: el editor tiene exactamente esas redes
         (lo dice el propio panel) y Ctrl+Z lo deshace
     E · tabla de verdad → tarjeta con la expresión mínima
     F · lo que escribe el modelo se pinta como texto, nunca HTML
     G · en inglés y en japonés, sin español a la vista
   Uso:  BW_URL=http://127.0.0.1:3001 node tools/t-bot.cjs */
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, fallos = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('  ok   ' + nombre + (extra ? '  · ' + extra : '')); }
  else { fallos++; console.log('  FALLA ' + nombre + (extra ? '  · ' + extra : '')); }
}

const LED_BAD = { intent: 'analog', title: 'LED', explanation: 'x', components: [
  { ref: 'BT1', type: 'battery', value: '9V', pins: { '+': 'VCC', '-': 'GND' } },
  { ref: 'R1', type: 'resistor', value: '470', pins: { 1: 'VCC', 2: 'N1' } },
  { ref: 'D1', type: 'led', color: 'red', pins: { '+': 'N1', '-': 'GND' } }] };
const LED_OK = { intent: 'analog', title: 'LED con resistencia <b>negrita</b>', explanation: 'Pila de 9 V, 470 Ω y un LED rojo. <img src=x onerror=alert(1)>', components: [
  { ref: 'BT1', type: 'battery', value: '9V', pins: { '+': 'VCC', '-': 'GND' } },
  { ref: 'R1', type: 'resistor', value: '470', pins: { 1: 'VCC', 2: 'N1' } },
  { ref: 'D1', type: 'led', color: 'red', pins: { A: 'N1', K: 'GND' } }] };
const MAJ = { intent: 'digital_table', title: 'Mayoría de 3', explanation: 'Dos de tres.', table: { inputs: ['A', 'B', 'C'], outputs: ['Y'], rows: [[0], [0], [0], [1], [0], [1], [1], [1]] }, mode: 'sop' };
const EXPLAIN = { intent: 'explain', title: 'Qué hace', explanation: 'Es un LED con su resistencia limitadora.' };

async function page(browser, lang, answers) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(l => {
    localStorage.setItem('wireboard.lang.v1', l);
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true }));
  }, lang);
  const p = await ctx.newPage();
  const errs = [];
  /* Al navegar entre páginas el navegador aborta la transición de vista y
     lanza este pageerror: es del navegador, no de la app (trampa conocida). */
  p.on('pageerror', e => { if (!esRuidoDeNavegacion(e.message)) errs.push(e.message); });
  p.on('dialog', d => d.accept());
  const sent = [];
  if (answers) {
    await p.route('**/api/bot', async r => {
      const body = JSON.parse(r.request().postData() || '{}');
      sent.push(body);
      const a = answers.shift();
      if (a && a.status) return r.fulfill({ status: a.status, contentType: 'application/json', body: JSON.stringify(a.body) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ json: JSON.stringify(a), provider: 'sonda' }) });
    });
  }
  return { ctx, p, errs, sent };
}

async function ask(p, text) {
  await p.fill('.bot-in', text);
  await p.press('.bot-in', 'Enter');
  await p.waitForFunction(() => !document.querySelector('.bot-msg.pending'), null, { timeout: 15000 });
  await p.waitForTimeout(200);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });

  console.log('\nA · sin servidor configurado');
  {
    const { ctx, p, errs } = await page(browser, 'es', [{ status: 503, body: { error: 'not_configured' } }]);
    await p.goto(BASE + '/index.html', { waitUntil: 'networkidle' });
    await p.keyboard.press('Control+k');
    await p.waitForSelector('#bwBot:not([hidden])', { timeout: 5000 });
    await ask(p, 'un LED');
    const txt = await p.textContent('.bot-log');
    check('dice que falta la clave del modelo', /no está configurado/.test(txt), txt.slice(-90));
    check('sin errores de página', !errs.length, errs.join(' | '));
    await ctx.close();
  }

  console.log('\nB–D · LED: corrección, tarjeta, aplicar y deshacer');
  {
    const { ctx, p, errs, sent } = await page(browser, 'es', [LED_BAD, LED_OK, EXPLAIN]);
    await p.goto(BASE + '/index.html', { waitUntil: 'networkidle' });
    await p.keyboard.press('Control+k');
    await p.waitForSelector('#bwBot:not([hidden])');
    check('sugerencias a la vista', (await p.locator('.bot-chip').count()) === 4);
    check('aviso de privacidad', /proveedor de IA/.test(await p.textContent('.bot-privacy')));
    await ask(p, 'LED rojo con pila de 9 V');
    check('dos llamadas: la segunda lleva los errores de la primera', sent.length === 2 &&
      /has pins A, K; got \+, -/.test(sent[1].messages[sent[1].messages.length - 1].content), sent.length + ' llamadas');
    check('el contexto lleva el idioma', sent[0] && sent[0].context && sent[0].context.lang === 'es');
    const card = p.locator('.bot-card');
    check('tarjeta con las piezas', (await card.count()) === 1 && (await p.locator('.bot-part').count()) === 3);
    const title = await p.textContent('.bot-card-t');
    check('el título del modelo es texto, no HTML', title.includes('<b>negrita</b>') && !(await p.locator('.bot-card-t b').count()));
    check('nada de <img> inyectada', !(await p.locator('.bot-card img').count()));
    await p.click('.bot-btn.primary');
    await p.waitForTimeout(600);
    const log = await p.textContent('.bot-log');
    check('aplicado y verificado contra el analyze() del editor', /exactamente las conexiones/.test(log), log.slice(-120));
    const nl = await p.evaluate(() => JSON.parse(localStorage.getItem('wireboard.netlist.v1')));
    const nets = Object.values(nl.nets).map(l => l.slice().sort().join(',')).sort();
    check('el netlist del editor es el pedido', JSON.stringify(nets) === JSON.stringify(['BT1.+,R1.1', 'BT1.-,D1.K', 'D1.A,R1.2']), JSON.stringify(nets));
    const res = await p.evaluate(() => (JSON.parse(localStorage.getItem('wireboard.v1')).comps.find(c => c.ref === 'R1') || {}).bands);
    check('la resistencia lleva sus bandas de 470 Ω', res && res.d1 === 'amarillo' && res.d2 === 'violeta', JSON.stringify(res));
    /* B-09: «Explícame este circuito» manda los datos ya calculados. */
    const explain = p.locator('.bot-explain');
    check('el botón de explicar aparece con un circuito en el lienzo', await explain.isVisible());
    await explain.click();
    await p.waitForFunction(() => !document.querySelector('.bot-msg.pending'), null, { timeout: 15000 });
    const facts = sent[2] && sent[2].context && sent[2].context.facts;
    check('la explicación lleva piezas y avisos reales', !!(facts && facts.analog && facts.analog.parts.length === 3 && Array.isArray(facts.analog.review)), JSON.stringify(facts && facts.analog && facts.analog.parts));
    check('el panel enseña la explicación', /resistencia limitadora/.test(await p.textContent('.bot-log')));
    await p.click('#bwBot .bot-x');
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(300);
    const after = await p.evaluate(() => JSON.parse(localStorage.getItem('wireboard.v1')).comps.length);
    check('Ctrl+Z deshace la aplicación entera', after === 0, after + ' piezas');
    check('sin errores de página', !errs.length, errs.join(' | '));
    await ctx.close();
  }

  console.log('\nE · tabla de verdad');
  {
    const { ctx, p, errs } = await page(browser, 'es', [MAJ]);
    await p.goto(BASE + '/index.html', { waitUntil: 'networkidle' });
    await p.keyboard.press('Control+k');
    await p.waitForSelector('#bwBot:not([hidden])');
    await ask(p, 'mayoría de tres');
    const expr = (await p.textContent('.bot-expr') || '').replace(/\s/g, '');
    check('expresión mínima de la mayoría', expr === 'Y=B·C+A·C+A·B', expr);
    check('tabla de 8 filas', (await p.locator('.bot-tt tr').count()) === 9);
    /* Sustituir el circuito del entorno digital **pide confirmación** en un
       diálogo de la página (antes no la pedía, y la sonda esperaba la
       navegación directamente: se quedaba 30 s mirando un diálogo abierto). */
    await p.click('.bot-btn.primary');
    await p.waitForTimeout(400);
    const sigue = await p.$('dialog.bw-ask[open] [value="ok"]');
    if (sigue) await sigue.click();
    await p.waitForNavigation({ url: /digital\.html/, timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(1200);
    const circ = await p.evaluate(() => JSON.parse(localStorage.getItem('wireboard.digital.circuit.v1')));
    check('el entorno digital abre con el circuito de puertas', circ && circ.comps.filter(c => c.kind === 'in').length === 3);
    check('sin errores de página', !errs.length, errs.join(' | '));
    await ctx.close();
  }

  console.log('\nF · explicar en el entorno digital (la tabla es la fuente)');
  {
    const { ctx, p, errs, sent } = await page(browser, 'es', [EXPLAIN]);
    await p.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
    await p.keyboard.press('Control+k');
    await p.waitForSelector('#bwBot:not([hidden])');
    const explain = p.locator('.bot-explain');
    check('el asistente está también en digital.html', await explain.isVisible());
    await explain.click();
    await p.waitForFunction(() => !document.querySelector('.bot-msg.pending'), null, { timeout: 15000 });
    const d = sent[0] && sent[0].context && sent[0].context.facts && sent[0].context.facts.digital;
    check('el contexto lleva la tabla y sus expresiones', !!(d && d.nVars >= 2 && d.expressions.some(Boolean)), JSON.stringify(d && { nVars: d.nVars, nOuts: d.nOuts, exprs: d.expressions }));
    check('sin errores de página', !errs.length, errs.join(' | '));
    await ctx.close();
  }

  console.log('\nG · idiomas');
  for (const lang of ['en', 'ja']) {
    const { ctx, p, errs } = await page(browser, lang, [LED_OK]);
    await p.goto(BASE + '/simulador.html', { waitUntil: 'networkidle' });
    await p.keyboard.press('Control+k');
    await p.waitForSelector('#bwBot:not([hidden])');
    await ask(p, 'LED');
    const text = await p.evaluate(() => {
      const b = document.getElementById('bwBot').cloneNode(true);
      b.querySelectorAll('.bot-card-t,.bot-card-x,.bot-msg.user').forEach(n => n.remove());
      return b.innerText;
    });
    const spanish = /\b(Asistente|Enviar|Aplicar|Descartar|proveedor|Sumador|Semáforo)\b/.test(text);
    check(lang + ': sin español en el panel', !spanish, text.replace(/\s+/g, ' ').slice(0, 120));
    check(lang + ': sin errores de página', !errs.length, errs.join(' | '));
    await ctx.close();
  }

  await browser.close();
  console.log(fallos ? `\n${fallos} FALLOS (${ok} ok)` : `\ntodo ok  (${ok} ok, 0 fallos)`);
  process.exit(fallos ? 1 : 0);
})();
