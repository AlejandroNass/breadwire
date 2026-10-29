'use strict';

// Run: node tests/servo.test.js
//
// El servo SG90 del entorno digital (plan 06 · N-08). La librería `Servo` de
// Arduino no existía en el simulador: `#include <Servo.h>` daba «la biblioteca
// aún no está». Ahora un `Servo` se declara como una variable más y sus
// métodos van al motor, que guarda en qué pata está y cuánto gira.
//
// Lo que se comprueba:
//   · `#include <Servo.h>` ya no se queja, y `Servo brazo;` compila;
//   · `attach(p)` deja el mando en esa pata y `write(g)` en ese ángulo;
//   · los topes: 0° y 180° son los extremos y lo que se sale se recorta;
//   · `writeMicroseconds()` y `read()` dicen lo mismo, ida y vuelta;
//   · `detach()` lo suelta, y sin `attach()` no toca ninguna pata;
//   · un `Servo` no puede ser array ni llevar valor, y un método que no
//     existe se dice con su nombre.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const { compile } = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'digital', 'arduino', 'compiler.js')).href);
  const { createMcu } = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'digital', 'arduino', 'runtime.js')).href);

  console.log('Servo SG90 (N-08)');

  /* Compila y devuelve el micro ya avanzado lo justo para que `setup()`
     corra. Los avisos y los errores se devuelven para poder mirarlos. */
  function montar(body, board = 'uno') {
    const src = `#include <Servo.h>
Servo brazo;
void setup() { ${body.setup || ''} }
void loop() { ${body.loop || ''} }`;
    const c = compile(src, { board });
    if (!c.ok) return { c, m: null };
    const writes = [];
    const m = createMcu(c, { write: (p, v) => writes.push([p, v]), read: () => 0, warn: () => {} }, { board });
    m.reset();
    m.run(body.ms === undefined ? 5 : body.ms);
    return { c, m, writes };
  }
  const servo = r => (r.m && r.m.servos[0]) || null;

  await test('`#include <Servo.h>` ya no es una biblioteca que falta', () => {
    const r = montar({ setup: 'brazo.attach(9);' });
    assert.ok(r.c.ok, JSON.stringify(r.c.errors));
    assert.deepStrictEqual(r.c.warnings, [], 'avisó: ' + JSON.stringify(r.c.warnings));
  });

  await test('`Servo brazo;` compila y crea un mando', () => {
    const r = montar({});
    assert.ok(r.c.ok, JSON.stringify(r.c.errors));
    assert.strictEqual(r.m.servos.length, 1, 'no hay un mando');
    assert.strictEqual(servo(r).pin, null, 'nace atado a una pata');
    assert.strictEqual(servo(r).deg, 90, 'no nace en 90°, como la librería');
  });

  await test('`attach(9)` lo deja en la pata 9', () => {
    const r = montar({ setup: 'brazo.attach(9);' });
    assert.strictEqual(servo(r).pin, 9);
  });

  await test('`write(90)` lo pone a 90° y a su pulso', () => {
    const r = montar({ setup: 'brazo.attach(9); brazo.write(90);' });
    assert.strictEqual(servo(r).deg, 90);
    assert.strictEqual(servo(r).us, 1472, 'el pulso de 90° no es el que toca');
  });

  await test('los extremos son 0° y 180°, y lo que se sale se recorta', () => {
    const cero = montar({ setup: 'brazo.attach(9); brazo.write(0);' });
    assert.strictEqual(servo(cero).deg, 0);
    assert.strictEqual(servo(cero).us, 544, 'el pulso de 0°');
    const tope = montar({ setup: 'brazo.attach(9); brazo.write(180);' });
    assert.strictEqual(servo(tope).deg, 180);
    assert.strictEqual(servo(tope).us, 2400, 'el pulso de 180°');
    const fuera = montar({ setup: 'brazo.attach(9); brazo.write(999);' });
    assert.strictEqual(servo(fuera).deg, 180, 'no recortó por arriba');
    const abajo = montar({ setup: 'brazo.attach(9); brazo.write(-40);' });
    assert.strictEqual(servo(abajo).deg, 0, 'no recortó por abajo');
  });

  await test('`writeMicroseconds()` y `read()` dicen lo mismo', () => {
    const r = montar({ setup: 'brazo.attach(9); brazo.writeMicroseconds(1500);' });
    assert.strictEqual(servo(r).us, 1500);
    assert.strictEqual(servo(r).deg, 93, '1500 µs no cae en 93°');
    /* `read()` desde el sketch: se escribe el resultado en una pata. */
    const l = montar({ setup: 'brazo.attach(9); brazo.writeMicroseconds(1500); pinMode(13, OUTPUT); digitalWrite(13, brazo.read() > 90);' });
    assert.ok(l.writes.some(([p, v]) => p === 13 && v === 1), 'read() no devolvió el ángulo');
  });

  await test('`detach()` lo suelta y sin `attach()` no toca ninguna pata', () => {
    const r = montar({ setup: 'brazo.attach(9); brazo.detach();' });
    assert.strictEqual(servo(r).pin, null, 'detach no lo soltó');
    const solo = montar({ setup: 'brazo.write(45);' });
    assert.strictEqual(servo(solo).pin, null, 'sin attach se ató a algo');
    assert.strictEqual(servo(solo).deg, 45, 'sin attach no guardó el ángulo');
  });

  await test('el servo se crea una vez, también al reiniciar', () => {
    const r = montar({ setup: 'brazo.attach(9);' });
    assert.strictEqual(r.m.servos.length, 1);
    r.m.reset();
    r.m.run(5);
    assert.strictEqual(r.m.servos.length, 1, 'al reiniciar se duplicó el mando');
    assert.strictEqual(servo(r).pin, 9, 'tras reiniciar no se volvió a atar');
  });

  await test('un Servo no puede ser array ni llevar valor', () => {
    const arr = compile('Servo b[2];\nvoid setup(){}\nvoid loop(){}', { board: 'uno' });
    assert.strictEqual(arr.ok, false, 'admitió un array de servos');
    const val = compile('Servo b = 3;\nvoid setup(){}\nvoid loop(){}', { board: 'uno' });
    assert.strictEqual(val.ok, false, 'admitió un valor inicial');
  });

  await test('un método que no existe se dice con su nombre', () => {
    const c = compile('Servo b;\nvoid setup(){ b.girar(90); }\nvoid loop(){}', { board: 'uno' });
    assert.strictEqual(c.ok, false);
    assert.ok(/girar/.test(c.errors[0].msg), 'el error no nombra el método: ' + c.errors[0].msg);
  });

  await test('y en el ESP32 también va', () => {
    const r = montar({ setup: 'brazo.attach(4); brazo.write(45);' }, 'esp32');
    assert.ok(r.c.ok, JSON.stringify(r.c.errors));
    assert.strictEqual(servo(r).pin, 4);
    assert.strictEqual(servo(r).deg, 45);
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
