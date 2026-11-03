'use strict';

// Run: node tests/arduino-serial.test.js
//
// V7.08 (sigue) · el puerto serie del micro, llamada a llamada.
//
// Las suites del Arduino compilan sketches y leen el puerto; lo que estaba a
// oscuras es el formateo de `Print.cpp`, que tiene reglas que un sketch
// normal no enseña y que sí aparecen en cuanto alguien imprime un número:
//
//   · `print(x, HEX)` de un negativo sale como **complemento a dos de 32
//     bits** (`FFFFFFFF`), no con signo;
//   · `print(x, 2)` de un float son **dos decimales**, y sin argumento
//     también;
//   · `nan` e `inf` se escriben así, en minúsculas;
//   · `print(65, 'char')` es la letra, y un array de caracteres se corta en
//     el primer cero;
//   · y sin `Serial.begin()` no sale NADA: el núcleo avisa y no imprime.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(RAIZ, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const { compile } = await at('js/digital/arduino/compiler.js');
  const { createMcu } = await at('js/digital/arduino/runtime.js');

  const micro = (io = {}) => {
    const prog = compile('void setup() {}\nvoid loop() {}', { board: 'uno' });
    return createMcu(prog, io);
  };

  /* Imprime una vez y devuelve lo que salió por el puerto. */
  const imprime = (v, kind, fmt, ln = false) => {
    const salio = [];
    const m = micro({ serial: s => salio.push(s) });
    m.rt.Serial_begin(9600);
    const n = m.rt.serialPrint(v, kind, fmt, ln);
    return { texto: salio.join(''), n, m };
  };

  console.log('Arduino · el puerto serie (V7.08)');

  await test('sin Serial.begin no sale nada, y devuelve 0', () => {
    const salio = [];
    const m = micro({ serial: s => salio.push(s) });
    const n = m.rt.serialPrint(42, 'int', undefined, false);
    assert.equal(n, 0, 'devolvió longitud sin haber puerto');
    assert.equal(salio.length, 0, 'salió algo sin Serial.begin');
  });

  await test('con Serial.begin sale el texto, y devuelve su longitud', () => {
    const { texto, n } = imprime(42, 'int', undefined, false);
    assert.equal(texto, '42');
    assert.equal(n, 2, 'la longitud devuelta no es la del texto');
  });

  await test('println añade el salto de línea de Arduino', () => {
    assert.equal(imprime(7, 'int', undefined, true).texto, '7\r\n');
  });

  await test('las bases del núcleo: HEX, BIN y OCT en mayúsculas', () => {
    assert.equal(imprime(255, 'int', 16).texto, 'FF');
    assert.equal(imprime(5, 'int', 2).texto, '101');
    assert.equal(imprime(8, 'int', 8).texto, '10');
  });

  await test('un negativo en base distinta de 10 sale como complemento a dos', () => {
    assert.equal(imprime(-1, 'int', 16).texto, 'FFFFFFFF',
      'el negativo no salió como complemento a dos');
    assert.equal(imprime(-1, 'int', undefined).texto, '-1', 'en decimal sí lleva signo');
  });

  await test('un float sale con dos decimales por defecto, o con los que se pidan', () => {
    assert.equal(imprime(3.14159, 'float', undefined).texto, '3.14');
    assert.equal(imprime(3.14159, 'float', 0).texto, '3');
    assert.equal(imprime(3.14159, 'float', 4).texto, '3.1416');
  });

  await test('nan e inf se escriben como los escribe Arduino', () => {
    assert.equal(imprime(NaN, 'float', 2).texto, 'nan');
    assert.equal(imprime(Infinity, 'float', 2).texto, 'inf');
  });

  await test('un char es la letra, y un array de caracteres se corta en el cero', () => {
    assert.equal(imprime(65, 'char').texto, 'A');
    assert.equal(imprime([72, 111, 108, 97, 0, 88], 'chararr').texto, 'Hola',
      'el array no se cortó en el primer cero');
  });

  await test('un booleano se escribe como true o false', () => {
    assert.equal(imprime(true, 'bool').texto, 'true');
    assert.equal(imprime(false, 'bool').texto, 'false');
  });

  await test('Serial.end deja de sacar texto', () => {
    const salio = [];
    const m = micro({ serial: s => salio.push(s) });
    m.rt.Serial_begin(9600);
    m.rt.serialPrint(1, 'int', undefined, false);
    assert.equal(salio.join(''), '1');
    m.rt.Serial_end();
    m.rt.serialPrint(2, 'int', undefined, false);
    assert.equal(salio.join(''), '1', 'siguió imprimiendo tras Serial.end');
  });

  console.log('\n-- leer lo que llega --');

  const conEntrada = texto => {
    const m = micro({});
    m.rt.Serial_begin(9600);
    m.sendSerial(texto);
    return m;
  };

  await test('available cuenta los bytes y peek mira el primero sin gastarlo', () => {
    const m = conEntrada('Hola');
    assert.equal(m.rt.Serial_available(), 4);
    assert.equal(m.rt.Serial_peek(), 'H'.charCodeAt(0));
    assert.equal(m.rt.Serial_available(), 4, 'peek gastó el byte');
  });

  await test('read va sacando byte a byte y devuelve -1 cuando no hay nada', () => {
    const m = conEntrada('AB');
    assert.equal(m.rt.Serial_read(), 65);
    assert.equal(m.rt.Serial_read(), 66);
    assert.equal(m.rt.Serial_read(), -1, 'sin nada debe devolver -1');
  });

  await test('parseInt salta lo que no son dígitos y se queda con el número', () => {
    const m = conEntrada('abc -42 resto');
    assert.equal(m.rt.Serial_parseInt(), -42, 'no sacó el número');
  });

  await test('parseInt sin número devuelve 0 y vacía la entrada', () => {
    const m = conEntrada('sin numeros');
    assert.equal(m.rt.Serial_parseInt(), 0);
    assert.equal(m.rt.Serial_available(), 0, 'no vació la entrada');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
