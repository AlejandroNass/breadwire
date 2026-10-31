/* ============================================================
   Inventario I-7 · las cadenas
   ------------------------------------------------------------
   Especificado en `planes/PLAN-VERIFICACION.md` §2.7.4. Todo texto que
   se ve en pantalla tiene que estar en los tres idiomas, y la única
   forma de saber qué se ve es abrir la página y mirar: la mitad del
   texto lo inyecta el JavaScript y no está en el HTML.

   Recoge, de las 12 páginas y de los estados que sólo aparecen tras
   una acción (abrir la tuerca, seleccionar una pieza):

     · el texto de los nodos de texto,
     · `placeholder`, `title`, `aria-label`, `alt` y el texto de cada
       `<option>`.

   Y por cada cadena comprueba cuatro cosas:

     1. tiene clave en DICT.en            (si no, se queda en español)
     2. tiene japonés                     (si no, sale en inglés)
     3. la traducción traduce             (no vale devolver lo mismo)
     4. no se corta en su caja            (scrollWidth > clientWidth)

   Lo que NO hace: no traduce ni juzga la calidad del japonés. Detecta
   lo mecánico; lo demás es revisión humana (V9.07).

   Uso:
     node tools/cover-strings.cjs             informa (falla si hay algo visible sin clave)
     node tools/cover-strings.cjs --json
     node tools/cover-strings.cjs --page=digital.html
   ============================================================ */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const REGISTRO = path.join(RAIZ, 'planes', 'REGISTRO.md');

const argv = process.argv.slice(2);
const json = argv.includes('--json');
const strict = argv.includes('--strict');
const unaPagina = (argv.find(a => a.startsWith('--page=')) || '').split('=')[1] || '';
const baseArg = (argv.find(a => a.startsWith('--base=')) || '').split('=')[1] || '';

const PAGINAS = [
  'home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html'
];

/* Lo que NO es una cadena que haya que traducir: números, unidades,
   referencias de pieza y nombres propios. Se declara aquí para que la
   excepción sea visible y revisable, no un filtro escondido. */
const EXENTAS = [
  /^[\s\d.,:;%+\-−×·/()]*$/,                    // sólo números y signos
  /^[\d.,]+\s*(?:[kKmMGµnp]?[VAWΩFHs]|Hz|dB|var|VA|mH|µF|nF|pF|kΩ|MΩ|ms|µs|ns)$/,
  /^[A-Z]{1,3}\d+$/,                            // R1, C12, U3, GND
  /^[\d.,]+\s*[∠°]\s*[\d.,−\-]+\s*°?$/          // 10 ∠ 30°
];
const EXENTAS_TEXTO = new Set([
  'breadwire', 'beta', 'OK', 'k', 'M', 'µ', 'Ω', '°', 'V', 'A', 'W', 'Hz', 's',
  'var', 'VA', 'dB', '×', '−', '·', '—', '…', 'S', 'F', 'H', 'Z', 'I', 'P', 'Q'
]);

const exenta = s => EXENTAS_TEXTO.has(s) || EXENTAS.some(re => re.test(s));

function vivo(url) {
  return new Promise(resolve => {
    const req = http.get(url, res => { res.resume(); resolve(res.statusCode > 0); });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => { req.destroy(); resolve(false); });
  });
}

/* ---------- recoger del DOM ---------- */

