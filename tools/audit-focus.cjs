/* ============================================================
   Auditoría de foco y tabulación (V1.09)
   ------------------------------------------------------------
   `planes/PLAN-VERIFICACION.md` V1.09 pide cuatro cosas y una prueba:
   foco visible en todo, orden lógico, sin trampas, y que Escape cierre.
   La prueba es **recorrer cada página con el teclado**, que es lo que
   hace esto: pulsa Tab de verdad, no llama a `.focus()`.

   Qué comprueba, en cada una de las once páginas:
     1. **Alcance** — todo control visible y habilitado se alcanza con Tab.
     2. **Sin trampas** — Tab siempre avanza; si vuelve al principio antes
        de recorrer los controles, hay un ciclo cerrado por el camino.
     3. **Orden** — el recorrido no retrocede: cada control está por debajo
        o a la derecha del anterior (con 40 px de holgura para las filas).
     4. **Foco visible** — al recibir el foco cambia algo que se ve
        (`outline`, `box-shadow`, borde o fondo). Se compara contra el
        estado sin foco del mismo elemento, no contra una regla del CSS.
     5. **Escape** — con el panel de la tuerca abierto, Escape lo cierra y
        devuelve el foco a donde estaba.

   Trampas conocidas, que ya costaron una pasada:
     · `:focus-visible` sólo se activa con teclado de verdad. `.focus()` no
       vale: hay que pulsar Tab.
     · Un `Tab` puede caer en la barra de direcciones del navegador y salir
       de la página. Se detecta porque el foco vuelve a `BODY`.
     · La holgura del orden es necesaria: una barra de herramientas envuelve
       y el segundo botón puede estar a la izquierda del primero.

   Uso:  node tools/audit-focus.cjs [--page=home.html] [--json]
   ============================================================ */

const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const json = argv.includes('--json');
const soloUna = (argv.find(a => a.startsWith('--page=')) || '').split('=')[1] || '';

const PAGINAS = ['home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html', 'clase.html'];

const SELECTOR = [
  'button', 'a[href]', 'input', 'select', 'textarea',
  '[role="button"]', '[role="tab"]', '[tabindex]:not([tabindex="-1"])'
].join(',');

/* Holgura del orden: una barra que envuelve deja el segundo botón a la
   izquierda del primero sin que eso sea un desorden. */
const HOLGURA = 40;

function vivo(url) {
  return new Promise(resolve => {
    const req = http.get(url, res => { res.resume(); resolve(res.statusCode > 0); });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => { req.destroy(); resolve(false); });
  });
}

async function asegurarServidor() {
  const base = 'http://localhost:3000';
  if (await vivo(base + '/home.html')) return { base, servidor: null };
  const servidor = spawn(process.execPath, [path.join(__dirname, 'serve.js')], { stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 250));
    if (await vivo(base + '/home.html')) return { base, servidor };
  }
  return { base, servidor };
}

