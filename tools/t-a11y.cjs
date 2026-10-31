/* Accesibilidad de las once páginas: nombre accesible, barra de estado
 * anunciada, contraste AA en los temas claros y anillo de foco.
 *
 * Trampas de esta sonda (leer antes de tocarla):
 *  1. El nombre accesible **no** es `textContent`. Un `<span>` con
 *     `display:none` no cuenta (las pestañas de pasos esconden el rótulo y
 *     dejan el icono), así que se clona el nodo, se quitan los ocultos y se
 *     lee lo que queda. Si no, la sonda da por buenas pestañas que un lector
 *     de pantalla anuncia como «enlace».
 *  2. El contraste se mide con los colores **computados** y subiendo por los
 *     ancestros hasta un fondo opaco. Los fondos con degradado o `backdrop-filter`
 *     no se resuelven así: esas cajas se saltan a propósito (lista `SALTAR`),
 *     porque un falso rojo es peor que un hueco declarado.
 *  3. `:focus-visible` sólo se activa con teclado de verdad. Hay que pulsar
 *     `Tab`, no llamar a `.focus()`.
 */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
let ok = 0, bad = 0;
const check = (n, c, i) => { if (c) { ok++; console.log('ok  - ' + n); }
  else { bad++; console.log('FALLO - ' + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); } };

const PAGINAS = ['index.html', 'protoboard.html', 'protoboard3d.html', 'digital.html',
  'home.html', 'start.html', 'login.html', 'projects.html', 'privacidad.html',
  'condiciones.html', 'simulador.html'];

/* Ayudas que se inyectan en la página. Van como cadena porque Playwright
 * serializa la función y estas tienen que existir dentro del documento. */
