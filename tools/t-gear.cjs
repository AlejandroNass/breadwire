/* La tuerca de configuración y los desplegables de la barra, botón a botón.

   `t-buttons` pulsa lo que se ve al abrir la página y no puede pulsar lo
   que vive dentro de un panel cerrado: la tuerca, sus temas, los idiomas,
   el tamaño de la placa y la matriz de protoboards. Eso es justo lo que
   quedaba sin probar del traductor.

   Aquí se abre el panel de verdad, se despliegan sus grupos y se pulsa
   cada botón **que se ve**, recargando antes de cada uno para que un
   cambio de tema no deje el estado raro al siguiente. Los que viven en la
   otra pestaña del panel («Color propio») se prueban en una segunda
   pasada, entrando primero en esa pestaña.

   Se exige un cambio observable en alguna de las cosas que estos botones
   pueden tocar:

     · `<html lang>` y la clase del `<html>` (idioma y tema),
     · `data-theme` y `localStorage` (lo que se guarda entre visitas),
     · el resumen de la placa (`#summary`: tamaño y módulos),
     · el propio panel: si está abierto, qué grupos están desplegados y
       qué opción está marcada (el ✕ y las cabeceras también son botones).

   Uso:  node tools/t-gear.cjs
         BW_URL=http://127.0.0.1:3110 node tools/t-gear.cjs
*/
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const PAGINAS = (process.env.BW_PAGES || 'index.html,protoboard.html').split(',').map(s => s.trim()).filter(Boolean);

let ok = 0, ko = 0;
const check = (nombre, cond, extra) => {
  if (cond) { ok++; console.log('ok  - ' + nombre); }
  else { ko++; console.log('FALLO - ' + nombre + (extra ? '\n        ' + extra : '')); }
};

