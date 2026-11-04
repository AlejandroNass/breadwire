'use strict';

// Run: node tests/ayuda.test.js
//
// F8.2 · la ayuda dentro de la aplicación se GENERA del manual.
//
// `ayuda.html` no se escribe a mano: sale de `docs/manual/` con
// `tools/make-help.cjs`. Si alguien toca el manual y no regenera la página,
// la aplicación enseñaría un texto viejo —y eso no se ve hasta que alguien lo
// lee—. Esta prueba es la que lo impide: compara el fichero con lo que el
// generador produce ahora mismo.

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;

function test(name, fn) {
  try { fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

console.log('Ayuda generada del manual (F8.2)');

const PAGINA = path.join(ROOT, 'ayuda.html');
const html = fs.existsSync(PAGINA) ? fs.readFileSync(PAGINA, 'utf8') : '';

test('la página existe y tiene los nueve capítulos, en los dos idiomas', () => {
  assert.ok(html, 'no hay ayuda.html');
  for (const id of ['README', '01', '02', '03', '04', '05', '06', '07', '08']) {
    assert.ok(html.includes('id="cap-' + id + '-es"'), 'falta el capítulo ' + id + ' en español');
    assert.ok(html.includes('id="cap-' + id + '-en"'), 'falta el capítulo ' + id + ' en inglés');
  }
  /* F8.1: el japonés, sólo en los capítulos de inicio. */
  assert.ok(html.includes('id="cap-README-ja"'), 'falta el índice en japonés');
  assert.ok(html.includes('id="cap-01-ja"'), 'falta el capítulo 1 en japonés');
  const es = (html.match(/class="ayuda-cap"[^>]*data-lang="es"/g) || []).length;
  const en = (html.match(/class="ayuda-cap"[^>]*data-lang="en"/g) || []).length;
  assert.strictEqual(es, 9, 'capítulos en español: ' + es);
  assert.strictEqual(en, 9, 'capítulos en inglés: ' + en);
  const ja = (html.match(/class="ayuda-cap"[^>]*data-lang="ja"/g) || []).length;
  assert.strictEqual(ja, 2, 'capítulos en japonés: ' + ja);
});

test('es pública: no lleva la puerta', () => {
  assert.ok(!/js\/gate\.js/.test(html), 'ayuda.html no debe pedir la puerta (es una página pública)');
});

test('el markdown se convirtió de verdad: hay tablas, listas y código', () => {
  assert.ok(/<table>/.test(html), 'no hay ninguna tabla');
  assert.ok(/<ul>|<ol>/.test(html), 'no hay ninguna lista');
  assert.ok(/<code>/.test(html), 'no hay código en línea');
  /* Y no quedó markdown crudo a la vista. */
  assert.ok(!/^\|.*\|$/m.test(html), 'quedó una tabla sin convertir');
  assert.ok(!/\*\*[^*]+\*\*/.test(html), 'quedó una negrita sin convertir');
});

test('está al día: el fichero es lo que genera el manual ahora', () => {
  let salida = '';
  try {
    salida = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'make-help.cjs'), '--check'],
      { cwd: ROOT, encoding: 'utf8' });
  } catch (e) {
    salida = (e.stdout || '') + (e.stderr || '');
  }
  assert.ok(/al día/.test(salida), 'ayuda.html no está al día: corre `node tools/make-help.cjs`\n' + salida.trim());
});

console.log('');
console.log('Resultado: ' + passed + ' ok, ' + failed + ' fallidos');
if (failed) process.exitCode = 1;
