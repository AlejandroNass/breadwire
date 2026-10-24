/* Comprueba que las siete páginas se sirvan enteras desde casa: que no
   quede ni una petición a internet y que las tres tipografías estén de
   verdad cargadas (no caídas al `system-ui` de reserva).

   Se abre cada página con la red vigilada: cualquier petición a un host
   que no sea 127.0.0.1/localhost se apunta y hace fallar la prueba. Y con
   `document.fonts.check` se pregunta si el navegador tiene la familia
   disponible con ese peso, que es la única forma de saber que el .woff2
   se cargó y no se quedó en el `@font-face`. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

const PAGINAS = ['home.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'start.html'];
const FAMILIAS = [
  ['Familjen Grotesk', '400'], ['Familjen Grotesk', '500'], ['Familjen Grotesk', '600'],
  ['JetBrains Mono', '400'], ['JetBrains Mono', '700'],
  ['DM Mono', '400'], ['DM Mono', '500']
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
  let fuera = 0;
  let sinFamilia = 0;

  for (const pag of PAGINAS) {
    const page = await ctx.newPage();
    const ajenas = [];
    page.on('request', r => {
      const u = r.url();
      if (!/^https?:/i.test(u)) return;
      if (/^(https?:\/\/)(127\.0\.0\.1|localhost)(:|\/)/i.test(u)) return;
      ajenas.push(u.replace(/\?.*$/, ''));
    });
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.addInitScript(() => {
      try { localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() })); } catch (_) {}
    });
    await page.goto(BASE + '/' + pag, { waitUntil: 'load' });
    await page.waitForTimeout(pag === 'protoboard3d.html' ? 1800 : 900);

    /* Las tres familias, con sus pesos. `check()` a secas mentiría: una
       cara que la página no usa todavía no está descargada, y diría que
       no hay fuente. Se fuerza la carga con `fonts.load()`, que es lo que
       baja el .woff2 de verdad, y se mira cuántas caras han respondido:
       si la ruta estuviera mal, la lista vendría vacía. */
    const fuentes = await page.evaluate(async lista => {
      const salida = [];
      for (const [fam, peso] of lista) {
        let cargadas = [];
        try { cargadas = await document.fonts.load(`${peso} 16px "${fam}"`, 'AaÁáÑñ'); } catch (_) {}
        salida.push({ fam, peso, hay: cargadas.length > 0 });
      }
      return salida;
    }, FAMILIAS);

    const faltan = fuentes.filter(f => !f.hay);
    fuera += ajenas.length;
    sinFamilia += faltan.length;
    const unicas = [...new Set(ajenas)];
    console.log(
      pag.padEnd(20),
      `${ajenas.length ? 'SALE A ' + unicas.slice(0, 3).join(' ') : 'todo local'}` +
      ` · ${fuentes.length - faltan.length}/${fuentes.length} familias` +
      (faltan.length ? ' · FALTAN ' + faltan.map(f => `${f.fam} ${f.peso}`).join(', ') : '') +
      (errs.length ? ' · errores: ' + errs[0] : ''));
    await page.close();
  }

  console.log('');
  console.log(`Resultado: ${fuera} peticiones fuera · ${sinFamilia} familias sin cargar`);
  await browser.close();
  process.exit(fuera || sinFamilia ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
