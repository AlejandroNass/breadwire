/* Sonda: las preguntas dentro de la página (js/ask.js, 30 oct).

   Ninguna página puede usar confirm() ni prompt() del navegador: paran la
   página, no siguen el tema y una sonda no los puede contestar. Aquí, en
   dos temas (oscuro y claro):
     · entrar en el Simulador con un ejemplo teniendo un proyecto guardado
       saca el diálogo de la página; «Cancelar» y Esc no tocan nada;
       «Reemplazar» carga el ejemplo;
     · «Guardar como subcircuito» del entorno digital pide el nombre en la
       página y lo guarda;
     · ni un solo diálogo nativo, ni un error.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-ask.cjs */
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
let bad = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'ok  - ' : 'FALLO - ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  for (const th of ['default', 'ivory']) {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 800 } });
    await ctx.addInitScript(t => { localStorage.setItem('wireboard.lang.v1', 'es'); localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 })); localStorage.setItem('wireboard.theme.v1', JSON.stringify({ base: t })); }, th);
    const p = await ctx.newPage();
    let native = 0; p.on('dialog', d => { native++; d.dismiss(); });
    const errs = []; p.on('pageerror', e => { if (!esRuidoDeNavegacion(e)) errs.push(String(e)); });
    /* 1) Un proyecto guardado en el simulador. */
    await p.goto(BASE + '/simulador.html?ejemplo=led'); await p.waitForTimeout(1500);
    const antes = await p.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem('wireboard.sim.v1') || '{}')).circuit || null));
    ok(!!antes, th + ': hay un proyecto guardado en el simulador');
    /* 2) Entrar con otro ejemplo: diálogo de la página, y cancelar no toca nada. */
    await p.goto(BASE + '/simulador.html?ejemplo=rcCharge'); await p.waitForTimeout(1200);
    ok(await p.$('dialog.bw-ask[open]') !== null, th + ': sale el diálogo de la página');
    await p.click('dialog.bw-ask [value="cancel"]'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem('wireboard.sim.v1') || '{}')).circuit || null)) === antes, th + ': «Cancelar» deja el proyecto como estaba');
    /* 3) Esc también cancela. */
    await p.goto(BASE + '/simulador.html?ejemplo=rcCharge'); await p.waitForTimeout(1200);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    ok(await p.$('dialog.bw-ask') === null && await p.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem('wireboard.sim.v1') || '{}')).circuit || null)) === antes, th + ': Esc cierra y no cambia nada');
    /* 4) «Reemplazar» carga el ejemplo. */
    await p.goto(BASE + '/simulador.html?ejemplo=rcCharge'); await p.waitForTimeout(1200);
    await p.click('dialog.bw-ask [value="ok"]'); await p.waitForTimeout(800);
    ok(await p.$eval('#exampleSel', s => s.value) === 'rcCharge', th + ': «Reemplazar» carga el ejemplo');
    /* 5) El subcircuito del entorno digital: pide el nombre en la página. */
    await p.goto(BASE + '/digital.html'); await p.waitForTimeout(1500);
    await p.click('#tabSch'); await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('btnSubSave').click()); await p.waitForTimeout(500);
    const pide = await p.$('dialog.bw-ask[open] input');
    ok(!!pide, th + ': el nombre del subcircuito se pide en la página');
    if (pide) { await pide.fill('SUMA1'); await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
    ok(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('wireboard.digital.subs.v1') || '{}')).includes('SUMA1') || !!document.querySelector('[data-sub="SUMA1"], option[value="SUMA1"]') || document.body.innerText.includes('SUMA1')), th + ': el subcircuito queda guardado con ese nombre');
    ok(native === 0, th + ': ningún confirm()/prompt() del navegador (' + native + ')');
    ok(errs.length === 0, th + ': sin errores (' + errs.join(' | ').slice(0, 160) + ')');
    await ctx.close();
  }
  await b.close();
  console.log('');
  console.log(`Resultado: ${n - bad} ok, ${bad} fallos`);
  if (bad) process.exitCode = 1;
})();
