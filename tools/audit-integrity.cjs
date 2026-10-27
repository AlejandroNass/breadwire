#!/usr/bin/env node
'use strict';
/* ============================================================
   Auditoría de integridad del árbol.
   ------------------------------------------------------------
   No prueba el comportamiento: prueba que el árbol está entero.
   Para cada módulo de `js/` resuelve sus `import`, comprueba que el
   fichero existe y que el símbolo importado está realmente exportado
   por el destino. Después revisa los HTML (script, link, img, worker),
   los `import()` dinámicos y las rutas que aparecen en cadenas.

   Salida: lista de fallos y un resumen por categoría. Código 1 si hay
   cualquier fallo.
   ============================================================ */
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const fallos = [];
const avisos = [];

function rel(p) { return path.relative(RAIZ, p).replace(/\\/g, '/'); }

function listar(dir, ext) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listar(p, ext));
    else if (e.name.endsWith(ext)) out.push(p);
  }
  return out;
}

/* ---------- 1 · exports de cada módulo ---------- */
const modulos = listar(path.join(RAIZ, 'js'), '.js');
const exportsDe = new Map();   // ruta -> { nombres:Set, comodin:bool }

/* Corta una sentencia desde `i` hasta el `;` de profundidad 0, respetando
   cadenas, plantillas y comentarios. */
function finDeSentencia(src, i) {
  let prof = 0;
  let q = null;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (q) {
      if (c === '\\') { j++; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '/' && src[j + 1] === '/') { const k = src.indexOf('\n', j); j = k < 0 ? src.length : k; continue; }
    if (c === '/' && src[j + 1] === '*') { const k = src.indexOf('*/', j + 2); j = k < 0 ? src.length : k + 1; continue; }
    if (c === '(' || c === '[' || c === '{') prof++;
    else if (c === ')' || c === ']' || c === '}') prof--;
    else if (c === ';' && prof === 0) return src.slice(i, j);
  }
  return src.slice(i);
}

/* Separa por comas de profundidad 0. */
function trozos(s) {
  const out = [];
  let prof = 0, q = null, ini = 0;
  for (let j = 0; j < s.length; j++) {
    const c = s[j];
    if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '(' || c === '[' || c === '{') prof++;
    else if (c === ')' || c === ']' || c === '}') prof--;
    else if (c === ',' && prof === 0) { out.push(s.slice(ini, j)); ini = j + 1; }
  }
  out.push(s.slice(ini));
  return out;
}

const RE_DECL_START = /^[ \t]*export\s+(async\s+)?(function\*?|class|const|let|var)\s+/gm;
const RE_EXPORT_LIST = /^[ \t]*export\s*\{([^}]*)\}\s*(?:from\s*['"]([^'"]+)['"])?/gm;
const RE_EXPORT_STAR = /^[ \t]*export\s*\*\s*(?:as\s+([A-Za-z_$][\w$]*))?\s*from/gm;
const RE_EXPORT_DEFAULT = /^[ \t]*export\s+default\b/gm;

for (const f of modulos) {
  const src = fs.readFileSync(f, 'utf8');
  const nombres = new Set();
  let comodin = false;
  let m;

  RE_DECL_START.lastIndex = 0;
  while ((m = RE_DECL_START.exec(src))) {
    const tipo = m[2];
    const desde = m.index + m[0].length;
    if (tipo.startsWith('function') || tipo === 'class') {
      const id = src.slice(desde).match(/^[A-Za-z_$][\w$]*/);
      if (id) nombres.add(id[0]);
    } else {
      for (const t of trozos(finDeSentencia(src, desde))) {
        const id = t.match(/^\s*([A-Za-z_$][\w$]*)/);
        if (id) nombres.add(id[1]);
      }
    }
  }

  RE_EXPORT_LIST.lastIndex = 0;
  while ((m = RE_EXPORT_LIST.exec(src))) {
    for (const parte of m[1].split(',')) {
      const t = parte.trim();
      if (!t) continue;
      const as = t.split(/\s+as\s+/);
      nombres.add((as[1] || as[0]).trim());
    }
  }
  RE_EXPORT_STAR.lastIndex = 0;
  while ((m = RE_EXPORT_STAR.exec(src))) {
    if (m[1]) nombres.add(m[1]); else comodin = true;
  }
  RE_EXPORT_DEFAULT.lastIndex = 0;
  if (RE_EXPORT_DEFAULT.test(src)) nombres.add('default');
  exportsDe.set(f, { nombres, comodin, src });
}

