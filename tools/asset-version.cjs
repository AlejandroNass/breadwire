'use strict';

/* ============================================================
   Versión de los estáticos (plan 07 · E-02)
   ------------------------------------------------------------
   `css/` y `js/` se sirven con `immutable` y un año de caché, así que sus
   URLs tienen que cambiar cuando cambia su contenido: si no, `immutable`
   deja la versión vieja pegada un año, que es peor que no cachear.

   Se usa **una sola versión para todo el despliegue** (`bw-…`, la misma que
   el service worker), no un hash por archivo. Con hash por archivo hay que
   subir el hash de un módulo cuando cambia cualquiera de sus dependencias, o
   el padre cacheado sigue pidiendo el hijo viejo para siempre; eso es un
   grafo de hashes, y aquí no hace falta: se publica pocas veces y lo que se
   gana es que **nunca** quede nada descolgado.

   Qué se versiona: las referencias a `js/` y `css/` desde
     · el HTML (`src=` y `href=`, y los `import` de sus
       `<script type="module">` en línea: sin ellos, `home.html` pedía
       `js/theme.js` y `js/home-hero.js` sin versión, con caché inmutable de
       un año, y el mismo módulo se cargaba dos veces —con y sin `?v=`—),
     · los módulos (`from './x.js'`, `import('./x.js')`, `new URL('./x.js',
       import.meta.url)` — que es como se piden el Worker y los catálogos),
     · la lista `CORE` del service worker, para que su precarga pida
       exactamente las mismas URLs que las páginas.
   Qué **no**: `vendor/`. Su importmap mapea una **prefijo**
   (`three/addons/` → `./vendor/three/addons/`), y un prefijo no admite
   `?v=`; se quedaría a medias y peor. `vendor/` va con su versión fijada y
   una semana de caché, como estaba.

   `translator.js` se salta: es un script clásico sin un solo `import`, y su
   texto va ofuscado — pasarle una expresión regular por encima es pedirle
   perlas a un código que no las tiene.
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');

const VERSIONADOS = ['js/', 'css/'];
const SALTAR = new Set(['translator.js', 'sw.js']);

function walk(dir, rel = '', out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = rel ? rel + '/' + e.name : e.name;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walk(abs, r, out);
    else out.push(r);
  }
  return out;
}

const bajoVersion = rel => VERSIONADOS.some(r => rel.startsWith(r));

/* El specifier es relativo al archivo que lo escribe. Se resuelve para saber
   si apunta a `js/` o `css/`; si apunta a otra cosa, se deja quieto. */
function resolver(desdeRel, spec) {
  if (!spec.startsWith('.')) return null;
  const limpio = spec.split('?')[0].split('#')[0];
  const destino = path.posix.normalize(path.posix.join(path.posix.dirname(desdeRel), limpio));
  return bajoVersion(destino) ? destino : null;
}

