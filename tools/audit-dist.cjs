'use strict';
/* Compara dist/ con las fuentes: cada fichero publicado tiene que ser
   idéntico al del árbol, salvo dos excepciones a propósito:
     · `translator.js`, que se ofusca;
     · `sw.js`, cuya `VERSION` la reescribe el build con un hash del
       contenido publicado (tools/sw-version.cjs). */
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const DIST = path.join(RAIZ, 'dist');

function listar(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listar(p));
    else out.push(p);
  }
  return out;
}

const fallos = [];
const publicados = listar(DIST);
let iguales = 0, ofuscados = 0, sellados = 0, sinFuente = 0;

const sinVersion = s => String(s).replace(/const VERSION = 'bw-[^']*';/, "const VERSION = 'bw-x';");

for (const d of publicados) {
  const rel = path.relative(DIST, d).replace(/\\/g, '/');
  const src = path.join(RAIZ, rel);
  if (!fs.existsSync(src)) { sinFuente++; continue; }
  if (/^translator\.js$/.test(rel)) { ofuscados++; continue; }
  const a = fs.readFileSync(d);
  const b = fs.readFileSync(src);
  if (/^sw\.js$/.test(rel)) {
    const da = a.toString('utf8'), db = b.toString('utf8');
    if (sinVersion(da) === sinVersion(db) && /const VERSION = 'bw-[0-9a-f]{12}';/.test(da)) sellados++;
    else fallos.push('sw.js: dist/ no es la fuente con la VERSION estampada');
    continue;
  }
  if (Buffer.compare(a, b) === 0) iguales++;
  else fallos.push(`${rel}: dist/ NO coincide con la fuente`);
}

/* Las páginas del programa tienen que estar todas. */
const paginas = fs.readdirSync(RAIZ).filter(n => n.endsWith('.html'));
for (const p of paginas) {
  if (!fs.existsSync(path.join(DIST, p))) fallos.push(`${p}: falta en dist/`);
}

/* Y no puede quedar nada que ya no exista en el árbol. */
for (const d of publicados) {
  const rel = path.relative(DIST, d).replace(/\\/g, '/');
  if (!fs.existsSync(path.join(RAIZ, rel))) fallos.push(`${rel}: está en dist/ y ya no existe en el árbol`);
}

console.log(`  ficheros publicados   ${publicados.length}`);
console.log(`  idénticos a la fuente ${iguales}`);
console.log(`  ofuscados a propósito ${ofuscados} (translator.js)`);
console.log(`  sellados por el build ${sellados} (sw.js, VERSION del contenido)`);
console.log(`  páginas comprobadas   ${paginas.length}`);
console.log(`  sin fuente en el árbol ${sinFuente} (esperado: 0)`);
console.log('');
if (fallos.length) {
  console.log('--- FALLOS (' + fallos.length + ') ---');
  for (const f of fallos) console.log('  ✗ ' + f);
  process.exit(1);
}
console.log('DIST: 0 fallos · el paquete es el árbol');
