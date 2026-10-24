/* Comprobación en Chrome de las piezas del menú «Wiring» de Logisim:
   que estén las trece, en su orden, con su símbolo propio en la paleta y
   en el lienzo, y que el POR Reset se apague solo en el primer paso. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

const WIRING = ['pullresistor', 'const', 'tunnel', 'splitter', 'extender', 'probe', 'clock',
  'power', 'ground', 'transistor', 'transmission', 'donotconnect', 'por'];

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
    } catch (_) {}
  });
  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.click('#tabSch');
  await page.waitForTimeout(300);

  /* 1 · El grupo de la paleta, tal cual lo lee el usuario. */
  const grupo = await page.evaluate(() => {
    const g = [...document.querySelectorAll('#palette .pal-group')]
      .find(el => /Wiring|Cableado/i.test(el.querySelector('.pal-head').textContent));
    if (!g) return null;
    return [...g.querySelectorAll('[data-lib]')].map(b => ({
      key: b.dataset.lib,
      icono: !!b.querySelector('svg.pal-ico'),
      nombre: b.querySelector('.pal-name').textContent.trim()
    }));
  });
  if (!grupo) {
    console.log('grupo Cableado ', 'NO ESTÁ');
    await browser.close();
    process.exit(1);
  }
  const orden = grupo.map(g => g.key).join(',') === WIRING.join(',');
  console.log('grupo Cableado ', `${grupo.length} piezas · orden de Logisim ${orden ? 'sí' : 'NO → ' + grupo.map(g => g.key).join(',')}`);
  console.log('símbolos       ', `${grupo.filter(g => g.icono).length} de ${grupo.length} con dibujo propio`);
  console.log('nombres        ', grupo.map(g => g.nombre).join(' · '));

  /* 2 · Colocar una de cada en el lienzo. El lienzo se recoloca solo al
     añadir piezas (el dibujo se encuadra), así que una rejilla fija en
     píxeles acaba cayendo encima de la pieza anterior: se busca el
     primer hueco libre de verdad preguntando qué hay en cada punto. */
  const freeSpot = async () => {
    const box = await page.locator('#svgSch').boundingBox();
    return page.evaluate(([x0, y0, w, h]) => {
      for (let dy = 60; dy < h - 60; dy += 110) {
        for (let dx = 70; dx < w - 90; dx += 160) {
          const el = document.elementFromPoint(x0 + dx, y0 + dy);
          if (el && el.classList && el.classList.contains('dg-bg')) return { x: x0 + dx, y: y0 + dy };
        }
      }
      return null;
    }, [box.x, box.y, box.width, box.height]);
  };

  const placeAt = async key => {
    await page.click(`#palette [data-lib="${key}"]`);
    const p = await freeSpot();
    if (!p) return false;
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(140);
    return true;
  };

  for (const key of WIRING) await placeAt(key);
  const puestas = await page.evaluate(() => ({
    cajas: document.querySelectorAll('#svgSch g.dg-lib').length,
    simbolos: document.querySelectorAll('#svgSch .dg-libglyph').length
  }));
  console.log('colocadas      ', `${puestas.cajas} piezas · ${puestas.simbolos} símbolos en el lienzo`);

  /* 3 · El POR: 1 al encender, 0 tras el primer paso, 1 al reiniciar.
     Se mide en una sonda cableada a su salida, que es lo que ve el
     usuario: el valor que enseña la pieza. */
  await page.keyboard.press('Control+a');
  await page.waitForTimeout(200);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);

  await placeAt('por');
  await placeAt('probe');

  /* Salida del POR (pata 0) → entrada de la sonda (pata 0). Las patas se
     pintan en su propia capa, fuera del grupo de la pieza: el id sale de
     la caja y la pata se busca por ese id. */
  const idDe = patron => page.evaluate(re => {
    const g = [...document.querySelectorAll('#svgSch g.dg-lib')]
      .find(el => new RegExp(re, 'i').test(el.textContent || ''));
    return g ? g.getAttribute('data-comp') : null;
  }, patron.source);

  const pinBox = async sel => {
    const b = await page.locator(sel).first().boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };

  const porId = await idDe(/POR/);
  const sondaId = await idDe(/Probe|Sonda/);
  if (porId) {
    const p = await pinBox(`#svgSch .dg-pin[data-comp="${porId}"][data-pin="0"]`);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(150);
  }
  if (sondaId) {
    const p = await pinBox(`#svgSch .dg-pin[data-comp="${sondaId}"][data-pin="0"]`);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(350);
  }
  const cables = await page.locator('#svgSch [data-wire]').count();
  const leer = () => page.evaluate(() => {
    const el = document.querySelector('#svgSch .dg-libdisplay');
    return el ? el.textContent.trim() : '—';
  });
  const alEncender = await leer();
  await page.click('#btnStepSch');
  await page.waitForTimeout(400);
  const trasPaso = await leer();
  await page.click('#btnResetSch');
  await page.waitForTimeout(400);
  const trasReinicio = await leer();
  console.log('POR Reset      ', `${cables} cable · al encender ${alEncender} · tras Paso ${trasPaso} · tras Reiniciar ${trasReinicio}`);

  /* 4 · La resistencia de pull sólo sube lo que está al aire: con una
     constante de 0 en su entrada, la salida sigue siendo 0; sin nada,
     sube a 1. Se mide en la sonda, igual que el POR. */
  const limpiar = async () => {
    await page.keyboard.press('Control+a');
    await page.waitForTimeout(200);
    await page.keyboard.press('Delete');
    await page.waitForTimeout(300);
  };
  const cablear = async (a, pa, b, pb) => {
    const p = await pinBox(`#svgSch .dg-pin[data-comp="${a}"][data-pin="${pa}"]`);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(150);
    const q = await pinBox(`#svgSch .dg-pin[data-comp="${b}"][data-pin="${pb}"]`);
    await page.mouse.click(q.x, q.y);
    await page.waitForTimeout(300);
  };

  await limpiar();
  await placeAt('const');
  await placeAt('pullresistor');
  await placeAt('probe');
  const kId = await idDe(/Constant/);
  const rId = await idDe(/Pull resistor/);
  const sId = await idDe(/Probe|Sonda/);
  if (kId && rId && sId) {
    await cablear(kId, 0, rId, 0);   /* constante 0 → entrada de la resistencia */
    await cablear(rId, 1, sId, 0);   /* salida de la resistencia → sonda */
  }
  const conCero = await leer();

  await limpiar();
  await placeAt('pullresistor');
  await placeAt('probe');
  const r2 = await idDe(/Pull resistor/);
  const s2 = await idDe(/Probe|Sonda/);
  if (r2 && s2) await cablear(r2, 1, s2, 0);
  const alAire = await leer();
  console.log('Pull resistor  ', `con un 0 sujeto ${conCero} · al aire ${alAire}`);

  console.log('consola        ', errs.length ? errs.slice(0, 3).join(' | ') : '0 errores');
  await browser.close();
})();
