'use strict';

// Run: node tests/status-text.test.js
//
// La barra de estado, corta (plan 09 · IF-05), sin navegador.
//
// La barra de la protoboard decía, de serie, una parrafada de cuatro
// instrucciones en letra pequeña —«Clic en un cable, una fuente o un
// componente para aislarlo · H, botón central o doble clic en el fondo para
// mover la vista · Rueda para zoom · Arrastra las fuentes (sin límite)»—,
// que es justo lo que nadie lee. Ahora dice una frase corta y el detalle
// vive en el `title`.
//
// Lo que se comprueba aquí:
//
//   · ninguna frase **visible** de la barra pasa de 8 palabras, en español,
//     inglés y japonés;
//   · el texto largo sigue existiendo como `title` en los dos diccionarios
//     (si se pierde, se pierde la ayuda);
//   · y las claves de los atajos llevan su tecla puesta.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

const MAX = 8;

/* Las frases que de verdad se ven en la barra (el texto largo va al
   `title` y no cuenta). */
const VISIBLES = [
  'Clic aísla · H mueve · Rueda acerca',
  '<b>Cable aislado</b> · clic fuera para volver',
  '<b>Arduino aislado {ref}</b> · clic fuera para volver',
  '<b>Fuente aislada {ref}</b> · clic fuera para volver',
  '<b>Componente aislado {ref}</b> · clic fuera para volver'
];

const TITULO = 'Clic en un cable, una fuente o un componente para aislarlo · H, botón central o doble clic en el fondo para mover la vista · Rueda para zoom · Arrastra las fuentes (sin límite)';

/* Atajos: la tecla va en el tooltip, y el tooltip es una clave. */
const ATAJOS = [
  ['Ver el montaje paso a paso (G)', 'G'],
  ['Ocultar la placa y ver cada red como una línea de un color con sus patas (C)', 'C'],
  ['Volver a la posición automática de las fuentes (F)', 'F'],
  ['Fijar el circuito: bloquea el esquema y el montaje hasta volver a pulsarlo (L)', 'L']
];

/* Palabras de verdad: se quita el marcado y se cuentan los trozos con
   alguna letra o cifra. El japonés no separa con espacios, así que una
   frase entera cuenta como una: es lo que se quiere. */
function palabras(texto) {
  return String(texto || '')
    .replace(/<[^>]*>/g, ' ')
    .split(/\s+/)
    .filter(t => /[\p{L}\p{N}]/u.test(t));
}

(async () => {
  const { DICT, t } = await at('js/i18n.js');
  const ja = (await at('js/i18n-ja.js')).JA;

  await test('los dos diccionarios se cargan', () => {
    assert.ok(DICT && DICT.en, 'sin DICT.en');
    assert.ok(ja && typeof ja === 'object', 'sin diccionario japonés');
  });

  await test('ninguna frase visible de la barra pasa de 8 palabras en español', () => {
    for (const k of VISIBLES) {
      const n = palabras(k).length;
      assert.ok(n <= MAX, n + ' palabras: ' + k);
    }
  });

  await test('ni en inglés', () => {
    for (const k of VISIBLES) {
      const v = DICT.en[k];
      assert.ok(v, 'sin traducción al inglés: ' + k);
      const n = palabras(v).length;
      assert.ok(n <= MAX, n + ' palabras: ' + v);
    }
  });

  await test('ni en japonés', () => {
    for (const k of VISIBLES) {
      const v = ja[k];
      assert.ok(v, 'sin traducción al japonés: ' + k);
      const n = palabras(v).length;
      assert.ok(n <= MAX, n + ' palabras: ' + v);
    }
  });

  await test('el texto largo sigue en los dos diccionarios, como title', () => {
    assert.ok(DICT.en[TITULO], 'el title no está en inglés');
    assert.ok(ja[TITULO], 'el title no está en japonés');
    assert.ok(palabras(TITULO).length > MAX, 'el title debería ser el texto largo');
  });

  await test('cada atajo lleva su tecla en el tooltip, en los dos idiomas', () => {
    for (const [clave, tecla] of ATAJOS) {
      const en = DICT.en[clave];
      const jp = ja[clave];
      assert.ok(en, 'sin inglés: ' + clave);
      assert.ok(jp, 'sin japonés: ' + clave);
      assert.match(en, new RegExp('\\(' + tecla + '\\)'), 'el inglés no dice la tecla: ' + en);
      assert.match(jp, new RegExp('\\(' + tecla + '\\)'), 'el japonés no dice la tecla: ' + jp);
    }
  });

  await test('`t()` devuelve la frase corta y sustituye la referencia', () => {
    assert.equal(t('Clic aísla · H mueve · Rueda acerca'), DICT.en['Clic aísla · H mueve · Rueda acerca']);
    assert.equal(t('<b>Cable aislado</b> · clic fuera para volver'), DICT.en['<b>Cable aislado</b> · clic fuera para volver']);
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
