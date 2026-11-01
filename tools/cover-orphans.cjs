'use strict';

/* ============================================================
   Los módulos que ninguna página carga (V3.16)
   ------------------------------------------------------------
   Uso:  node tools/cover-orphans.cjs [--listar]

   Un módulo huérfano es un `.js` de `js/` al que no llega ninguna página:
   ni por `<script src>`, ni por `import`, ni por `import()`, ni por un
   `Worker`. No es un fallo por sí mismo —hay piezas que esperan su fase—,
   pero **tiene que estar dicho**: un módulo que nadie carga y que nadie
   reclama es deuda, y uno que nadie carga y que el plan espera es una
   promesa.

   Cómo decide:
     · entradas: los `<script src="js/…">` de los `.html` de la raíz;
     · cierre: `import … from`, `import('…')` y `new Worker(new URL('…'))`,
       todo relativo y con la consulta `?v=` quitada;
     · huérfano: el que no aparece en ese cierre.

   Y el contraste con `planes/huerfanos.json`: una fila por huérfano con
   **quién lo reclama** y **qué pasa con él**. Falla si aparece uno nuevo
   (nadie lo ha pensado) o si una fila declara huérfano a uno que ya se
   carga (la tabla mentiría).

   No entra en el producto: lee el árbol y sale.
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const JS = path.join(RAIZ, 'js');
const DECLARADOS = path.join(RAIZ, 'planes', 'huerfanos.json');
const soloListar = process.argv.includes('--listar');

function todosLosModulos(dir = JS) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...todosLosModulos(p));
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}

/* Las páginas de la raíz: lo que se publica. */
function entradas() {
  const set = new Set();
  for (const f of fs.readdirSync(RAIZ)) {
    if (!f.endsWith('.html')) continue;
    const s = fs.readFileSync(path.join(RAIZ, f), 'utf8');
    for (const m of s.matchAll(/<script[^>]+src="([^"]+)"/g)) {
      /* Las páginas escriben `js/…` y también `./js/…`: las dos son la
         misma entrada, y quedarse con una sola forma inventaba huérfanos
         (el `pwa.js`, sin ir más lejos). */
      const src = m[1].split('?')[0].replace(/^\.\//, '');
      if (src.startsWith('js/')) set.add(path.join(RAIZ, src));
    }
    /* Y los `<script>` EN LÍNEA también importan: `projects.html` carga su
       módulo con `import('./js/auth/projects-page.js')` dentro de un
       script suelto, y mirar sólo los `src` lo daba por huérfano. */
    for (const m of s.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
      const cuerpo = m[1];
      /* Las tres formas: `import('x')`, `from 'x'` y el `import 'x'` de
         efecto secundario —que es como `home.html` carga su escena—. */
      for (const im of cuerpo.matchAll(/(?:import\s*\(|from\s+|import\s+)['"]([^'"]+)['"]/g)) {
        const rel = im[1].split('?')[0].replace(/^\.\//, '');
        if (rel.startsWith('js/')) set.add(path.join(RAIZ, rel));
      }
    }
  }
  return set;
}

/* Todo lo que un módulo puede cargar, con las tres formas que usa el árbol. */
function cargasDe(archivo) {
  const s = fs.readFileSync(archivo, 'utf8');
  const out = [];
  const limpio = t => t.split('?')[0];
  for (const m of s.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"]*['"]([^'"]+)['"]/g)) out.push(limpio(m[1]));
  for (const m of s.matchAll(/import\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) out.push(limpio(m[1]));
  for (const m of s.matchAll(/new\s+URL\s*\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g)) out.push(limpio(m[1]));
  return out.filter(r => r.startsWith('.'));
}

function alcanzados() {
  const vistos = new Set();
  const pila = [...entradas()];
  while (pila.length) {
    const f = pila.pop();
    if (vistos.has(f) || !fs.existsSync(f)) continue;
    /* Un `import` puede apuntar a una carpeta (`./lab`): no es un módulo. */
    if (!fs.statSync(f).isFile()) continue;
    vistos.add(f);
    for (const rel of cargasDe(f)) {
      const p = path.resolve(path.dirname(f), rel);
      if (fs.existsSync(p) && fs.statSync(p).isFile()) pila.push(p);
    }
  }
  return vistos;
}

const rel = p => path.relative(RAIZ, p).replace(/\\/g, '/');

(function main() {
  const modulos = todosLosModulos();
  const vivos = alcanzados();
  const huerfanos = modulos.filter(m => !vivos.has(m)).map(rel).sort();

  if (soloListar) {
    console.log(`Módulos: ${modulos.length} · alcanzados: ${vivos.size} · huérfanos: ${huerfanos.length}`);
    huerfanos.forEach(h => console.log('  ' + h));
    return;
  }

  let declarados = {};
  try {
    declarados = JSON.parse(fs.readFileSync(DECLARADOS, 'utf8')).modulos || {};
  } catch (e) {
    console.error('Falta planes/huerfanos.json o no es JSON: ' + e.message);
    process.exitCode = 1;
    return;
  }

  const sinFila = huerfanos.filter(h => !declarados[h]);
  const filasViejas = Object.keys(declarados).filter(h => !huerfanos.includes(h));
  const sinDestino = huerfanos.filter(h => declarados[h] && !declarados[h].destino);

  console.log(`Huérfanos: ${huerfanos.length} · declarados: ${Object.keys(declarados).length}`);
  for (const h of huerfanos) {
    const d = declarados[h];
    console.log(`  ${h}  →  ${d ? d.destino + ' · ' + d.dueno : 'SIN FILA'}`);
  }

  let mal = 0;
  if (sinFila.length) {
    mal++;
    console.log('\nSin fila en planes/huerfanos.json (nadie ha decidido qué pasa con ellos):');
    sinFila.forEach(h => console.log('  ' + h));
  }
  if (filasViejas.length) {
    mal++;
    console.log('\nFilas que ya no son huérfanas (quitar de planes/huerfanos.json):');
    filasViejas.forEach(h => console.log('  ' + h));
  }
  if (sinDestino.length) {
    mal++;
    console.log('\nFilas sin destino escrito:');
    sinDestino.forEach(h => console.log('  ' + h));
  }

  console.log(mal ? '\nHuérfanos: FALLA' : '\nHuérfanos: OK');
  process.exitCode = mal ? 1 : 0;
})();