const SEED = () => {
  try {
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.locked.v1', 'false');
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

/* Lo que puede cambiar cualquiera de estos botones, en una sola cadena.
   Incluye el estado del propio panel: el ✕ sólo lo cierra y las cabeceras
   sólo despliegan, y eso también es «hacer algo». */
const retrato = () => {
  const d = document.documentElement;
  const pop = document.getElementById('settingsPop');
  let ls = '';
  try {
    ls = Object.keys(localStorage).sort().map(k => k + '=' + localStorage.getItem(k)).join('&');
  } catch (_) { /* nada */ }
  const resumen = document.getElementById('summary');
  let panel = 'sin-panel';
  if (pop) {
    const abiertos = pop.querySelectorAll('.sp-group-head[aria-expanded="true"]').length;
    const marcados = [...pop.querySelectorAll('[aria-checked="true"],[aria-selected="true"]')]
      .map(b => (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24)).join(',');
    /* El texto del panel también cuenta: hay botones que no cambian una
       marca ni el almacén, pero sí escriben una línea («No hay nada que
       guardar todavía», «Versión guardada»). Sin esto se leían como
       muertos. */
    const texto = (pop.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 2400);
    panel = [pop.hidden ? 'cerrado' : 'abierto', abiertos, marcados, texto].join(':');
  }
  /* «Abrir en ventana» no abre una pestaña: cuelga la guía entera encima de
     la página (`.bw-help-overlay`). Eso no toca ninguna de las cadenas de
     arriba, así que se cuenta aparte: capas superpuestas y número de nodos
     del documento, que es lo que cambia cuando aparece una. */
  const capas = document.querySelectorAll('.bw-help-overlay, .bw-tour, [role="dialog"]:not([hidden])').length;
  const nodos = document.getElementsByTagName('*').length;
  /* «Personalizada» no cambia el tamaño: abre la segunda página del
     desplegable para escribir las columnas. Eso tampoco toca ninguna de las
     cadenas de arriba, así que se mira el estado de los desplegables. */
  const desplegables = [...document.querySelectorAll('.dd-pop')].filter(p => !p.hidden).length;
  const paginaCustom = document.querySelector('[data-size-custom]');
  const custom = paginaCustom ? (paginaCustom.hidden ? 'oculta' : 'a-la-vista') : 'sin-pagina';
  /* El aviso de abajo también cuenta como efecto: «Guardar versión» con el
     proyecto vacío no cambia nada de la página —no hay nada que guardar— pero
     sí dice por qué. Antes eso se leía como «botón muerto». */
  const avisoEl = document.getElementById('toast');
  const aviso = avisoEl && !avisoEl.hidden ? (avisoEl.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  return [
    d.getAttribute('lang') || '',
    d.className || '',
    d.getAttribute('data-theme') || '',
    (document.body && document.body.className) || '',
    resumen ? resumen.textContent.replace(/\s+/g, ' ').trim() : '',
    panel,
    capas + '/' + nodos,
    desplegables + ':' + custom,
    aviso,
    ls
  ].join('|');
};

/* Abre la tuerca, se pone en la pestaña que se pida y despliega todos sus
   grupos, que es lo que hace quien busca el tema o el idioma. Devuelve los
   botones que se ven, con su índice dentro de todos los del panel.

   La pestaña se fuerza a propósito: el panel recuerda en qué pestaña lo
   dejó el usuario, así que después de pulsar «Color propio» una vez, los
   temas se quedan escondidos en la siguiente carga y la sonda los daría
   por desaparecidos. */
async function abrirTuerca(page, modo) {
  const gear = page.locator('#themeGear');
  if (!await gear.count()) return null;
  await gear.click({ timeout: 5000 });
  await page.waitForTimeout(200);
  if (modo) {
    await page.evaluate(m => {
      const t = document.querySelector(`#settingsPop [data-mode="${m}"]`);
      if (t && t.getAttribute('aria-checked') !== 'true') t.click();
    }, modo);
    await page.waitForTimeout(180);
  }
  await page.evaluate(() => {
    document.querySelectorAll('#settingsPop .sp-group-head[aria-expanded="false"]').forEach(b => b.click());
  });
  await page.waitForTimeout(200);
  return page.evaluate(() => {
    const pop = document.getElementById('settingsPop');
    if (!pop || pop.hidden) return { total: 0, botones: [] };
    const todos = [...pop.querySelectorAll('button')];
    const botones = [];
    todos.forEach((b, i) => {
      const r = b.getBoundingClientRect();
      const st = getComputedStyle(b);
      /* `offsetParent` es null con cualquier ancestro en display:none: así
         se apartan los botones de la pestaña que no está a la vista. */
      const pinta = b.offsetParent !== null && r.width > 2 && r.height > 2 &&
        st.visibility !== 'hidden' && st.opacity !== '0';
      if (!pinta) return;
      /* Una opción que ya está marcada no cambia nada al pulsarla, y eso
         está bien: no es un botón muerto. */
      const yaEsta = b.getAttribute('aria-checked') === 'true' ||
        b.getAttribute('aria-selected') === 'true' ||
        b.getAttribute('aria-pressed') === 'true' ||
        /\b(on|active|sel|cur|is-active|selected)\b/.test(b.className || '');
      botones.push({
        i, yaEsta,
        nombre: (b.getAttribute('aria-label') || b.textContent || b.className)
          .replace(/\s+/g, ' ').trim().slice(0, 40)
      });
    });
    return { total: todos.length, botones };
  });
}

/* Pulsa el botón `i` del panel y dice si cambió algo. Una pestaña nueva
   («Abrir en ventana») también cuenta. */
async function pulsarEnPanel(page, i) {
  const antes = await page.evaluate(retrato);
  /* «Ya estaba marcado» se mira AHORA, no en el inventario: entre una
     pulsación y la siguiente la página se ha recargado y el estado puede
     haber cambiado. Una opción ya elegida no cambia nada, y eso está bien. */
  const yaEstaba = await page.evaluate(k => {
    const b = document.querySelectorAll('#settingsPop button')[k];
    if (!b) return false;
    return b.getAttribute('aria-checked') === 'true' ||
      b.getAttribute('aria-selected') === 'true' ||
      b.getAttribute('aria-pressed') === 'true' ||
      /\b(on|active|sel|cur|is-active|selected)\b/.test(b.className || '');
  }, i).catch(() => false);
  if (yaEstaba) return { cambio: true, yaEstaba: true, error: null, ventanas: 0 };

  let ventanas = 0;
  const onPage = () => { ventanas++; };
  page.context().on('page', onPage);
  let error = null;
  try {
    await page.locator('#settingsPop button').nth(i).click({ timeout: 2000 });
  } catch (e) {
    error = String(e.message || e).split('\n')[0].slice(0, 70);
  }
  let despues = antes;
  if (!error) {
    await page.waitForTimeout(320);
    try { despues = await page.evaluate(retrato); } catch (_) { despues = antes + '#navego'; }
  }
  try { page.context().off('page', onPage); } catch (_) { /* ya no */ }
  return { cambio: !error && (despues !== antes || ventanas > 0), error, ventanas };
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });

  for (const pagina of PAGINAS) {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
    await ctx.addInitScript(SEED);
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));

    const ir = async () => {
      await page.goto(BASE + '/' + pagina, { waitUntil: 'load', timeout: 20000 });
      await page.waitForTimeout(500);
    };

    await ir();
    console.log(`\n--- ${pagina} ---`);
    const panel = await abrirTuerca(page, 'theme');
    check(`${pagina}: la tuerca abre su panel`, !!panel && panel.botones.length > 0);
    if (!panel || !panel.botones.length) { await ctx.close(); continue; }
    console.log(`  panel: ${panel.total} botones · ${panel.botones.length} a la vista`);

    /* ---------- pasada 1: la pestaña de temas ---------- */
    const muertos = [];
    let vivos = 0, yaEstaban = 0;
    for (const b of panel.botones) {
      await ir();
      const p2 = await abrirTuerca(page, 'theme');
      if (!p2 || !p2.botones.some(x => x.i === b.i)) { muertos.push(`«${b.nombre}» (ya no se ve)`); continue; }
      const r = await pulsarEnPanel(page, b.i);
      if (r.yaEstaba) yaEstaban++;
      else if (r.cambio) vivos++;
      else muertos.push(`«${b.nombre}»` + (r.error ? ` (${r.error})` : ' (no cambió nada)'));
    }
    check(`${pagina}: los ${panel.botones.length} botones a la vista del panel hacen algo`,
      muertos.length === 0, muertos.join(' · '));
    console.log(`  panel: ${vivos} con efecto · ${yaEstaban} ya estaban marcados de antes`);

    /* ---------- pasada 2: la otra pestaña («Color propio») ---------- */
    const otra = await page.evaluate(() => !!document.querySelector('#settingsPop [data-mode="custom"]'));
    if (otra) {
      const muertos2 = [];
      let vivos2 = 0, n2 = 0, ya2 = 0;
      await ir();
      const p2 = await abrirTuerca(page, 'custom');
      n2 = p2.botones.length;
      for (const b of p2.botones) {
        await ir();
        await abrirTuerca(page, 'custom');
        const r = await pulsarEnPanel(page, b.i);
        if (r.yaEstaba) ya2++;
        else if (r.cambio) vivos2++;
        else muertos2.push(`«${b.nombre}»` + (r.error ? ` (${r.error})` : ' (no cambió nada)'));
      }
      check(`${pagina}: los ${n2} botones de «Color propio» hacen algo`, muertos2.length === 0, muertos2.join(' · '));
      console.log(`  color propio: ${vivos2} con efecto · ${ya2} ya estaban marcados`);
    }

    /* ---------- los desplegables de la barra ---------- */
    if (pagina.indexOf('protoboard') === 0) {
      /* Los dos grupos viven ahora en el mismo panel «Placa» (plan 09 ·
         IF-04): el botón que abre es el mismo, y cada lista se mira por
         separado. */
      for (const [boton, lista, nombre] of [
        ['#sizeBtn', '[data-size-list] button', 'tamaño'],
        ['#sizeBtn', '[data-mod-grid] button', 'placas']
      ]) {
        await ir();
        await page.click(boton);
        await page.waitForTimeout(180);
        const n = await page.locator(lista).count();
        let cambian = 0, yaEstaba = 0, noAplica = 0, abren = 0;
        const fallan = [];
        for (let i = 0; i < n; i++) {
          await ir();
          await page.click(boton);
          await page.waitForTimeout(180);
          /* La opción que ya está puesta no cambia nada al elegirla, y eso
             está bien: el tamaño que trae la placa de fábrica es uno de la
             lista. Y las celdas de la matriz de módulos que no están
             «vivas» no se pueden elegir (no hay placa que montar así). Se
             miran antes de pulsar, para no confundir «no aplica» con
             «roto». */
          const estado = await page.evaluate(([sel, k]) => {
            const b = document.querySelectorAll(sel)[k];
            if (!b) return { puesta: false, noDisponible: true };
            const st = getComputedStyle(b);
            return {
              puesta: b.getAttribute('aria-checked') === 'true' ||
                b.getAttribute('aria-selected') === 'true' ||
                /\b(on|active|sel|cur|is-active|selected)\b/.test(b.className || ''),
              noDisponible: b.disabled || b.getAttribute('aria-disabled') === 'true' ||
                st.pointerEvents === 'none' ||
                (b.classList.contains('modcell') && !b.classList.contains('live'))
            };
          }, [lista, i]).catch(() => ({ puesta: false, noDisponible: false }));
          if (estado.puesta) { yaEstaba++; continue; }
          if (estado.noDisponible) { noAplica++; continue; }
          /* Lo que se mide es el MONTAJE (el resumen de la placa) o, en
             «Personalizada», la página de columnas que se abre. Que el
             menú se cierre no cuenta: eso lo hace cualquier clic, también
             uno que no haga nada. */
          const antes = await page.evaluate(() => ({
            montaje: (document.getElementById('summary') || {}).textContent || '',
            custom: (() => {
              const c = document.querySelector('[data-size-custom]');
              return c ? !c.hidden : false;
            })()
          }));
          try {
            await page.locator(lista).nth(i).click({ timeout: 2000 });
            await page.waitForTimeout(500);
            const despues = await page.evaluate(() => ({
              montaje: (document.getElementById('summary') || {}).textContent || '',
              custom: (() => {
                const c = document.querySelector('[data-size-custom]');
                return c ? !c.hidden : false;
              })()
            }));
            if (despues.montaje !== antes.montaje) cambian++;
            else if (despues.custom && !antes.custom) abren++;
            else fallan.push(i);
          } catch (e) {
            fallan.push(i + ': ' + String(e.message || e).split('\n')[0].slice(0, 40));
          }
        }
        check(`${pagina}: las ${n} opciones de ${nombre} cambian el montaje`, n > 0 && fallan.length === 0,
          `sin efecto: ${fallan.join(', ')}`);
        console.log(`  ${nombre}: ${cambian} cambian el montaje`
          + (abren ? ` · ${abren} abren la página de columnas` : '')
          + ` · ${yaEstaba} ya estaba puesta · ${noAplica} no disponible · ${n} en total`);
      }
    }

    check(`${pagina}: sin errores de consola`, errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  await browser.close();
  console.log(`\n${ok} ok, ${ko} fallos`);
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
