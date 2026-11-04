#!/usr/bin/env node
'use strict';
/* ============================================================
   Lanzador único de las sondas de Chrome (`tools/t-*.cjs`).
   ------------------------------------------------------------
   Antes cada sonda se lanzaba a mano y con una URL distinta, y ahí estaba
   la trampa: `BW_URL` NO significa lo mismo en todas.

     · Las que componen `BASE + '/digital.html'` quieren el HOST
       → `BW_URL=http://127.0.0.1:3000`
     · Las que abren `BW_URL` tal cual quieren LA PÁGINA
       → `BW_URL=http://127.0.0.1:3000/digital.html`

   Pasarle la página a las primeras las deja en 404 y fallan con un
   *timeout* que parece un fallo de la aplicación. Aquí cada sonda lleva
   escrita su forma (`host` o `page`), así que no hay manera de
   equivocarse.

   Además levanta los servidores que hagan falta (el del repositorio en el
   3000 y, si se piden las del paquete, `dist/` en el 3110) y los apaga al
   terminar, pone un tiempo máximo por sonda y devuelve 1 si alguna falla.

   Si el 3000 ya está ocupado, **se comprueba que el que está sea de hoy**
   (que sirva `.webmanifest` con su tipo). Si es un servidor de una sesión
   anterior —vivo pero con el mapa MIME de ayer— se deja quieto y se levanta
   el nuestro en el primer puerto libre. Así una tanda completa no se cae por
   un servidor olvidado, que fue justo el rojo falso de `t-pwa` del 26 oct.

   Uso:
     node tools/run-probes.cjs                  todas las del repositorio
     node tools/run-probes.cjs --dist           + las del paquete `dist/`
     node tools/run-probes.cjs guide bus ttl    sólo las que contengan eso
     node tools/run-probes.cjs --list           qué hay, sin ejecutar nada
     node tools/run-probes.cjs --timeout 300    segundos por sonda (240 por defecto)
     node tools/run-probes.cjs -v               además, la salida de cada sonda

   Una sonda puede pedir su propio tope en la tabla (`timeout: 900`, en
   segundos): la auditoría de botones recarga la página por cada botón y no
   cabe en el general, así que lo lleva escrito al lado en vez de quedar
   partida en dos sondas artificiales.

   Requiere Playwright y un Chrome instalado (ver `tools/_pw.cjs`).
   ============================================================ */
const { spawn } = require('node:child_process');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const fs = require('node:fs');

const RAIZ = path.resolve(__dirname, '..');
/* `let`: si el 3000 lo tiene un servidor de otra sesión —con los tipos MIME
   de antes—, el lanzador se muda a otro puerto en vez de medir contra él.
   Ver `prepararServidores`. */
let PUERTO = Number(process.env.BW_PORT || 3000);
let PUERTO_DIST = Number(process.env.BW_DIST_PORT || 3110);

/* La tabla. `page` = la sonda abre `BW_URL` tal cual (hay que darle la
   página); sin `page` = compone `BASE + '/algo.html'` (hay que darle el
   host). `dist` = mira el paquete publicado, no las fuentes. */