/* ---------- 2 · imports de cada módulo ---------- */
const RE_IMPORT = /^[ \t]*import\s+([\s\S]*?)\s+from\s*['"]([^'"]+)['"]/gm;
const RE_IMPORT_BARE = /^[ \t]*import\s*['"]([^'"]+)['"]/gm;
const RE_DYN = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

/* Los especificadores desnudos («three») los resuelve el navegador con el
   importmap del HTML, no Node. Se leen los importmap de todas las páginas
   y se dan por buenos los que aparezcan ahí. */
const mapasImport = [];
for (const n of fs.readdirSync(RAIZ).filter(x => x.endsWith('.html'))) {
  const src = fs.readFileSync(path.join(RAIZ, n), 'utf8');
  for (const m of src.matchAll(/<script[^>]+type=["']importmap["'][^>]*>([\s\S]*?)<\/script>/g)) {
    try { mapasImport.push(...Object.keys(JSON.parse(m[1]).imports || {})); }
    catch (e) { fallos.push(`${n}: importmap ilegible (${e.message})`); }
  }
}
function mapaResuelve(spec) {
  return mapasImport.some(k => spec === k || (k.endsWith('/') && spec.startsWith(k)));
}

let importsRevisados = 0;
let simbolosRevisados = 0;

function resolver(base, spec) {
  if (!spec.startsWith('.')) return null;             // bare specifier: no aplica
  const p = path.resolve(path.dirname(base), spec);
  const cand = [p, p + '.js', path.join(p, 'index.js')];
  for (const c of cand) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  return { falta: p };
}

function revisarImport(desde, clausula, spec) {
  importsRevisados++;
  const destino = resolver(desde, spec);
  if (destino === null) {
    if (!mapaResuelve(spec)) {
      fallos.push(`${rel(desde)}: import «${spec}» no es relativo y no está en ningún importmap`);
    }
    return;
  }
  if (destino.falta) {
    fallos.push(`${rel(desde)}: import «${spec}» → no existe ${rel(destino.falta)}`);
    return;
  }
  const exp = exportsDe.get(destino);
  if (!exp) return;                                    // no es un módulo de js/ (p. ej. JSON)
  const c = clausula.trim();
  const nombres = [];
  const llaves = c.match(/\{([\s\S]*)\}/);
  if (llaves) {
    for (const parte of llaves[1].split(',')) {
      const t = parte.trim();
      if (!t) continue;
      nombres.push(t.split(/\s+as\s+/)[0].trim());
    }
  }
  if (/^\*\s+as\s+/.test(c)) {
    if (!exp.comodin && exp.nombres.size === 0) {
      fallos.push(`${rel(desde)}: import * as de ${rel(destino)}, que no exporta nada`);
    }
    return;
  }
  if (/^[A-Za-z_$][\w$]*\s*(,|$)/.test(c) && !c.startsWith('{')) nombres.push('default');
  for (const n of nombres) {
    simbolosRevisados++;
    if (n === 'default') {
      if (!exp.nombres.has('default')) {
        fallos.push(`${rel(desde)}: importa «default» de ${rel(destino)}, que no lo exporta`);
      }
    } else if (!exp.nombres.has(n) && !exp.comodin) {
      fallos.push(`${rel(desde)}: importa «${n}» de ${rel(destino)}, que no lo exporta`);
    }
  }
}

for (const f of modulos) {
  const src = fs.readFileSync(f, 'utf8');
  let m;
  RE_IMPORT.lastIndex = 0;
  while ((m = RE_IMPORT.exec(src))) revisarImport(f, m[1], m[2]);
  RE_IMPORT_BARE.lastIndex = 0;
  while ((m = RE_IMPORT_BARE.exec(src))) revisarImport(f, '', m[1]);
  RE_DYN.lastIndex = 0;
  while ((m = RE_DYN.exec(src))) {
    const d = resolver(f, m[1]);
    if (d && d.falta) fallos.push(`${rel(f)}: import() dinámico «${m[1]}» → no existe`);
  }
}

/* ---------- 3 · HTML: script, link, img, iframe, worker ---------- */
const htmls = fs.readdirSync(RAIZ).filter(n => n.endsWith('.html')).map(n => path.join(RAIZ, n));
let refsHtml = 0;

function existeRelativo(base, url) {
  if (!url || /^(https?:|data:|mailto:|#|\/\/)/.test(url)) return true;
  const limpio = url.split('?')[0].split('#')[0];
  const p = path.resolve(path.dirname(base), limpio.replace(/^\//, ''));
  refsHtml++;
  return fs.existsSync(p) ? true : p;
}

for (const h of htmls) {
  const src = fs.readFileSync(h, 'utf8');
  const patrones = [
    /<script[^>]+src=["']([^"']+)["']/g,
    /<link[^>]+href=["']([^"']+)["']/g,
    /<img[^>]+src=["']([^"']+)["']/g,
    /<iframe[^>]+src=["']([^"']+)["']/g,
  ];
  for (const re of patrones) {
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(src))) {
      const r = existeRelativo(h, m[1]);
      if (r !== true) fallos.push(`${rel(h)}: referencia «${m[1]}» → no existe ${rel(r)}`);
    }
  }
}

/* ---------- 4 · rutas citadas en el código (cadenas js/ y css/) ---------- */
const textos = [...listar(path.join(RAIZ, 'js'), '.js'),
                ...htmls,
                ...listar(path.join(RAIZ, 'css'), '.css'),
                ...listar(path.join(RAIZ, 'tools'), '.js'),
                ...listar(path.join(RAIZ, 'tools'), '.cjs'),
                ...listar(path.join(RAIZ, 'tools'), '.mjs')];
const RE_RUTA = /['"`]((?:js|css|vendor)\/[A-Za-z0-9_./-]+\.(?:js|mjs|css))['"`]/g;
let rutasCitadas = 0;
const vistas = new Set();
for (const f of textos) {
  const src = fs.readFileSync(f, 'utf8');
  let m;
  RE_RUTA.lastIndex = 0;
  while ((m = RE_RUTA.exec(src))) {
    const clave = rel(f) + '|' + m[1];
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    rutasCitadas++;
    if (!fs.existsSync(path.join(RAIZ, m[1]))) {
      fallos.push(`${rel(f)}: cita «${m[1]}», que no existe`);
    }
  }
}

/* ---------- 5 · exports que no usa nadie ---------- */
/* Un export puede usarse de tres maneras: por nombre en un `import {…}`,
   como miembro de un `import * as ns`, o dentro del propio módulo (se
   exporta para las pruebas). Se cuentan las tres; sólo se denuncia el
   símbolo que no aparece en NINGÚN sitio salvo su declaración. */
const fuentes = [...modulos,
                 ...listar(path.join(RAIZ, 'tests'), '.js'),
                 ...listar(path.join(RAIZ, 'tools'), '.cjs'),
                 ...listar(path.join(RAIZ, 'tools'), '.mjs')];
const textoPorFichero = new Map();
for (const f of fuentes) textoPorFichero.set(f, fs.readFileSync(f, 'utf8'));

const usados = new Set();
for (const [, src] of textoPorFichero) {
  let m;
  RE_IMPORT.lastIndex = 0;
  while ((m = RE_IMPORT.exec(src))) {
    const llaves = m[1].match(/\{([\s\S]*)\}/);
    if (!llaves) continue;
    for (const parte of llaves[1].split(',')) {
      const t = parte.trim();
      if (t) usados.add(t.split(/\s+as\s+/)[0].trim());
    }
  }
}

/* Cuenta de apariciones de cada nombre como palabra, por fichero.
   El límite tiene que admitir nombres que empiezan por `$`, así que no
   vale `\b` (que no separa de un `$`). */
function apariciones(nombre) {
  const esc = nombre.replace(/\$/g, '\\$');
  const re = new RegExp('(?<![A-Za-z0-9_$])' + esc + '(?![A-Za-z0-9_$])', 'g');
  let total = 0;
  for (const [, src] of textoPorFichero) total += (src.match(re) || []).length;
  return total;
}

const huerfanos = [];
const soloExportado = [];
for (const [f, e] of exportsDe) {
  for (const n of e.nombres) {
    if (n === 'default') continue;
    if (usados.has(n)) continue;
    /* La declaración cuenta una vez; si sólo aparece una vez en todo el
       árbol, es que nadie lo usa. Si aparece dos o más, se usa dentro del
       módulo o por un espacio de nombres. */
    if (apariciones(n) <= 1) huerfanos.push(rel(f) + ' → ' + n);
    else soloExportado.push(rel(f) + ' → ' + n);
  }
}

/* ---------- 6 · alcanzabilidad: ¿qué módulos no carga nadie? ---------- */
/* Se parte de los <script> de las páginas y de los workers, y se sigue el
   grafo de imports. Un módulo al que no llega nadie desde ninguna página
   no forma parte del programa: o es una herramienta, o es código muerto. */
const alcanzados = new Set();
const cola = [];
for (const n of fs.readdirSync(RAIZ).filter(x => x.endsWith('.html'))) {
  const h = path.join(RAIZ, n);
  const src = fs.readFileSync(h, 'utf8');
  /* 1 · <script src="…"> */
  for (const m of src.matchAll(/<script[^>]+src=["']([^"']+)["']/g)) {
    const p = path.resolve(RAIZ, m[1].replace(/^\.?\//, ''));
    if (p.startsWith(path.join(RAIZ, 'js')) && fs.existsSync(p)) cola.push(p);
  }
  /* 2 · <script type="module"> … </script> en línea: sus imports también
     cuentan (estáticos y dinámicos), y se resuelven contra la carpeta de
     la página. */
  for (const m of src.matchAll(/<script[^>]*type=["']module["'][^>]*>([\s\S]*?)<\/script>/g)) {
    const cuerpo = m[1];
    const specs = [];
    for (const im of cuerpo.matchAll(/import\s+[\s\S]*?from\s*['"]([^'"]+)['"]/g)) specs.push(im[1]);
    for (const im of cuerpo.matchAll(/import\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) specs.push(im[1]);
    for (const im of cuerpo.matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm)) specs.push(im[1]);
    for (const spec of specs) {
      if (!spec || !spec.startsWith('.')) continue;
      const d = resolver(h, spec);
      if (d && !d.falta) cola.push(d);
    }
  }
}
/* Los workers se cargan por URL desde el código, no con import. */
for (const f of modulos) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/new\s+Worker\s*\(\s*new\s+URL\s*\(\s*['"]([^'"]+)['"]/g)) {
    const p = path.resolve(path.dirname(f), m[1]);
    if (fs.existsSync(p)) cola.push(p);
  }
}
while (cola.length) {
  const f = cola.pop();
  if (alcanzados.has(f)) continue;
  alcanzados.add(f);
  const src = fs.readFileSync(f, 'utf8');
  const patrones = [RE_IMPORT, RE_IMPORT_BARE, RE_DYN];
  for (const re of patrones) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src))) {
      const spec = m[m.length - 1];
      if (!spec.startsWith('.')) continue;
      const d = resolver(f, spec);
      if (d && !d.falta && !alcanzados.has(d)) cola.push(d);
    }
  }
}
/* `alcanzados` puede tener ficheros que no están en `modulos` (los que se
   cargan por URL, como los workers), así que el recuento se hace contra
   `modulos` y no con el tamaño del conjunto: si no, las dos cifras del informe
   no cuadran entre sí. */
const alcanzadosDeJs = modulos.filter(f => alcanzados.has(f)).length;
const inalcanzables = modulos.filter(f => !alcanzados.has(f)).map(rel);

console.log('módulos alcanzables    ' + alcanzadosDeJs + ' / ' + modulos.length);
if (inalcanzables.length) {
  console.log('módulos inalcanzables  ' + inalcanzables.length);
}
console.log('');

/* ---------- resumen ---------- */
console.log('módulos de js/          ' + modulos.length);
console.log('imports revisados       ' + importsRevisados);
console.log('símbolos comprobados    ' + simbolosRevisados);
console.log('referencias en HTML     ' + refsHtml);
console.log('rutas citadas en código ' + rutasCitadas);
console.log('exports sin uso real  ' + huerfanos.length);
console.log('exports sólo internos ' + soloExportado.length);
console.log('');
if (inalcanzables.length) {
  console.log('--- módulos que no carga ninguna página ---');
  for (const h of inalcanzables) console.log('  · ' + h);
  console.log('');
}
if (huerfanos.length) {
  console.log('--- exports que no usa NADIE (candidatos a código muerto) ---');
  for (const h of huerfanos) console.log('  · ' + h);
  console.log('');
}
if (fallos.length) {
  console.log('--- FALLOS (' + fallos.length + ') ---');
  for (const f of fallos) console.log('  ✗ ' + f);
} else {
  console.log('INTEGRIDAD: 0 fallos');
}
process.exit(fallos.length ? 1 : 0);
