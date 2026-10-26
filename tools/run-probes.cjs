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

   Uso:
     node tools/run-probes.cjs                  todas las del repositorio
     node tools/run-probes.cjs --dist           + las del paquete `dist/`
     node tools/run-probes.cjs guide bus ttl    sólo las que contengan eso
     node tools/run-probes.cjs --list           qué hay, sin ejecutar nada
     node tools/run-probes.cjs --timeout 300    segundos por sonda (240 por defecto)
     node tools/run-probes.cjs -v               además, la salida de cada sonda

   Requiere Playwright y un Chrome instalado (ver `tools/_pw.cjs`).
   ============================================================ */
const { spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');

const RAIZ = path.resolve(__dirname, '..');
const PUERTO = Number(process.env.BW_PORT || 3000);
const PUERTO_DIST = Number(process.env.BW_DIST_PORT || 3110);

/* La tabla. `page` = la sonda abre `BW_URL` tal cual (hay que darle la
   página); sin `page` = compone `BASE + '/algo.html'` (hay que darle el
   host). `dist` = mira el paquete publicado, no las fuentes. */
const PROBES = [
  /* --- capa compartida y traductor --- */
  { file: 't-head.cjs' },
  { file: 't-fonts.cjs' },
  { file: 't-csp.cjs' },
  { file: 't-file.cjs' },
  { file: 't-circ.cjs' },
  { file: 't-rotate.cjs' },
  { file: 't-splitter.cjs' },
  { file: 't-note.cjs' },
  { file: 't-guide.cjs' },
  { file: 't-crumb.cjs' },
  { file: 't-wire-via.cjs' },
  { file: 't-scope.cjs' },
  { file: 't-gizmo.cjs' },
  { file: 't-templates.cjs' },
  { file: 't-blocks.cjs' },
  { file: 't-crumb3d.cjs' },
  { file: 't-3d.cjs' },
  { file: 't-3d-edit.cjs' },
  { file: 't-3d-parity.cjs' },
  { file: 't-both-ways.cjs' },
  { file: 't-edit2d.cjs' },
  { file: 't-sch-edit.cjs' },
  { file: 't-lib-wiring.cjs' },
  { file: 't-zorder.cjs', page: '/digital.html' },
  { file: 't-rails-freeze.cjs' },
  { file: 't-easiest.cjs' },
  { file: 't-translator-v10.cjs' },
  { file: 't-a11y.cjs' },
  { file: 't-mobile.cjs' },
  { file: 't-bot.cjs' },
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
  { file: 't-logisim-parity.cjs' },
  { file: 't-digital-bands.cjs' },
  { file: 't-digital-rows.cjs' },
  { file: 't-menu.cjs', page: '/digital.html' },
  { file: 't-menu-all.cjs', page: '/digital.html' },
  { file: 't-chips.cjs', page: '/digital.html' },
  { file: 't-all-chips.cjs' },
  { file: 't-catalog-ui.cjs' },
  { file: 't-mute-parts.cjs' },
  { file: 't-audit-features.cjs', page: '/digital.html' },
  { file: 't-sync.cjs', page: '/digital.html' },
  { file: 't-lab-drives.cjs' },
  { file: 't-lab-save.cjs' },
  { file: 't-arduino.cjs' },

  /* --- simulador analógico --- */
  { file: 't-sim-store.cjs' },

  /* --- datos guardados: migración de patillaje (plan 02 · P0-04) --- */
  { file: 't-migrate.cjs' },

  /* --- cuenta y proyectos (plan 01) --- */
  { file: 't-account.cjs' },
  { file: 't-projects.cjs' },
  /* `t-project-file.cjs` se retiró con el grupo «Proyecto» del engranaje
     (25 oct 2026, a petición del dueño): ya no hay bloque que sondear. */

  /* --- el paquete publicado (necesitan --dist) --- */
  { file: 't-dist-lab.cjs', dist: true },
  { file: 't-dist-extra.cjs', dist: true }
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
  if (args[i].startsWith('-')) continue;
  filtros.push(args[i]);
}

const elegidas = PROBES.filter(p =>
  (conDist || !p.dist) && (!filtros.length || filtros.some(f => p.file.includes(f)))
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
    console.log(`· ya hay un servidor en el ${PUERTO} (se usa ése)`);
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
    console.log(`· ya hay un servidor en el ${PUERTO_DIST} (se usa ése)`);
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
    const hijo = spawn(process.execPath, [path.join(__dirname, p.file)], {
      cwd: RAIZ,
      env: { ...process.env, BW_URL: url },
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: tiempoMax,
      killSignal: 'SIGKILL'
    });
    let salida = '';
    hijo.stdout.on('data', d => { salida += d.toString(); });
    hijo.stderr.on('data', d => { salida += d.toString(); });
    hijo.on('close', (code, senal) => {
      resolve({
        file: p.file, url, code, senal,
        seg: (Date.now() - t0) / 1000,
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
      const tiempo = r.senal === 'SIGKILL' ? `TIEMPO (${tiempoMax / 1000} s)` : null;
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