const PROBES = [
  /* --- capa compartida y traductor --- */
  { file: 't-head.cjs' },
  { file: 't-fonts.cjs' },
  { file: 't-csp.cjs' },
  { file: 't-file.cjs' },
  { file: 't-rotate.cjs' },
  { file: 't-splitter.cjs' },
  { file: 't-note.cjs' },
  { file: 't-guide.cjs' },
  { file: 't-mount-2d.cjs' },
  { file: 't-wire-via.cjs' },
  { file: 't-scope.cjs' },
  { file: 't-gizmo.cjs' },
  /* Abre las 40 plantillas, cada una en su contexto (V6.06): 87 s medidos
     con la máquina sola, y en la puerta van varias tandas de Chrome
     detrás. Con el tope de 240 s se quedaba sin margen. */
  { file: 't-templates.cjs', timeout: 360 },
  { file: 't-reto.cjs' },
  { file: 't-gate.cjs' },
  { file: 't-puerta-rota.cjs' },
  { file: 't-home.cjs' },
  { file: 't-empty.cjs' },
  { file: 't-blocks.cjs' },
  { file: 't-mount-3d.cjs' },
  { file: 't-3d.cjs' },
  { file: 't-3d-edit.cjs' },
  { file: 't-3d-parity.cjs' },
  { file: 't-both-ways.cjs' },
  { file: 't-edit2d.cjs' },
  { file: 't-sch-edit.cjs' },
  /* V2.17: los controles del Traductor que sólo se ven tras una acción. */
  { file: 't-traductor-botones.cjs' },
  /* V3.15: los 119 integrados listos en menos de 1 s, y el buscador. */
  { file: 't-perf.cjs' },
  /* V3.14: las cuatro vistas del digital, diez circuitos. */
  { file: 't-cuatro-vistas.cjs' },
  /* V1.02 · V3.13: el engranaje de temas, abierto y pulsado en las once páginas.
     Tarda ~2 min: once cargas y unos veinte clics por página. */
  { file: 't-temas.cjs', timeout: 400 },
  /* V2.20: esquema → 2D → 3D → 2D → esquema, veinte veces, sin perder nada.
     Tarda ~110 s: veinte esquemas por cinco cargas de página. */
  { file: 't-tres-pasos.cjs', timeout: 300 },
  /* V2.15: el aviso de la revisión dice dónde y por qué, y lleva a la pieza. */
  { file: 't-erc-panel.cjs' },
  { file: 't-lib-wiring.cjs' },
  { file: 't-zorder.cjs', page: '/digital.html' },
  { file: 't-rails-freeze.cjs' },
  { file: 't-easiest.cjs' },
  { file: 't-netview.cjs' },
  { file: 't-translator-v10.cjs' },
  { file: 't-a11y.cjs' },
  { file: 't-mobile.cjs' },
  { file: 't-buttons.cjs', timeout: 900 },
  { file: 't-buttons-digital.cjs', timeout: 600 },
  /* 377 botones con recarga entre uno y otro: sin presupuesto no termina
     dentro de su tope. Lo que no llega a pulsarse no cuenta como fallo. */
  { file: 't-buttons-digital2.cjs', timeout: 600, env: { BW_PRESUPUESTO: '240' } },
  { file: 't-gear.cjs', timeout: 1200 },
  { file: 't-models-all.cjs', timeout: 480 },
  /* V8.02: mide el SVG del 2D —cuerpo, paso y punta de cada pata— contra la
     ficha mecánica de la pieza, en los 119 integrados. Los mide de seis en
     seis, con recarga: veinte tandas. */
  { file: 't-model-dims.cjs', timeout: 200 },
  { file: 't-model-shots.cjs', timeout: 300 },
  /* V8.07: las 43 que faltaban —los 33 tipos del traductor montados en la
     placa y las 10 piezas del esquemático de Análisis—. Las fuentes van de
     una en una: quince cargas. */
  { file: 't-model-shots-piezas.cjs', timeout: 420 },
  /* V8.12: los 34 tipos del editor con los cuatro giros, medidos en el DOM
     —el giro es un `transform="rotate()"` que se escribe en el SVG, no una
     función que se pueda llamar desde Node—. */
  { file: 't-editor-rotate.cjs', timeout: 180 },
  /* V8.13: la deuda de las 28 piezas del traductor, medida contra su ficha
     y declarada pieza a pieza. Falla si la lista deja de ser exacta. */
  { file: 't-model-dims-piezas.cjs', timeout: 400 },
  /* V8.14: dos piezas del montaje dibujadas una encima de otra. Mide el
     cuerpo que se ve en cinco circuitos de verdad (117 piezas) y exige 0.
     Es lenta: 42 y 57 piezas por placa. */
  { file: 't-mount-overlap.cjs', timeout: 600 },
  /* V8.13: lo que se dibuja a la izquierda de la placa (el Arduino) tiene
     que caber en el `viewBox`. La franja de la izquierda estaba fija en 250
     unidades y el Arduino, con sus 68,6 mm de ficha, se salía por 232:
     media placa recortada y ninguna prueba que lo dijera. */
  { file: 't-canvas.cjs', timeout: 300 },
  { file: 't-perf-3d.cjs', timeout: 200 },
  { file: 't-visual.cjs' },
  /* V1.19: las dos páginas públicas (legales), en tres idiomas y dos anchos:
     sin un solo error de consola ni petición fallida, y legibles. */
  { file: 't-public.cjs' },
  { file: 't-bot.cjs' },
  { file: 't-share.cjs' },
  { file: 't-shopping.cjs' },
  { file: 't-challenge.cjs' },
  { file: 't-pwa.cjs' },
  /* V1.22: las trece páginas en modo «print» —papel claro, tinta que se lee,
     sin capas fijas encima— y su PDF. */
  { file: 't-print.cjs' },
  /* V1.24: las 24 capturas de la auditoría (12 páginas × 2 temas), con fila. */
  { file: 't-auditoria.cjs', timeout: 300 },
  { file: 't-i18n-scan.cjs' },

  /* --- entorno digital --- */
  { file: 't-board-views.cjs' },
  { file: 't-display.cjs' },
  { file: 't-display3d.cjs' },
  { file: 't-display3d-zoom.cjs' },
  { file: 't-bus.cjs' },
  { file: 't-clock.cjs' },
  { file: 't-pla.cjs' },
  { file: 't-ttl.cjs', page: '/digital.html' },
  { file: 't-menu-parity.cjs' },
  { file: 't-digital-bands.cjs' },
  { file: 't-digital-rows.cjs' },
  { file: 't-menu.cjs', page: '/digital.html' },
  { file: 't-menu-all.cjs', page: '/digital.html' },
  { file: 't-chips.cjs', page: '/digital.html' },
  { file: 't-digital-symbols.cjs', timeout: 600 },
  { file: 't-catalog-ui.cjs' },
  { file: 't-mute-parts.cjs' },
  { file: 't-audit-features.cjs', page: '/digital.html' },
  { file: 't-sync.cjs', page: '/digital.html' },
  { file: 't-lab-drives.cjs' },
  { file: 't-lab-save.cjs' },
  { file: 't-arduino.cjs' },
  { file: 't-debug.cjs' },
  { file: 't-placa.cjs' },
  { file: 't-placa-dibujo.cjs' },
  { file: 't-servo.cjs' },
  { file: 't-sonar.cjs' },
  { file: 't-analog.cjs' },
  { file: 't-dht.cjs' },
  { file: 't-lcd.cjs' },
  { file: 't-ws2812.cjs' },
  { file: 't-versions.cjs' },
  { file: 't-wokwi.cjs' },
  { file: 't-lessons.cjs' },
  { file: 't-clase.cjs' },
  { file: 't-ficha.cjs' },
  { file: 't-brillo.cjs' },
  { file: 't-atajos.cjs' },
  { file: 't-barra.cjs' },
  { file: 't-misiones.cjs' },
  { file: 't-ask.cjs' },
  { file: 't-flow3d.cjs' },
  { file: 't-guia-pdf.cjs' },
  { file: 't-captura.cjs' },

  /* --- simulador analógico --- */
  { file: 't-sim-store.cjs' },
  { file: 't-sim.cjs', timeout: 400 },
  { file: 't-sim-buttons.cjs', timeout: 480 },
  { file: 't-circuitos.cjs', timeout: 300 },
  /* Pulsa uno a uno los controles que ninguna otra sonda toca: es lenta a
     propósito (cada clic se hace sobre una página limpia). */
  { file: 't-ui-vivo.cjs', timeout: 900 },
  /* V1.07: siete anchos (320…1920 y zoom 200 %) por las once páginas. */
  { file: 't-anchos.cjs', timeout: 900 },
  /* V1.11: la lista de atajos contra la realidad, en los dos sentidos.
     Es lenta a propósito: recarga la página antes de cada tecla para juzgarla
     en el estado en que se usa. */
  { file: 't-keys.cjs', timeout: 1500 },
  /* V1.14: el mismo texto en es/en/ja, sin cortarse en su caja. */
  { file: 't-i18n.cjs', timeout: 900 },
  /* V1.15: el juego de iconos, su trazo y su nombre. */
  { file: 't-icons.cjs', timeout: 600 },
  /* V1.16: pulsar dos veces rápido no duplica ni se traga la acción. */
  { file: 't-double.cjs', timeout: 600 },
  { file: 't-555.cjs' },

  /* `t-all-chips.cjs` **no** está en la tabla a propósito: no comprueba nada
     del producto, monta los 119 integrados para sacar la captura del catálogo
     y mirarla. Se lanza a mano cuando hace falta. */

  /* --- datos guardados: migración de patillaje (plan 02 · P0-04) --- */
  { file: 't-migrate.cjs' },

  /* --- cuenta y proyectos (plan 01) --- */
  { file: 't-account.cjs' },
  { file: 't-projects.cjs' },
  /* `t-project-file.cjs` se retiró con el grupo «Proyecto» del engranaje
     (25 oct 2026, a petición del dueño): ya no hay bloque que sondear. */

  /* --- el paquete publicado (necesitan --dist) --- */
  { file: 't-dist-lab.cjs', dist: true },
  { file: 't-dist-extra.cjs', dist: true },
  /* Las doce páginas del paquete, por encima: es lo que caza un minificador
     que rompe una sola línea. */
  { file: 't-dist-pages.cjs', dist: true },
  /* Y el paquete contra el árbol, con las reglas de después de minificar y
     versionar (tools/audit-dist.cjs). No abre navegador: es un script. */
  { file: 'audit-dist.cjs', dist: true },
  /* Se sirve `dist/` ella misma, con las cabeceras de `vercel.json`: la
     caché de un año sólo se puede medir con las cabeceras de verdad. */
  { file: 't-cache.cjs', dist: true }
];

