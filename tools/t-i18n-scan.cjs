/* Barrido de textos sin traducir: abre las siete páginas en inglés y
   busca en el DOM lo que siga en español. Es la otra mitad de
   `tests/i18n.test.js`: aquél mira las claves que pide el código, éste lo
   que de verdad se pinta —incluido lo que viene de datos, que el test
   estático no ve.

   Cómo distingue el español del inglés, que es lo único difícil aquí:
   la clave del diccionario ES la cadena en español, así que un texto que
   sigue en español en la interfaz inglesa es, casi siempre, **una clave
   del diccionario que no se tradujo** (o que se tradujo a sí misma). Eso
   se comprueba exacto, sin adivinar. Lo que no es clave (títulos que
   vienen de datos, marcado escrito a mano) se caza por las señales que no
   fallan: acentos y ¿¡.

   Antes esto se hacía con una lista de palabras («cables», «variables»,
   «del»…) y daba 30 falsos positivos en cada pasada: «how the cables
   run», «Del», «POR Reset». Una lista de palabras en dos idiomas que
   comparten medio vocabulario no sirve; la clave del diccionario sí.

   Uso:  node tools/t-i18n-scan.cjs
         BW_URL=http://127.0.0.1:3110 node tools/t-i18n-scan.cjs
         BW_LANG=ja node tools/t-i18n-scan.cjs
   Sale con 1 si queda algo sin traducir, así que vale como comprobación. */
const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const LANG = process.env.BW_LANG || 'en';

const PAGES = ['home.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'login.html', 'projects.html',
  'privacidad.html', 'condiciones.html', 'clase.html', 'start.html'];

/* Para las lenguas que no son inglés se mantiene la lista de palabras: al
   traducir al español lo que se busca es inglés, y ahí no hay clave que
   consultar (el diccionario español es la identidad). */
const ENGLISH = /\b(the|your|with|of|build|click|drag|wire|wires|board|boards|step|steps|open|save|close|search|circuit|schematic|settings|language|theme|download|copy|paste|delete|remove|start|stop|reset|lock|unlock|view|views|example|examples|help|about|component|components|library|libraries|select|rotate|rails)\b/i;

