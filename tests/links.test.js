'use strict';

// Run: node tests/links.test.js
//
// Los enlaces internos del sitio, sin navegador.
//
// `imports.test.js` vigila lo que las páginas **cargan** —script, hoja,
// `import`—: si falta, la página se queda sin JavaScript y se ve rota. Esto
// vigila lo que las páginas **enlazan** —`<a href>`, imágenes, iconos, el
// manifiesto—: si falta, no se rompe nada hasta que alguien pulsa, y entonces
// sale el 404 del navegador, en gris y sin marca, o una imagen en blanco.
//
// Se comprueban las dos cosas que ya valieron para los módulos el 27 de octubre
// de 2026 —cuando `js/versions.js` y `js/lessons.js` existían en el disco pero
// no en el repositorio, y el sitio publicado se quedó sin scripts—:
//
//   1. que el destino exista en el disco;
//   2. que esté **en git**, que es lo que se publica.
//
// Y la página 404: Vercel sirve el `404.html` de la raíz del sitio para
// cualquier ruta que no exista, así que tiene que existir, estar en git y
// viajar en el paquete (`tools/build-deploy.js`).

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

/* Lo que git tiene confirmado, con rutas relativas y barras normales. */
function enGit() {
  const out = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  return new Set(out.split('\0').filter(Boolean).map(f => f.replace(/\\/g, '/')));
}

/* Las páginas que se publican: los `.html` de la raíz. Son exactamente las
   que `tools/build-deploy.js` copia a `dist/`; las de `docs/` se quedan fuera. */
function paginas() {
  return fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).sort();
}

/* Un enlace con esquema (`http:`, `https:`, `mailto:`, `tel:`, `data:`,
   `blob:`, `javascript:`) o protocolo-relativo (`//cdn…`) no es de casa. */
function esExterno(u) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(u);
}

/* Los destinos internos de un HTML: `href` y `src`, de cualquier etiqueta. */
function destinos(pagina, src) {
  const out = [];
  const re = /(?:href|src)\s*=\s*"([^"]*)"/gi;
  let m;
  while ((m = re.exec(src))) {
    let u = m[1].trim();
    if (!u || u.startsWith('#')) continue;              // ancla dentro de la misma página
    if (esExterno(u)) continue;
    if (/[$]?\{|\{\{/.test(u)) continue;                // plantilla, no un destino
    u = u.replace(/&amp;/g, '&').split('#')[0].split('?')[0];
    if (!u) continue;
    out.push({ pagina, url: u });
  }
  return out;
}

function aRuta(url) {
  let decoded = url;
  try { decoded = decodeURIComponent(url); } catch (_) { /* se queda tal cual */ }
  const abs = decoded.startsWith('/') ? path.join(ROOT, decoded) : path.resolve(ROOT, decoded);
  return { abs, rel: path.relative(ROOT, abs).replace(/\\/g, '/') };
}

const PAGINAS = paginas();
const ENLACES = PAGINAS.flatMap(p => destinos(p, fs.readFileSync(path.join(ROOT, p), 'utf8')));

(async () => {
  await test('el recorrido encuentra las páginas y sus enlaces', () => {
    assert.ok(PAGINAS.length >= 12,
      'sólo se vieron ' + PAGINAS.length + ' páginas en la raíz: ' + PAGINAS.join(', '));
    assert.ok(ENLACES.length > 80,
      'sólo se vieron ' + ENLACES.length + ' enlaces: el recorrido se rompió');
  });

  await test('ningún enlace interno apunta a un fichero que no existe', () => {
    const rotos = ENLACES
      .map(e => ({ ...e, ...aRuta(e.url) }))
      .filter(e => !fs.existsSync(e.abs));
    assert.deepEqual(rotos.map(e => e.pagina + ' -> ' + e.url), [],
      'estos enlaces no llevan a ningún sitio:\n        ' +
      rotos.map(e => e.pagina + ' -> ' + e.url).join('\n        '));
  });

  await test('todo lo que se enlaza está confirmado en git', () => {
    const git = enGit();
    const fuera = ENLACES
      .map(e => aRuta(e.url).rel)
      .filter(rel => !git.has(rel));
    assert.deepEqual([...new Set(fuera)], [],
      'estos destinos existen en el disco pero NO están en git, así que no se publican:\n        ' +
      [...new Set(fuera)].join('\n        '));
  });

  await test('la página 404 existe, está en git y viaja con el sitio', () => {
    const abs = path.join(ROOT, '404.html');
    assert.ok(fs.existsSync(abs), 'no hay 404.html en la raíz: quien se equivoque de ruta ve la de Vercel');
    const git = enGit();
    assert.ok(git.has('404.html'), '404.html no está en git');
    const build = fs.readFileSync(path.join(ROOT, 'tools', 'build-deploy.js'), 'utf8');
    assert.ok(/'404\.html'/.test(build),
      '404.html no está en la lista FILES de tools/build-deploy.js, así que no se copia a dist/');
  });

  await test('la 404 lleva la marca y ofrece volver a casa', () => {
    const src = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
    assert.ok(/breadwire/i.test(src), 'la 404 no lleva la marca');
    assert.ok(/href="home\.html"/.test(src), 'la 404 no ofrece volver a home.html');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
