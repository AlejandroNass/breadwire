'use strict';
/* ============================================================
   Auditoría de botones: ¿sirve cada botón de la página?
   ------------------------------------------------------------
   La usan `t-buttons.cjs` (páginas del traductor y la portada) y
   `t-buttons-digital.cjs` (el entorno digital, que tiene ochenta).

   Qué hace, por cada botón visible:

     1. recarga la página con un estado conocido (idioma español, tutorial
        visto y, en las vistas de placa, un circuito montado);
     2. engancha un `MutationObserver` al `body` y cuenta los cambios;
     3. pulsa el botón;
     4. lo declara **vivo** si pasó algo observable: cambios en el DOM,
        cambio de URL, un diálogo, una descarga o una pestaña nueva.

   Si no pasa nada en 250 ms, el botón no hace nada: o sobra, o perdió su
   escucha. Los que no se ven (menús y paneles cerrados) no se pulsan aquí:
   de esos se encargan `t-menu` y `t-menu-all`, que abren el menú antes, y
   `t-gear`, que abre la tuerca de configuración y los desplegables de la
   barra y los prueba uno por uno. Los acordeones de la paleta sí se abren,
   porque son la herramienta principal del editor.

   Se recarga entre botón y botón a propósito: pulsar «Borrar» y seguir
   con el resto dejaría la página sin circuito y el siguiente botón
   parecería muerto sin serlo. Y si una pulsación se lleva la pestaña por
   delante (Chrome la mata al quedarse sin memoria tras muchas recargas),
   se levanta un contexto nuevo y se sigue: una sonda no puede quedarse a
   medias por eso.
   ============================================================ */
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const SELECTOR = 'button, [role="button"], .tool, [data-act]';

/* La pasada completa no cabe en el presupuesto de una sonda. Con `BW_PAGES`
   se auditan sólo las páginas que se le piden (por trozo de nombre), y con
   `BW_PRESUPUESTO` (segundos) se corta a tiempo: lo que no se llegó a pulsar
   se cuenta aparte, nunca como botón muerto. */
const SOLO = (process.env.BW_PAGES || '').split(',').map(s => s.trim()).filter(Boolean);
const PRESUPUESTO = (Number(process.env.BW_PRESUPUESTO) || 0) * 1000;