(async () => {
  const { DICT } = await import(pathToFileURL(path.join(ROOT, 'js', 'i18n.js')).href);
  const dict = DICT[LANG] || DICT.en;
  /* Claves que en esta lengua se escriben distinto que en español. Si una
     de ellas aparece **tal cual** en pantalla, es que ese texto se coló
     sin pasar por `t(...)`. Las que se traducen a sí mismas («2D», «LED»,
     «GND») no entran: en inglés se escriben igual y no son un fallo. */
  const sinTraducir = Object.entries(dict).filter(([k, v]) => v !== k).map(([k]) => k);
  /* El botón de idioma se escribe en su idioma a propósito. */
  const INTOCABLES = new Set(['Español', 'English', '日本語', 'Español (España)']);
  const esIngles = LANG === 'en';

  /* Nombres propios que llevan acento EN CUALQUIER IDIOMA. Sin esto, la
     frase inglesa que cita la universidad se marca como «texto con
     acentos» y el barrido da un falso positivo que tapa los de verdad:
     el nombre de una institución no se traduce. Se quitan ANTES de mirar
     los acentos, así que cualquier otro acento sigue saltando. */
  const PROPIOS = /Universidad Pedagógica y Tecnológica de Colombia/g;

  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(lang => {
    try {
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
      localStorage.setItem('wireboard.lang.v1', lang);
      localStorage.removeItem('wireboard.digital.v1');
    } catch (_) { /* sin almacenamiento */ }
  }, LANG);

  const total = [];
  for (const name of PAGES) {
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.goto(BASE + '/' + name, { waitUntil: 'load' });
    await page.waitForTimeout(800);

    /* Autocomprobación: se cuela un texto que se sabe sin traducir y el
       barrido tiene que encontrarlo. Sin esto, un «0 textos» puede
       significar «está todo traducido» o «el detector no mira».
       Ojo al elegirlo: la aplicación traduce también lo que se inyecta
       después de cargar (hay un observador del DOM), así que un texto que
       sea clave del diccionario se convierte antes de que lo veamos. Éste
       no es clave y lleva acento a propósito. */
    if (process.env.BW_SELFTEST && name === PAGES[0]) {
      await page.evaluate(() => {
        const s = document.createElement('span');
        s.id = 'bw-i18n-cebo';
        s.textContent = 'Zz prueba de acentuación zz';
        document.body.appendChild(s);
      });
    }

    /* En el entorno digital se recorren las cuatro pestañas y se pulsa
       una pieza de cada familia: el panel lateral y la paleta se pintan
       por JS y sólo aparecen cuando se usan. */
    if (name === 'digital.html') {
      for (const tab of ['#tabTable', '#tabSch', '#tab2d', '#tab3d']) {
        const t = page.locator(tab);
        if (await t.count()) { await t.click({ force: true }).catch(() => {}); await page.waitForTimeout(400); }
        if (tab === '#tabSch') {
          const items = page.locator('#palette [data-lib]');
          const n = Math.min(4, await items.count());
          for (let i = 0; i < n; i++) {
            await items.nth(i).click({ force: true }).catch(() => {});
            await page.waitForTimeout(150);
          }
        }
      }
    }

    const found = await page.evaluate(({ claves, reFuente, preciso, intocables, noCjk, propiosFuente }) => {
      const keySet = new Set(claves);
      const fijas = new Set(intocables);
      const re = new RegExp(reFuente, 'i');
      const propios = new RegExp(propiosFuente, 'g');
      /* Acentos y signos de apertura: no aparecen en inglés ni por azar. */
      const acento = /[áéíóúüñÁÉÍÓÚÜÑ¿¡]/;
      /* En japonés, una frase con kanji está traducida aunque dentro cite
         «Delete» o «wire»: lo que se busca es texto que se quedó entero en
         otro idioma, no palabras sueltas. */
      const cjk = /[\u3040-\u30ff\u4e00-\u9fff]/;
      const out = [];
      const push = (txt, where) => {
        const s = String(txt || '').replace(/\s+/g, ' ').trim();
        if (s.length < 2 || fijas.has(s)) return;
        if (noCjk && cjk.test(s)) return;
        let motivo = '';
        if (preciso) {
          if (keySet.has(s)) motivo = 'clave sin traducir';
          else if (acento.test(s.replace(propios, ''))) motivo = 'texto con acentos';
        } else if (re.test(s)) motivo = 'palabras inglesas';
        if (!motivo) return;
        out.push(where + ' · ' + s.slice(0, 110) + '   [' + motivo + ']');
      };
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const el = node.parentElement;
        if (!el || /^(SCRIPT|STYLE)$/.test(el.tagName)) continue;
        const st = getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden') continue;
        push(node.nodeValue, el.tagName.toLowerCase() + (el.id ? '#' + el.id : ''));
      }
      for (const el of document.querySelectorAll('[title],[aria-label],[placeholder]')) {
        for (const a of ['title', 'aria-label', 'placeholder']) {
          if (el.hasAttribute(a)) push(el.getAttribute(a), el.tagName.toLowerCase() + '[' + a + ']');
        }
      }
      return out;
    }, { claves: esIngles ? sinTraducir : [], reFuente: ENGLISH.source, preciso: esIngles,
      intocables: [...INTOCABLES], noCjk: LANG === 'ja', propiosFuente: PROPIOS.source });

    console.log('== ' + name + ' · ' + found.length + ' en otro idioma · ' + errs.length + ' errores');
    for (const line of found.slice(0, Number(process.env.BW_MAX || 14))) console.log('   ' + line);
    total.push(...found.map(f => name + ': ' + f));
    await page.close();
  }

  console.log('\nTOTAL ' + total.length + ' textos en otro idioma (interfaz en ' + LANG + ')');
  await browser.close();
  process.exit(total.length ? 1 : 0);
})();
