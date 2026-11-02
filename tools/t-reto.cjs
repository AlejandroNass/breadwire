/* Sonda de los retos (V6.07 · plan 06 · N-01).

   Recorre lo que hace un alumno: abre la portada, entra en «Plantillas»,
   cambia a la pestaña «Retos», mira que están los 20 con su nivel y su
   tiempo, empieza uno, rellena la tabla y pulsa «Comprobar» —y tiene que
   salir «¡Correcto!»—. Después empieza otro y comprueba sin rellenar, que
   tiene que salir el fallo con la fila señalada.

   La corrección no se simula: la hace `js/challenge.js`, el mismo módulo
   que usa la barra. Aquí se comprueba que la barra lo llama, que pinta el
   resultado y que el acierto se apunta.

   Usa `BW_URL` (por defecto el 3000). */
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

/* La solución de un reto, leída del banco. */
async function solucion(page, id) {
  return page.evaluate(async rid => {
    const j = await (await fetch('ejemplos/retos/index.json', { cache: 'no-cache' })).json();
    const ch = (j.items || []).find(x => x.id === rid);
    return ch ? { cells: ch.check.cells, nVars: ch.check.nVars, nOuts: ch.check.nOuts, title: ch.title.es } : null;
  }, id);
}

/* Rellena la tabla de la verdad pulsando las casillas que van a 1, como
   una persona. Cada pulsación repinta la tabla, así que se busca la casilla
   otra vez en cada clic. */
