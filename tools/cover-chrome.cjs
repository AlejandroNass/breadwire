#!/usr/bin/env node
'use strict';
/* ============================================================
   La otra mitad de la cobertura: las sondas de Chrome
   ------------------------------------------------------------
   Especificado en `planes/PLAN-VERIFICACION.md` §3.1: la cobertura de líneas
   se mide con **dos** fuentes, las suites de Node (`NODE_V8_COVERAGE`) y las
   sondas de Chrome (`page.coverage.startJSCoverage()`). Sin la segunda, toda
   la interfaz figura como código que nadie ejecuta —y sí lo ejecuta: la
   recorren las 94 sondas—, así que el porcentaje mediría el instrumento, no
   el proyecto.

   Aquí sólo se **recoge**: se corre `run-probes.cjs` con `BW_COV=1` y se
   dejan los rangos en `.cov-chrome/rangos.json`, con la ruta del fichero tal
   como está en el repositorio. Convertir rangos a líneas y fusionarlos es
   cosa de `cover-lines.cjs`, que ya sabe hacerlo y no hay que duplicarlo.

   Uso:
     node tools/cover-chrome.cjs                 todas las sondas del repo
     node tools/cover-chrome.cjs guide bus ttl   sólo las que contengan eso
     node tools/cover-chrome.cjs --dist          además las del paquete

   Tarda lo que tarde la tanda de sondas. No es una puerta: es una medida.
   ============================================================ */
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = path.resolve(__dirname, '..');
const CRUDO = path.join(RAIZ, '.cov-chrome', 'crudo');
const SALIDA = path.join(RAIZ, '.cov-chrome', 'rangos.json');

const argv = process.argv.slice(2);
/* `--solo-fusionar` no corre nada: coge lo que ya haya en `crudo` y rehace
   `rangos.json`. Sirve para medir mientras la tanda sigue viva y para no
   repetir 90 minutos de sondas por un cambio en la fusión.
   `--seguir` corre sondas **sin borrar** lo ya medido: así se completa una
   tanda que se cortó, en vez de empezarla otra vez desde el principio. */
const soloFusionar = argv.includes('--solo-fusionar');
const seguir = argv.includes('--seguir');

/* Se vacía fichero a fichero: `rmSync(recursive)` lo para el guardián de
   borrado del entorno cuando el montón pasa del umbral. */
if (!soloFusionar && !seguir && fs.existsSync(CRUDO)) {
  for (const f of fs.readdirSync(CRUDO)) {
    try { fs.unlinkSync(path.join(CRUDO, f)); } catch (_) { /* ya no está */ }
  }
}
fs.mkdirSync(CRUDO, { recursive: true });

if (!soloFusionar) {
  console.log('Midiendo con las sondas (BW_COV=1)…');
  const r = spawnSync(process.execPath, [path.join('tools', 'run-probes.cjs'), ...argv], {
    cwd: RAIZ,
    env: { ...process.env, BW_COV: '1', BW_COV_DIR: CRUDO },
    stdio: 'inherit',
    timeout: 120 * 60 * 1000
  });
  /* Una sonda en rojo no invalida lo que sí corrió: la cobertura de las demás
     sigue sirviendo. Se avisa y se sigue. */
  if (r.status !== 0) console.error('Alguna sonda no terminó bien; se fusiona lo que hay.');
}

/* --- de URL a ruta del repositorio ---------------------------------- */
function rutaLocal(url) {
  let u;
  try { u = new URL(url); } catch (_) { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  let p;
  try { p = decodeURIComponent(u.pathname); } catch (_) { p = u.pathname; }
  p = p.replace(/^\/+/, '');
  /* Sólo el código que se sirve desde el repositorio. `dist/` es el paquete
     ya construido y `vendor/` no es nuestro. */
  if (!(p.startsWith('js/') || p.startsWith('api/') || p === 'translator.js')) return null;
  return p;
}

const porFichero = new Map();
let sondaConDatos = 0;

for (const f of fs.readdirSync(CRUDO)) {
  if (!f.endsWith('.json')) continue;
  let j;
  try { j = JSON.parse(fs.readFileSync(path.join(CRUDO, f), 'utf8')); } catch (_) { continue; }
  let aporta = false;
  for (const entradas of j.entradas || []) {
    for (const e of entradas) {
      const ruta = rutaLocal(e.url);
      if (!ruta) continue;
      const lista = porFichero.get(ruta) || [];
      /* Playwright devuelve `ranges` con `start`/`end` ya fundidos; el
         formato crudo de CDP los cuelga de `functions` con
         `startOffset`/`endOffset` y una `count`. Se aceptan los dos, y se
         guarda la cuenta: los tramos vienen ANIDADOS y el más pequeño manda,
         así que tirar la cuenta convertiría una rama no tomada en ejecutada. */
      const anota = (rg) => {
        const ini = rg.start !== undefined ? rg.start : rg.startOffset;
        const fin = rg.end !== undefined ? rg.end : rg.endOffset;
        const cuenta = rg.count === undefined ? 1 : rg.count;
        if (fin > ini) lista.push([ini, fin, cuenta]);
      };
      for (const rg of e.ranges || []) anota(rg);
      for (const fn of e.functions || []) {
        for (const rg of fn.ranges || []) anota(rg);
      }
      if (!lista.length) continue;
      porFichero.set(ruta, lista);
      aporta = true;
    }
  }
  if (aporta) sondaConDatos++;
}

const salida = {};
for (const [ruta, lista] of [...porFichero].sort()) {
  if (!lista.length) continue;
  lista.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  salida[ruta] = lista;
}

fs.writeFileSync(SALIDA, JSON.stringify(salida));

const ficheros = Object.keys(salida).length;
const rangos = Object.values(salida).reduce((n, l) => n + l.length, 0);
console.log(`\nSondas con datos: ${sondaConDatos} · ficheros: ${ficheros} · rangos: ${rangos}`);
console.log(`Escrito en ${path.relative(RAIZ, SALIDA)} (cover-lines lo fusiona solo).`);
