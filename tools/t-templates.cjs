/* Sonda de las plantillas de proyecto (plan 03 · R6).

   Abre la portada, pulsa «Plantillas», comprueba que el selector trae
   todas las de los cuatro entornos (las de `ejemplos/index.json` y las de
   `ejemplos/entornos.json`: se cuentan de los ficheros, no a mano) con su
   nivel y su tiempo, filtra por nivel y por entorno, y abre dos: una
   digital (tabla cargada en Digitales) y una de Análisis de circuitos
   (el ejemplo cargado en circuitos.html).

   Usa `BW_URL` (por defecto el 3000). */
const { chromium } = require('./_pw.cjs');
/* El aviso de la transición de vista al navegar no es un fallo de la
   aplicación (AGENTS.md §5): se filtra con el módulo, como en t-lessons. */
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 940 } });
  const errs = [];
  page.on('pageerror', e => { if (!esRuidoDeNavegacion(e)) errs.push(String(e)); });
  page.on('console', m => { if (m.type() === 'error' && !esRuidoDeNavegacion(m.text())) errs.push(m.text()); });

  await page.addInitScript(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });

  await page.goto(BASE + '/home.html', { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  check('la portada ofrece «Plantillas»', await page.locator('#btnTemplates').count() === 1);

  /* El menú lateral nace cerrado: se abre con «Empezar», igual que lo abre
     una persona. Pulsar el botón sin abrirlo no se puede (no es visible). */
  await page.click('#btnPlay');
  await page.waitForTimeout(500);

  /* Los iconos de las puertas del menú, todos del mismo tamaño. El de
     «Plantillas» salió un día de 332 px porque su clase no tenía CSS, y
     ninguna comprobación del DOM lo vio: aquí se mide lo que se pinta. */
  const icos = await page.evaluate(() =>
    [...document.querySelectorAll('.lnd-nav .lnd-ico svg')].map(s => {
      const r = s.getBoundingClientRect();
      const item = s.closest('.lnd-item');
      return { item: item && (item.id || item.className), w: Math.round(r.width), h: Math.round(r.height) };
    }));
  check('el menú tiene los iconos de sus cuatro puertas', icos.length >= 4, icos);
  check('ningún icono del menú pasa de 24 px', icos.every(i => i.w > 0 && i.w <= 24 && i.h <= 24), icos);
  const tplBox = await page.evaluate(() => {
    const b = document.getElementById('btnTemplates').getBoundingClientRect();
    const m = document.querySelector('.lnd-item-main').getBoundingClientRect();
    return { h: Math.round(b.height), hMain: Math.round(m.height), w: Math.round(b.width), wMain: Math.round(m.width) };
  });
  check('«Plantillas» tiene la forma de las otras puertas',
    Math.abs(tplBox.h - tplBox.hMain) <= 8 && Math.abs(tplBox.w - tplBox.wMain) <= 2, tplBox);

  await page.click('#btnTemplates');
  await page.waitForTimeout(600);

  const cards = await page.evaluate(() => {
    const dlg = document.getElementById('tplDlg');
    return {
      abierto: !!(dlg && dlg.open),
      n: document.querySelectorAll('.tpl-card').length,
      titulos: [...document.querySelectorAll('.tpl-title')].map(h => h.textContent.trim()),
      niveles: [...document.querySelectorAll('.tpl-lv')].map(s => s.textContent.trim()),
      minutos: [...document.querySelectorAll('.tpl-min')].map(s => s.textContent.trim()),
      aprendes: [...document.querySelectorAll('.tpl-learn')].map(s => s.textContent.trim()),
      claves: [...document.querySelectorAll('.tpl-key')].map(s => s.textContent.trim())
    };
  });
  /* Lo que debería haber: lo que dicen los dos ficheros de plantillas. */
  const datos = await page.evaluate(async () => {
    const leer = async f => ((await (await fetch('ejemplos/' + f, { cache: 'no-cache' })).json()).items || []);
    const proyectos = (await leer('index.json')).map(it => ({ env: it.kind === 'analog' ? 'traductor' : 'digital', level: it.level }));
    const enlaces = (await leer('entornos.json')).map(it => ({ env: it.env, level: it.level }));
    return proyectos.concat(enlaces);
  });
  const total = datos.length;
  const porEntorno = e => datos.filter(d => d.env === e).length;
  const avanzadas = datos.filter(d => d.level === 'advanced').length;

  check('el selector se abre', cards.abierto, cards);
  check(`con todas las plantillas de los ficheros (${total})`, cards.n === total && total >= 14, { n: cards.n, total });
  check('de los cuatro entornos', ['traductor', 'digital', 'simulador', 'circuitos'].every(e => porEntorno(e) > 0),
    ['traductor', 'digital', 'simulador', 'circuitos'].map(e => e + ':' + porEntorno(e)));
  check('cada una con su nivel', cards.niveles.length === total && cards.niveles.every(Boolean), cards.niveles);
  check('y su tiempo estimado', cards.minutos.length === total && cards.minutos.every(m => /\d/.test(m)), cards.minutos);

  /* El orden que se pinta (V6.05): de más fácil a más difícil, sin saltos.
     Se miran las tarjetas de verdad, en el orden del DOM: la lista iba
     10, 20, 30, 60 y volvía a 10 porque se agrupaba por entorno. */
  const NIVEL = { 'Principiante': 0, 'Intermedio': 1, 'Avanzado': 2 };
  const orden = cards.niveles.map((n, i) => ({ n, r: NIVEL[n], m: parseInt(cards.minutos[i], 10) }));
  const baja = orden.find((x, i) => i > 0 &&
    (x.r < orden[i - 1].r || (x.r === orden[i - 1].r && x.m < orden[i - 1].m)));
  check('la lista va de menos a más sin bajar de nivel ni de tiempo', !baja,
    baja ? { posicion: orden.indexOf(baja), antes: orden[orden.indexOf(baja) - 1], ahora: baja } : orden.length);
  check('empieza por la más corta y acaba por la más larga',
    orden[0] && orden[0].m === Math.min(...orden.map(x => x.m)) &&
    orden[orden.length - 1].m === Math.max(...orden.map(x => x.m)),
    { primera: orden[0], ultima: orden[orden.length - 1] });

  /* La ficha (V6.03): qué se aprende y qué pieza es la clave, en todas. */
  check('cada tarjeta dice qué se aprende', cards.aprendes.length === total && cards.aprendes.every(x => x.length > 15),
    { hay: cards.aprendes.length, total });
  check('y cuál es la pieza clave', cards.claves.length === total && cards.claves.every(x => x.length > 5),
    { hay: cards.claves.length, total });

  /* Filtro por nivel: sólo quedan las avanzadas (BCD entre ellas). */
  await page.click('#tplFilter [data-level="advanced"]');
  await page.waitForTimeout(300);
  const filtrado = await page.evaluate(() => ({
    n: document.querySelectorAll('.tpl-card').length,
    niveles: [...document.querySelectorAll('.tpl-lv')].map(s => s.textContent.trim()),
    titulos: [...document.querySelectorAll('.tpl-title')].map(h => h.textContent.trim())
  }));
  check('el filtro por nivel deja sólo las avanzadas',
    filtrado.n === avanzadas && filtrado.niveles.every(l => l === 'Avanzado') && filtrado.titulos.some(t => /BCD/i.test(t)), { ...filtrado, avanzadas });

  await page.click('#tplFilter [data-level="all"]');
  await page.waitForTimeout(300);

  /* Filtro por entorno: cada botón deja las suyas y sólo las suyas. */
  const porFiltro = {};
  for (const e of ['traductor', 'digital', 'simulador', 'circuitos']) {
    await page.click(`#tplEnv [data-env="${e}"]`);
    await page.waitForTimeout(200);
    porFiltro[e] = await page.evaluate(env => {
      const c = [...document.querySelectorAll('.tpl-card')];
      return { n: c.length, suyas: c.every(x => x.dataset.env === env) };
    }, e);
  }
  check('el filtro por entorno deja las de cada entorno',
    Object.entries(porFiltro).every(([e, r]) => r.suyas && r.n === porEntorno(e)), porFiltro);
  await page.click('#tplEnv [data-env="all"]');
  await page.waitForTimeout(300);

  /* Abrir «Semisumador»: navega a Digitales con la tabla cargada. */
  const abierto = await page.evaluate(async () => {
    const cards = [...document.querySelectorAll('.tpl-card')];
    const card = cards.find(c => /Semisumador/i.test(c.textContent));
    if (!card) return false;
    card.querySelector('.tpl-open').click();
    return true;
  });
  check('se puede pulsar «Abrir» en una plantilla', abierto === true);

  await page.waitForURL(/digital\.html/, { timeout: 8000 }).catch(() => null);
  await page.waitForTimeout(1600);

  const cargado = await page.evaluate(() => {
    const raw = localStorage.getItem('wireboard.digital.table.v1');
    const t = raw ? JSON.parse(raw) : null;
    return {
      url: location.pathname,
      nVars: t && t.nVars,
      nOuts: t && t.nOuts,
      filas: t && t.cells ? t.cells.length : 0,
      primera: t && t.cells ? t.cells[0] : null,
      ultima: t && t.cells ? t.cells[t.cells.length - 1] : null
    };
  });
  check('abre la plantilla en Digitales', /digital\.html$/.test(cargado.url), cargado);
  check('con la tabla del semisumador (2 variables, 2 salidas)',
    cargado.nVars === 2 && cargado.nOuts === 2 && cargado.filas === 4, cargado);
  check('y las filas son las del semisumador',
    JSON.stringify(cargado.primera) === '[0,0]' && JSON.stringify(cargado.ultima) === '[0,1]', cargado);

  /* Y una de Análisis de circuitos: abre su entorno con el ejemplo. */
  await page.goto(BASE + '/home.html', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  await page.click('#btnTemplatesMain');
  await page.waitForTimeout(500);
  await page.click('#tplEnv [data-env="circuitos"]');
  await page.waitForTimeout(200);
  const rlc = await page.evaluate(() => {
    const card = [...document.querySelectorAll('.tpl-card')].find(c => /RLC/i.test(c.textContent));
    if (!card) return false;
    card.querySelector('.tpl-open').click();
    return true;
  });
  check('se puede abrir una plantilla de Análisis de circuitos', rlc === true);
  await page.waitForURL(/circuitos\.html/, { timeout: 8000 }).catch(() => null);
  await page.waitForTimeout(1500);
  const ca = await page.evaluate(() => ({
    url: location.pathname,
    ejemplo: (document.getElementById('exampleSel') || {}).value,
    estado: (document.getElementById('status') || {}).textContent || ''
  }));
  check('abre el RLC serie resuelto en CA', /circuitos\.html$/.test(ca.url) && ca.ejemplo === 'rlc' && /CA/.test(ca.estado), ca);

  /* ---------- V6.06 · ninguna plantilla rota ----------
     Las 40, abiertas por el camino del alumno: las de `entornos.json`
     entrando por su URL y las de `index.json` pulsando su tarjeta en el
     selector. No basta con que la página conteste: se exige **cero**
     errores de consola y que el contenido pedido llegue de verdad —el
     desplegable con el id, la tabla con sus variables y salidas, el IDE
     con el sketch o el esquema con piezas—.

     Cada una se abre en un **contexto nuevo**, que es el alumno que
     llega sin nada guardado. Con una sola pestaña no vale: la app guarda
     su circuito al salir, así que al abrir la siguiente encuentra trabajo
     guardado y pregunta antes de pisarlo —con la pregunta en pantalla no
     carga nada y la plantilla parece rota sin estarlo—. Eso se vio aquí:
     siete de las ocho del Simulador «fallaban» con el ejemplo anterior en
     el desplegable. */
  const todas = await page.evaluate(async () => {
    const leer = async f => ((await (await fetch('ejemplos/' + f, { cache: 'no-cache' })).json()).items || []);
    const proyectos = (await leer('index.json')).map(it => ({ file: it.file, titulo: (it.title && it.title.es) || it.file }));
    const enlaces = (await leer('entornos.json')).map(it => ({ href: it.href, titulo: (it.title && it.title.es) || it.href }));
    return proyectos.concat(enlaces);
  });
  const rotas = [];
  for (const t of todas) {
    const ctx = await browser.newContext();
    const pg = await ctx.newPage();
    const suyos = [];
    pg.on('pageerror', e => { if (!esRuidoDeNavegacion(e)) suyos.push(String(e.message).slice(0, 80)); });
    pg.on('console', m => { if (m.type() === 'error' && !esRuidoDeNavegacion(m.text())) suyos.push(m.text().slice(0, 80)); });
    await ctx.addInitScript(() => {
      try { localStorage.setItem('wireboard.lang.v1', 'es'); localStorage.setItem('wireboard.tutorial.v1', '1'); } catch (_) { /* nada */ }
    });
    let llego = false;
    let visto = null;
    try {
      /* Todas por el mismo camino que el alumno: la portada, el selector y
         su tarjeta. Antes las de `entornos.json` entraban por su URL, y así
         la tarjeta de 28 de las 40 no la pulsaba nadie —el manifiesto de
         I-2 lo cazó: `data-open=3` decía tener sonda y su evidencia no la
         tenía—. Pulsar la tarjeta prueba además que lleva donde dice. */
      await pg.goto(BASE + '/home.html', { waitUntil: 'load' });
      await pg.waitForTimeout(600);
      await pg.click('#btnTemplatesMain');
      await pg.waitForTimeout(400);
      const pulsado = await pg.evaluate(tit => {
        const card = [...document.querySelectorAll('.tpl-card')]
          .find(c => ((c.querySelector('.tpl-title') || {}).textContent || '').trim() === tit);
        if (!card) return false;
        card.querySelector('.tpl-open').click();
        return true;
      }, t.titulo);
      if (!pulsado) { rotas.push({ plantilla: t.titulo, motivo: 'no está su tarjeta' }); continue; }
      await pg.waitForURL(u => !/home\.html$/.test(u.pathname), { timeout: 8000 }).catch(() => null);
      await pg.waitForTimeout(900);
      if (t.href) {
        const pedido = new URLSearchParams(t.href.slice(t.href.indexOf('?') + 1)).get('ejemplo');
        visto = await pg.evaluate(() => {
          const sel = document.getElementById('exampleSel');
          const cuerpo = document.getElementById('digBody');
          const ta = document.querySelector('#view-ide .ide-ta');
          return {
            url: location.pathname,
            ejemplo: sel ? sel.value : '',
            vista: cuerpo ? cuerpo.getAttribute('data-view') : '',
            codigo: ta ? ta.value.length : 0,
            piezas: document.querySelectorAll('.comp, g[data-comp], canvas').length
          };
        });
        if (/^(circuitos|simulador)\.html/.test(t.href)) llego = visto.ejemplo === pedido;
        else if (/^digital\.html/.test(t.href)) llego = visto.vista === 'ide' && visto.codigo > 20;
        else llego = visto.piezas > 0;
      } else {
        const tabla = await pg.evaluate(async f => {
          const p = await (await fetch('ejemplos/' + f, { cache: 'no-cache' })).json();
          const raw = localStorage.getItem('wireboard.digital.table.v1');
          const tb = raw ? JSON.parse(raw) : null;
          return {
            fichero: p.digital && p.digital.table ? { nVars: p.digital.table.nVars, nOuts: p.digital.table.nOuts, filas: (p.digital.table.cells || []).length } : null,
            puesto: tb ? { nVars: tb.nVars, nOuts: tb.nOuts, filas: (tb.cells || []).length } : null
          };
        }, t.file);
        visto = tabla.puesto;
        llego = !!tabla.fichero && !!tabla.puesto &&
          tabla.puesto.nVars === tabla.fichero.nVars &&
          tabla.puesto.nOuts === tabla.fichero.nOuts &&
          tabla.puesto.filas === tabla.fichero.filas;
      }
    } catch (e) { visto = String(e.message).split('\n')[0].slice(0, 70); }
    finally { await ctx.close().catch(() => {}); }
    if (!llego || suyos.length) {
      rotas.push({ plantilla: t.titulo, motivo: suyos.length ? 'error de consola: ' + suyos[0] : 'no llega el contenido', visto });
    }
    errs.push(...suyos);
  }
  check(`las ${todas.length} plantillas abren sin un solo error de carga`, todas.length === 40 && rotas.length === 0,
    { rotas: rotas.slice(0, 6), total: todas.length });

  check('0 errores de consola', errs.length === 0, errs.slice(0, 3));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