const AYUDAS = () => {
  /* Oculto por ESTILO, sin mirar la caja. Es la distinción que importa: los
   * controles del panel de configuración viven en un `dialog` cerrado
   * (`hidden`), así que su caja mide 0×0, pero **tienen nombre** y hay que
   * medirlo. Mirar la caja los daba todos por anónimos. */
  const ocultoPorEstilo = e => {
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
      if (n.getAttribute && n.getAttribute('aria-hidden') === 'true') return true;
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden') return true;
    }
    return false;
  };

  /* Para el NOMBRE sólo cuenta lo que se oculta **en el propio nodo**, no en
   * un ancestro. Un panel cerrado no borra el rótulo de sus botones; en
   * cambio `.sb-t{display:none}` de las pestañas inactivas sí quita ese
   * rótulo, que es justo lo que hay que detectar. */
  const ocultoPropio = n => {
    if (n.getAttribute && n.getAttribute('aria-hidden') === 'true') return true;
    const s = getComputedStyle(n);
    return s.display === 'none' || s.visibility === 'hidden';
  };

  const visible = e => {
    if (ocultoPorEstilo(e)) return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  const textoVisible = e => {
    const hijos = [...e.querySelectorAll('*')];
    const c = e.cloneNode(true);
    const todos = [c, ...c.querySelectorAll('*')];
    /* El clon conserva el orden de `querySelectorAll`, así que el índice del
     * original vale en el clon (desplazado uno por la raíz). */
    hijos.forEach((n, i) => { if (ocultoPropio(n) && todos[i + 1]) todos[i + 1].remove(); });
    return (c.textContent || '').replace(/\s+/g, ' ').trim();
  };

  const nombre = e => {
    const lb = e.getAttribute('aria-labelledby');
    if (lb) {
      const t = lb.split(/\s+/).map(id => document.getElementById(id))
        .filter(Boolean).map(n => n.textContent.trim()).join(' ');
      if (t) return t;
    }
    const al = e.getAttribute('aria-label');
    if (al && al.trim()) return al.trim();
    if (e.tagName === 'INPUT' || e.tagName === 'SELECT' || e.tagName === 'TEXTAREA') {
      if (e.id) {
        const l = document.querySelector('label[for="' + CSS.escape(e.id) + '"]');
        if (l && l.textContent.trim()) return l.textContent.trim();
      }
      const env = e.closest('label');
      if (env && env.textContent.trim()) return env.textContent.trim();
      if (e.tagName === 'INPUT' && (e.type === 'button' || e.type === 'submit') && e.value) return e.value;
      if (e.placeholder && e.placeholder.trim()) return e.placeholder.trim();
    }
    if (e.tagName === 'IMG' && e.alt && e.alt.trim()) return e.alt.trim();
    const t = textoVisible(e);
    if (t) return t;
    const ti = e.getAttribute('title');
    if (ti && ti.trim()) return ti.trim();
    return '';
  };

  const interactivos = () => [...document.querySelectorAll(
    'a[href],button,input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"]),[role=button],[role=tab],[role=link]'
  )].filter(e => !e.closest('[aria-hidden="true"]') && e.tabIndex >= 0
    /* Los `<input type=file>` de los botones «Abrir» están ocultos con
     * `display:none`/`hidden` **en el propio nodo**: no se alcanzan con el
     * tabulador, así que no necesitan nombre. Los del panel de ajustes están
     * ocultos por un ancestro y sí lo necesitan: por eso se mira sólo el
     * nodo. */
    && !ocultoPropio(e));

  const rgb = c => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return null;
    const p = m[1].split(',').map(x => parseFloat(x));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };

  /* Fondo REAL detrás del texto: se apilan las capas de fuera a dentro
   * componiendo el alfa. Hacerlo al revés (quedarse con el primer ancestro
   * opaco) da por fondo el blanco de la página en la pastilla oscura del
   * engranaje, que es `rgba(12,10,9,.84)`, y hunde un icono que se lee
   * perfectamente. */
  const fondo = e => {
    const capas = [];
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
      const c = rgb(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) capas.push(c);
      if (c && c.a >= 1) break;
    }
    capas.reverse();
    let acc = { r: 255, g: 255, b: 255 };
    for (const c of capas) {
      acc = { r: c.r * c.a + acc.r * (1 - c.a),
              g: c.g * c.a + acc.g * (1 - c.a),
              b: c.b * c.a + acc.b * (1 - c.a) };
    }
    return { r: Math.round(acc.r), g: Math.round(acc.g), b: Math.round(acc.b), a: 1 };
  };

  const lum = c => {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };

  const contraste = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  window.__a11y = { visible, nombre, interactivos, fondo, contraste, rgb };
};

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1500, height: 940 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(AYUDAS);
  await p.addInitScript(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });

  /* ---------- 1 · nombre accesible en las once páginas ---------- */
  const sinNombre = [];
  for (const pg of PAGINAS) {
    await p.goto(BASE + '/' + pg, { waitUntil: 'load' });
    await p.waitForTimeout(pg === 'digital.html' ? 900 : 350);
    const r = await p.evaluate(() => {
      const out = [];
      for (const e of window.__a11y.interactivos()) {
        const n = window.__a11y.nombre(e);
        if (!n) out.push({ tag: e.tagName.toLowerCase(), id: e.id || null,
          cls: (e.className && String(e.className).slice(0, 40)) || null,
          txt: (e.textContent || '').trim().slice(0, 30) });
      }
      return { total: window.__a11y.interactivos().length, out };
    });
    console.log(pg + ': ' + r.total + ' controles, ' + r.out.length + ' sin nombre');
    if (r.out.length) sinNombre.push([pg, r.out]);
  }
  check('todo control interactivo tiene nombre accesible', sinNombre.length === 0,
    sinNombre.map(([pg, l]) => [pg, l.slice(0, 4)]));

  /* ---------- 1 bis · un control deshabilitado dice por qué ---------- */
  /* Un botón apagado sin explicación es un botón roto a los ojos de quien lo
     mira: no sabe si le falta algo, si es un error o si tiene que esperar. El
     motivo vale como `title` (lo que se ve al pasar el ratón) o como
     `aria-describedby` (lo que anuncia un lector de pantalla). */
  const sinMotivo = [];
  for (const pg of PAGINAS) {
    await p.goto(BASE + '/' + pg, { waitUntil: 'load' });
    await p.waitForTimeout(pg === 'digital.html' ? 900 : 350);
    const r = await p.evaluate(() => {
      const out = [];
      for (const e of window.__a11y.interactivos()) {
        const off = e.disabled === true || e.getAttribute('aria-disabled') === 'true';
        if (!off) continue;
        const title = (e.getAttribute('title') || '').trim();
        const d = e.getAttribute('aria-describedby') || '';
        const desc = d.split(/\s+/).filter(Boolean)
          .map(id => { const n = document.getElementById(id); return n ? (n.textContent || '').trim() : ''; })
          .join(' ').trim();
        if (!title && !desc) {
          out.push({ tag: e.tagName.toLowerCase(), id: e.id || null,
            txt: (e.textContent || e.value || '').trim().slice(0, 24) });
        }
      }
      return out;
    });
    if (r.length) {
      sinMotivo.push([pg, r]);
      console.log(pg + ': ' + r.length + ' deshabilitado(s) sin motivo');
    }
  }
  check('todo control deshabilitado dice por qué', sinMotivo.length === 0,
    sinMotivo.map(([pg, l]) => [pg, l.slice(0, 4)]));

  /* ---------- 1 ter · el motivo se va cuando ya no es cierto ---------- */
  /* Un `title` pegado para siempre sería una etiqueta que miente. Al añadir
     un Arduino, los tres selects se encienden y dejan de explicarse. */
  await p.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await p.waitForTimeout(900);
  const antesMcu = await p.evaluate(() => ['ideBoard', 'ideModel', 'ideExample']
    .map(id => { const e = document.getElementById(id); return e ? (e.disabled ? 'off' : 'on') : 'no'; }).join(','));
  /* Se añade como lo hace una persona: pestaña 2D, «Añadir Arduino Uno»,
     y la pestaña del IDE. */
  await p.click('#tab2d').catch(() => {});
  await p.waitForTimeout(400);
  await p.click('#btnAddUno').catch(() => {});
  await p.waitForTimeout(700);
  await p.click('#tabIde').catch(() => {});
  await p.waitForTimeout(700);
  const trasMcu = await p.evaluate(() => {
    const lee = id => {
      const e = document.getElementById(id);
      return e ? { apagado: e.disabled, motivo: e.title } : null;
    };
    return { board: lee('ideBoard'), model: lee('ideModel'), ex: lee('ideExample') };
  });
  console.log('sin Arduino: ' + antesMcu + ' · con uno: ' + JSON.stringify(trasMcu));
  /* Con un solo Arduino, el de placas SIGUE apagado —no hay nada que elegir—
     pero su motivo ya no es «no hay Arduino» sino «solo hay uno». El motivo
     sigue a la verdad; no es una etiqueta pegada. */
  const seEncienden = trasMcu.model && !trasMcu.model.apagado && !trasMcu.model.motivo &&
    trasMcu.ex && !trasMcu.ex.apagado && !trasMcu.ex.motivo;
  const boardCoherente = trasMcu.board && trasMcu.board.apagado && /solo hay un arduino/i.test(trasMcu.board.motivo || '');
  check('al añadir un Arduino los selects se encienden y el motivo se ajusta',
    !!(seEncienden && boardCoherente), trasMcu);

  /* ---------- 2 · la barra de estado se anuncia ---------- */
  const barras = [];
  for (const pg of ['protoboard.html', 'protoboard3d.html', 'digital.html', 'simulador.html']) {
    await p.goto(BASE + '/' + pg, { waitUntil: 'load' });
    await p.waitForTimeout(pg === 'digital.html' ? 900 : 350);
    const r = await p.evaluate(() => {
      const cand = [...document.querySelectorAll('[id*=status i],[id*=Status],[class*=status]')]
        .filter(e => e.tagName !== 'SCRIPT' && e.tagName !== 'STYLE');
      return cand.map(e => {
        const vivo = e.getAttribute('aria-live') || (e.getAttribute('role') === 'status' ? 'role=status' : '');
        return { id: e.id || null, cls: String(e.className).slice(0, 30), vivo };
      }).filter(e => e.vivo);
    });
    console.log(pg + ': ' + r.length + ' regiones vivas');
    if (!r.length) barras.push(pg);
  }
  check('las cuatro pantallas anuncian su barra de estado', barras.length === 0, barras);

  /* ---------- 3 · contraste AA en los temas claros ---------- */
  /* Muestras de texto real de la interfaz. `SALTAR` son cajas con degradado o
   * `background-clip:text`, donde el color computado no es el que se ve: un
   * falso rojo es peor que un hueco declarado.
   * El tema se cambia con `setBase` de la propia app, no poniendo
   * `data-theme` a mano: la app escribe las variables de acento en línea
   * sobre `<html>`, y poner el atributo a pelo deja una mezcla de los dos
   * temas que no existe en pantalla. */
  const MUESTRAS = ['#toolbar button', '.step-tab[aria-current="page"]', '#statusText',
    '#palette .chip', '#palette .pal-title', 'header .brand', '#themeGear', '#sizeBtn'];
  const SALTAR = ['.step-tab[aria-current="page"]', 'header .brand'];
  const malContraste = [];
  for (const tema of ['light', 'ivory', 'sepia']) {
    for (const pg of ['protoboard.html', 'digital.html']) {
      await p.goto(BASE + '/' + pg, { waitUntil: 'load' });
      await p.evaluate(async t => {
        const m = await import('/js/theme.js');
        m.setBase(t);
      }, tema);
      await p.waitForTimeout(pg === 'digital.html' ? 800 : 300);
      const r = await p.evaluate(([muestras, saltar]) => {
        const out = [];
        for (const sel of muestras) {
          if (saltar.includes(sel)) continue;
          const e = document.querySelector(sel);
          if (!e || !window.__a11y.visible(e)) continue;
          const fg = window.__a11y.rgb(getComputedStyle(e).color);
          if (!fg) continue;
          /* Un control de sólo icono no lleva texto: su umbral es 3:1
           * (WCAG 1.4.11), no 4,5:1. */
          const conTexto = !!window.__a11y.nombre(e) && /[a-záéíóúñ0-9]/i.test(window.__a11y.nombre(e))
            && e.querySelectorAll('svg').length === 0;
          const minimo = conTexto ? 4.5 : 3;
          const bg = window.__a11y.fondo(e);
          const c = window.__a11y.contraste(fg, bg);
          if (c < minimo) out.push({ sel, c: Math.round(c * 100) / 100, minimo,
            fg: getComputedStyle(e).color, bg: 'rgb(' + bg.r + ',' + bg.g + ',' + bg.b + ')' });
        }
        return out;
      }, [MUESTRAS, SALTAR]);
      if (r.length) malContraste.push([tema, pg, r]);
    }
  }
  check('el texto y los iconos llegan a AA en los temas claros', malContraste.length === 0,
    malContraste.map(([t, pg, l]) => [t, pg, l.slice(0, 3)]));

  /* ---------- 4 · anillo de foco al tabular ---------- */
  /* La paleta de componentes vive en el Esquema y en Digitales; las vistas de
   * placa no la tienen. Se tabula en las dos y se suman los grupos, porque la
   * pregunta es si **alguna** pantalla deja la paleta fuera del tabulador. */
  const recorrer = async pg => {
    await p.goto(BASE + '/' + pg, { waitUntil: 'load' });
    await p.evaluate(async () => { const m = await import('/js/theme.js'); m.setBase('light'); });
    await p.waitForTimeout(pg === 'digital.html' ? 900 : 350);
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    const vistos = [];
    const grupos = { pasos: 0, paleta: 0, menus: 0 };
    const sinFoco = [];
    /* Se tabula hasta cerrar el ciclo (volver al primer control) con un tope,
     * porque la paleta está lejos de la barra y con 20 pulsaciones no se llega. */
    for (let i = 0; i < 160; i++) {
      await p.keyboard.press('Tab');
      const r = await p.evaluate(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return null;
        const s = getComputedStyle(e);
        return { tag: e.tagName.toLowerCase(), id: e.id || null,
          cls: String(e.className || '').slice(0, 34), txt: (e.textContent || '').trim().slice(0, 22),
          ancho: parseFloat(s.outlineWidth) || 0, estilo: s.outlineStyle, sombra: s.boxShadow !== 'none',
          enPasos: !!e.closest('.step-tabs'), enPaleta: !!e.closest('#palette'),
          enMenu: !!e.closest('.dd') };
      });
      if (!r) continue;
      const clave = r.id || r.cls || r.tag;
      if (vistos.length > 4 && clave === vistos[0]) break;
      vistos.push(clave);
      if (r.enPasos) grupos.pasos++;
      if (r.enPaleta) grupos.paleta++;
      if (r.enMenu) grupos.menus++;
      if (!(r.ancho >= 1 && r.estilo !== 'none') && !r.sombra) sinFoco.push(r);
    }
    console.log(pg + ': ' + vistos.length + ' paradas, grupos ' + JSON.stringify(grupos)
      + ' (' + vistos.slice(0, 8).join(' · ') + ' …)');
    return { vistos, grupos, sinFoco };
  };
  const wPlaca = await recorrer('protoboard.html');
  const wEsquema = await recorrer('index.html');
  const sinFoco = [...wPlaca.sinFoco, ...wEsquema.sinFoco];
  const grupos = { pasos: wPlaca.grupos.pasos + wEsquema.grupos.pasos,
    paleta: wPlaca.grupos.paleta + wEsquema.grupos.paleta,
    menus: wPlaca.grupos.menus + wEsquema.grupos.menus };
  check('todo control con foco dibuja anillo o sombra', sinFoco.length === 0, sinFoco.slice(0, 6));
  check('el tabulador llega a los pasos, a la paleta y a los menús',
    grupos.pasos > 0 && grupos.paleta > 0 && grupos.menus > 0, grupos);

  /* ---------- 5 · teclado de los menús (patrón WAI-ARIA) ---------- */
  await p.goto(BASE + '/protoboard.html', { waitUntil: 'load' });
  await p.waitForTimeout(400);
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.focus('#sizeBtn');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(220);
  const abierto = await p.evaluate(() => {
    const pop = document.querySelector('#sizePick [data-dd-pop]');
    const act = document.activeElement;
    return { visible: !pop.hidden,
      expanded: document.getElementById('sizeBtn').getAttribute('aria-expanded'),
      focoEnItem: !!act.closest('[role^="menuitem"]'),
      focoRol: act.getAttribute('role'), focoTxt: (act.textContent || '').trim().slice(0, 24),
      /* El panel «Placa» tiene DOS grupos de opciones desde IF-04: los
         tamaños y el número de placas. Cada uno marca la suya, así que se
         cuentan por separado. */
      marcados: [...pop.querySelectorAll('[data-size-list] [role^="menuitem"][aria-checked="true"]')].length,
      marcadosPlacas: [...pop.querySelectorAll('.modcell[aria-checked="true"]')].length };
  });
  console.log('menú abierto: ' + JSON.stringify(abierto));
  check('al abrir el menú el foco entra en la opción marcada',
    abierto.visible && abierto.expanded === 'true' && abierto.focoEnItem, abierto);
  check('el menú de tamaño marca una sola opción', abierto.marcados === 1, abierto.marcados);
  check('y el de placas, también', abierto.marcadosPlacas === 1, abierto.marcadosPlacas);

  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(80);
  const tras = await p.evaluate(() => (document.activeElement.textContent || '').trim().slice(0, 24));
  check('la flecha abajo pasa a la opción siguiente', tras !== abierto.focoTxt,
    { antes: abierto.focoTxt, despues: tras });

  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  const cerrado = await p.evaluate(() => ({
    oculto: document.querySelector('#sizePick [data-dd-pop]').hidden,
    expanded: document.getElementById('sizeBtn').getAttribute('aria-expanded'),
    foco: document.activeElement.id || null }));
  check('Escape cierra el menú y devuelve el foco al botón',
    cerrado.oculto && cerrado.expanded === 'false' && cerrado.foco === 'sizeBtn', cerrado);

  /* Tras cerrar, Tab debe seguir por la barra, no saltar al principio. */
  await p.keyboard.press('Tab');
  const siguiente = await p.evaluate(() => document.activeElement.id || document.activeElement.tagName);
  check('después de cerrar, Tab continúa por la barra', siguiente !== 'themeGear' && siguiente !== 'BODY', siguiente);

  /* ---------- 6 · las pestañas de pasos dicen a dónde van ---------- */
  const pestanas = await p.evaluate(() => {
    const nav = document.querySelector('.step-tabs');
    if (!nav) return null;
    return [...nav.querySelectorAll('.step-tab')].map(a => ({
      href: a.getAttribute('href'),
      nombre: window.__a11y.nombre(a),
      actual: a.getAttribute('aria-current') || null
    }));
  });
  console.log('pestañas de pasos: ' + JSON.stringify(pestanas));
  check('cada pestaña de pasos tiene nombre y una sola activa',
    pestanas && pestanas.every(t => t.nombre) && pestanas.filter(t => t.actual).length === 1,
    pestanas);

  /* ---------- 7 · el árbol de accesibilidad de Chrome ---------- */
  /* Lo que consume un lector de pantalla es el árbol, no el DOM: un `role`
   * en el marcado puede acabar ignorado si el nodo no aporta nada. Se pide
   * por CDP para no depender de la versión de Playwright. */
  const cdp = await ctx.newCDPSession(p);
  const roles = async () => {
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const out = [];
    for (const n of nodes) {
      if (n.ignored || !n.role) continue;
      out.push(n.role.value);
    }
    return out;
  };
  const sinHito = [];
  for (const pg of PAGINAS) {
    if (pg === 'start.html') continue;   // es una redirección, no tiene contenido
    await p.goto(BASE + '/' + pg, { waitUntil: 'load' });
    await p.waitForTimeout(pg === 'digital.html' ? 900 : 350);
    const r = await roles();
    const cuenta = { main: 0, banner: 0, navigation: 0, status: 0 };
    r.forEach(x => { if (x in cuenta) cuenta[x]++; });
    console.log(pg + ': ' + JSON.stringify(cuenta));
    if (cuenta.main !== 1) sinHito.push([pg, 'main=' + cuenta.main]);
    if (cuenta.banner < 1) sinHito.push([pg, 'sin banner']);
  }
  check('cada página tiene un solo `main` y su cabecera', sinHito.length === 0, sinHito);

  check('la consola quedó limpia', errs.length === 0, errs.slice(0, 3));

  await b.close();
  console.log('\n' + ok + ' ok, ' + bad + ' fallos');
  process.exitCode = bad ? 1 : 0;
})();
