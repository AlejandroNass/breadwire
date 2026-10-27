/* Sonda de los menús y los atributos nuevos, en Chrome de verdad:
   buscador de la paleta, atributos del contador y del reloj, divisor de
   bus con mapa de bits, vectores de prueba, registro, estadísticas y el
   «Simular» del plano. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, ko = 0;
const check = (name, cond, extra) => {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { ko++; console.log('FALLO - ' + name + (extra ? '  ' + JSON.stringify(extra) : '')); }
};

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

  /* 1 · buscador de la paleta */
  const hayBuscador = await page.$('#palSearch');
  check('la paleta tiene buscador', !!hayBuscador);
  await page.fill('#palSearch', 'divisor');
  await page.waitForTimeout(200);
  const filtrado = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('#palette [data-lib]')].filter(b => !b.hidden && b.offsetParent);
    return vis.map(b => b.dataset.lib);
  });
  check('«divisor» deja el divisor de bus (y el de frecuencia si lo hubiera)',
    filtrado.includes('splitter') && filtrado.length <= 2, filtrado);
  await page.fill('#palSearch', '');
  await page.waitForTimeout(150);

  /* 2 · atributos nuevos: se coloca la pieza en un hueco libre, se
     selecciona y se leen los campos que ofrece el panel. */
  const freeSpot = () => page.evaluate(() => {
    const box = document.querySelector('#svgSch').getBoundingClientRect();
    for (let y = box.y + 40; y < box.y + box.height - 40; y += 24) {
      for (let x = box.x + 60; x < box.x + box.width - 80; x += 24) {
        const el = document.elementFromPoint(x, y);
        if (el && el.classList && el.classList.contains('dg-bg')) return { x, y };
      }
    }
    return null;
  });

  const place = async key => {
    await page.click(`#palette [data-lib="${key}"]`);
    const p = await freeSpot();
    if (!p) return [];
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(200);
    /* Se pulsa la cabecera de la pieza recién puesta, medida en pantalla:
       la caja no queda centrada en el punto de colocación. */
    const r = await page.evaluate(() => {
      const g = [...document.querySelectorAll('#svgSch .dg-lib')].pop();
      const b = g.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + 12 };
    });
    await page.mouse.click(r.x, r.y);
    await page.waitForTimeout(240);
    return page.evaluate(() =>
      [...document.querySelectorAll('#side .sd-field > span')].map(s => s.textContent.trim()));
  };

  const pCounter = await place('counter');
  check('el contador ofrece Valor máximo y Al llegar',
    pCounter.includes('Maximum value') && pCounter.includes('On goal'), pCounter);
  const pClock = await place('clock');
  check('el reloj ofrece Ciclo de trabajo y Fase',
    pClock.includes('Duty cycle') && pClock.includes('Phase'), pClock);
  /* El reparto ya no es un campo de texto: es la rejilla («Reparto del
     bus»), una fila por rama con su bit de entrada y su ancho. Los dos
     campos de texto que había antes se quitaron a propósito (decían lo
     mismo tres veces), así que aquí se comprueba la rejilla. */
  const pSplit = await place('splitter');
  check('el divisor ofrece el reparto del bus y el sentido',
    pSplit.includes('Bus split') && pSplit.includes('Direction'), pSplit);

  /* 3 · el reparto cambia las patas de verdad: dos ramas (bit 7 de uno,
     bits 0-3 de cuatro) dejan el bus de 8 bits y dos ramas colgando. */
  const filasSplit = await page.$$eval('#side .sd-split-row', r => r.length);
  check('la rejilla del divisor trae una fila por rama', filasSplit === 4, filasSplit);
  const setSplit = (i, cual, v) => page.evaluate(({ i, cual, v }) => {
    /* Se escribe con `change` a mano y no con `fill`: cada cambio repinta
       la rejilla, y el tecleo de `fill` se queda a medias cuando el nodo
       que empezó a escribir ya no está en el documento. */
    const el = document.querySelector(`#side [data-split="${cual}"][data-split-i="${i}"]`);
    if (!el) return false;
    el.value = String(v);
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }, { i, cual, v });
  await setSplit(0, 'lo', 7);
  await setSplit(0, 'w', 1);
  await setSplit(1, 'lo', 0);
  await setSplit(1, 'w', 4);
  /* Se quitan las dos ramas que sobran, de la última hacia atrás: cada
     cambio repinta la rejilla y los índices se corren. */
  for (const i of [3, 2]) {
    const hay = await page.$(`#side [data-split-del="${i}"]`);
    if (hay) await hay.click();
    await page.waitForTimeout(150);
  }
  const patas = await page.evaluate(() => {
    const g = [...document.querySelectorAll('#svgSch .dg-lib')].pop();
    return g ? [...g.querySelectorAll('.dg-libpin')].map(t => t.textContent) : null;
  });
  check('el reparto deja el bus y dos ramas (tres patas)', patas && patas.length === 3, patas);
  const modelo = await page.evaluate(() => {
    const c = window.__bwsch && window.__bwsch.circuit();
    const pieza = c && [...c.comps].reverse().find(x => x.lib === 'splitter');
    return pieza ? { bits: pieza.bits, fan: pieza.fan } : null;
  });
  check('y lo escribe en las dos formas del modelo', !!modelo && modelo.bits === '7;0-3' && modelo.fan === '1,4', modelo);

  /* 4 · vectores de prueba: cargar de la tabla y ejecutar */
  await page.click('#tabTable');
  await page.waitForTimeout(200);
  await page.click('#btnGen');
  await page.waitForTimeout(400);
  await page.click('#tabSch');
  await page.waitForTimeout(300);
  const hayVectores = await page.$('#vecText');
  check('el panel tiene la caja de vectores', !!hayVectores);
  if (hayVectores) {
    await page.click('[data-vec="fromTable"]');
    await page.waitForTimeout(250);
    const texto = await page.inputValue('#vecText');
    check('carga ocho vectores de la tabla de 3 variables', texto.trim().split('\n').length === 8, texto);
    await page.click('[data-vec="run"]');
    await page.waitForTimeout(350);
    const veredicto = await page.evaluate(() => {
      const sec = [...document.querySelectorAll('#side .sd-sec')]
        .find(s => /Test vectors|Vectores de prueba/.test((s.querySelector('.sd-h') || {}).textContent || ''));
      const chk = sec && sec.querySelector('.sd-check');
      return chk ? chk.textContent.trim() : '';
    });
    check('los ocho vectores pasan contra el circuito generado', /pasan|pass/i.test(veredicto), veredicto);
  }

  /* 5 · registro y estadísticas */
  const panel = await page.evaluate(() => {
    const heads = [...document.querySelectorAll('#side .sd-h')].map(h => h.textContent.trim());
    const items = [...document.querySelectorAll('#side .sd-list li > span')].map(x => x.textContent.trim());
    return { heads, items, filas: document.querySelectorAll('#sdLog li').length };
  });
  check('el panel tiene registro y estadísticas',
    panel.heads.some(h => /Registro de actividad|Activity log/.test(h)) && panel.items.some(x => /Profundidad|Depth/.test(x)), panel.heads);
  check('el registro tiene líneas', panel.filas > 0, panel.filas);

  /* 6 · simular en continuo en el plano */
  const hayRun = await page.$('#btnRunSch');
  check('el plano tiene «Simular»', !!hayRun);
  if (hayRun) {
    await page.click('#btnRunSch');
    await page.waitForTimeout(900);
    const on = await page.evaluate(() => document.getElementById('btnRunSch').getAttribute('aria-pressed'));
    check('se enciende al simular', on === 'true', on);
    await page.click('#btnRunSch');
    await page.waitForTimeout(200);
    const off = await page.evaluate(() => document.getElementById('btnRunSch').getAttribute('aria-pressed'));
    check('y se apaga al volver a pulsar', off === 'false', off);
  }

  /* 7 · varios quiebros por cable: seleccionar, doble clic para añadir,
     doble clic en la bolita para quitar. */
  const cable = await page.evaluate(() => {
    const toScreen = (p, m) => ({
      x: p.x * m.a + p.y * m.c + m.e,
      y: p.x * m.b + p.y * m.d + m.f
    });
    for (const p of document.querySelectorAll('#svgSch [data-wire]')) {
      const len = p.getTotalLength();
      if (len < 120) continue;
      const a = p.getPointAtLength(0);
      const b = p.getPointAtLength(len);
      if (b.x < a.x + 60) continue;               /* tiene que ir a la derecha */
      const m = p.getScreenCTM();
      /* Un punto del cable que no esté tapado por una pieza ni caiga
         sobre el codo (donde está la bolita del quiebro). */
      for (const f of [0.25, 0.3, 0.2, 0.35, 0.4, 0.15]) {
        const s = toScreen(p.getPointAtLength(len * f), m);
        const el = document.elementFromPoint(s.x, s.y);
        if (!el || !el.closest || el.closest('[data-wire]') !== p) continue;
        return s;
      }
    }
    return null;
  });
  check('hay un cable hacia la derecha que se pueda quebrar', !!cable);
  if (cable) {
    /* El gesto del usuario: doble clic sobre el cable, sin seleccionar
       antes. El primer clic selecciona y el segundo añade el quiebro. */
    await page.mouse.dblclick(cable.x, cable.y);
    await page.waitForTimeout(320);
    const dos = await page.evaluate(() => document.querySelectorAll('#svgSch .dg-bend').length);
    check('doble clic en el cable añade un quiebro', dos === 2, dos);

    if (dos === 2) {
      const h = await page.evaluate(() => {
        const c = [...document.querySelectorAll('#svgSch .dg-bend')].pop();
        const b = c.getBoundingClientRect();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      });
      await page.mouse.dblclick(h.x, h.y);
      await page.waitForTimeout(300);
      const vuelta = await page.evaluate(() => document.querySelectorAll('#svgSch .dg-bend').length);
      check('doble clic en la bolita quita el quiebro', vuelta === 1, vuelta);
    }
  }

  /* 8 · las piezas de conversión BCD están en la paleta, en su grupo.
     Se busca el grupo por la pieza y no por el rótulo, que cambia con
     el idioma. */
  const bcd = await page.evaluate(() => {
    const g = [...document.querySelectorAll('#palette .pal-group')]
      .find(el => el.querySelector('[data-lib="bintobcd"]'));
    return g ? { head: g.querySelector('.pal-head').textContent.trim(),
      libs: [...g.querySelectorAll('[data-lib]')].map(b => b.dataset.lib) } : { head: '', libs: [] };
  });
  check('el grupo «Conversión BCD» trae Bin→BCD y BCD→7seg',
    /BCD/.test(bcd.head) && bcd.libs.includes('bintobcd') && bcd.libs.includes('bcd7'), bcd);

  /* 9 · cero errores de consola */
  check('sin errores de consola', errs.length === 0, errs.slice(0, 4));

  console.log(`\nResultado: ${ok} ok, ${ko} fallidos`);
  await browser.close();
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
