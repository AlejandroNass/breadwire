/* ============================================================
   Inventario I-2 · los controles
   ------------------------------------------------------------
   Especificado en `planes/PLAN-VERIFICACION.md` §2.7.1. La idea: «cada
   botón sirve» no se puede comprobar mirando el HTML, porque la mitad
   de los controles los crea el JavaScript. Se abre la página de verdad,
   se enumeran los controles que hay en el DOM y se cruzan con un
   manifiesto que dice, por control, qué sonda lo pulsa.

   Lo que comprueba (en los dos sentidos):
     · control en el DOM y no en el manifiesto → botón nuevo sin sonda;
     · control en el manifiesto y no en el DOM → el manifiesto miente;
     · control visible sin sonda declarada → trabajo pendiente;
     · control deshabilitado sin motivo escrito → botón muerto disfrazado.

   Lo que NO hace: no pulsa nada. Pulsar es trabajo de las sondas; si
   esto pulsara, sería una sonda más y tardaría minutos.

   Uso:
     node tools/cover-ui.cjs --init              crea/renueva el manifiesto
     node tools/cover-ui.cjs                     comprueba
     node tools/cover-ui.cjs --strict            falla si algo visible no tiene sonda
     node tools/cover-ui.cjs --page=digital.html sólo una página
     node tools/cover-ui.cjs --base=http://localhost:3000
     node tools/cover-ui.cjs --auditar          cruza el manifiesto con la
                                                 EVIDENCIA de cada sonda (V5.23)
   ============================================================ */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const MANIFIESTO = path.join(__dirname, 'ui-manifest.json');
const REGISTRO = path.join(RAIZ, 'planes', 'REGISTRO.md');

const argv = process.argv.slice(2);
const soloInit = argv.includes('--init');
const soloDeclarar = argv.includes('--declarar');
const strict = argv.includes('--strict');
const auditar = argv.includes('--auditar');
const unaPagina = (argv.find(a => a.startsWith('--page=')) || '').split('=')[1] || '';
const baseArg = (argv.find(a => a.startsWith('--base=')) || '').split('=')[1] || '';

/* Las 12 páginas del Anexo J. `start.html` sólo redirige: se abre para
   comprobar que redirige, pero no se le cuentan controles. */
const PAGINAS = [
  'home.html', 'login.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
  'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
  'privacidad.html', 'condiciones.html', 'clase.html', 'start.html'
];

const SELECTOR = [
  'button', 'a[href]', 'input', 'select', 'textarea',
  '[role="button"]', '[role="tab"]', '[tabindex]:not([tabindex="-1"])'
].join(',');

function vivo(url) {
  return new Promise(resolve => {
    const req = http.get(url, res => { res.resume(); resolve(res.statusCode > 0); });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => { req.destroy(); resolve(false); });
  });
}

function puertoLibre() {
  return 3200 + Math.floor(Math.random() * 300);
}

/* ---------- enumerar ---------- */