/* --- HTML: src= y href= a js/ o css/, y los módulos en línea ------------ */
function versionarHtml(texto, v, rel = 'index.html') {
  let n = 0;
  let out = texto.replace(/(\s(?:src|href)=)(["'])((?:\.\/)?(?:js|css)\/[^"'?#]+)\2/g,
    (m, pre, q, url) => {
      if (url.includes('?v=')) return m;
      n++;
      return pre + q + url + '?v=' + v + q;
    });
  /* Los `import` de un <script type="module"> sin src son módulos como
     cualquier otro: se resuelven desde la página. */
  out = out.replace(/(<script\b[^>]*\btype=(["'])module\2[^>]*>)([\s\S]*?)(<\/script>)/gi, (m, open, q, body, close) => {
    if (/\ssrc=/.test(open)) return m;
    const r = versionarModulo(body, rel, v);
    n += r.n;
    return open + r.texto + close;
  });
  return { texto: out, n };
}

/* --- Módulos: import, import(), from y new URL(...) --------------------- */
const FORMAS = [
  /(\bfrom\s*)(['"])([^'"]+)\2/g,
  /(\bimport\s*\(\s*)(['"])([^'"]+)\2/g,
  /* `\s*` y no `\s+`: esbuild deja `import"./x.js"` pegado, y con `\s+`
     ese módulo se publicaba sin versión (pasó con home-bg.js). */
  /(\bimport\s*)(['"])([^'"]+)\2/g,
  /(new\s+URL\(\s*)(['"])([^'"]+)\2/g
];

function versionarModulo(texto, desdeRel, v) {
  let n = 0;
  let out = texto;
  for (const re of FORMAS) {
    out = out.replace(re, (m, pre, q, spec) => {
      if (spec.includes('?v=')) return m;
      if (!resolver(desdeRel, spec)) return m;
      n++;
      return pre + q + spec + '?v=' + v + q;
    });
  }
  return { texto: out, n };
}

/* --- La lista CORE del service worker ---------------------------------- */
function versionarSw(texto, v) {
  let n = 0;
  const out = texto.replace(/(['"])(\.\/(?:js|css)\/[^'"?]+)\1/g, (m, q, url) => {
    n++;
    return q + url + '?v=' + v + q;
  });
  return { texto: out, n };
}

/* Aplica la versión a todo `dist/`. Devuelve cuántas referencias tocó. */
function versionAssets(distDir, v) {
  const cuentas = { html: 0, js: 0, sw: 0, archivos: 0 };

  for (const rel of walk(distDir)) {
    if (rel.endsWith('.html')) {
      const abs = path.join(distDir, rel);
      const { texto, n } = versionarHtml(fs.readFileSync(abs, 'utf8'), v, rel);
      if (n) { fs.writeFileSync(abs, texto, 'utf8'); cuentas.html += n; cuentas.archivos++; }
      continue;
    }
    if (rel === 'sw.js') {
      const abs = path.join(distDir, rel);
      const { texto, n } = versionarSw(fs.readFileSync(abs, 'utf8'), v);
      if (n) { fs.writeFileSync(abs, texto, 'utf8'); cuentas.sw += n; cuentas.archivos++; }
      continue;
    }
    if (rel.endsWith('.js') && !SALTAR.has(rel) && rel.startsWith('js/')) {
      const abs = path.join(distDir, rel);
      const { texto, n } = versionarModulo(fs.readFileSync(abs, 'utf8'), rel, v);
      if (n) { fs.writeFileSync(abs, texto, 'utf8'); cuentas.js += n; cuentas.archivos++; }
      continue;
    }
  }

  return cuentas;
}

/* --- La comprobación que evita publicar una página muerta ---------------
   Un `?v=` mal puesto no da error en el build: da un 404 en el navegador y
   deja la página sin JavaScript. Se mira cada referencia versionada y se
   comprueba que el archivo está, resolviendo los relativos de los módulos. */
function checkAssets(distDir) {
  const rotas = [];
  const versionadas = [];

  for (const rel of walk(distDir)) {
    const abs = path.join(distDir, rel);
    const esHtml = rel.endsWith('.html');
    const esJs = rel.endsWith('.js');
    if (!esHtml && !esJs) continue;
    if (rel === 'translator.js') continue;

    const texto = fs.readFileSync(abs, 'utf8');
    const re = /([^\s"'()]+)\?v=bw-[0-9a-f]+/g;
    let m;
    while ((m = re.exec(texto))) {
      const url = m[1];
      versionadas.push({ rel, url });
      let destino;
      if (url.startsWith('./') || url.startsWith('../')) {
        destino = path.posix.normalize(path.posix.join(path.posix.dirname(rel), url));
      } else if (url.startsWith('/')) {
        destino = url.slice(1);
      } else {
        destino = url;
      }
      if (!fs.existsSync(path.join(distDir, destino))) rotas.push({ rel, url, destino });
    }
  }

  return { versionadas, rotas };
}

module.exports = { versionAssets, checkAssets, versionarHtml, versionarModulo, VERSIONADOS };