const args = process.argv.slice(2);
const lista = args.includes('--list');
const verboso = args.includes('-v') || args.includes('--verbose');
const conDist = args.includes('--dist');
const iTiempo = args.findIndex(a => a === '--timeout');
const tiempoMax = Number(iTiempo >= 0 ? args[iTiempo + 1] : process.env.BW_TIMEOUT || 240) * 1000;

/* Filtros por nombre, saltándose las opciones y el valor de `--timeout`. */
const filtros = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--timeout') { i++; continue; }
  if (args[i].startsWith('--desde') || args[i].startsWith('--hasta')) continue;
  if (args[i].startsWith('-')) continue;
  filtros.push(args[i]);
}

/* `--desde=<archivo>`: seguir la tanda desde una sonda, para no repetir
   cuarenta minutos de las que ya pasaron. `--hasta=<archivo>` es su mitad:
   la tanda se corta ANTES de esa sonda. Con las dos se puede partir el
   barrido en dos procesos y no esperar dos horas de reloj. */
const iDesde = args.findIndex(a => a.startsWith('--desde'));
const desde = iDesde >= 0 ? args[iDesde].split('=')[1] || '' : '';
const corte = desde ? PROBES.findIndex(p => p.file.includes(desde)) : -1;
const iHasta = args.findIndex(a => a.startsWith('--hasta'));
const hasta = iHasta >= 0 ? args[iHasta].split('=')[1] || '' : '';
const fin = hasta ? PROBES.findIndex(p => p.file.includes(hasta)) : -1;

