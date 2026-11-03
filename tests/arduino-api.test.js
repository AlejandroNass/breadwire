'use strict';

// Run: node tests/arduino-api.test.js
//
// V7.08 · la API del micro, llamada directamente.
//
// Las suites del Arduino compilan sketches y miran lo que sale por el puerto
// serie: prueban el camino que un alumno escribe. Lo que quedaba a oscuras
// es la API por debajo —`analogWrite`, `analogRead`, `tone`, `shiftOut`,
// `digitalPinToInterrupt`—, que es la que usan los sketches de verdad y la
// que tiene reglas del núcleo que no se ven en un `Serial.println`.
//
// Aquí se llama a esa API tal cual, con un montaje de mentira que apunta lo
// que le piden, y se comprueban las reglas que el ATmega tiene escritas:
//   · `analogWrite` con 0 y 255 es `digitalWrite`, y en una pata sin PWM
//     también —por debajo de 128 es LOW y desde 128 HIGH—;
//   · `digitalWrite` en una pata de ENTRADA enciende o apaga el pull-up;
//   · `analogRead` escala lo que diga el sensor a la resolución de la placa;
//   · `shiftOut` saca ocho bits con su flanco de reloj.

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

  /* Un sketch vacío: el micro existe, pero nadie corre todavía. Así la API
     se puede llamar sin que un `loop()` interfiera. */
  const micro = (io = {}) => {
    const prog = compile('void setup() {}\nvoid loop() {}', { board: 'uno' });
    return createMcu(prog, io);
  };

  const montaje = () => {
    const escritos = [];
    const modos = [];
    return {
      escritos, modos,
      write: (p, l) => escritos.push([p, l]),
      read: () => 0,
      mode: (p, m) => modos.push([p, m])
    };
  };

  console.log('Arduino · la API del micro (V7.08)');

  await test('digitalWrite saca el nivel por la pata y digitalRead lo devuelve', () => {
    const io = montaje();
    const m = micro(io);
    m.rt.pinMode(7, 1);
    m.rt.digitalWrite(7, 1);
    assert.deepEqual(io.escritos.at(-1), [7, 1]);
    m.rt.digitalWrite(7, 0);
    assert.deepEqual(io.escritos.at(-1), [7, 0]);
    assert.equal(m.rt.digitalRead(7), 0, 'una salida a 0 debe leerse 0');
  });

  await test('digitalWrite en una pata de ENTRADA enciende o apaga el pull-up', () => {
    const io = montaje();
    const m = micro(io);
    m.rt.pinMode(4, 0);
    m.rt.digitalWrite(4, 1);
    /* El ATmega escribe PORTx con DDRx a 0: eso es INPUT_PULLUP. */
    assert.deepEqual(io.modos.at(-1), [4, 2], 'no puso el pull-up');
    m.rt.digitalWrite(4, 0);
    assert.deepEqual(io.modos.at(-1), [4, 0], 'no quitó el pull-up');
  });

  await test('analogWrite con 0 y 255 es digitalWrite, como en el núcleo', () => {
    const io = montaje();
    const m = micro(io);
    m.rt.pinMode(3, 1);
    m.rt.analogWrite(3, 0);
    assert.deepEqual(io.escritos.at(-1), [3, 0], 'con 0 debe sacar LOW');
    m.rt.analogWrite(3, 255);
    assert.deepEqual(io.escritos.at(-1), [3, 1], 'con 255 debe sacar HIGH');
  });

  await test('analogWrite en una pata sin PWM: por debajo de 128 es LOW, desde 128 HIGH', () => {
    const io = montaje();
    const m = micro(io);
    m.rt.pinMode(7, 1);
    m.rt.analogWrite(7, 127);
    assert.deepEqual(io.escritos.at(-1), [7, 0], '127 en pata sin PWM debe ser LOW');
    m.rt.analogWrite(7, 128);
    assert.deepEqual(io.escritos.at(-1), [7, 1], '128 en pata sin PWM debe ser HIGH');
  });

  await test('analogRead escala lo que dice el sensor a la resolución de la placa', () => {
    const io = { ...montaje(), analog: () => 0.5 };
    const m = micro(io);
    const v = m.rt.analogRead(0);
    assert.equal(v, Math.round(0.5 * 1023), 'no escaló el valor del sensor');
    const io2 = { ...montaje(), analog: () => 2 };
    assert.equal(micro(io2).rt.analogRead(0), 1023, 'un valor por encima de 1 debe recortarse');
    const io3 = { ...montaje(), analog: () => -3 };
    assert.equal(micro(io3).rt.analogRead(0), 0, 'un valor por debajo de 0 debe recortarse');
  });

  await test('analogRead en una pata que no es analógica avisa y devuelve 0', () => {
    const m = micro(montaje());
    assert.equal(m.rt.analogRead(15), 0, 'una pata no analógica debe dar 0');
  });

  await test('tone y noTone encienden y apagan el tono, y avisan al montaje', () => {
    const tonos = [];
    const io = { ...montaje(), tone: (p, hz) => tonos.push([p, hz]) };
    const m = micro(io);
    m.rt.tone(8, 440);
    assert.deepEqual(tonos.at(-1), [8, 440], 'no avisó del tono');
    /* Una pata de salida se lee con `digitalRead` y devuelve lo que está
       poniendo: el tono deja la pata a 1. */
    assert.equal(m.rt.digitalRead(8), 1, 'el tono no dejó la pata alta');
    m.rt.noTone(8);
    m.rt.noTone(8);   // sin tono: no debe reventar
  });

  await test('shiftOut saca ocho bits con su flanco de reloj', () => {
    const io = montaje();
    const m = micro(io);
    m.rt.pinMode(2, 1);
    m.rt.pinMode(3, 1);
    /* La pata de datos se deja a 1 antes de empezar: `digitalWrite` no
       repite un nivel que ya está puesto, y el primer bit de 0b10101010 es
       0 —sin esto, ese primer 0 no saldría y se contarían siete—. */
    m.rt.digitalWrite(2, 1);
    m.rt.digitalWrite(3, 0);
    io.escritos.length = 0;
    m.rt.shiftOut(2, 3, 0, 0b10101010);
    const reloj = io.escritos.filter(e => e[0] === 3).map(e => e[1]);
    const datos = io.escritos.filter(e => e[0] === 2).map(e => e[1]);
    assert.equal(datos.length, 8, 'no sacó ocho bits');
    assert.deepEqual(datos, [0, 1, 0, 1, 0, 1, 0, 1], 'los bits salieron en otro orden');
    assert.deepEqual(reloj, [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      'el reloj no sube y baja una vez por bit');
  });

  await test('shiftOut con el orden invertido saca los bits al revés', () => {
    const io = montaje();
    const m = micro(io);
    m.rt.pinMode(2, 1); m.rt.pinMode(3, 1);
    io.escritos.length = 0;
    m.rt.shiftOut(2, 3, 1, 0b10101010);
    const datos = io.escritos.filter(e => e[0] === 2).map(e => e[1]);
    assert.deepEqual(datos, [1, 0, 1, 0, 1, 0, 1, 0], 'el orden invertido no invirtió los bits');
  });

  await test('digitalPinToInterrupt: en el Uno D2 es 0 y D3 es 1; lo demás no tiene', () => {
    const m = micro(montaje());
    assert.equal(m.rt.digitalPinToInterrupt(2), 0);
    assert.equal(m.rt.digitalPinToInterrupt(3), 1);
    assert.equal(m.rt.digitalPinToInterrupt(7), -1, 'D7 no tiene interrupción en el Uno');
  });

  await test('attachInterrupt con una interrupción que no existe avisa y no engancha nada', () => {
    const m = micro(montaje());
    m.rt.attachInterrupt(9, () => {}, 1);
    assert.equal(m.irq.has(9), false, 'enganchó una interrupción inexistente');
  });

  await test('attachInterrupt y detachInterrupt dejan el registro como estaba', () => {
    const m = micro(montaje());
    m.rt.attachInterrupt(0, () => {}, 1);
    assert.equal(m.irq.has(0), true, 'no enganchó la interrupción 0');
    m.rt.detachInterrupt(0);
    assert.equal(m.irq.has(0), false, 'no la soltó');
  });

  await test('millis y micros cuentan el tiempo del micro', () => {
    const m = micro(montaje());
    m.vt = 12345;
    assert.equal(m.rt.millis(), Math.floor(12345 / 1000));
    assert.equal(typeof m.rt.micros(), 'number');
  });

  await test('pinMode en una pata que no existe avisa y no la toca', () => {
    const io = montaje();
    const m = micro(io);
    io.modos.length = 0;
    m.rt.pinMode(99, 1);
    assert.equal(io.modos.length, 0, 'tocó una pata que no existe');
  });

  /* Un array de `bool` se guarda como 0 y 1 —el motor es numérico— y al
     imprimirlo sale `1` o `0`, como en Arduino. */
  await test('un array de bool se guarda como 0/1 y se imprime así', () => {
    const m = createMcu(compile(
      'bool f[2] = {true, false};\nvoid setup(){ Serial.begin(9600); Serial.println(f[0]); Serial.println(f[1]); }\nvoid loop(){}',
      { board: 'uno' }), {});
    m.reset();
    m.run(20);
    assert.equal(m.state !== 'error', true, 'el array de bool rompió el micro: ' + (m.error && m.error.msg));
    assert.equal(m.serialOut, '1\r\n0\r\n', 'no imprimió 1 y 0: ' + JSON.stringify(m.serialOut));
  });

  /* Un array de `String` es un ARRAY, no un texto: indexarlo da una cadena,
     no un carácter. Antes el compilador lo confundía con un `String` suelto
     y emitía `.charCodeAt()`, que sobre una cadena no existe: el micro se
     paraba con «v_n.charCodeAt is not a function». */
  await test('un array de String da cadenas, y se pueden imprimir', () => {
    const m = createMcu(compile(
      'String n[3] = {"a", "b", "c"};\nvoid setup(){ Serial.begin(9600); Serial.println(n[1]); Serial.println(n[2]); }\nvoid loop(){}',
      { board: 'uno' }), {});
    m.reset();
    m.run(20);
    assert.notEqual(m.state, 'error', 'el array de String rompió el micro: ' + (m.error && m.error.msg));
    assert.equal(m.serialOut, 'b\r\nc\r\n', 'no imprimió las cadenas: ' + JSON.stringify(m.serialOut));
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