async function enumerar(browser, base) {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    try { localStorage.setItem('wireboard.lang.v1', 'es'); } catch (_) { /* nada */ }
  });
  const page = await ctx.newPage();
  const out = [];
  const notas = [];

  for (const nombre of PAGINAS) {
    if (unaPagina && nombre !== unaPagina) continue;
    let destino = nombre;
    try {
      await page.goto(base + '/' + nombre, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(350);
      const final = page.url().replace(base + '/', '');
      if (final !== nombre) {
        notas.push(`${nombre} redirige a ${final}: no se le cuentan controles`);
        continue;
      }
      const lista = await page.evaluate(sel => {
        const vistos = new Set();
        const salida = [];
        for (const el of document.querySelectorAll(sel)) {
          const visible = (el.offsetWidth > 0 || el.offsetHeight > 0) &&
            getComputedStyle(el).visibility !== 'hidden';
          const id = el.id || '';
          const datos = Object.entries(el.dataset || {}).map(([k, v]) => `data-${k}=${v}`).join(',');
          const texto = (el.textContent || el.value || el.getAttribute('aria-label') || '')
            .replace(/\s+/g, ' ').trim().slice(0, 40);
          const clave = id ? 'id:' + id
            : datos ? 'data:' + datos
              : 'txt:' + el.tagName.toLowerCase() + ':' + texto;
          if (vistos.has(clave)) continue;
          vistos.add(clave);
          /* Un enlace no es un botón: navega. Se cuenta aparte porque su
             prueba es otra (que el destino exista), no que «haga algo». */
          const esEnlace = el.tagName === 'A' && el.getAttribute('href');
          salida.push({
            clave,
            tipo: esEnlace ? 'enlace' : 'control',
            etiqueta: el.tagName.toLowerCase(),
            href: esEnlace ? el.getAttribute('href') : '',
            texto,
            visible,
            deshabilitado: !!(el.disabled || el.getAttribute('aria-disabled') === 'true'),
            motivo: el.getAttribute('title') || '',
            enDialogo: !!el.closest('dialog')
          });
        }
        return salida;
      }, SELECTOR);
      for (const c of lista) out.push({ pagina: nombre, ...c });
    } catch (e) {
      notas.push(`${nombre}: no se pudo abrir (${String(e.message).split('\n')[0].slice(0, 80)})`);
    }
  }

  await ctx.close();
  return { controles: out, notas };
}

/* ---------- registro ---------- */

