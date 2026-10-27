/* Sonda del modo aula (plan 09 · IF-07).

   Lo que tiene que cumplir `js/aula.js` + `css/shell.css`, medido en Chrome:
     · la tecla F lo enciende y la misma tecla lo apaga;
     · deja la clase `bw-aula` en <html>, agranda la interfaz y los rótulos;
     · esconde el asistente (que sólo existe en `simulador.html`);
     · se recuerda al recargar y en las demás páginas;
     · `?aula=0` lo apaga aunque estuviera encendido;
     · escribir una «f» en el buscador NO lo enciende;
     · el interruptor del engranaje enciende, apaga y no cierra el panel.

   Uso: BW_URL=http://127.0.0.1:3000 node tools/t-aula.cjs  (el host) */
const path = require('path');
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const SHOTS = path.join(__dirname, '..', 'shots');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

/* Se siembra en cada documento, así que lo que haya que borrar se borra
   UNA vez por contexto: si no, al recargar se borraría lo que la propia
   página acaba de guardar y la comprobación de «se recuerda» mentiría. */
const seed = () => {
  try {
    localStorage.setItem('wireboard.lang.v1', 'es');
    /* El tutorial de la primera visita tapa la página y se come los clics. */
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
    if (!sessionStorage.getItem('__aula_limpio')) {
      sessionStorage.setItem('__aula_limpio', '1');
      localStorage.removeItem('wireboard.aula.v1');
    }
  } catch (_) { /* nada */ }
};

const estado = page => page.evaluate(() => {
  const d = document.documentElement;
  const bot = document.getElementById('bwBot');
  const ref = document.querySelector('.ref');
  return {
    aula: d.classList.contains('bw-aula'),
    guardado: (() => { try { return localStorage.getItem('wireboard.aula.v1'); } catch (_) { return null; } })(),
    bot: bot ? getComputedStyle(bot).display : 'no hay',
    zoom: getComputedStyle(d).zoom,
    ref: ref ? getComputedStyle(ref).fontSize : null
  };
});

