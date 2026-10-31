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

/* ============================================================
   V1.12 · la tuerca por dentro: abre, cierra, recuerda y no se sale
   ------------------------------------------------------------
   Lo de arriba prueba que cada botón del panel hace algo. Esto prueba el
   panel como mueble: que cada sección se despliegue y se pliegue, que la
   que dejas abierta siga abierta al recargar, y que con todo desplegado
   quepa en la ventana. Todo corre dentro de la página.
   ============================================================ */
const GEAR_ABRIR = () => {
  const g = document.getElementById('themeGear');
  if (!g) return false;
  g.click();
  const pop = document.getElementById('settingsPop');
  return !!(pop && !pop.hidden);
};

/* Sólo son secciones las que **se despliegan**: las que tienen cuerpo. El
   grupo del asistente es un `.sp-group` con cabecera pero sin cuerpo —
   pulsarlo cierra el panel y abre el asistente—, y juzgarlo como acordeón
   daba tres fallos por página que no eran defectos. Se cuenta aparte. */
const GEAR_CENSO = () => {
  const pop = document.getElementById('settingsPop');
  if (!pop) return { secciones: [], acciones: [] };
  const secciones = [];
  const acciones = [];
  [...pop.querySelectorAll('.sp-group')].forEach((g, i) => {
    const head = g.querySelector('.sp-group-head');
    const nombre = g.getAttribute('data-group') || (head ? (head.textContent || '').trim().slice(0, 16) : '?');
    if (g.querySelector('.sp-group-body')) {
      g.setAttribute('data-bw-sec', String(i));
      secciones.push({ i, nombre });
    } else if (head) {
      acciones.push(nombre);
    }
  });
  return { secciones, acciones };
};

const GEAR_ESTADO = i => {
  const g = document.querySelector('[data-bw-sec="' + i + '"]');
  if (!g) return null;
  const head = g.querySelector('.sp-group-head');
  const body = g.querySelector('.sp-group-body');
  const r = body ? body.getBoundingClientRect() : null;
  return {
    abierta: g.classList.contains('open'),
    expandida: head ? head.getAttribute('aria-expanded') : null,
    alto: r ? Math.round(r.height) : 0
  };
};

