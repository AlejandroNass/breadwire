'use strict';

/* ============================================================
   Auditoría de `dist/` contra el árbol (manual o desde el lanzador)
   ------------------------------------------------------------
   El paquete ya no es una copia del árbol: el build **ofusca**
   `translator.js`, **minifica** `js/` y `css/`, **escribe la versión del
   despliegue** en las URLs de las páginas y de los módulos, **sella** la
   `VERSION` del service worker y le versiona la lista `CORE`, e **inyecta**
   las claves de la nube en `js/auth/config.js`.

   Así que comparar byte a byte ya no dice nada —diría que todo está mal—.
   Lo que se comprueba ahora es lo que de verdad tiene que seguir siendo
   cierto después de tocar el paquete:

     1. están todas las páginas del árbol y no sobra ningún archivo;
     2. lo que el build no toca es **idéntico** byte a byte;
     3. cada página es su fuente **con los `?v=` puestos y nada más**;
     4. `js/` y `css/` **no crecen** al minificar —esto es lo que cazó el
        día que esbuild empezó a escapar el japonés a `\uXXXX` y
        `i18n-ja.js` pasó de 234 a 327 KB—;
     5. el service worker es su fuente con la `VERSION` y la lista `CORE`
        selladas;
     6. el grafo de módulos de `dist/` resuelve entero.

   Uso:  node tools/audit-dist.cjs
   (en el lanzador:  node tools/run-probes.cjs --dist dist )
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');
const { collectMissing } = require('./imports.cjs');

const RAIZ = path.resolve(__dirname, '..');
const DIST = path.join(RAIZ, 'dist');

let ok = 0;
let fail = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + nombre + (extra ? ' · ' + extra : '')); }
  else { fail++; console.log('FALLO - ' + nombre + (extra ? ' · ' + extra : '')); }
}

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('no hay dist/: ejecuta antes  node tools/build-deploy.js');
  process.exit(1);
}

function listar(dir, rel = '', out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) listar(path.join(dir, e.name), r, out);
    else out.push(r);
  }
  return out;
}

const publicados = listar(DIST);
const paginas = fs.readdirSync(RAIZ).filter(n => n.endsWith('.html'));

/* Lo que el build reescribe, y cómo se compara cada cosa. */
const quitarVersion = s => s.replace(/\?v=bw-[0-9a-f]+/g, '');
const sinSello = s => quitarVersion(s).replace(/const VERSION = 'bw-[^']*';/, "const VERSION = 'bw-x';");
const esMinificado = rel => (/^js\/.*\.js$/.test(rel) || /^css\/.*\.css$/.test(rel)) && rel !== 'js/auth/config.js';

/* --- 1. lo que tiene que estar y lo que no debe sobrar ------------------ */
const faltan = paginas.filter(p => !publicados.includes(p));
check('están las ' + paginas.length + ' páginas del árbol', faltan.length === 0, faltan.join(' '));

const huerfanos = publicados.filter(rel => !fs.existsSync(path.join(RAIZ, rel)));
check('no sobra ningún archivo en dist/', huerfanos.length === 0,
  huerfanos.length ? huerfanos.slice(0, 5).join(' ') : publicados.length + ' ficheros');

/* --- 2. lo que el build no toca, idéntico ------------------------------ */
const intactos = publicados.filter(rel =>
  !['translator.js', 'sw.js', 'js/auth/config.js'].includes(rel) &&
  !rel.endsWith('.html') && !esMinificado(rel));

const distintos = intactos.filter(rel =>
  Buffer.compare(fs.readFileSync(path.join(DIST, rel)), fs.readFileSync(path.join(RAIZ, rel))) !== 0);
check('lo que el build no toca es idéntico a la fuente', distintos.length === 0,
  distintos.length ? distintos.slice(0, 5).join(' ') : intactos.length + ' ficheros');

/* --- 3. las páginas: su fuente con los ?v= y nada más ------------------ */
const paginasRotas = paginas.filter(p => {
  const dist = path.join(DIST, p);
  if (!fs.existsSync(dist)) return true;
  return quitarVersion(fs.readFileSync(dist, 'utf8')) !== fs.readFileSync(path.join(RAIZ, p), 'utf8');
});
check('cada página es su fuente con los ?v= puestos', paginasRotas.length === 0,
  paginasRotas.length ? paginasRotas.join(' ') : paginas.length + ' páginas');

/* --- 4. minificar no puede hacer crecer nada --------------------------- */
const crecidos = [];
let minificados = 0;
for (const rel of publicados.filter(esMinificado)) {
  const a = fs.statSync(path.join(DIST, rel)).size;
  const b = fs.statSync(path.join(RAIZ, rel)).size;
  if (a > b) crecidos.push(rel + ' ' + b + ' → ' + a);
  else if (a < b) minificados++;
}
check('js/ y css/ no crecen al minificar', crecidos.length === 0,
  crecidos.length ? crecidos.slice(0, 3).join(' · ') : minificados + ' minificados');

/* --- 5. el service worker: fuente + VERSION y CORE sellados ------------ */
const swDist = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
const swSrc = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');
check('sw.js es su fuente con la VERSION y la lista CORE selladas',
  sinSello(swDist) === sinSello(swSrc) && /const VERSION = 'bw-[0-9a-f]{12}';/.test(swDist));

/* --- 6. translator.js está, ofuscado o no ------------------------------ */
const trDist = fs.statSync(path.join(DIST, 'translator.js')).size;
check('translator.js viaja y no va vacío', trDist > 50 * 1024, Math.round(trDist / 1024) + ' KB');

/* --- 7. el grafo de módulos del paquete resuelve ----------------------- */
const grafo = collectMissing(DIST);
check('el grafo de dist/ resuelve entero', grafo.missing.length === 0,
  grafo.missing.length ? grafo.missing.slice(0, 3).map(m => m.from + ' → ' + m.target).join(' · ')
    : grafo.files.length + ' archivos alcanzados');

console.log('');
console.log(`Resultado: ${ok} ok, ${fail} fallos`);
if (fail) process.exitCode = 1;
