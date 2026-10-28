'use strict';

// Run: node tests/ino.test.js
//
// El `.ino` que se lleva el alumno (plan 06 · N-09), sin navegador.
//
// breadwire compila a JavaScript, así que «subir a una placa real» todavía no
// puede ser un botón que flashea: hace falta un compilador nativo. Lo que sí
// se puede hacer —y es lo que hay— es **sacar el sketch**, que es C++ de
// Arduino de verdad, para abrirlo en el IDE de Arduino y subirlo uno mismo.
//
// Lo que se comprueba, y por qué:
//
//   · la cabecera es **sólo comentarios**: así no puede romper el sketch;
//   · el código del alumno llega **tal cual**, sin una línea cambiada;
//   · se dice la placa, y en las que no vienen con el IDE se avisa de que hay
//     que instalar su paquete (es el «no me sale la placa» de después);
//   · el nombre del archivo es válido para el IDE de Arduino;
//   · y el ejemplo que trae el programa sigue siendo Arduino de verdad
//     (`setup`, `loop`, `pinMode`, `digitalWrite`, `delay`).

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

(async () => {
  const { sketchFile, inoName, boardOf } = await at('js/digital/arduino/ino.js');
  const { getBoard } = await at('js/digital/arduino/boards.js');
  const { DEFAULT_SKETCH } = await at('js/digital/arduino/examples.js');

  const uno = getBoard('uno');

  await test('la cabecera es sólo comentarios (no puede romper el sketch)', () => {
    const txt = sketchFile({ code: 'void setup() {}\nvoid loop() {}\n', board: uno });
    const antes = txt.slice(0, txt.indexOf('void setup'));
    for (const linea of antes.split('\n')) {
      assert.ok(linea === '' || linea.startsWith('//'), 'línea que no es comentario: ' + JSON.stringify(linea));
    }
  });

  await test('el código llega tal cual, sin una línea cambiada', () => {
    const code = 'void setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n}\n';
    const txt = sketchFile({ code, board: uno });
    assert.ok(txt.endsWith(code), 'el sketch no está al final, intacto');
  });

  await test('si el sketch no acaba en salto de línea, se le pone uno', () => {
    const txt = sketchFile({ code: 'void setup() {}', board: uno });
    assert.ok(txt.endsWith('}\n'), 'debería acabar en salto de línea');
    assert.ok(!txt.endsWith('}\n\n'), 'y sólo uno');
  });

  await test('dice la placa y su chip', () => {
    const txt = sketchFile({ code: '', board: uno });
    assert.ok(/Placa: Arduino Uno/.test(txt), txt.slice(0, 200));
    assert.ok(/ATmega328P/.test(txt), 'no dice el chip');
  });

  await test('en el ESP32 y la Pico avisa de instalar el paquete de placas', () => {
    /* Es el paso que falta en el IDE de Arduino y el que hace que alguien se
       pase media hora buscando la placa en el desplegable. */
    for (const id of ['esp32', 'pico']) {
      const b = getBoard(id);
      const txt = sketchFile({ code: '', board: b });
      assert.ok(txt.includes(b.name), id + ': no dice el nombre');
      assert.ok(/paquete de placas/.test(txt), id + ': no avisa del paquete');
    }
    /* Y en el Uno no lo dice, porque ya viene. */
    assert.ok(!/paquete de placas/.test(sketchFile({ code: '', board: uno })), 'el Uno no necesita el aviso');
  });

  await test('el nombre del archivo vale para el IDE de Arduino', () => {
    assert.equal(inoName('U1', uno), 'U1.ino');
    assert.equal(inoName('mi placa', uno), 'miplaca.ino');
    assert.equal(inoName('ñandú', uno), 'and.ino');
    assert.equal(inoName('', uno), 'uno.ino', 'sin referencia, el nombre de la placa');
    assert.equal(inoName(null, null), 'sketch.ino');
  });

  await test('`boardOf` cae en el Uno si la pieza no dice placa', () => {
    assert.equal(boardOf({ board: 'esp32' }).id, 'esp32');
    assert.equal(boardOf({}).id, 'uno');
    assert.equal(boardOf(null).id, 'uno');
  });

  await test('el ejemplo que trae el programa es Arduino de verdad', () => {
    /* La prueba que importa: lo que se descarga tiene que abrirse en el IDE de
       Arduino y compilar. Sin `arduino-cli` aquí no se puede compilar, pero sí
       comprobar que el sketch usa el núcleo de Arduino y nada raro. */
    const txt = sketchFile({ code: DEFAULT_SKETCH, board: uno });
    for (const f of ['void setup()', 'void loop()', 'pinMode(', 'digitalWrite(', 'delay(']) {
      assert.ok(txt.includes(f), 'falta ' + f);
    }
    assert.ok(!/undefined/.test(txt), 'salió un «undefined» en el archivo');
    /* Llaves equilibradas: un generador que se coma una deja el sketch roto. */
    const abre = (txt.match(/\{/g) || []).length;
    const cierra = (txt.match(/\}/g) || []).length;
    assert.equal(abre, cierra, `llaves descuadradas: ${abre} { y ${cierra} }`);
  });

  await test('un sketch vacío no produce un archivo con basura', () => {
    const txt = sketchFile({});
    assert.ok(txt.length > 100, 'la cabecera debería seguir ahí');
    assert.ok(!/undefined|null|NaN/.test(txt), txt.slice(0, 300));
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