const GEAR_MEDIR = () => {
  const pop = document.getElementById('settingsPop');
  if (!pop) return null;
  const r = pop.getBoundingClientRect();
  return {
    top: Math.round(r.top), bottom: Math.round(r.bottom),
    izq: Math.round(r.left), der: Math.round(r.right),
    alto: Math.round(r.height),
    scrollH: pop.scrollHeight, visibleH: pop.clientHeight,
    desbordaX: pop.scrollWidth > pop.clientWidth + 1,
    vw: window.innerWidth, vh: window.innerHeight,
    paginaDesborda: document.documentElement.scrollWidth > window.innerWidth + 1
  };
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

  /* ============ V1.12 · la tuerca: abre, cierra, recuerda y no se sale ============ */
  /* El panel es el único camino al tema, al idioma, a la ayuda, a la cuenta y
     a las versiones: si una sección no abre, todo eso queda detrás de una
     puerta que no se abre. Se mira en las once páginas y a dos anchos. */
  const TODAS = ['home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
    'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
    'privacidad.html', 'condiciones.html'];
  const ANCHOS = [{ n: '1280', w: 1280, h: 800 }, { n: '375', w: 375, h: 812 }];

  for (const pag of TODAS) {
    for (const vp of ANCHOS) {
      const ctx2 = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
      const p2 = await ctx2.newPage();
      const errs2 = [];
      p2.on('pageerror', e => errs2.push(String(e.message).slice(0, 70)));

      const ir2 = async () => {
        await p2.goto(BASE + '/' + pag, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
        await p2.evaluate(() => { try { localStorage.clear(); } catch (_) { /* nada */ } }).catch(() => {});
        await p2.goto(BASE + '/' + pag, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
        await p2.waitForTimeout(pag === 'digital.html' ? 1100 : 800);
      };

      await ir2();
      const hayTuerca = await p2.evaluate(() => !!document.getElementById('themeGear'));
      if (!hayTuerca) {
        await ctx2.close();
        continue;
      }

      await p2.evaluate(GEAR_ABRIR);
      await p2.waitForTimeout(220);
      const abierto = await p2.evaluate(GEAR_MEDIR);
      check(`${pag} @${vp.n}: la tuerca abre el panel`, !!abierto);
      if (!abierto) { await ctx2.close(); continue; }

      const censo = await p2.evaluate(GEAR_CENSO);
      const secciones = censo.secciones || [];
      check(`${pag} @${vp.n}: el panel tiene secciones`, secciones.length > 0, `hay ${secciones.length}`);
      if (censo.acciones && censo.acciones.length) {
        console.log(`  (${censo.acciones.length} grupo(s) que no se despliegan: ${censo.acciones.join(', ')})`);
      }

      for (const sec of secciones) {
        const clic = async () => {
          await p2.evaluate(i => {
            const g = document.querySelector('[data-bw-sec="' + i + '"]');
            const head = g && g.querySelector('.sp-group-head');
            if (head) head.click();
          }, sec.i);
          await p2.waitForTimeout(170);
          return p2.evaluate(GEAR_ESTADO, sec.i);
        };
        const est = await p2.evaluate(GEAR_ESTADO, sec.i);
        if (est && est.abierta) await clic();

        const a1 = await clic();
        check(`${pag} @${vp.n}: «${sec.nombre}» abre`,
          !!a1 && a1.abierta && a1.expandida === 'true' && a1.alto > 0,
          a1 ? `abierta=${a1.abierta} aria=${a1.expandida} alto=${a1.alto}` : 'sin sección');

        const a2 = await clic();
        check(`${pag} @${vp.n}: «${sec.nombre}» cierra`,
          !!a2 && !a2.abierta && a2.expandida === 'false',
          a2 ? `abierta=${a2.abierta} aria=${a2.expandida}` : 'sin sección');

        const a3 = await clic();
        check(`${pag} @${vp.n}: «${sec.nombre}» vuelve a abrir`,
          !!a3 && a3.abierta && a3.alto > 0, a3 ? `abierta=${a3.abierta}` : 'sin sección');
      }

      /* Con todo desplegado, ¿cabe? */
      await p2.evaluate(() => {
        for (const g of document.querySelectorAll('.sp-group')) {
          if (!g.classList.contains('open')) {
            const head = g.querySelector('.sp-group-head');
            if (head) head.click();
          }
        }
      });
      await p2.waitForTimeout(280);
      const lleno = await p2.evaluate(GEAR_MEDIR);
      const cabe = !!lleno && lleno.top >= -1 && lleno.izq >= -1 &&
        lleno.der <= lleno.vw + 1 && !lleno.desbordaX && !lleno.paginaDesborda &&
        (lleno.bottom <= lleno.vh + 1 || lleno.scrollH > lleno.visibleH);
      check(`${pag} @${vp.n}: con todo abierto cabe en la pantalla`, cabe,
        lleno ? `der=${lleno.der}/${lleno.vw} abajo=${lleno.bottom}/${lleno.vh} alto=${lleno.alto} scroll=${lleno.scrollH}/${lleno.visibleH}` : 'sin panel');

      /* ¿Recuerda lo abierto? Se deja una sección sola y se recarga. */
      const cual = secciones[secciones.length - 1];
      await p2.evaluate(i => {
        for (const g of document.querySelectorAll('.sp-group')) {
          const suyo = g.getAttribute('data-bw-sec') === String(i);
          if (g.classList.contains('open') !== suyo) {
            const head = g.querySelector('.sp-group-head');
            if (head) head.click();
          }
        }
      }, cual.i);
      await p2.waitForTimeout(220);
      await p2.reload({ waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
      await p2.waitForTimeout(pag === 'digital.html' ? 1100 : 800);
      await p2.evaluate(GEAR_ABRIR);
      await p2.waitForTimeout(220);
      /* El DOM es nuevo: las marcas de la primera pasada ya no están. Se
         vuelve a censar y se busca la sección por su nombre. */
      const censo2 = await p2.evaluate(GEAR_CENSO);
      const igual = (censo2.secciones || []).find(x => x.nombre === cual.nombre);
      const recuerda = igual ? await p2.evaluate(GEAR_ESTADO, igual.i) : null;
      check(`${pag} @${vp.n}: recuerda que «${cual.nombre}» estaba abierta`,
        !!recuerda && recuerda.abierta === true,
        `tras recargar: abierta=${recuerda && recuerda.abierta}`);

      /* Escape cierra y devuelve el foco. */
      await p2.keyboard.press('Escape');
      await p2.waitForTimeout(240);
      const esc = await p2.evaluate(() => {
        const pop = document.getElementById('settingsPop');
        return {
          cerrado: !pop || pop.hidden,
          foco: document.activeElement ? document.activeElement.id : ''
        };
      });
      check(`${pag} @${vp.n}: Escape cierra y devuelve el foco a la tuerca`,
        esc.cerrado && esc.foco === 'themeGear', `cerrado=${esc.cerrado} foco=${esc.foco || 'ninguno'}`);

      check(`${pag} @${vp.n}: la tuerca no deja errores de consola`, errs2.length === 0, errs2.slice(0, 2).join(' | '));
      await ctx2.close();
    }
  }

  await browser.close();
  console.log(`\n${ok} ok, ${ko} fallos`);
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