const pulsarF = async page => {
  /* Hay que soltar el foco: con el cursor dentro de un campo (el buscador
     de la paleta, el cajetín del asistente) la tecla F es una letra más y
     `document.body.focus()` no lo quita de ahí. */
  await page.evaluate(() => {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    document.body.focus();
  });
  await page.keyboard.press('f');
  await page.waitForTimeout(400);
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });

  /* ---------- A · la tecla ---------- */
  console.log('\nA · la tecla F');
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
    await ctx.addInitScript(seed);
    const page = await ctx.newPage();
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(1200);

    const antes = await estado(page);
    check('de entrada está apagado', !antes.aula, antes);

    await pulsarF(page);
    const on = await estado(page);
    check('la F lo enciende', on.aula, on);
    check('y queda guardado para la próxima página', on.guardado === '1', on.guardado);
    check('la interfaz se agranda', parseFloat(on.zoom) > 1, on.zoom);
    check('los rótulos de las patas crecen',
      !antes.ref || !on.ref || parseFloat(on.ref) > parseFloat(antes.ref),
      { antes: antes.ref, ahora: on.ref });
    await page.screenshot({ path: path.join(SHOTS, 'aula-encendido.png') });

    await pulsarF(page);
    const off = await estado(page);
    check('la misma tecla lo apaga', !off.aula, off);
    check('y se borra lo guardado', off.guardado === null, off.guardado);

    await ctx.close();
  }

  /* ---------- B · el asistente y el recuerdo ---------- */
  console.log('\nB · el asistente');
  {
    const ctx = await browser.newContext();
    await ctx.addInitScript(seed);
    const page = await ctx.newPage();
    /* El panel del asistente sólo se monta en `simulador.html`
       (`js/bot/mount.js`), y **no existe hasta que se abre**: la página no
       paga por tenerlo. Se abre con Ctrl+K, que es como lo abre la gente. */
    await page.goto(BASE + '/simulador.html', { waitUntil: 'load' });
    await page.waitForTimeout(1500);

    await page.evaluate(() => document.body.focus());
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(900);
    const sin = await estado(page);
    check('el asistente se abre con Ctrl+K', sin.bot !== 'no hay' && sin.bot !== 'none', sin.bot);

    await pulsarF(page);
    const con = await estado(page);
    check('y con el modo aula encendido, se esconde', con.bot === 'none', con.bot);

    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const tras = await estado(page);
    check('sigue encendido al recargar', tras.aula, tras);

    await page.evaluate(() => document.body.focus());
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(900);
    const trasAbrir = await estado(page);
    check('y al abrirlo otra vez, sigue escondido', trasAbrir.bot === 'none', trasAbrir.bot);

    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const otra = await estado(page);
    check('y en la página siguiente también', otra.aula, otra);

    await ctx.close();
  }

  /* ---------- C · lo que no debe pasar ---------- */
  console.log('\nC · lo que no debe pasar');
  {
    const ctx = await browser.newContext();
    await ctx.addInitScript(seed);
    const page = await ctx.newPage();

    /* `?aula=0` apaga aunque estuviera guardado. */
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(900);
    await pulsarF(page);
    await page.goto(BASE + '/index.html?aula=0', { waitUntil: 'load' });
    await page.waitForTimeout(1000);
    const apagado = await estado(page);
    check('?aula=0 lo apaga', !apagado.aula, apagado);

    /* Escribir una «f» en el buscador no lo enciende. */
    const hayBuscador = await page.evaluate(() => !!document.getElementById('paletteSearch'));
    if (hayBuscador) {
      await page.click('#paletteSearch');
      await page.keyboard.type('f');
      await page.waitForTimeout(300);
      const escribiendo = await estado(page);
      check('escribir una «f» en el buscador no lo enciende', !escribiendo.aula, escribiendo);
    } else {
      console.log('(sin buscador de paleta en esta página: se salta esa comprobación)');
    }

    await ctx.close();
  }

  /* ---------- D · el interruptor del engranaje ---------- */
  console.log('\nD · el interruptor del engranaje');
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
    await ctx.addInitScript(seed);
    const page = await ctx.newPage();
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(1200);

    /* El panel se abre pulsando la tuerca; su propio manejador corta la
       propagación, así que el clic sintético no lo vuelve a cerrar. */
    const abrirTuerca = async () => {
      const hay = await page.evaluate(() => {
        const g = document.getElementById('themeGear');
        if (!g) return false;
        if (g.getAttribute('aria-expanded') !== 'true') g.click();
        return true;
      });
      await page.waitForTimeout(400);
      return hay;
    };

    const interruptor = () => page.evaluate(() => {
      const b = document.querySelector('[data-group="aula"] .sp-aula');
      if (!b) return null;
      const visible = sel => {
        const el = b.querySelector(sel);
        return el && !el.hidden ? el.textContent.trim() : null;
      };
      const gear = document.getElementById('themeGear');
      return {
        texto: visible('[data-aula-on]') || visible('[data-aula-off]') || '',
        encendido: b.classList.contains('on'),
        pulsado: b.getAttribute('aria-pressed'),
        panel: gear ? gear.getAttribute('aria-expanded') : null,
        aula: document.documentElement.classList.contains('bw-aula')
      };
    });

    const hay = await abrirTuerca();
    const antes = await interruptor();
    check('el engranaje trae el grupo «Modo aula»', hay && antes !== null, antes);
    check('de entrada dice «Apagado»', antes && antes.texto === 'Apagado', antes);

    await page.click('[data-group="aula"] .sp-aula');
    await page.waitForTimeout(450);
    const on = await interruptor();
    check('un clic enciende el modo', on && on.aula, on);
    check('la píldora pasa a «Encendido»', on && on.texto === 'Encendido', on);
    check('y el botón se anuncia pulsado', on && on.pulsado === 'true', on);
    check('el panel del engranaje sigue abierto', on && on.panel === 'true', on);
    await page.screenshot({ path: path.join(SHOTS, 'aula-interruptor.png') });

    /* La tecla y el interruptor tienen que contar lo mismo. */
    await pulsarF(page);
    const porTecla = await interruptor();
    check('la tecla F lo apaga', porTecla && !porTecla.aula, porTecla);
    check('y la píldora se entera sin tocarla', porTecla && porTecla.texto === 'Apagado', porTecla);

    await page.click('[data-group="aula"] .sp-aula');
    await page.waitForTimeout(450);
    await page.click('[data-group="aula"] .sp-aula');
    await page.waitForTimeout(450);
    const otraVez = await interruptor();
    check('el interruptor también lo apaga', otraVez && !otraVez.aula, otraVez);

    await ctx.close();
  }

  /* ---------- E · las ocho páginas ----------
     `home.html`, `protoboard3d.html` y `projects.html` montan la tuerca por su
     cuenta (`initTheme()` directo) y **no** pasan por `js/shell.js`. Cuando el
     arranque del modo aula vivía allí, en esas tres ni había interruptor ni la
     tecla hacía nada. Esta sección existe para que eso no vuelva. */
  console.log('\nE · las ocho páginas');
  {
    const PAGINAS = ['home.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
      'simulador.html', 'digital.html', 'circuitos.html', 'projects.html'];
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(seed);
    const page = await ctx.newPage();
    const sinGrupo = [], sinTecla = [], conError = [];
    page.on('pageerror', e => conError.push(e.message));

    for (const pg of PAGINAS) {
      await page.goto(BASE + '/' + pg, { waitUntil: 'load' });
      await page.waitForTimeout(1300);
      const hay = await page.evaluate(() => {
        const g = document.getElementById('themeGear');
        if (g && g.getAttribute('aria-expanded') !== 'true') g.click();
        return !!document.querySelector('[data-group="aula"]');
      });
      if (!hay) sinGrupo.push(pg);

      await pulsarF(page);
      const on = await page.evaluate(() => document.documentElement.classList.contains('bw-aula'));
      if (!on) sinTecla.push(pg);
      /* Se apaga para que la página siguiente empiece limpia. */
      await pulsarF(page);
    }

    check('las ocho páginas traen el interruptor', sinGrupo.length === 0, sinGrupo);
    check('y en las ocho la tecla F enciende', sinTecla.length === 0, sinTecla);
    check('sin un solo error de página', conError.length === 0, conError);

    await ctx.close();
  }

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
