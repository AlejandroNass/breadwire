'use strict';

/* ============================================================
   Qué módulos de `js/` no ejecuta ninguna prueba
   ------------------------------------------------------------
   `audit-integrity` dice qué módulos no carga ninguna **página**. Esto es la
   otra mitad: qué módulos no ejecuta ninguna **prueba**. Son dos preguntas
   distintas y las dos importan: un módulo puede estar vivo en la interfaz y no
   tener una sola comprobación que lo toque.

   Se hace con la cobertura de V8, no leyendo `import`: la mitad de las suites
   cargan los módulos con `pathToFileURL(path.join(…)`, que no se puede resolver
   leyendo texto. Se ejecuta la batería con `NODE_V8_COVERAGE` y se apunta qué
   archivos se ejecutaron de verdad.

     node tools/coverage-map.cjs          la batería rápida (~2-4 min)
     node tools/coverage-map.cjs --all    la completa (las tres suites lentas)

   No falla nunca: es un **mapa**, no una puerta. Lo que salga aquí se decide
   con la cabeza —hay módulos que no tiene sentido probar sin hardware—, no con
   un código de salida.
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = path.resolve(__dirname, '..');
const JS = path.join(RAIZ, 'js');
/* Una carpeta por ejecución: así no se mezclan las coberturas de dos tandas
   y no hace falta vaciar nada antes. */
const COV = path.join(RAIZ, 'tmp-cov-' + process.pid);
const completo = process.argv.includes('--all');

function modulos(dir, rel = '', out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) modulos(path.join(dir, e.name), r, out);
    else if (r.endsWith('.js')) out.push(r);
  }
  return out;
}

/* --- 1. la batería, con cobertura ------------------------------------- */
fs.mkdirSync(COV, { recursive: true });

const args = [path.join('tools', 'test.js')];
if (!completo) args.push('--fast');

console.log('Ejecutando la batería con cobertura' + (completo ? ' completa' : ' rápida') + '…');
const corrida = spawnSync(process.execPath, args, {
  cwd: RAIZ,
  env: { ...process.env, NODE_V8_COVERAGE: COV },
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024
});
const ultima = (corrida.stdout || '').trim().split('\n').pop();
console.log('  ' + (ultima || '(sin salida)'));

if (corrida.status !== 0) {
  console.error('\nLa batería no está en verde: se mira primero eso.');
  process.exit(corrida.status || 1);
}

/* --- 2. qué se ejecutó ------------------------------------------------- */
const ejecutados = new Set();
for (const f of fs.readdirSync(COV)) {
  if (!f.endsWith('.json')) continue;
  let j;
  try { j = JSON.parse(fs.readFileSync(path.join(COV, f), 'utf8')); } catch (_) { continue; }
  for (const r of j.result || []) {
    const url = String(r.url || '');
    if (!/\/js\//.test(url) || !url.endsWith('.js')) continue;
    ejecutados.add(url.split(/\/js\//)[1]);
  }
}

const todos = modulos(JS).sort();
const sinProbar = todos.filter(m => !ejecutados.has(m));
const probados = todos.length - sinProbar.length;

/* --- 3. el mapa -------------------------------------------------------- */
console.log('');
console.log(`  módulos en js/            ${todos.length}`);
console.log(`  ejecutados por una suite  ${probados}`);
console.log(`  sin ejecutar              ${sinProbar.length}`);
console.log('');

if (sinProbar.length) {
  console.log('--- módulos de js/ que ninguna prueba ejecuta ---');
  for (const m of sinProbar) console.log('  · js/' + m);
  console.log('');
  console.log('  Ojo con leerlo como deuda: aquí se mide lo que ejecutan las');
  console.log('  **suites de node**. La capa de DOM (app.js, view2d, view3d, menubar,');
  console.log('  ide…) se prueba con las **86 sondas de Chrome**, no con suites, así');
  console.log('  que sale en esta lista sin ser un hueco. Los que sí son hueco son los');
  console.log('  de `planes/ESTADO.md` §2, que no tienen ni suite ni página, y');
  console.log('  `upload.js`, que pide un puerto serie.');
}

/* Se intenta borrar; si el entorno no deja (hay quien protege los borrados
   masivos), se dice dónde queda y ya está: la carpeta está ignorada por git. */
try { fs.rmSync(COV, { recursive: true, force: true }); }
catch (_) { console.log('\n  (la cobertura queda en ' + path.basename(COV) + '/, ignorada por git)'); }