async function rellenar(page, cells) {
  for (let r = 0; r < cells.length; r++) {
    for (let o = 0; o < cells[r].length; o++) {
      if (cells[r][o] !== 1) continue;
      const sel = `.dt-y[data-row="${r}"][data-out="${o}"]`;
      if (!(await page.locator(sel).count())) return 'no está la casilla ' + r + '/' + o;
      await page.locator(sel).first().click();
      await page.waitForTimeout(40);
    }
  }
  return '';
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = [];
  page.on('pageerror', e => { if (!esRuidoDeNavegacion(e)) errs.push(String(e.message)); });
  page.on('console', m => { if (m.type() === 'error' && !esRuidoDeNavegacion(m.text())) errs.push(m.text()); });
  await page.addInitScript(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });

  await page.goto(BASE + '/home.html', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  await page.click('#btnTemplatesMain');
  await page.waitForTimeout(500);
  await page.click('#tplMode [data-mode="challenges"]');
  await page.waitForTimeout(400);

  const banco = await page.evaluate(async () => {
    const j = await (await fetch('ejemplos/retos/index.json', { cache: 'no-cache' })).json();
    return (j.items || []).map(x => ({ id: x.id, level: x.level, minutes: x.minutes, title: x.title.es }));
  });
  const tarjetas = await page.evaluate(() => [...document.querySelectorAll('.tpl-card')].map(c => ({
    titulo: (c.querySelector('.tpl-title') || {}).textContent || '',
    nivel: (c.querySelector('.tpl-lv') || {}).textContent || '',
    minutos: (c.querySelector('.tpl-min') || {}).textContent || '',
    enunciado: (c.querySelector('.tpl-note') || {}).textContent || ''
  })));

  check(`el selector enseña los ${banco.length} retos`, tarjetas.length === banco.length && banco.length === 20,
    { tarjetas: tarjetas.length, banco: banco.length });
  check('cada reto con su nivel, su tiempo y su enunciado',
    tarjetas.every(t => t.titulo && t.nivel && /\d/.test(t.minutos) && t.enunciado.length > 15), tarjetas.slice(0, 2));

  /* El filtro por nivel, con los retos: avanzados y sólo avanzados. */
  await page.click('#tplFilter [data-level="advanced"]');
  await page.waitForTimeout(300);
  const avanzados = await page.evaluate(() => ({
    n: document.querySelectorAll('.tpl-card').length,
    niveles: [...document.querySelectorAll('.tpl-lv')].map(s => s.textContent.trim())
  }));
  check('el filtro «Avanzado» deja los avanzados',
    avanzados.n === banco.filter(x => x.level === 'advanced').length && avanzados.niveles.every(l => l === 'Avanzado'),
    avanzados);
  await page.click('#tplFilter [data-level="all"]');
  await page.waitForTimeout(300);

  /* --- un reto, resuelto de verdad --------------------------------- */
  const objetivo = 'xnor-2';
  const empezo = await page.evaluate(tit => {
    const card = [...document.querySelectorAll('.tpl-card')]
      .find(c => ((c.querySelector('.tpl-title') || {}).textContent || '').trim() === tit);
    if (!card) return false;
    card.querySelector('.tpl-open').click();
    return true;
  }, banco.find(x => x.id === objetivo).title);
  check('se puede empezar un reto desde el selector', empezo === true);

  await page.waitForURL(/digital\.html/, { timeout: 8000 }).catch(() => null);
  await page.waitForTimeout(1400);

  const barra = await page.evaluate(() => {
    const b = document.getElementById('bwChallengeBar');
    return b ? { hay: true, texto: b.innerText.replace(/\s+/g, ' ').slice(0, 200), hash: location.hash } : { hay: false, hash: location.hash };
  });
  check('el reto abre la barra con su enunciado', barra.hay && /XNOR/i.test(barra.texto) && /reto=/.test(barra.hash), barra);

  const sol = await solucion(page, objetivo);
  check('la tabla de arranque es la del reto (2 variables, 1 salida)', !!sol && sol.nVars === 2 && sol.nOuts === 1, sol && { nVars: sol.nVars, nOuts: sol.nOuts });

  /* Sin rellenar, «Comprobar» tiene que fallar: no hay aprobado gratis. */
  await page.click('#bwChallengeBar [data-act="check"]');
  await page.waitForTimeout(300);
  const vacio = await page.evaluate(() => {
    const b = document.getElementById('bwChallengeBar');
    return { pasa: !!b.querySelector('.ch-pass'), falla: (b.querySelector('.ch-fail') || {}).textContent || '', filas: b.querySelectorAll('.ch-faults li').length };
  });
  check('con la tabla vacía no aprueba, y dice por qué', !vacio.pasa && /%/.test(vacio.falla) && vacio.filas > 0, vacio);

  /* Rellenada con la solución, «Comprobar» tiene que aprobar. */
  const problema = await rellenar(page, sol.cells);
  check('se pueden pulsar las casillas de la tabla', problema === '', problema);
  await page.click('#bwChallengeBar [data-act="check"]');
  await page.waitForTimeout(400);
  const hecho = await page.evaluate(() => {
    const b = document.getElementById('bwChallengeBar');
    let guardados = [];
    try { guardados = JSON.parse(localStorage.getItem('wireboard.challenge.done.v1') || '[]'); } catch (_) { guardados = []; }
    return { pasa: (b.querySelector('.ch-pass') || {}).textContent || '', falla: !!b.querySelector('.ch-fail'), guardados };
  });
  check('la solución correcta se aprueba sola', /Correcto/i.test(hecho.pasa) && !hecho.falla, hecho);
  check('y el acierto queda apuntado', hecho.guardados.indexOf(objetivo) !== -1, hecho.guardados);

  /* --- otro reto, sin contestar ----------------------------------- */
  /* Se empieza desde el selector, como el primero: así el arranque es el
     del reto (tres variables) y el fallo que salga es el de las casillas,
     no el de una tabla que se quedó del reto anterior. */
  await page.goto(BASE + '/home.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  /* El reto anterior dejó una tabla guardada y la app pregunta antes de
     pisarla: con la pregunta en pantalla la tarjeta no navega. Se borra lo
     que hay en Digitales —el alumno que empieza un reto no tiene nada— y
     se deja el idioma, que si no la página vuelve al inglés. */
  await page.evaluate(() => {
    for (const k of ['wireboard.digital.table.v1', 'wireboard.digital.circuit.v1', 'wireboard.digital.lab.v1']) {
      try { localStorage.removeItem(k); } catch (_) { /* nada */ }
    }
  });
  await page.click('#btnTemplatesMain');
  await page.waitForTimeout(400);
  await page.click('#tplMode [data-mode="challenges"]');
  await page.waitForTimeout(400);
  const otro = await page.evaluate(tit => {
    const card = [...document.querySelectorAll('.tpl-card')]
      .find(c => ((c.querySelector('.tpl-title') || {}).textContent || '').trim() === tit);
    if (!card) return false;
    card.querySelector('.tpl-open').click();
    return true;
  }, banco.find(x => x.id === 'and-3').title);
  check('se puede empezar un segundo reto', otro === true);
  await page.waitForURL(/digital\.html/, { timeout: 8000 }).catch(() => null);
  await page.waitForTimeout(1400);
  await page.click('#bwChallengeBar [data-act="check"]');
  await page.waitForTimeout(300);
  const casi = await page.evaluate(() => {
    const b = document.getElementById('bwChallengeBar');
    return {
      hay: !!b,
      pasa: !!b.querySelector('.ch-pass'),
      pct: ((b.querySelector('.ch-fail') || {}).textContent || '').trim(),
      pistas: b.querySelectorAll('.ch-hints li').length
    };
  });
  check('un reto distinto también abre su barra y corrige', casi.hay && !casi.pasa && /%/.test(casi.pct), casi);
  check('al fallar aparece una pista', casi.pistas >= 1, casi);

  check('0 errores de consola', errs.length === 0, errs.slice(0, 3));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