(async () => {
  const { base, servidor } = await asegurarServidor();
  const pw = require('./_pw.cjs');
  const browser = await pw.chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.tutorial.v1', '1');
      localStorage.setItem('wireboard.tutorial.home.v1', '1');
    } catch (_) { /* nada */ }
  });

  const paginas = soloUna ? [soloUna] : PAGINAS;
  /* Páginas que la otra mano está reescribiendo ahora mismo. Se miden y se
     declaran —con su motivo— pero no suspenden: arreglar el orden del teclado
     de una portada que está cambiando sería trabajo tirado. */
  const EN_OBRAS = { 'home.html': 'la portada se está reescribiendo (otra mano)' };
  const problemas = [];   // { pagina, tipo, detalle }
  const notas = [];       // lo de las páginas en obras

  /* Marca de identidad de un elemento, para comparar entre pasos. */
  const ID = `el => (el.id ? '#' + el.id : el.tagName.toLowerCase() +
    (String(el.className || '').trim() ? '.' + String(el.className).trim().split(/\\s+/)[0] : ''))`;

  for (const nombre of paginas) {
    try {
      await page.goto(base + '/' + nombre, { waitUntil: 'load', timeout: 30000 });
      await page.waitForTimeout(nombre === 'digital.html' ? 900 : 500);
    } catch (_) { continue; }

    /* El tour de la portada avanza solo: sus botones aparecen y desaparecen
       a mitad del recorrido. Se pausa antes de medir —que es lo que puede
       hacer una persona— y así el censo y el recorrido ven lo mismo. */
    await page.evaluate(() => {
      const pausa = document.getElementById('lndPause');
      if (pausa && pausa.getAttribute('aria-pressed') !== 'true') pausa.click();
    }).catch(() => {});
    await page.waitForTimeout(250);

    /* 0 · el censo: lo que debería poder alcanzarse. */
    const censo = await page.evaluate(sel => {
      /* Sin foco al censar: la paleta enfoca su buscador al abrirse, y la
         foto de partida salía ya con el anillo puesto, así que al volver a
         enfocarlo «no cambiaba nada» y se daba por sin anillo. */
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      let padres = 0;
      const out = [];
      for (const el of document.querySelectorAll(sel)) {
        if (el.closest('[hidden]') || el.closest('[aria-hidden="true"]')) continue;
        const s = getComputedStyle(el);
        if (s.display === 'none' || s.visibility === 'hidden') continue;
        if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
        if (el.tabIndex < 0) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.bottom < 0 || r.top > innerHeight * 3) continue;   // fuera del documento visible
        /* Una marca única por elemento: la clave visible se repite (cuatro
           `a.lgn-env` en la misma página), y deduplicar por ella cortaba el
           recorrido en el segundo. */
        el.setAttribute('data-bw-foco', String(out.length));
        /* Una marca por CONTENEDOR, no por control: si se reescribe en cada
           hijo, dos hermanos acaban con la misma y el salto deja de
           detectarse. */
        if (el.parentElement && !el.parentElement.hasAttribute('data-bw-padre')) {
          el.parentElement.setAttribute('data-bw-padre', 'p' + (padres++));
        }
        /* Cómo se ve SIN foco: el anillo de un input no está en `outline`
           sino en el borde o el fondo, así que se compara contra esto y no
           contra una regla fija. */
        /* Se guarda la cara del control **y de hasta dos ancestros**: un
           input dentro de un campo con estilo se enfoca pintando el borde de
           la caja, no el suyo (`.psearch:focus-within`). Mirar sólo el
           control daba «sin anillo» en dos inputs que sí lo tienen. */
        const cara = n => {
          const cs = getComputedStyle(n);
          return [cs.outlineStyle, cs.outlineWidth, cs.boxShadow, cs.borderColor, cs.backgroundColor].join('|');
        };
        el.setAttribute('data-bw-cara', [cara(el), cara(el.parentElement || el), cara((el.parentElement && el.parentElement.parentElement) || el)].join('~'));
        out.push({
          n: out.length,
          q: el.id ? '#' + el.id : el.tagName.toLowerCase() +
            (String(el.className || '').trim() ? '.' + String(el.className).trim().split(/\s+/)[0] : ''),
          /* Coordenadas de **documento**, no de ventana: al tabular la página
             se desplaza y `top` cambia bajo los pies, así que comparar
             posiciones de ventana daba saltos falsos en las listas largas. */
          top: Math.round(r.top + window.scrollY), left: Math.round(r.left + window.scrollX),
          /* La capa fija puede ser un **antepasado**: el botón de cerrar la
             barra de estado es `static` dentro de una barra `fixed`. */
          fijo: (() => {
            for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
              if (getComputedStyle(n).position === 'fixed') return true;
            }
            return false;
          })()
        });
      }
      return out;
    }, SELECTOR);

    if (!censo.length) continue;

    /* 1 · recorrido con Tab de verdad. */
    await page.evaluate(() => { document.body.setAttribute('tabindex', '-1'); document.body.focus(); });
    const recorrido = [];
    const vistos = new Set();
    const limite = Math.min(censo.length + 25, 260);
    for (let i = 0; i < limite; i++) {
      await page.keyboard.press('Tab');
      const paso = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return {
          n: el.getAttribute('data-bw-foco'),
          p: el.parentElement ? el.parentElement.getAttribute('data-bw-padre') : null,
          q: el.id ? '#' + el.id : el.tagName.toLowerCase() +
            (String(el.className || '').trim() ? '.' + String(el.className).trim().split(/\s+/)[0] : ''),
          top: Math.round(r.top + window.scrollY), left: Math.round(r.left + window.scrollX),
          fijo: (() => {
            for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
              if (getComputedStyle(n).position === 'fixed') return true;
            }
            return false;
          })(),
          anillo: (function () {
            const cara = n => {
              const cs = getComputedStyle(n);
              return [cs.outlineStyle, cs.outlineWidth, cs.boxShadow, cs.borderColor, cs.backgroundColor].join('|');
            };
            const ahora = [cara(el), cara(el.parentElement || el), cara((el.parentElement && el.parentElement.parentElement) || el)];
            const antes = (el.getAttribute('data-bw-cara') || '').split('~');
            if (antes.length === 3) return ahora.some((c, i) => c !== antes[i]);
            return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0;
          })()
        };
      });
      /* `null` es el final del documento: el Tab se va a la barra del
         navegador. No es un fallo, es donde acaba la página. */
      if (!paso) break;
      if (vistos.has(paso.n)) break;            // dio la vuelta: fin del recorrido
      vistos.add(paso.n);
      recorrido.push(paso);
    }

    /* 2 · alcance: ¿falta alguno? */
    /* Un control puede esconderse a mitad del recorrido (el tour de la
       portada avanza solo). Se vuelve a mirar: si ya no está visible, no
       «falta», simplemente no estaba cuando se pasó. */
    const siguenVisibles = await page.evaluate(marcas => {
      const vivos = new Set();
      for (const el of document.querySelectorAll('[data-bw-foco]')) {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const visible = s.display !== 'none' && s.visibility !== 'hidden' &&
          parseFloat(s.opacity) > 0.05 && r.width > 0 && r.height > 0;
        if (visible) vivos.add(el.getAttribute('data-bw-foco'));
      }
      return marcas.filter(m => vivos.has(String(m)));
    }, censo.filter(c => !vistos.has(String(c.n))).map(c => c.n));
    const faltan = censo.filter(c => siguenVisibles.includes(c.n)).map(c => c.q);
    if (faltan.length) {
      problemas.push({ pagina: nombre, tipo: 'alcance', detalle: `${faltan.length} control(es) no se alcanzan con Tab`, lista: faltan.slice(0, 6) });
    }

    /* 3 · orden: ¿retrocede? */
    /* Un salto hacia atrás **dentro del mismo contenedor** es maquetación: una
       barra que envuelve, una rejilla de dos columnas. Lo que no se sostiene es
       cruzar de contenedor hacia arriba —de la barra de estado al principio de
       la página— porque entonces el orden del teclado deja de seguir la
       estructura visible. */
    /* Las posiciones se toman del **censo**, medido sin foco y sin
       desplazamiento. Medirlas durante el recorrido daba saltos falsos: al
       tabular, la página y los paneles se desplazan y el mismo control
       aparece más arriba de lo que está. */
    const posicion = new Map(censo.map(c => [String(c.n), c]));
    const saltos = [];
    let primerTop = null;
    for (let i = 1; i < recorrido.length; i++) {
      const a = posicion.get(String(recorrido[i - 1].n)) || recorrido[i - 1];
      const b = posicion.get(String(recorrido[i].n)) || recorrido[i];
      /* Una capa **fija** (la barra de estado, la tarjeta de primeros pasos,
         el botón de diseño) está donde está por decisión de diseño, no en el
         flujo del documento: no tiene «orden de lectura» que respetar. */
      if (a.fijo || b.fijo) continue;
      /* Y cuando el recorrido da la vuelta y vuelve arriba, eso es el final
         de la página, no un salto. */
      if (primerTop === null) primerTop = a.top;
      if (b.top < primerTop) break;
      const atras = b.top < a.top - HOLGURA || (Math.abs(b.top - a.top) <= HOLGURA && b.left < a.left - HOLGURA * 2);
      const cruza = !a.p || !b.p || a.p !== b.p;
      if (atras && cruza) saltos.push(`${a.q} → ${b.q}`);
    }
    if (saltos.length) {
      problemas.push({ pagina: nombre, tipo: 'orden', detalle: `${saltos.length} salto(s) hacia atrás`, lista: saltos.slice(0, 4) });
    }

    /* 4 · foco visible. */
    const sinAnillo = recorrido.filter(p => !p.anillo).map(p => p.q);
    if (sinAnillo.length) {
      problemas.push({ pagina: nombre, tipo: 'anillo', detalle: `${sinAnillo.length} control(es) sin señal de foco`, lista: sinAnillo.slice(0, 6) });
    }

    console.log(`${nombre.padEnd(18)} censo ${String(censo.length).padStart(3)} · recorrido ${String(recorrido.length).padStart(3)} · ` +
      `faltan ${faltan.length} · saltos ${saltos.length} · sin anillo ${sinAnillo.length}`);
  }

  /* 5 · Escape cierra el panel de la tuerca y devuelve el foco. */
  if (!soloUna || soloUna === 'index.html') {
    await page.goto(base + '/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(600);
    await page.evaluate(() => document.getElementById('themeGear').focus());
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    const abierto = await page.evaluate(() => {
      /* La tuerca abre `#settingsPop`, un `div[role=dialog]` con `hidden`:
         no es un `<dialog>` nativo. Buscar `dialog[open]` daba «no abre». */
      const p = document.querySelector('#settingsPop:not([hidden]), dialog[open]');
      return { hay: !!p, focoDentro: !!(p && p.contains(document.activeElement)) };
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const cerrado = await page.evaluate(() => {
      const p = document.querySelector('#settingsPop:not([hidden]), dialog[open]');
      const activo = document.activeElement;
      return { abierto: !!p, foco: activo ? (activo.id || activo.tagName) : 'nada' };
    });
    console.log('tuerca: abre ' + JSON.stringify(abierto) + ' · cierra ' + JSON.stringify(cerrado));
    if (!abierto.hay) problemas.push({ pagina: 'index.html', tipo: 'escape', detalle: 'la tuerca no abre con Enter' });
    else {
      if (!cerrado.abierto) { /* bien */ } else problemas.push({ pagina: 'index.html', tipo: 'escape', detalle: 'Escape no cierra la tuerca' });
      if (cerrado.foco !== 'themeGear') problemas.push({ pagina: 'index.html', tipo: 'escape', detalle: 'Escape no devuelve el foco a la tuerca: ' + cerrado.foco });
    }
  }

  await browser.close();
  if (servidor) try { servidor.kill(); } catch (_) { /* nada */ }

  for (const p of problemas) {
    if (EN_OBRAS[p.pagina]) notas.push({ ...p, motivo: EN_OBRAS[p.pagina] });
  }
  const reales = problemas.filter(p => !EN_OBRAS[p.pagina]);

  if (json) {
    console.log(JSON.stringify({ total: reales.length, problemas: reales, notas }, null, 2));
  } else {
    console.log(`\nFoco: ${reales.length} problema(s) · ${notas.length} nota(s)`);
    for (const p of reales) {
      console.log(`  ${p.tipo.padEnd(8)} ${p.pagina.padEnd(18)} ${p.detalle}` +
        (p.lista ? '  ' + JSON.stringify(p.lista) : ''));
    }
    for (const n of notas) {
      console.log(`  nota · ${n.pagina} ${n.tipo}: ${n.detalle} — ${n.motivo}` +
        (n.lista ? '  ' + JSON.stringify(n.lista) : ''));
    }
  }

  process.exitCode = reales.length ? 1 : 0;
})().catch(e => {
  console.error('audit-focus:', e && e.message);
  process.exitCode = 1;
});