const SEED = () => {
  try {
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.locked.v1', 'false');
    /* Un circuito pequeño y válido, para que las herramientas de la placa
       tengan algo que mover. */
    localStorage.setItem('wireboard.netlist.v1', JSON.stringify({
      components: [
        { ref: 'V1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } },
        { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N3' } },
        { ref: 'D1', type: 'led', pins: { A: 'N3', K: 'N2' } }
      ],
      nets: { N1: ['V1.+', 'R1.1'], N2: ['V1.-', 'D1.K'], N3: ['R1.2', 'D1.A'] }
    }));
  } catch (_) { /* nada */ }
};

/* La paleta del editor agrupa las piezas en acordeones: lo que está dentro
   de un grupo plegado no lo puede pulsar nadie. Se abren todos antes de
   inventariar, que es lo que hace un usuario cuando busca una pieza.

   Ojo con el alcance: `[aria-expanded]` lo llevan también los botones de la
   barra de menús del entorno digital, y abrirlos despliega un menú que tapa
   la fila de pestañas — con eso, la pestaña dejaba de poder pulsarse y la
   sonda se quedaba esperando. Sólo se despliega lo que está dentro de la
   paleta, y al final se cierra cualquier menú que hubiera quedado abierto. */
async function expandir(page) {
  return page.evaluate(() => {
    let k = 0;
    document.querySelectorAll('#palette [aria-expanded="false"], .pgroup.closed').forEach(el => {
      const cab = el.matches('[aria-expanded="false"]') ? el : el.querySelector('.phead');
      if (cab) { cab.click(); k++; }
    });
    return k;
  });
}

async function inventario(page) {
  return page.evaluate(sel => {
    return [...document.querySelectorAll(sel)].map((el, i) => {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      /* El panel de la tuerca y los desplegables de la barra tienen su
         propia auditoría (`t-gear`), que los abre, despliega sus grupos y
         prueba también la segunda pestaña. Aquí se apartan enteros:
         cerrados siguen teniendo caja, y sus botones se colaban como «sin
         efecto» por estar dentro de un panel que nadie ha abierto. */
      const delPanel = !!el.closest('#settingsPop') || !!el.closest('.dd-pop');
      const caja = !delPanel && r.width > 2 && r.height > 2 && st.display !== 'none' &&
        st.visibility !== 'hidden' && st.opacity !== '0' && !el.closest('[hidden]');
      /* Un panel cerrado sigue teniendo caja: está plegado fuera de la
         vista o tapado. Si el botón no cae dentro de la ventana, no lo
         puede pulsar nadie. (Antes se colaban así los idiomas y los temas
         del panel de la tuerca, y salían como «sin efecto».) */
      const dentro = r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      /* `elementFromPoint` distingue «se ve» de «está tapado o recortado
         por un grupo plegado»: lo segundo no lo puede pulsar nadie. */
      let tapado = false;
      if (caja && dentro && r.top >= 0 && r.bottom <= innerHeight) {
        const enc = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        tapado = !!enc && enc !== el && !el.contains(enc) && !enc.contains(el);
      }
      const nombre = (el.getAttribute('aria-label') || el.getAttribute('title') ||
        el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48);
      return {
        i, visible: caja && dentro && !tapado, tapado,
        disabled: !!el.disabled || el.getAttribute('aria-disabled') === 'true',
        id: el.id || '', tag: el.tagName.toLowerCase(),
        clase: typeof el.className === 'string' ? el.className : '',
        nombre
      };
    });
  }, SELECTOR);
}

/* Pulsa el botón i de la página y dice qué pasó. */
async function probar(page, i) {
  /* El inventario se hizo con la página recién cargada, pero antes de cada
     pulsación se recarga: un botón que vivía dentro de un panel que nace
     cerrado (el de ejemplos de la portada, el del asistente) ya no está en
     pantalla. Eso no es un botón muerto —nadie puede pulsarlo en ese
     estado—, así que se aparta y se informa como «no visible», que es lo
     que hay que mirar a mano. */
  let caja = null;
  try { caja = await page.locator(SELECTOR).nth(i).boundingBox({ timeout: 800 }); } catch (_) { /* no está */ }
  if (!caja || caja.width < 2 || caja.height < 2) {
    return { vivo: false, forzado: false, noVisible: true, hits: 0, urlCambio: false, navego: 0, dialogo: 0, descarga: 0, ventana: 0, error: null };
  }

  await page.evaluate(() => {
    window.__hits = 0;
    if (window.__obs) window.__obs.disconnect();
    window.__obs = new MutationObserver(lista => { window.__hits += lista.length; });
    window.__obs.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  const antes = page.url();
  let dialogo = 0, descarga = 0, ventana = 0, navego = 0;
  /* Un `confirm()` sin contestar deja la pestaña bloqueada y la sonda se
     queda esperando para siempre (así se colgó la primera pasada en
     `simulador.html`). Se cuenta y se cancela: basta para saber que el
     botón pregunta algo, y la página sigue viva para el siguiente. */
  const onDialog = d => { dialogo++; try { d.dismiss(); } catch (_) { /* ya cerró */ } };
  /* Cambiar de idioma o de tema recarga la MISMA dirección: sin esto, la
     comparación de URL decía «no pasó nada» y el botón parecía muerto. */
  const onNav = () => { navego++; };
  const onDownload = () => { descarga++; };
  const onPage = () => { ventana++; };
  page.on('dialog', onDialog);
  page.on('download', onDownload);
  page.on('framenavigated', onNav);
  page.context().on('page', onPage);

  let error = null;
  let forzado = false;
  try {
    await page.locator(SELECTOR).nth(i).click({ timeout: 2000 });
  } catch (_) {
    /* Tapado o fuera de la vista: se pulsa igual para saber si su escucha
       sigue viva. No cuenta como «se puede usar», pero distingue un botón
       muerto de uno escondido. */
    try {
      await page.locator(SELECTOR).nth(i).click({ timeout: 2000, force: true });
      forzado = true;
    } catch (e) {
      error = String(e.message || e).split('\n')[0].slice(0, 90);
    }
  }

  let hits = 0;
  if (!error) {
    try { await page.waitForTimeout(250); } catch (e) { error = 'la pestaña se cerró al pulsar'; }
    try { hits = await page.evaluate(() => window.__hits || 0); } catch (_) { /* navegó */ }
  }

  const urlCambio = (() => { try { return page.url() !== antes; } catch (_) { return false; } })();

  try { page.off('dialog', onDialog); } catch (_) { /* ya no está */ }
  try { page.off('download', onDownload); } catch (_) { /* ya no está */ }
  try { page.off('framenavigated', onNav); } catch (_) { /* ya no está */ }
  try { page.context().off('page', onPage); } catch (_) { /* ya no está */ }

  const vivo = !error && (hits > 0 || urlCambio || navego > 0 || dialogo > 0 || descarga > 0 || ventana > 0);
  return { vivo, forzado, noVisible: false, hits, urlCambio, navego, dialogo, descarga, ventana, error };
}

/**
 * Audita un grupo de páginas o de escenarios.
 *
 * Cada entrada puede ser:
 *   · `'protoboard.html'` — la página tal como nace; o
 *   · `{ pagina, nombre, preparar }` — la página después de preparar un
 *     estado (abrir una pestaña, colocar una pieza). Hace falta en las
 *     vistas que tienen varias pestañas: los botones de la pestaña que no
 *     está abierta no los ve nadie, y sin esto se quedaban sin probar.
 *
 * @param {string} nombre  etiqueta del grupo, para el informe
 * @param {(string|{pagina:string,nombre?:string,preparar?:Function})[]} paginas
 */
async function auditar(nombre, paginas) {
  const clave = p => (typeof p === 'string' ? p : p.pagina);
  const objetivo = SOLO.length ? paginas.filter(p => SOLO.some(s => clave(p).indexOf(s) >= 0)) : paginas;
  if (!objetivo.length) {
    console.log(`  ninguna página coincide con BW_PAGES=${SOLO.join(',')}`);
    process.exit(1);
  }
  const browser = await chromium.launch({ channel: 'chrome' });
  const filas = [];
  const muertos = [];
  const tapados = [];
  const noVisibles = [];
  const conError = [];
  let vivos = 0, ocultos = 0, desactivados = 0, saltados = 0, omitidos = 0;
  const t0 = Date.now();

  for (const esc of objetivo) {
    const pagina = clave(esc);
    const rotulo = typeof esc === 'string' ? pagina : (esc.nombre || pagina);
    const preparar = typeof esc === 'string' ? null : esc.preparar;
    /* Botones ya probados en otro escenario de la misma página (la paleta,
       por ejemplo, se prueba una vez y no en las cinco pestañas). Puede ser
       una lista de identificadores o una función que recibe el botón. */
    const omitir = typeof esc === 'string' ? null : (esc.omitir || null);
    const seOmite = b => !!omitir && (typeof omitir === 'function'
      ? omitir(b)
      : omitir.includes(b.id));
    let ctx = null, page = null;
    const errs = [];
    let onErr = null, onConsole = null;

    const abrirContexto = async () => {
      if (ctx) { try { await ctx.close(); } catch (_) { /* ya no */ } }
      ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
      await ctx.addInitScript(SEED);
      page = await ctx.newPage();
      page.on('filechooser', fc => fc.setFiles([]).catch(() => {}));
      errs.length = 0;
      onErr = e => { if (!esRuidoDeNavegacion(e.message)) errs.push(e.message); };
      onConsole = m => { if (m.type() === 'error') errs.push(m.text()); };
      page.on('pageerror', onErr);
      page.on('console', onConsole);
    };

    const ir = async () => {
      await page.goto(BASE + '/' + pagina, { waitUntil: 'load', timeout: 20000 });
      await page.waitForTimeout(450);
      await expandir(page);
      await page.waitForTimeout(120);
      if (preparar) { await preparar(page); await page.waitForTimeout(200); }
    };

    await abrirContexto();
    await ir();
    const lista = await inventario(page);
    const visibles = lista.filter(b => b.visible && !b.disabled);
    ocultos += lista.filter(b => !b.visible).length;
    desactivados += lista.filter(b => b.visible && b.disabled).length;

    process.stdout.write(`  · ${rotulo}: ${lista.length} botones, ${visibles.length} a pulsar…`);

    let okPagina = 0;
    let vueltas = 0;
    let sinTiempo = 0;
    let escondidos = 0;
    let omitidosAqui = 0;
    for (const b of visibles) {
      if (seOmite(b)) { omitidos++; omitidosAqui++; continue; }
      if (PRESUPUESTO && Date.now() - t0 > PRESUPUESTO) { saltados++; sinTiempo++; continue; }
      /* Un contexto nuevo cada 30 pulsaciones: Chrome acumula memoria con
         las recargas y a la larga se lleva la pestaña por delante. */
      if (vueltas && vueltas % 30 === 0) await abrirContexto();
      vueltas++;

      try {
        await ir();
      } catch (e) {
        await abrirContexto();          /* la pestaña murió: se levanta otra */
        await ir();
      }
      errs.length = 0;
      const r = await probar(page, b.i);
      const etiqueta = `${rotulo} · ${b.id || b.tag} · «${b.nombre}»`;
      if (r.vivo) { okPagina++; if (r.forzado) tapados.push(etiqueta); }
      else if (r.noVisible) { noVisibles.push(etiqueta); escondidos++; }
      else muertos.push(etiqueta + (r.error ? ` (${r.error})` : ' (no pasó nada)'));
      if (errs.length) conError.push(`${etiqueta} → ${errs.slice(0, 2).join(' | ')}`);
    }
    vivos += okPagina;
    process.stdout.write(` ${okPagina} vivos`
      + (escondidos ? ` · ${escondidos} ya no visibles al recargar` : '')
      + (omitidosAqui ? ` · ${omitidosAqui} ya probados antes` : '')
      + (sinTiempo ? ` · ${sinTiempo} sin tiempo` : '') + '\n');

    filas.push({
      pagina: rotulo,
      total: lista.length,
      visibles: visibles.length,
      ocultos: lista.filter(x => !x.visible).length,
      desactivados: lista.filter(x => x.visible && x.disabled).length,
      vivos: okPagina,
      muertos: visibles.length - okPagina - sinTiempo - escondidos - omitidosAqui
    });

    try { await ctx.close(); } catch (_) { /* ya no */ }
  }

  await browser.close();

  console.log(`\n--- ${nombre} ---`);
  console.log('  página                total  visibles  vivos  muertos');
  for (const f of filas) {
    console.log('  ' + f.pagina.padEnd(20) +
      String(f.total).padStart(6) +
      String(f.visibles).padStart(9) +
      String(f.vivos).padStart(7) +
      String(f.muertos).padStart(8) +
      (f.desactivados ? `   (${f.desactivados} desactivados)` : ''));
  }
  console.log(`  ocultos (los cubren t-menu y t-menu-all): ${ocultos}`);
  console.log(`  vivos pero tapados (hubo que forzar el clic): ${tapados.length}`);
  if (saltados) console.log(`  sin pulsar por falta de tiempo: ${saltados} (no cuentan como fallo)`);
  if (omitidos) console.log(`  ya probados en otro escenario: ${omitidos}`);
  console.log(`  BOTONES: ${vivos} vivos · ${muertos.length} sin efecto · ${noVisibles.length} no visibles · ${conError.length} con error de consola`);

  if (muertos.length) {
    console.log('\n  Sin efecto:');
    for (const m of muertos) console.log('    · ' + m);
  }
  if (noVisibles.length) {
    console.log('\n  No visibles al recargar (viven en un panel que nace cerrado; se miran a mano):');
    for (const m of noVisibles) console.log('    · ' + m);
  }
  if (conError.length) {
    console.log('\n  Con error de consola:');
    for (const m of conError) console.log('    · ' + m);
  }

  const mal = muertos.length + conError.length;
  console.log('\n  resultado: ' + (mal ? 'REVISAR' : 'todos los botones visibles hacen algo'));
  process.exit(mal ? 1 : 0);
}

module.exports = { auditar, BASE, SELECTOR, SEED };
