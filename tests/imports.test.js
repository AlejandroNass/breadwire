'use strict';

// Run: node tests/imports.test.js
//
// El grafo de módulos del sitio, sin navegador.
//
// Esta prueba existe por lo que pasó el 27 de octubre de 2026: `js/versions.js`
// y `js/lessons.js` estaban escritos y funcionando en local, pero **nunca se
// confirmaron en git**. Vercel compila desde el repositorio, así que publicó las
// páginas sin ellos; el navegador pidió los módulos, recibió 404 y **no ejecutó
// ni una línea** de las diez páginas. Un visitante desde otro ordenador no pudo
// pasar de la puerta: ni «Entrar» ni «Seguir sin cuenta» hacían nada, porque el
// script que les da vida no llegaba a correr.
//
// Comprobar que el archivo existe en el disco no habría bastado —existía—, así
// que aquí se comprueban las dos cosas:
//
//   1. que todo lo que las páginas cargan (script, hoja, import estático,
//      import() dinámico y los require de api/) exista;
//   2. que cada uno de esos archivos esté **en git**, que es lo que se publica.

const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { collectMissing } = require('../tools/imports.cjs');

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

const grafo = collectMissing(ROOT);

(async () => {
  await test('el grafo de módulos se recorre entero', () => {
    assert.ok(grafo.files.length > 100,
      'sólo se alcanzaron ' + grafo.files.length + ' archivos: el recorrido se rompió');
  });

  await test('no hay ningún archivo que las páginas pidan y no exista', () => {
    assert.deepEqual(grafo.missing, [],
      'faltan ' + grafo.missing.length + ' archivos:\n        ' +
      grafo.missing.map(m => m.from + ' -> ' + m.target).join('\n        '));
  });

  await test('todo lo que se carga está confirmado en git', () => {
    const git = enGit();
    const fuera = grafo.files
      .map(f => path.relative(ROOT, f).replace(/\\/g, '/'))
      .filter(f => !git.has(f));
    assert.deepEqual(fuera, [],
      'estos archivos se cargan pero NO están en git, así que no se publican:\n        ' +
      fuera.join('\n        '));
  });

  await test('los módulos de la puerta y las lecciones están en git', () => {
    /* Los cuatro que provocaron el fallo, por nombre: si alguien vuelve a
       dejarlos sin confirmar, el mensaje dice cuáles. */
    const git = enGit();
    ['js/versions.js', 'js/lessons.js', 'js/parts/catalog.js', 'js/parts/catalog.json']
      .forEach(f => assert.ok(git.has(f), f + ' no está en git'));
  });

  await test('api/ no requiere nada que falte', () => {
    /* `api/bot.js` hace `require('./_lib/jwt.js')`; si ese archivo no viaja,
       la función no da 404 sino un 500 en cada llamada. */
    const git = enGit();
    const api = grafo.files
      .map(f => path.relative(ROOT, f).replace(/\\/g, '/'))
      .filter(f => f.startsWith('api/'));
    assert.ok(api.length > 0, 'no se recorrió ningún archivo de api/');
    const fuera = api.filter(f => !git.has(f));
    assert.deepEqual(fuera, [], 'api/ requiere archivos que no están en git: ' + fuera.join(', '));
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
