'use strict';

// Run: node tests/asset-version.test.js
//
// La versión de los estáticos (tools/asset-version.cjs). `css/` y `js/` se
// sirven con `immutable` y un año de caché, así que toda referencia a ellos
// tiene que llevar `?v=`. El 30 oct se vio en el sitio publicado que los
// `import` de los `<script type="module">` en línea de las páginas se
// quedaban sin versión: `home.html` pedía `js/theme.js` y `js/home-hero.js`
// a pelo, el navegador guardaba un año los de un despliegue viejo y el mismo
// módulo se cargaba dos veces (con y sin `?v=`).

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const { versionarHtml } = require(path.join(ROOT, 'tools', 'asset-version.cjs'));
const V = 'bw-0123456789ab';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message));
  }
}

test('src= y href= a js/ y css/ llevan la versión', () => {
  const { texto, n } = versionarHtml('<link rel="stylesheet" href="css/home.css"><script src="js/gate.js"></script>', V, 'home.html');
  assert.equal(n, 2);
  assert.match(texto, /href="css\/home\.css\?v=bw-0123456789ab"/);
  assert.match(texto, /src="js\/gate\.js\?v=bw-0123456789ab"/);
});

test('los import de un módulo en línea llevan la versión', () => {
  const html = `<script type="module">
  import { initTheme } from './js/theme.js';
  import './js/home-hero.js';
  const m = await import('./js/metrics.js');
</script>`;
  const { texto, n } = versionarHtml(html, V, 'home.html');
  assert.equal(n, 3);
  assert.match(texto, /from '\.\/js\/theme\.js\?v=bw-0123456789ab'/);
  assert.match(texto, /import '\.\/js\/home-hero\.js\?v=bw-0123456789ab'/);
  assert.match(texto, /import\('\.\/js\/metrics\.js\?v=bw-0123456789ab'\)/);
});

test('lo que no es js/ ni css/ y los scripts clásicos se quedan igual', () => {
  const html = `<script type="module">import * as THREE from 'three'; import x from './vendor/three/three.module.js';</script>
<script>var s = "import './js/no.js'";</script>`;
  const { texto, n } = versionarHtml(html, V, 'index.html');
  assert.equal(n, 0);
  assert.equal(texto, html);
});

test('el import minificado y pegado (import"./x.js") también lleva la versión', () => {
  const { versionarModulo } = require(path.join(ROOT, 'tools', 'asset-version.cjs'));
  const { texto, n } = versionarModulo('import"./home-bg.js";import{t as a}from"./i18n.js";', 'js/home-hero.js', V);
  assert.equal(n, 2);
  assert.match(texto, /import"\.\/home-bg\.js\?v=bw-0123456789ab"/);
  assert.match(texto, /from"\.\/i18n\.js\?v=bw-0123456789ab"/);
});

test('no se versiona dos veces', () => {
  const una = versionarHtml(`<script type="module">import './js/a.js';</script>`, V, 'home.html').texto;
  const dos = versionarHtml(una, V, 'home.html');
  assert.equal(dos.n, 0);
  assert.equal(dos.texto, una);
});

test('las páginas reales: ningún import en línea a js/ queda sin versión', () => {
  const paginas = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));
  assert.ok(paginas.length >= 12, 'faltan páginas: ' + paginas.length);
  for (const p of paginas) {
    const { texto } = versionarHtml(fs.readFileSync(path.join(ROOT, p), 'utf8'), V, p);
    const sueltos = [];
    texto.replace(/<script\b[^>]*\btype=["']module["'][^>]*>([\s\S]*?)<\/script>/gi, (m, body) => {
      for (const x of body.matchAll(/(?:from\s*|import\s*\(?\s*)(['"])(\.\/(?:js|css)\/[^'"]+)\1/g)) {
        if (!x[2].includes('?v=')) sueltos.push(x[2]);
      }
      return m;
    });
    assert.deepEqual(sueltos, [], p + ': ' + sueltos.join(', '));
  }
});

console.log('');
console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
if (failed) process.exitCode = 1;
