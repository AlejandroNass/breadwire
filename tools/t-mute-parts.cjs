/* Comprobación en Chrome de las tres piezas que eran mudas:
   el zumbador (no tenía voz), la matriz de puntos y el LED de dos patas
   (no tenían dibujo). Aquí se mira lo que se ve: que cada una pinte su
   propio dibujo dentro de la caja, que la caja haya crecido para que
   quepa, y que el zumbador pida una onda al `AudioContext` cuando su
   pata vale 1 y la calle cuando vale 0.

   El sonido se comprueba con un `AudioContext` instrumentado: se envuelve
   `createOscillator` antes de cargar la página y se apunta qué se crea,
   con qué forma de onda, a qué frecuencia y cuándo se para. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));

  await page.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
      localStorage.removeItem('wireboard.digital.v1');
      localStorage.removeItem('wireboard.sound.v1');
    } catch (_) {}
    /* Un diario de lo que se pide al audio. */
    window.__audio = { osc: 0, arrancados: 0, parados: 0, formas: [], hz: [] };
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const proto = AC.prototype;
    const origOsc = proto.createOscillator;
    proto.createOscillator = function () {
      const o = origOsc.call(this);
      window.__audio.osc++;
      const start = o.start.bind(o), stop = o.stop.bind(o);
      o.start = (...a) => {
        window.__audio.arrancados++;
        window.__audio.formas.push(o.type);
        window.__audio.hz.push(Math.round(o.frequency.value));
        return start(...a);
      };
      o.stop = (...a) => { window.__audio.parados++; return stop(...a); };
      return o;
    };
  });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.click('#tabSch');
  await page.waitForTimeout(300);

  /* Un hueco libre de verdad: el lienzo se recoloca al colocar piezas, así
     que una rejilla de clics fija acaba encima de la anterior. */
  const freeSpot = async () => {
    const box = await page.locator('#svgSch').boundingBox();
    return page.evaluate(([x0, y0, w, h]) => {
      for (let dy = 60; dy < h - 60; dy += 120) {
        for (let dx = 70; dx < w - 110; dx += 170) {
          const el = document.elementFromPoint(x0 + dx, y0 + dy);
          if (el && el.classList && el.classList.contains('dg-bg')) return { x: x0 + dx, y: y0 + dy };
        }
      }
      return null;
    }, [box.x, box.y, box.width, box.height]);
  };

  const placeLib = async key => {
    await page.click(`#palette [data-lib="${key}"]`);
    const p = await freeSpot();
    if (!p) return false;
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(160);
    return true;
  };

  /* La caja de una pieza de biblioteca, por su id. */
  const caja = id => page.evaluate(cid => {
    const g = document.querySelector(`#svgSch g.dg-lib[data-comp="${cid}"]`);
    if (!g) return null;
    const b = g.querySelector('.dg-libbox');
    const r = g.getBoundingClientRect();
    return {
      w: +b.getAttribute('width'), h: +b.getAttribute('height'),
      ancho: Math.round(r.width), alto: Math.round(r.height)
    };
  }, id);

  const idDeLib = key => page.evaluate(k => {
    /* La pieza se busca por su rótulo ya traducido; el id sale del grupo. */
    const nombres = { buzzer: /Zumbador|Buzzer/i, matrix: /Matriz|Dot ?Matrix/i, twopinled: /dos patas|Two-pin/i };
    const g = [...document.querySelectorAll('#svgSch g.dg-lib')]
      .find(el => nombres[k].test(el.querySelector('.dg-libname').textContent || ''));
    return g ? g.getAttribute('data-comp') : null;
  }, key);

  /* ---------- 1 · los tres dibujos ---------- */
  for (const key of ['buzzer', 'twopinled', 'matrix']) await placeLib(key);

  const dibujos = await page.evaluate(() => ({
    buzz: document.querySelectorAll('#svgSch .dg-buzz').length,
    tpled: document.querySelectorAll('#svgSch .dg-tpled').length,
    mxbg: document.querySelectorAll('#svgSch .dg-mxbg').length,
    ondas: document.querySelectorAll('#svgSch .dg-wave').length,
    alturas: [...document.querySelectorAll('#svgSch g.dg-lib')].map(g => ({
      nombre: g.querySelector('.dg-libname').textContent,
      alto: +g.querySelector('.dg-libbox').getAttribute('height'),
      patas: g.querySelectorAll('.dg-libpin').length
    }))
  }));
  console.log('dibujos        ',
    `zumbador ${dibujos.buzz} · LED de dos patas ${dibujos.tpled} · matriz ${dibujos.mxbg} · ondas ${dibujos.ondas}`);

  /* Cada caja tiene que haber crecido por debajo de sus patas. */
  const alturas = dibujos.alturas.map(a => `${a.nombre}=${a.alto}px/${a.patas} patas`);
  const crecidas = dibujos.alturas.every(a => a.alto >= 20 + a.patas * 8 + 26);
  console.log('banda propia   ', `${crecidas ? 'sí' : 'NO'} · ${alturas.join(' · ')}`);

  /* ---------- 2 · el zumbador suena ---------- */
  /* La matriz se mide ANTES de vaciar el lienzo para el caso del sonido. */
  const mx = await idDeLib('matrix');
  const mxCaja = mx ? await caja(mx) : null;
  const mxFondo = await page.locator('#svgSch .dg-mxbg').count();

  await page.keyboard.press('Control+a');
  await page.waitForTimeout(200);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);

  /* Una entrada A a 0, un zumbador, y un cable de la salida de A a la pata
     E del zumbador. Después se conmuta A y se mira el diario del audio. */
  await page.click('#palette [data-add="in"][data-name="A"]');
  let p = await freeSpot();
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(250);
  await placeLib('buzzer');

  const inId = await page.evaluate(() => {
    const g = [...document.querySelectorAll('#svgSch g.dg-io')].find(el => /^A$/.test(el.textContent.trim()));
    return g ? g.getAttribute('data-comp') : null;
  });
  const bzId = await idDeLib('buzzer');
  const pinBox = async sel => {
    const b = await page.locator(sel).first().boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  if (inId && bzId) {
    const a = await pinBox(`#svgSch .dg-pin[data-comp="${inId}"][data-pin="0"]`);
    await page.mouse.click(a.x, a.y);
    await page.waitForTimeout(150);
    const b = await pinBox(`#svgSch .dg-pin[data-comp="${bzId}"][data-pin="0"]`);
    await page.mouse.click(b.x, b.y);
    await page.waitForTimeout(350);
  }
  const cables = await page.locator('#svgSch [data-wire]').count();

  /* Con A a 0, silencio; al subir A, una voz. El valor de una entrada no
     se cambia pulsándola en el lienzo (eso sólo la selecciona): se pulsa
     su botón del panel lateral, que es lo que hace el usuario. */
  const diario = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__audio)));
  const antes = await diario();
  const cajaIn = await page.locator(`#svgSch g.dg-io[data-comp="${inId}"]`).boundingBox();
  await page.mouse.click(cajaIn.x + cajaIn.width / 2, cajaIn.y + cajaIn.height / 2);
  await page.waitForTimeout(300);
  const pokes = await page.locator('[data-sch-input]').count();
  await page.click('[data-sch-input="A"][data-val="1"]');
  await page.waitForTimeout(450);
  const tras = await diario();
  const enciendo = tras.arrancados - antes.arrancados;
  const ondas = await page.locator('#svgSch .dg-buzz.on').count();

  /* Y al bajarla otra vez, el oscilador se para. */
  await page.click('[data-sch-input="A"][data-val="0"]');
  await page.waitForTimeout(450);
  const fin = await diario();
  const ondasFinal = await page.locator('#svgSch .dg-buzz.on').count();

  console.log('zumbador       ',
    `${cables} cable · ${pokes} botón de entrada · A=1 → ${enciendo} voz de ${tras.formas[0] || '—'} a ${tras.hz[0] || '—'} Hz ` +
    `(ondas latiendo ${ondas}) · A=0 → ${fin.parados - tras.parados} parada (ondas ${ondasFinal})`);

  /* ---------- 3 · el interruptor de sonido ---------- */
  const boton = await page.evaluate(() => {
    const b = document.getElementById('btnSound');
    return b ? { hay: true, pulsado: b.getAttribute('aria-pressed'), titulo: b.title } : { hay: false };
  });
  await page.click('#btnSound');
  await page.waitForTimeout(250);
  const apagado = await page.evaluate(() => ({
    pulsado: document.getElementById('btnSound').getAttribute('aria-pressed'),
    clase: document.getElementById('btnSound').classList.contains('off'),
    guardado: localStorage.getItem('wireboard.sound.v1')
  }));
  await page.click('#btnSound');
  await page.waitForTimeout(200);
  const encendido = await page.evaluate(() => ({
    pulsado: document.getElementById('btnSound').getAttribute('aria-pressed'),
    guardado: localStorage.getItem('wireboard.sound.v1')
  }));
  console.log('sonido         ',
    `botón ${boton.hay ? 'sí' : 'NO'} · al cargar ${boton.pulsado} («${boton.titulo}») · ` +
    `apagado ${apagado.pulsado}${apagado.clase ? '/cruz' : ''} guardado ${apagado.guardado} · ` +
    `encendido ${encendido.pulsado} guardado ${encendido.guardado}`);

  /* ---------- 4 · la matriz pinta su rejilla donde toca ---------- */
  console.log('matriz         ',
    mxCaja ? `${mxCaja.w}×${mxCaja.h} unidades (${mxCaja.ancho}×${mxCaja.alto} px) · fondo de rejilla ${mxFondo}` : 'NO ESTÁ');

  console.log('consola        ', errs.length ? errs.slice(0, 4).join(' | ') : 'sin errores');
  const ok = dibujos.buzz === 1 && dibujos.tpled === 1 && dibujos.mxbg === 1 &&
    crecidas && cables === 1 && enciendo === 1 && tras.formas[0] === 'square' &&
    tras.hz[0] === 440 && fin.parados > tras.parados && ondas === 1 && ondasFinal === 0 &&
    boton.hay && apagado.pulsado === 'false' &&
    apagado.guardado === '0' && encendido.pulsado === 'true' && !!mxCaja && errs.length === 0;
  console.log('resultado      ', ok ? 'todo ok' : 'REVISAR');
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