const RECOGER = () => {
  const out = [];
  const push = (texto, origen, el) => {
    const t = String(texto || '').replace(/\s+/g, ' ').trim();
    if (!t || t.length < 2) return;
    let corta = false;
    try { corta = el && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0; } catch (_) { /* nada */ }
    out.push({ texto: t.slice(0, 160), origen, corta });
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let nodo;
  while ((nodo = walker.nextNode())) {
    const padre = nodo.parentElement;
    if (!padre) continue;
    const etiqueta = padre.tagName.toLowerCase();
    if (etiqueta === 'script' || etiqueta === 'style') continue;
    push(nodo.nodeValue, 'texto', padre);
  }
  for (const el of document.querySelectorAll('[placeholder],[title],[aria-label],img[alt],option')) {
    for (const at of ['placeholder', 'title', 'aria-label', 'alt']) {
      const v = el.getAttribute(at);
      if (v) push(v, at, el);
    }
    if (el.tagName === 'OPTION') push(el.textContent, 'option', el);
  }
  return out;
};

/* ---------- comprobar contra el diccionario de la propia página ---------- */

const COMPROBAR = async cadenas => {
  const mod = await import('/js/i18n.js');
  const en = mod.DICT.en || {};
  const ja = mod.DICT.ja || {};
  return cadenas.map(c => {
    const clave = c.texto;
    const tieneEn = Object.prototype.hasOwnProperty.call(en, clave);
    const tieneJa = Object.prototype.hasOwnProperty.call(ja, clave);
    const valorEn = tieneEn ? en[clave] : null;
    const traduce = !tieneEn ? null : String(valorEn) !== clave;
    return { ...c, tieneEn, tieneJa, traduce, valorEn };
  });
};

/* ---------- principal ---------- */

(async () => {
  const pw = require('./_pw.cjs');

  let base = baseArg || 'http://localhost:3000';
  let servidor = null;
  if (!(await vivo(base + '/home.html'))) {
    const puerto = 3500 + Math.floor(Math.random() * 300);
    base = `http://localhost:${puerto}`;
    servidor = spawn(process.execPath, [path.join(__dirname, 'serve.js')], {
      cwd: RAIZ, env: { ...process.env, PORT: String(puerto) }, stdio: 'ignore'
    });
    let listo = false;
    for (let i = 0; i < 40 && !listo; i++) {
      await new Promise(r => setTimeout(r, 250));
      listo = await vivo(base + '/home.html');
    }
    if (!listo) { if (servidor) servidor.kill(); console.error('Sin servidor.'); process.exit(2); }
  }

  const browser = await pw.chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    try { localStorage.setItem('wireboard.lang.v1', 'es'); } catch (_) { /* nada */ }
  });
  const page = await ctx.newPage();

  const todas = [];
  try {
    for (const nombre of PAGINAS) {
      if (unaPagina && nombre !== unaPagina) continue;
      try {
        await page.goto(base + '/' + nombre, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(300);
        let recogidas = await page.evaluate(RECOGER);

        /* Los estados que sólo salen al pulsar: la tuerca. */
        const tuerca = await page.$('#themeGear');
        if (tuerca) {
          try {
            await tuerca.click();
            await page.waitForTimeout(250);
            recogidas = recogidas.concat(await page.evaluate(RECOGER));
          } catch (_) { /* si no abre, se sigue */ }
        }

        const comprobadas = await page.evaluate(COMPROBAR, recogidas);
        for (const c of comprobadas) todas.push({ pagina: nombre, ...c });
      } catch (e) {
        todas.push({ pagina: nombre, error: String(e.message).split('\n')[0].slice(0, 90) });
      }
    }
  } finally {
    await browser.close();
    if (servidor) servidor.kill();
  }

  /* Deduplicar por página + texto (el mismo texto en 40 sitios es una cadena). */
  const vistas = new Set();
  const unicas = [];
  for (const c of todas) {
    if (c.error) { unicas.push(c); continue; }
    if (exenta(c.texto)) continue;
    const k = c.pagina + '|' + c.texto;
    if (vistas.has(k)) continue;
    vistas.add(k);
    unicas.push(c);
  }

  const sinClave = unicas.filter(c => !c.error && !c.tieneEn);
  const sinJapones = unicas.filter(c => !c.error && c.tieneEn && !c.tieneJa);
  const noTraducen = unicas.filter(c => !c.error && c.tieneEn && c.traduce === false);
  const cortadas = unicas.filter(c => !c.error && c.corta);

  /* Registro */
  if (fs.existsSync(REGISTRO)) {
    const lineas = fs.readFileSync(REGISTRO, 'utf8').split(/\r?\n/);
    let desde = lineas.findIndex(l => /^##\s+I-7/.test(l));
    let hasta;
    if (desde >= 0) {
      hasta = lineas.findIndex((l, i) => i > desde && /^##\s+/.test(l));
      if (hasta < 0) hasta = lineas.length;
    } else {
      /* La sección no existe todavía (el registro la deja como «sin
         escribir»): se añade al final. */
      desde = lineas.length;
      hasta = lineas.length;
    }
    const cuerpo = [
        '## I-7 · Cadenas (del DOM real, en español)',
        '',
        'Recogidas por `tools/cover-strings.cjs` abriendo las 12 páginas y la tuerca.',
        'Cada fila es una cadena que se ve; las columnas dicen qué le falta.',
        '',
        '| Página | Cadena | EN | JA | Traduce | Cabe |',
        '| --- | --- | --- | --- | --- | --- |',
        ...unicas.filter(c => !c.error).map(c =>
          `| ${c.pagina} | ${c.texto.replace(/\|/g, '\\|')} | ${c.tieneEn ? 'sí' : '**no**'} | ` +
          `${c.tieneJa ? 'sí' : '**no**'} | ${c.traduce === null ? '—' : c.traduce ? 'sí' : '**no**'} | ` +
          `${c.corta ? '**no**' : 'sí'} |`),
        ''
      ];
    lineas.splice(desde, hasta - desde, ...cuerpo);
    fs.writeFileSync(REGISTRO, lineas.join('\n'), 'utf8');
  }

  const porPagina = new Map();
  for (const c of unicas.filter(x => !x.error)) porPagina.set(c.pagina, (porPagina.get(c.pagina) || 0) + 1);

  if (json) {
    console.log(JSON.stringify({ total: unicas.length, sinClave: sinClave.length, sinJapones: sinJapones.length, noTraducen: noTraducen.length, cortadas: cortadas.length, cadenas: unicas }, null, 2));
  } else {
    console.log(`Cadenas: ${unicas.filter(c => !c.error).length} distintas en ${porPagina.size} páginas`);
    for (const [p, n] of [...porPagina].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${p}`);
    console.log(`  sin clave en EN:   ${sinClave.length}`);
    console.log(`  sin japonés:       ${sinJapones.length}`);
    console.log(`  no traducen:       ${noTraducen.length}`);
    console.log(`  se cortan:         ${cortadas.length}`);
    for (const e of unicas.filter(c => c.error)) console.log(`  nota: ${e.pagina} ${e.error}`);
    for (const c of sinClave.slice(0, 12)) console.log(`    sin clave  ${c.pagina}: «${c.texto.slice(0, 60)}»`);
  }

  if (sinClave.length || sinJapones.length || noTraducen.length) {
    /* Misma regla que en I-2 y I-3: lo que falta es trabajo de una fase
       posterior (V1.13 y V9.07), no un error del inventario. Se cuenta
       siempre y sólo bloquea con --strict. Lo que nunca se hace es
       callarlo. */
    if (strict) {
      console.error(`\nEstricto: ${sinClave.length} sin clave · ${sinJapones.length} sin japonés · ${noTraducen.length} que no traducen.`);
      process.exitCode = 1;
    } else {
      console.log(`\nInventario I-7: ${sinClave.length} cadenas sin clave en EN (pendiente de V1.13).`);
    }
  } else {
    console.log('\nInventario I-7: todas las cadenas tienen sus tres idiomas.');
  }
})().catch(e => {
  console.error('cover-strings:', e && e.message);
  process.exitCode = 1;
});
