/* ============================================================
   El grafo de módulos, comprobado
   ============================================================
   Un `import` que apunta a un archivo que no existe **no falla en ese
   archivo**: tumba la página entera. El navegador carga el módulo de la
   página, éste pide el que falta, recibe un 404 y no ejecuta ni una línea
   de lo que sí estaba. Los botones se quedan sin listener y la pantalla
   parece rota sin decir por qué.

   Pasó el 27 oct de 2026, y de la peor forma: `js/versions.js` y
   `js/lessons.js` existían en el disco pero **nunca se confirmaron**, así
   que en el repositorio no estaban. En local todo funcionaba; Vercel
   compila desde el repositorio, publicó las páginas sin ellos y el sitio
   entero se quedó sin JavaScript. Nadie se enteró hasta que un visitante
   desde otro ordenador no pudo pasar de la puerta.

   Esto recorre lo que cada página carga de verdad —`<script>`, `<link>`,
   `import` estáticos, `import()` dinámicos y los `require` de `api/`— y
   devuelve lo que no está. Lo usan dos sitios:

     · `tests/imports.test.js` — sobre el proyecto, y además comprueba que
       cada archivo esté **en git** (no basta con que esté en el disco).
     · `tools/build-deploy.js` — sobre `dist/`, antes de publicar: si algo
       falta, el despliegue falla en vez de publicar un sitio muerto.

   Tres cosas que se resuelven aquí y no son obvias:

     · **`importmap`**. `three/addons/` es un alias que declara la propia
       página; sin leerlo, los tres addons de three.js salen como
       «faltan» en las tres páginas que lo usan.
     · **`vendor/`** se copia tal cual y es autocontenido: dentro de un
       paquete minificado hay `require('lo-que-sea')` que no son del
       grafo del sitio (Blockly nombra `blockly_compressed.js`, que no
       viaja porque ya viene dentro del minificado).
     · **`api/`** usa `require`, no `import`. Ahí un archivo que falta no
       rompe una pantalla: rompe una función con un 500.
   ============================================================ */
const fs = require('fs');
const path = require('path');

/* `import x from 'y'`, `import 'y'`, `export { x } from 'y'`.
   Y también la forma **minificada**, que no lleva un solo espacio:
   `import{a}from"./x.js"`, `export*from"./y.js"`. Con `\s+` delante de
   `from` se colaba entera: el paquete publicado llegaba a 73 archivos donde
   el árbol llega a 205, sin un solo aviso. */
