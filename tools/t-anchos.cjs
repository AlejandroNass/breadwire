/* ============================================================
   Sonda · anchos y desbordes (V1.07)
   ------------------------------------------------------------
   `planes/PLAN-VERIFICACION.md` V1.07 pide que nada se corte ni
   aparezca scroll horizontal en **320, 375, 768, 1024, 1440, 1920**
   y con **zoom al 200 %**.

   El zoom del navegador no se puede pedir desde Playwright, pero se
   puede reproducir: al 200 % sobre una ventana de 1280×800, el
   viewport de maquetación baja a 640×400. Es exactamente lo que ve
   quien amplía, y es lo que se mide aquí.

   Qué cuenta como desborde:
     · el documento se desplaza en horizontal (scrollWidth > ventana);
     · un elemento visible se sale por la derecha o por la izquierda
       **fuera** de una caja que recorta o que desplaza. El lienzo de la
       placa y las tiras de la paleta se salen a propósito: van dentro de
       contenedores con `overflow`, y eso no es un defecto de la página.

   Uso:  node tools/t-anchos.cjs [--page=home.html] [--ancho=375]
   ============================================================ */

const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
let ok = 0, bad = 0;
const check = (n, c, i) => {
  if (c) { ok++; console.log('ok  - ' + n); }
  else { bad++; console.log('FALLO - ' + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); }
};

const PAGINAS = ['home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html', 'clase.html'];

/* 640×400 es una ventana de 1280×800 con el zoom al 200 %. */
const ANCHOS = [
  { nombre: '320', w: 320, h: 640 },
  { nombre: '375', w: 375, h: 812 },
  { nombre: '768', w: 768, h: 1024 },
  { nombre: '1024', w: 1024, h: 768 },
  { nombre: '1440', w: 1440, h: 900 },
  { nombre: '1920', w: 1920, h: 1080 },
  { nombre: 'zoom 200 %', w: 640, h: 400 }
];

const argv = process.argv.slice(2);
const soloPagina = (argv.find(a => a.startsWith('--page=')) || '').split('=')[1] || '';
const soloAncho = (argv.find(a => a.startsWith('--ancho=')) || '').split('=')[1] || '';

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const paginas = soloPagina ? [soloPagina] : PAGINAS;
  const anchos = soloAncho ? ANCHOS.filter(a => a.nombre === soloAncho || String(a.w) === soloAncho) : ANCHOS;

  const desbordes = [];
  const errores = [];

  for (const { nombre, w, h } of anchos) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', e => errores.push(nombre + ' ' + String(e.message).slice(0, 80)));
    await p.addInitScript(() => {
      try {
        localStorage.setItem('wireboard.lang.v1', 'es');
        localStorage.setItem('wireboard.tutorial.v1', '1');
        localStorage.setItem('wireboard.tutorial.home.v1', '1');
      } catch (_) { /* nada */ }
    });

    for (const pg of paginas) {
      try {
        await p.goto(BASE + '/' + pg, { waitUntil: 'load', timeout: 30000 });
        /* 700 ms y no 400: la tuerca de la cabecera la inyecta `theme.js` y a
       400 ms todavía no está, así que el desborde de 320 pasaba inadvertido. */
        await p.waitForTimeout(pg === 'digital.html' ? 900 : 700);
      } catch (e) {
        desbordes.push({ ancho: nombre, pagina: pg, motivo: 'no abre', quien: [] });
        continue;
      }

      const r = await p.evaluate(() => {
        const ancho = window.innerWidth;
        /* Dentro de una caja que recorta o que desplaza, salirse es el
           trabajo de esa caja (el lienzo de la placa, la tira de la paleta). */
        const dentro = e => {
          for (let n = e.parentElement; n && n.nodeType === 1; n = n.parentElement) {
            if (getComputedStyle(n).overflowX !== 'visible') return true;
          }
          return false;
        };
        const fuera = [];
        for (const e of document.querySelectorAll('body *')) {
          const s = getComputedStyle(e);
          if (s.display === 'none' || s.visibility === 'hidden') continue;
          if (e.closest('[hidden]') || e.closest('svg')) continue;
          if (s.position === 'fixed') continue;          // flotantes: se anclan, no desbordan
          const b = e.getBoundingClientRect();
          if (b.width === 0 || b.height === 0) continue;
          if (dentro(e)) continue;
          if (b.right > ancho + 1 || b.left < -1) {
            fuera.push({
              q: (e.id ? '#' + e.id : e.tagName.toLowerCase() +
                (String(e.className).trim() ? '.' + String(e.className).trim().split(/\s+/)[0] : '')),
              izq: Math.round(b.left), der: Math.round(b.right)
            });
          }
        }
        return { scroll: document.documentElement.scrollWidth, ancho, fuera: fuera.slice(0, 4), n: fuera.length };
      });

      const mal = r.scroll > r.ancho + 1 || r.n > 0;
      if (mal) desbordes.push({ ancho: nombre, pagina: pg, scroll: r.scroll, anchoVentana: r.ancho, quien: r.fuera, n: r.n });
      console.log(`${nombre.padEnd(11)} ${pg.padEnd(18)} ${r.scroll}/${r.ancho}` + (r.n ? `  · ${r.n} fuera: ${JSON.stringify(r.fuera[0])}` : ''));
    }
    await ctx.close();
  }

  await b.close();

  console.log('');
  check('ningún ancho tiene scroll horizontal', desbordes.filter(d => d.scroll > d.anchoVentana + 1).length === 0,
    desbordes.filter(d => d.scroll > d.anchoVentana + 1).slice(0, 6));
  check('ninguna caja se sale de la ventana', desbordes.filter(d => d.n > 0).length === 0,
    desbordes.filter(d => d.n > 0).slice(0, 6));
  check('ninguna página da error de consola en ningún ancho', errores.length === 0, errores.slice(0, 4));

  console.log('\n' + ok + ' ok, ' + bad + ' fallos');
  process.exitCode = bad ? 1 : 0;
})();