function escribirRegistro(controles, manifiesto) {
  if (!fs.existsSync(REGISTRO)) return;
  const texto = fs.readFileSync(REGISTRO, 'utf8');
  const lineas = texto.split(/\r?\n/);
  const desde = lineas.findIndex(l => /^##\s+I-2/.test(l));
  if (desde < 0) return;
  let hasta = lineas.findIndex((l, i) => i > desde && /^##\s+/.test(l));
  if (hasta < 0) hasta = lineas.length;

  const porClave = new Map(manifiesto.controles.map(c => [c.pagina + '|' + c.clave, c]));
  const cuerpo = [];
  cuerpo.push('## I-2 · Controles (del DOM real)');
  cuerpo.push('');
  cuerpo.push('Enumerados por `tools/cover-ui.cjs` abriendo las 12 páginas en Chrome,');
  cuerpo.push('no leyendo el HTML: la mitad los crea el JavaScript.');
  cuerpo.push('');
  cuerpo.push('| Página | Control | Texto | Visible | Sonda |');
  cuerpo.push('| --- | --- | --- | --- | --- |');
  for (const c of controles) {
    const m = porClave.get(c.pagina + '|' + c.clave);
    const sonda = m && m.sonda ? m.sonda : '**pendiente**';
    cuerpo.push(`| ${c.pagina} | \`${c.clave}\` | ${c.texto.replace(/\|/g, '\\|')} | ${c.visible ? 'sí' : 'no'} | ${sonda} |`);
  }
  cuerpo.push('');

  lineas.splice(desde, hasta - desde, ...cuerpo);
  fs.writeFileSync(REGISTRO, lineas.join('\n'), 'utf8');
}

/* ---------- declarar cobertura con evidencia ----------
   Las sondas dejan en `planes/cobertura/<sonda>.json` los controles que
   pulsaron de verdad (lo escribe `tools/_pw.cjs` al salir). Aquí se cruza
   eso con el manifiesto y se rellena `sonda` **sólo donde hubo un clic**.

   Lo que ningún clic toque se queda en «pendiente»: ésos son los que hay
   que escribir a mano. Es la diferencia entre un inventario que dice la
   verdad y una lista de buenas intenciones firmadas. */
function declarar() {
  const dir = path.join(RAIZ, 'planes', 'cobertura');
  const ficheros = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter(f => f.endsWith('.json'))
    : [];
  if (!ficheros.length) {
    console.error('No hay evidencia en planes/cobertura/. Corre antes las sondas:');
    console.error('  node tools/run-probes.cjs');
    process.exitCode = 1;
    return;
  }

  const deQuien = new Map();      // 'pagina|clave' → Set(sonda)
  let clics = 0;
  for (const f of ficheros) {
    let j;
    try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (_) { continue; }
    const sonda = j.sonda || f.replace(/\.json$/, '');
    for (const c of j.claves || []) {
      if (!deQuien.has(c)) deQuien.set(c, new Set());
      deQuien.get(c).add(sonda);
      clics++;
    }
  }

  const manifiesto = JSON.parse(fs.readFileSync(MANIFIESTO, 'utf8'));
  const controles = manifiesto.controles || [];
  const claves = new Set(controles.map(c => c.pagina + '|' + c.clave));
  let puestas = 0, yaEstaban = 0;
  const sinEvidencia = [];
  for (const c of controles) {
    const k = c.pagina + '|' + c.clave;
    const quien = deQuien.get(k);
    if (!quien) { sinEvidencia.push(c); continue; }
    const sonda = [...quien].sort()[0];
    if (c.sonda === sonda) { yaEstaban++; continue; }
    c.sonda = sonda;
    c.estado = 'cubierto';
    puestas++;
  }
  fs.writeFileSync(MANIFIESTO, JSON.stringify(manifiesto, null, 2) + '\n', 'utf8');

  /* Clics sobre cosas que no son controles del manifiesto (un `<path>` del
     esquemático, el fondo). No son un fallo: son ruido de la captura. */
  const fuera = [...deQuien.keys()].filter(k => !claves.has(k));

  const porPagina = new Map();
  for (const c of sinEvidencia) porPagina.set(c.pagina, (porPagina.get(c.pagina) || 0) + 1);

  console.log(`Evidencia: ${ficheros.length} sonda(s) · ${clics} clic(s) grabados · ${deQuien.size} control(es) distintos`);
  console.log(`Manifiesto: ${controles.length} filas · ${puestas} declaradas ahora · ${yaEstaban} ya lo estaban`);
  console.log(`Sin evidencia: ${sinEvidencia.length} fila(s) — éstas son las que hay que escribir a mano`);
  for (const [p, n] of [...porPagina].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
    console.log(`  ${String(n).padStart(4)}  ${p}`);
  }
  if (fuera.length) console.log(`(${fuera.length} clic(s) sobre elementos que no son controles: fondo, piezas, texto)`);
}

/* ---------- principal ---------- */

/* ------------------------------------------------------------
   --auditar (V5.23): que la sonda que dice el manifiesto lo haya pulsado
   DE VERDAD.
   ------------------------------------------------------------
   El manifiesto se rellena con la evidencia del grabador, así que una fila
   con `sonda` debería tener su clave en `planes/cobertura/<sonda>.json`. Si
   no la tiene, o la sonda cambió y ya no pulsa ese control, o alguien
   escribió la fila a mano: las dos cosas son una mentira firmada, y por eso
   esto falla. No abre el navegador: lee ficheros.
   ------------------------------------------------------------ */
/* Filas cuya sonda declarada no tiene su clave en la evidencia (V5.23). */
function respaldo() {
  const man = JSON.parse(fs.readFileSync(MANIFIESTO, 'utf8'));
  const cache = new Map();
  const evidencia = sonda => {
    if (cache.has(sonda)) return cache.get(sonda);
    let set = null;
    try {
      const j = JSON.parse(fs.readFileSync(path.join(RAIZ, 'planes', 'cobertura', sonda + '.json'), 'utf8'));
      set = new Set(j.claves || []);
    } catch (_) {
      /* Sin fichero de evidencia: se trata como «no hay», no como «vale». */
      set = null;
    }
    cache.set(sonda, set);
    return set;
  };
  const malas = [];
  for (const c of man.controles) {
    if (!c.sonda) continue;
    const ev = evidencia(c.sonda);
    const clave = c.pagina + '|' + c.clave;
    if (!ev || !ev.has(clave)) malas.push(clave + ' → ' + c.sonda);
  }
  return malas;
}

if (auditar) {
  const man = JSON.parse(fs.readFileSync(MANIFIESTO, 'utf8'));
  const conSonda = man.controles.filter(c => c.sonda).length;
  const malas = respaldo();
  console.log('Auditoría del manifiesto (I-2)');
  console.log('  controles con sonda declarada: ' + conSonda);
  if (malas.length) {
    console.log('  ' + malas.length + ' fila(s) que afirman una sonda que no los pulsa:');
    for (const l of malas.slice(0, 20)) console.log('    · ' + l);
    console.log('\n' + malas.length + ' fila(s) sin respaldo.');
    process.exit(1);
  }
  console.log('\nTodas las filas tienen su respaldo.');
  process.exit(0);
}

(async () => {
  /* Declarar no necesita navegador: cruza la evidencia con el manifiesto. */
  if (soloDeclarar) { declarar(); return; }

  const pw = require('./_pw.cjs');

  let base = baseArg || 'http://localhost:3000';
  let servidor = null;

  if (!(await vivo(base + '/home.html'))) {
    const puerto = puertoLibre();
    base = `http://localhost:${puerto}`;
    servidor = spawn(process.execPath, [path.join(__dirname, 'serve.js')], {
      cwd: RAIZ, env: { ...process.env, PORT: String(puerto) }, stdio: 'ignore'
    });
    let listo = false;
    for (let i = 0; i < 40 && !listo; i++) {
      await new Promise(r => setTimeout(r, 250));
      listo = await vivo(base + '/home.html');
    }
    if (!listo) {
      if (servidor) servidor.kill();
      console.error('No hay servidor y no se pudo levantar uno propio.');
      process.exit(2);
    }
  }

  const browser = await pw.chromium.launch({ channel: 'chrome' });
  let datos;
  try {
    datos = await enumerar(browser, base);
  } finally {
    await browser.close();
    if (servidor) servidor.kill();
  }

  const { controles, notas } = datos;

  /* Manifiesto */
  let manifiesto = { version: 1, controles: [] };
  if (fs.existsSync(MANIFIESTO)) {
    try { manifiesto = JSON.parse(fs.readFileSync(MANIFIESTO, 'utf8')); } catch (_) { /* se rehace */ }
  }
  const previas = new Map((manifiesto.controles || []).map(c => [c.pagina + '|' + c.clave, c]));

  if (soloInit) {
    manifiesto = {
      version: 1,
      controles: controles.map(c => {
        const antes = previas.get(c.pagina + '|' + c.clave);
        return {
          pagina: c.pagina, clave: c.clave, tipo: c.tipo, etiqueta: c.etiqueta, texto: c.texto,
          sonda: antes ? antes.sonda : '',
          espera: antes ? antes.espera : '',
          estado: antes ? antes.estado : 'pendiente'
        };
      })
    };
    fs.writeFileSync(MANIFIESTO, JSON.stringify(manifiesto, null, 2) + '\n', 'utf8');
    /* Se compara contra lo recién escrito, no contra lo que había antes:
       si no, el primer `--init` daba los 1 000 controles como «nuevos». */
    previas.clear();
    for (const c of manifiesto.controles) previas.set(c.pagina + '|' + c.clave, c);
    console.log(`Manifiesto escrito: ${path.relative(RAIZ, MANIFIESTO)} · ${controles.length} controles`);
  }

  /* Comparación en los dos sentidos */
  const enDom = new Map(controles.map(c => [c.pagina + '|' + c.clave, c]));
  const nuevos = [...enDom.keys()].filter(k => !previas.has(k));
  const fantasmas = [...previas.keys()].filter(k => !enDom.has(k));
  /* Un control deshabilitado no cuenta como «sin sonda»: no se puede pulsar.
     Su prueba es otra (que se habilite cuando toca) y vive en V1.03. */
  const sinSonda = controles.filter(c => {
    const m = previas.get(c.pagina + '|' + c.clave);
    return c.tipo === 'control' && c.visible && !c.deshabilitado && (!m || !m.sonda);
  });
  /* El motivo lo dice la PÁGINA (`title`), no el manifiesto: mirarlo en el
     manifiesto daba 17 falsos positivos con botones que ya lo explicaban. */
  const muertos = controles.filter(c => c.tipo === 'control' && c.deshabilitado && !c.motivo);

  escribirRegistro(controles, { controles: manifiesto.controles || [] });

  const porPagina = new Map();
  for (const c of controles) porPagina.set(c.pagina, (porPagina.get(c.pagina) || 0) + 1);

  const nControl = controles.filter(c => c.tipo === 'control').length;
  const nEnlace = controles.length - nControl;
  console.log(`Controles: ${controles.length} elementos en ${porPagina.size} páginas ` +
    `(${nControl} controles + ${nEnlace} enlaces) · ${sinSonda.length} controles visibles sin sonda`);
  for (const [p, n] of [...porPagina].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(n).padStart(4)}  ${p}`);
  }
  for (const n of notas) console.log(`  nota: ${n}`);

  /* Dos clases de hallazgo, y no pesan lo mismo:
       · DESFASE: el DOM y el manifiesto no cuentan lo mismo. Eso es un
         error del inventario y bloquea siempre.
       · PENDIENTE: controles que todavía no tienen sonda o motivo. Es
         trabajo de las fases siguientes (V1.02, V1.03), no del
         inventario: se cuenta y sólo bloquea con --strict. */
  const desfase = [];
  if (nuevos.length) desfase.push(`${nuevos.length} control(es) en el DOM que no están en el manifiesto: ${nuevos.slice(0, 5).join(', ')}`);
  if (fantasmas.length) desfase.push(`${fantasmas.length} fila(s) del manifiesto que ya no existen en el DOM: ${fantasmas.slice(0, 5).join(', ')}`);

  /* `--listar`: la lista de trabajo, con nombre y apellidos. El manifiesto no
     guarda `visible` (depende del momento), así que sólo el DOM la sabe. */
  if (argv.includes('--listar')) {
    const porPagina = new Map();
    for (const c of sinSonda) {
      if (!porPagina.has(c.pagina)) porPagina.set(c.pagina, []);
      porPagina.get(c.pagina).push(c);
    }
    console.log(`\nVisibles sin sonda: ${sinSonda.length}`);
    for (const [p, lista] of [...porPagina].sort((a, b) => b[1].length - a[1].length)) {
      console.log(`\n  ${p}  (${lista.length})`);
      for (const c of lista) console.log(`    ${c.clave}  «${c.texto.slice(0, 26)}»`);
    }
  }

  if (desfase.length) {
    console.error(`\n${desfase.length} desfase(s) entre el DOM y el manifiesto:`);
    for (const f of desfase) console.error(`  · ${f}`);
    console.error('  Se arregla con: node tools/cover-ui.cjs --init');
    process.exitCode = 1;
  } else if (strict && (sinSonda.length || muertos.length)) {
    console.error(`\nEstricto: ${sinSonda.length} control(es) visibles sin sonda · ${muertos.length} deshabilitados sin motivo.`);
    for (const c of muertos.slice(0, 6)) console.error(`  · ${c.pagina}·${c.clave}`);
    process.exitCode = 1;
  } else {
    console.log(`\nInventario I-2: ${controles.length} elementos · ` +
      `${sinSonda.length} controles sin sonda · ${muertos.length} deshabilitados sin motivo (pendiente de V1.02 y V1.03).`);
    /* V5.23 · y el aviso de si esas sondas tienen respaldo. Se cuenta aquí
       (no se falla) porque las sondas se corren después: la puerta lo exige
       con `--auditar`, que sí falla. */
    const sin = respaldo();
    console.log(sin.length
      ? `  aviso: ${sin.length} fila(s) afirman una sonda que su evidencia no respalda · pasa \`--auditar\``
      : '  auditoría: todas las filas con sonda tienen su respaldo en la evidencia.');
  }
})().catch(e => {
  console.error('cover-ui:', e && e.message);
  process.exitCode = 1;
});
