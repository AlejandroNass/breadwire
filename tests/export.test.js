'use strict';

// Run: node --experimental-vm-modules tests/export.test.js
//
// Lo que se lleva el usuario en un archivo: las dos hojas de cálculo que
// genera el entorno digital.
//
//   · la tabla de verdad en CSV, que ya existía;
//   · la traza del osciloscopio en CSV, que es nueva: la ventana del
//     osciloscopio mide 56 px de alto y ahí un flanco se adivina, no se
//     mira. En una hoja de cálculo sí.
//
// Se comprueba el formato exacto (separador, BOM, fin de línea) porque es
// lo que hace que Excel abra el archivo en columnas y con las tildes bien,
// y no una sola columna con caracteres raros.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', name)).href;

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

async function run() {
  const E = await import(mod('export-files.js'));

  const filas = csv => csv.replace(/^\uFEFF/, '').split('\r\n').filter(Boolean);

  test('la traza sale con una fila por muestra y una columna por canal', () => {
    const csv = E.scopeCsv([[0, 1, 1, 0], [1, 1, 0, 0]], 2);
    const f = filas(csv);
    assert.equal(f.length, 5, 'cabecera + cuatro muestras');
    assert.equal(f[0], 'muestra;ch1;ch2');
    assert.equal(f[1], '1;0;1');
    assert.equal(f[4], '4;0;0');
  });

  test('el CSV lleva BOM y CRLF, como el de la tabla', () => {
    const csv = E.scopeCsv([[1, 0]], 1);
    assert.equal(csv.charCodeAt(0), 0xFEFF, 'BOM para que Excel lea las tildes');
    assert.ok(csv.includes('\r\n'), 'fin de línea de Windows');
  });

  test('un canal sin muestras deja su columna vacía, no un cero', () => {
    /* Pasa de verdad: se añade un canal al osciloscopio a mitad de la
       toma y las muestras viejas no lo tienen. Un 0 inventado sería una
       señal que no existió. */
    const csv = E.scopeCsv([[1, 1, 1]], 3);
    const f = filas(csv);
    assert.equal(f[0], 'muestra;ch1;ch2;ch3');
    assert.equal(f[1], '1;1;;');
    assert.equal(f[3], '3;1;;');
  });

  test('sin muestras sale sólo la cabecera', () => {
    const csv = E.scopeCsv([], 4);
    const f = filas(csv);
    assert.equal(f.length, 1);
    assert.equal(f[0], 'muestra;ch1;ch2;ch3;ch4');
  });

  test('las muestras más largas mandan: no se corta ninguna', () => {
    const csv = E.scopeCsv([[1, 1, 1, 1], [0]], 2);
    assert.equal(filas(csv).length, 5, 'cabecera + cuatro filas');
  });

  test('la tabla de verdad sigue saliendo igual', () => {
    const cells = [[0], [1], ['x'], [0]];
    const csv = E.tableCsv({ vars: ['A', 'B'], outs: ['Y'], cells, impl: 'sop' });
    const f = filas(csv);
    assert.equal(f[0], 'A;B;Y;m');
    assert.equal(f[1], '0;0;0;0');
    assert.equal(f[2], '0;1;1;1');
    assert.equal(f[3], '1;0;X;2', 'la indiferencia se escribe X');
    assert.equal(f[4], '1;1;0;3');
    assert.equal(f[5], '# implementación;sop');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  process.exitCode = failed ? 1 : 0;
}

run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