const RE_FROM = /(?:^|[\s;{}()])(?:import|export)\s*(?:[^'"();]*?\bfrom\s*)?['"]([^'"]+)['"]/g;
/* `import('y')` */
const RE_DYN = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
/* `require('y')` en los archivos de node */
const RE_REQ = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
/* lo que una página pide desde el marcado */
const RE_TAG = /<(script|link)\b[^>]*?(?:src|href)\s*=\s*["']([^"']+)["'][^>]*>/gi;

const EXT_OK = /\.(js|cjs|mjs|json|css)$/i;

/* Quita `?v=1` y `#lo-que-sea`: el archivo es el mismo. */
function clean(u) {
  return String(u || '').split('#')[0].split('?')[0];
}

/* Resuelve `ref` contra una carpeta, o devuelve null si no hay nada que
   comprobar (URL externa, data:, ancla…). */
function resolver(baseDir, ref) {
  const u = clean(ref);
  if (!u || !EXT_OK.test(u)) return null;
  if (/^(https?:|data:|blob:|mailto:|tel:|\/\/)/i.test(u)) return null;
  if (u.startsWith('/')) return path.join(baseDir, u.slice(1));
  return path.resolve(baseDir, u);
}

/* El `importmap` de la página: prefijos (`three/addons/`) y exactos. */
function importmapDe(src) {
  const m = src.match(/<script\b[^>]*type\s*=\s*["']importmap["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return [];
  try {
    const json = JSON.parse(m[1]);
    return Object.entries(json.imports || {});
  } catch (_) { return []; }
}

/* Aplica el mapa: la clave más larga que encaje, como hace el navegador. */
function aplicarMapa(ref, mapa) {
  const orden = mapa.slice().sort((a, b) => b[0].length - a[0].length);
  for (const [clave, valor] of orden) {
    if (clave.endsWith('/')) {
      if (ref.startsWith(clave)) return valor + ref.slice(clave.length);
    } else if (ref === clave) {
      return valor;
    }
  }
  return ref;
}

/* Los `import` de un archivo .js/.cjs */
function importsDeArchivo(abs, esNode) {
  const src = fs.readFileSync(abs, 'utf8');
  const out = [];
  let m;
  if (esNode) {
    while ((m = RE_REQ.exec(src))) out.push(m[1]);
    return out;
  }
  while ((m = RE_FROM.exec(src))) out.push(m[1]);
  while ((m = RE_DYN.exec(src))) out.push(m[1]);
  /* `require` también aparece en código de navegador (vendor, polyfills) */
  while ((m = RE_REQ.exec(src))) out.push(m[1]);
  return out;
}

/* Las referencias de una página: marcado + los módulos en línea */
function refsDePagina(abs) {
  const src = fs.readFileSync(abs, 'utf8');
  const out = [];
  let m;
  while ((m = RE_TAG.exec(src))) {
    const etiqueta = m[1].toLowerCase();
    if (etiqueta === 'link' && !/stylesheet|manifest|icon/i.test(m[0])) continue;
    if (EXT_OK.test(clean(m[2]))) out.push(m[2]);
  }
  const bloques = src.match(/<script\b[^>]*type\s*=\s*["']module["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  bloques.forEach(b => {
    let mm;
    while ((mm = RE_FROM.exec(b))) out.push(mm[1]);
    while ((mm = RE_DYN.exec(b))) out.push(mm[1]);
  });
  return out;
}

/**
 * Recorre el grafo y devuelve los archivos que faltan.
 * @param {string} root carpeta con las páginas (el proyecto o `dist/`)
 * @returns {{missing: {from: string, target: string}[], files: string[]}}
 */
function collectMissing(root) {
  const vistos = new Set();
  const missing = [];
  const clave = new Set();

  const apuntar = (from, target) => {
    const k = from + ' -> ' + target;
    if (clave.has(k)) return;
    clave.add(k);
    missing.push({ from, target });
  };

  /* 1) cada página, con su propio `importmap` */
  fs.readdirSync(root).filter(f => /\.html$/i.test(f)).forEach(pagina => {
    const abs = path.join(root, pagina);
    const mapa = importmapDe(fs.readFileSync(abs, 'utf8'));
    const vistosPagina = new Set();
    const cola = refsDePagina(abs).map(ref => ({ base: root, ref, from: pagina }));

    while (cola.length) {
      const { base, ref, from } = cola.shift();
      const resuelto = aplicarMapa(ref, mapa);
      /* Lo que viene del `importmap` se resuelve contra la **página**, no
         contra el módulo que lo pide: el navegador lo hace así. Si no, un
         `three/addons/...` importado desde `js/sim/view3d.js` se buscaría
         en `js/sim/vendor/…`, que es donde no está. */
      const abs2 = resolver(resuelto === ref ? base : root, resuelto);
      if (!abs2) continue;
      if (!fs.existsSync(abs2)) { apuntar(from, path.relative(root, abs2).replace(/\\/g, '/')); continue; }
      if (vistosPagina.has(abs2)) continue;
      vistosPagina.add(abs2);
      vistos.add(abs2);
      /* `vendor/` es un paquete autocontenido: se copia tal cual */
      if (!/\.(js|cjs|mjs)$/i.test(abs2)) continue;
      if (/[\\/]vendor[\\/]/.test(abs2)) continue;
      importsDeArchivo(abs2, false).forEach(r => cola.push({
        base: path.dirname(abs2),
        ref: r,
        from: path.relative(root, abs2).replace(/\\/g, '/')
      }));
    }
  });

  /* 2) los archivos de node de `api/`: un `require` que falta es un 500 */
  const apiDir = path.join(root, 'api');
  if (fs.existsSync(apiDir)) {
    const pila = [apiDir];
    while (pila.length) {
      const dir = pila.pop();
      fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
        const abs = path.join(dir, e.name);
        if (e.isDirectory()) { pila.push(abs); return; }
        if (!/\.(js|cjs)$/i.test(e.name)) return;
        vistos.add(abs);
        const from = path.relative(root, abs).replace(/\\/g, '/');
        importsDeArchivo(abs, true).forEach(ref => {
          const destino = resolver(path.dirname(abs), ref);
          if (!destino) return;
          if (!fs.existsSync(destino)) {
            apuntar(from, path.relative(root, destino).replace(/\\/g, '/'));
          } else {
            vistos.add(destino);
          }
        });
      });
    }
  }

  return { missing, files: [...vistos] };
}

module.exports = { collectMissing, clean };
