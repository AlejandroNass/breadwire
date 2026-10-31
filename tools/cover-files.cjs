/* ============================================================
   Inventario I-1 · los ficheros
   ------------------------------------------------------------
   Cruza lo que hay versionado (`git ls-files`) con lo que dice el
   registro. Es la garantía más barata y la que más se olvida: un
   fichero nuevo que nadie apunta es un fichero que nadie revisa.

   Comprueba las dos direcciones:

     · un fichero versionado que no está en el registro → falta;
     · una fila del registro que ya no existe en git → sobra.

   Uso:  node tools/cover-files.cjs [--json]
   ============================================================ */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const REGISTRO = path.join(RAIZ, 'planes', 'REGISTRO.md');
const json = process.argv.includes('--json');

if (!fs.existsSync(REGISTRO)) {
  console.error('No hay planes/REGISTRO.md. Créalo con: node tools/cover-report.cjs --init');
  process.exit(1);
}

const git = execFileSync('git', ['ls-files'], { cwd: RAIZ, encoding: 'utf8' })
  .split(/\r?\n/).filter(Boolean);

const texto = fs.readFileSync(REGISTRO, 'utf8');
const lineas = texto.split(/\r?\n/);

/* Sólo la sección I-1. */
let dentro = false;
const registrados = new Set();
for (const linea of lineas) {
  if (/^##\s+I-1/.test(linea)) { dentro = true; continue; }
  if (dentro && /^##\s+/.test(linea)) break;
  if (!dentro) continue;
  const m = linea.match(/^\|\s*`([^`]+)`\s*\|/);
  if (m) registrados.add(m[1]);
}

const enGit = new Set(git);
const faltan = git.filter(f => !registrados.has(f));
const sobran = [...registrados].filter(f => !enGit.has(f));

if (json) {
  console.log(JSON.stringify({ git: git.length, registrados: registrados.size, faltan, sobran }, null, 2));
} else {
  console.log(`Ficheros: ${git.length} versionados · ${registrados.size} en el registro`);
  if (faltan.length) {
    console.log(`  faltan ${faltan.length} en el registro:`);
    for (const f of faltan.slice(0, 20)) console.log(`    ${f}`);
    if (faltan.length > 20) console.log(`    … y ${faltan.length - 20} más`);
  }
  if (sobran.length) {
    console.log(`  sobran ${sobran.length} del registro (ya no están en git):`);
    for (const f of sobran.slice(0, 20)) console.log(`    ${f}`);
    if (sobran.length > 20) console.log(`    … y ${sobran.length - 20} más`);
  }
  if (!faltan.length && !sobran.length) console.log('Ficheros: OK');
}

process.exitCode = (faltan.length || sobran.length) ? 1 : 0;