const elegidas = PROBES.filter((p, i) =>
  (conDist || !p.dist) && (corte < 0 || i >= corte) && (fin < 0 || i < fin) &&
  (!filtros.length || filtros.some(f => p.file.includes(f)))
);

if (lista) {
  for (const p of elegidas) {
    console.log(`${p.dist ? 'dist ' : '     '}${p.file.padEnd(24)} ${p.page ? 'página ' + p.page : 'host'}`);
  }
  console.log(`\n${elegidas.length} sondas` + (conDist ? '' : ' (las de `dist/` se piden con --dist)'));
  process.exit(0);
}

if (!elegidas.length) {
  console.log('Ninguna sonda coincide con: ' + filtros.join(' '));
  process.exit(1);
}

/* ---------- servidores ---------- */

function responde(puerto, ruta) {
  return new Promise(resolve => {
    const req = http.get({ host: '127.0.0.1', port: puerto, path: ruta, timeout: 1500 }, res => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

/* ---------- ¿el servidor que ya está es el de hoy? ----------

   Trampa que costó un rojo falso (26 oct 2026): en el 3000 seguía vivo un
   `serve.js` de una sesión anterior. Servía los ficheros de hoy —los lee del
   disco en cada petición— pero **el mapa de tipos MIME lo tenía en memoria
   de cuando se arrancó**, de antes de que existiera `.webmanifest`. Así que
   `manifest.webmanifest` salía como `application/octet-stream` y `t-pwa`
   fallaba por algo que no era la aplicación.

   Se pregunta por ese fichero exacto, que es el que distingue un servidor de
   hoy de uno de ayer: si contesta 200 con `application/manifest+json`, el
   servidor es de fiar. Si no, se busca otro puerto libre y se levanta uno
   nuevo; nunca se mata el servidor de nadie. */
function tipoDe(puerto, ruta) {
  return new Promise(resolve => {
    const req = http.get({ host: '127.0.0.1', port: puerto, path: ruta, timeout: 1500 }, res => {
      res.resume();
      resolve({ code: res.statusCode, type: String(res.headers['content-type'] || '') });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
  });
}

async function sirveLosTiposDeHoy(puerto) {
  const m = await tipoDe(puerto, '/manifest.webmanifest');
  return !!m && m.code === 200 && /manifest\+json/.test(m.type);
}

/* Un puerto en el que no escuche nadie (ni el nuestro ni uno ajeno). */
function ocupado(puerto) {
  return new Promise(resolve => {
    const s = net.connect({ host: '127.0.0.1', port: puerto });
    const fin = v => { s.destroy(); resolve(v); };
    s.on('connect', () => fin(true));
    s.on('error', () => fin(false));
    s.setTimeout(800, () => fin(false));
  });
}

async function puertoLibre(desde) {
  for (let p = desde; p < desde + 20; p++) if (!(await ocupado(p))) return p;
  throw new Error(`no hay ningún puerto libre entre el ${desde} y el ${desde + 19}`);
}

const servidores = [];

function levantar(puerto, root) {
  return new Promise((resolve, reject) => {
    const argv = [path.join(__dirname, 'serve.js'), String(puerto)];
    if (root) argv.push('--root=' + root);
    const p = spawn(process.execPath, argv, { cwd: RAIZ, stdio: ['ignore', 'pipe', 'pipe'] });
    let salida = '';
    const mirar = d => { salida += d.toString(); };
    p.stdout.on('data', mirar);
    p.stderr.on('data', mirar);
    p.on('error', reject);
    const t0 = Date.now();
    const esperar = setInterval(async () => {
      if (await responde(puerto, '/home.html')) {
        clearInterval(esperar);
        servidores.push(p);
        resolve(p);
      } else if (Date.now() - t0 > 8000) {
        clearInterval(esperar);
        p.kill();
        reject(new Error(`el servidor del puerto ${puerto} no arranca:\n${salida.trim()}`));
      }
    }, 150);
  });
}

async function prepararServidores() {
  if (await responde(PUERTO, '/home.html')) {
    if (await sirveLosTiposDeHoy(PUERTO)) {
      console.log(`· ya hay un servidor en el ${PUERTO} (se usa ése)`);
    } else {
      /* Está vivo pero no es el de hoy: se deja en paz y se mide en otro
         puerto. Así una tanda completa no se cae por un servidor olvidado. */
      const viejo = PUERTO;
      PUERTO = await puertoLibre(PUERTO + 1);
      console.log(`· el ${viejo} lo ocupa un servidor de otra sesión (sirve ` +
        '`.webmanifest` sin su tipo); se deja quieto y se usa el ' + PUERTO);
      await levantar(PUERTO, null);
    }
  } else {
    console.log(`· levantando el servidor del repositorio en el ${PUERTO}…`);
    await levantar(PUERTO, null);
  }

  if (!elegidas.some(p => p.dist)) return true;

  if (!fs.existsSync(path.join(RAIZ, 'dist', 'home.html'))) {
    console.log('· no hay `dist/`: las sondas del paquete se saltan ' +
      '(genéralo con `node tools/build-deploy.js`)');
    for (let i = elegidas.length - 1; i >= 0; i--) if (elegidas[i].dist) elegidas.splice(i, 1);
    return elegidas.length > 0;
  }

  if (await responde(PUERTO_DIST, '/home.html')) {
    if (await sirveLosTiposDeHoy(PUERTO_DIST)) {
      console.log(`· ya hay un servidor en el ${PUERTO_DIST} (se usa ése)`);
    } else {
      const viejo = PUERTO_DIST;
      PUERTO_DIST = await puertoLibre(PUERTO_DIST + 1);
      console.log(`· el ${viejo} lo ocupa un servidor de otra sesión; ` +
        'se deja quieto y `dist/` se sirve en el ' + PUERTO_DIST);
      await levantar(PUERTO_DIST, 'dist');
    }
  } else {
    console.log(`· levantando \`dist/\` en el ${PUERTO_DIST}…`);
    await levantar(PUERTO_DIST, 'dist');
  }
  return true;
}

function apagarServidores() {
  for (const p of servidores) { try { p.kill(); } catch (_) {} }
}

/* ---------- ejecución ---------- */

/* Cada sonda cuenta a su manera (`3 ok, 0 fallidos`, `12 ok, 0 fallos`,
   o una línea `ok -` por comprobación). Se aceptan las tres. */
function contar(texto) {
  let m = texto.match(/(\d+)\s+ok,\s+(\d+)\s+(?:fallidos|fallidas|fallos)/);
  if (m) return { ok: Number(m[1]), ko: Number(m[2]) };
  const oks = (texto.match(/^ok\b/gm) || []).length;
  if (oks) return { ok: oks, ko: (texto.match(/^FALLO\b/gm) || []).length };
  return { ok: 0, ko: 0 };
}

function correr(p) {
  return new Promise(resolve => {
    const base = `http://127.0.0.1:${p.dist ? PUERTO_DIST : PUERTO}`;
    const url = p.page ? base + p.page : base;
    const t0 = Date.now();
    /* Una sonda puede pedir más tiempo que el general (`timeout`, en
       segundos): la auditoría de botones recarga la página por cada botón y
       necesita el suyo, y así no hay que trocearla en sondas artificiales. */
    const suyo = p.timeout ? p.timeout * 1000 : tiempoMax;
    const hijo = spawn(process.execPath, [path.join(__dirname, p.file)], {
      cwd: RAIZ,
      /* Cada sonda puede pedir variables propias (`env` en la tabla): las que
         pulsan cientos de botones con recarga necesitan un presupuesto o se
         comen el tope de la suya. */
      env: { ...process.env, BW_URL: url, ...(p.env || {}) },
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: suyo,
      killSignal: 'SIGKILL'
    });
    let salida = '';
    hijo.stdout.on('data', d => { salida += d.toString(); });
    hijo.stderr.on('data', d => { salida += d.toString(); });
    hijo.on('close', (code, senal) => {
      resolve({
        file: p.file, url, code, senal,
        seg: (Date.now() - t0) / 1000,
        tope: suyo,
        ...contar(salida),
        salida
      });
    });
  });
}

process.on('SIGINT', () => { apagarServidores(); process.exit(130); });

(async () => {
  try {
    if (!await prepararServidores()) { apagarServidores(); process.exit(1); }

    console.log(`\nEjecutando ${elegidas.length} sondas (máximo ${tiempoMax / 1000} s cada una)…\n`);
    const res = [];
    for (const p of elegidas) {
      const r = await correr(p);
      res.push(r);
      const tiempo = r.senal === 'SIGKILL' ? `TIEMPO (${r.tope / 1000} s)` : null;
      const marca = r.code === 0 ? '  ok  ' : ' FALLA';
      const cuentaLinea = r.ok ? ` ${String(r.ok).padStart(3)} ok${r.ko ? ' · ' + r.ko + ' mal' : ''}` : '';
      console.log(`${marca} ${r.file.padEnd(24)}${cuentaLinea.padEnd(14)} ${r.seg.toFixed(1).padStart(6)} s${tiempo ? '  ' + tiempo : ''}`);
      if (verboso || r.code !== 0) {
        const cola = r.salida.trim().split('\n');
        const lineas = verboso ? cola : cola.slice(-10);
        if (lineas.length) console.log(lineas.join('\n').replace(/^/gm, '        '));
      }
    }

    const fallan = res.filter(r => r.code !== 0);
    const ok = res.reduce((a, r) => a + r.ok, 0);
    const ko = res.reduce((a, r) => a + r.ko, 0);
    const seg = res.reduce((a, r) => a + r.seg, 0);
    /* No todas las sondas cuentan sus comprobaciones; las que no, sólo
       dejan el código de salida. Si no hay cuenta, no se inventa un 0. */
    const cuentas = ok ? ` · ${ok} comprobaciones ok${ko ? ' · ' + ko + ' mal' : ''}` : '';
    console.log(`\n${res.length - fallan.length}/${res.length} sondas en verde${cuentas} · ${seg.toFixed(0)} s`);
    if (fallan.length) {
      console.log('Fallan: ' + fallan.map(r => r.file).join(', '));
      process.exitCode = 1;
    }
  } catch (e) {
    console.error('\n' + e.message);
    process.exitCode = 1;
  } finally {
    apagarServidores();
  }
})();
