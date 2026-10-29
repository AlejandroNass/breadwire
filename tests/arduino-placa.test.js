'use strict';

// Run: node tests/arduino-placa.test.js
//
// El modelo de placa del entorno digital (plan 06 · N-07), sin navegador.
//
// `boards.js` estaba escrito y el compilador y el motor ya lo usaban, pero
// desde la interfaz no había forma de elegir: toda pieza nacía siendo un Uno.
// Aquí se comprueba lo que sostiene el selector:
//
//   · las tres placas existen, con su tensión, su reloj y su RAM;
//   · el mismo sketch saca constantes distintas en cada una;
//   · la RAM que se enseña es la de la placa elegida, no 2048 siempre;
//   · el motor respeta las patas que cada placa tiene;
//   · y —lo que importa de verdad— **una pata que la placa tiene pero la
//     pieza dibujada no saca no se escribe**: en un ESP32, `digitalWrite(21)`
//     iría a la pata 22 de la pieza, que es GND, y el montaje se volvería
//     loco sin decir por qué.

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

async function run() {
  const { compile } = await at('js/digital/arduino/compiler.js');
  const { createMcu } = await at('js/digital/arduino/runtime.js');
  const { BOARDS, BOARD_IDS, getBoard, boardRuntime } = await at('js/digital/arduino/boards.js');
  const { MCU_IO_PINS, UNO_PIN_COUNT } = await at('js/digital/board.js');

  /* Micro que apunta por dónde escribe y qué avisa. */
  function micro(src, board, ms = 30) {
    const c = compile(src, { board });
    assert.ok(c.ok, 'no compila: ' + JSON.stringify(c.errors));
    const writes = [];
    const avisos = [];
    const m = createMcu(c, {
      write: (pin, level) => writes.push([pin, level]),
      read: () => 0,
      warn: w => avisos.push(w.msg)
    }, { board });
    m.reset();
    m.run(ms);
    return { m, writes, avisos, compilado: c };
  }

  const BLINK = `void setup(){ pinMode(2, OUTPUT); }
void loop(){ digitalWrite(2, HIGH); delay(10); digitalWrite(2, LOW); delay(10); }`;

  /* ---------- las tres placas ---------- */
  await test('hay tres placas y cada una sabe lo suyo', () => {
    assert.deepEqual(BOARD_IDS, ['uno', 'esp32', 'pico']);
    assert.equal(BOARDS.uno.vcc, 5);
    assert.equal(BOARDS.esp32.vcc, 3.3);
    assert.equal(BOARDS.pico.vcc, 3.3);
    assert.equal(BOARDS.uno.clockMHz, 16);
    assert.equal(BOARDS.esp32.clockMHz, 240);
    assert.equal(BOARDS.pico.clockMHz, 133);
  });

  await test('cada placa declara su RAM, para no decir siempre «de 2048»', () => {
    assert.equal(BOARDS.uno.ramBytes, 2048);
    assert.equal(BOARDS.esp32.ramBytes, 327680);
    assert.equal(BOARDS.pico.ramBytes, 270336);
  });

  await test('una placa que no existe cae en el Uno, no revienta', () => {
    assert.equal(getBoard('nope').id, 'uno');
    assert.equal(getBoard(undefined).id, 'uno');
  });

  await test('el ADC es de 10 bits en el Uno y de 12 en el ESP32', () => {
    assert.equal(boardRuntime('uno').adcMax, 1023);
    assert.equal(boardRuntime('esp32').adcMax, 4095);
  });

  /* ---------- el mismo sketch, tres constantes ---------- */
  await test('el mismo blink usa LED_BUILTIN distinto en cada placa', () => {
    const src = `void setup(){ pinMode(LED_BUILTIN, OUTPUT); }
void loop(){ digitalWrite(LED_BUILTIN, HIGH); delay(5); digitalWrite(LED_BUILTIN, LOW); delay(5); }`;
    const uno = micro(src, 'uno');
    const esp = micro(src, 'esp32');
    assert.ok(uno.writes.some(([p]) => p === 13), 'el Uno debería escribir en 13');
    assert.ok(esp.writes.some(([p]) => p === 2), 'el ESP32 debería escribir en 2');
  });

  await test('el LED de la Pico es la GPIO 25, que no está en el dibujo: avisa en vez de callarse', () => {
    /* Consecuencia del corte de `MCU_IO_PINS`, y se dice: la pieza dibujada
       es la del Uno. En la Pico se cablea cualquier GPIO 0–19. */
    const src = `void setup(){ pinMode(LED_BUILTIN, OUTPUT); }
void loop(){ digitalWrite(LED_BUILTIN, HIGH); delay(5); digitalWrite(LED_BUILTIN, LOW); delay(5); }`;
    const { writes, avisos } = micro(src, 'pico');
    assert.ok(!writes.some(([p]) => p === 25), 'escribió en la 25, que no está dibujada');
    assert.ok(avisos.some(a => /patas 0–19/.test(a)), 'no avisó: ' + JSON.stringify(avisos));
  });

  await test('la placa llega al micro y al programa compilado', () => {
    const { m, compilado } = micro(BLINK, 'esp32');
    assert.equal(compilado.board, 'esp32');
    assert.equal(m.board, 'esp32');
  });

  /* ---------- lo que la pieza dibujada no saca ---------- */
  await test('la pieza dibujada saca 20 patas de propósito general', () => {
    assert.equal(MCU_IO_PINS, 20);
    assert.ok(UNO_PIN_COUNT > MCU_IO_PINS, 'las 6 de alimentación van detrás');
  });

  await test('en el ESP32, escribir en la pata 2 funciona y no avisa', () => {
    const { writes, avisos } = micro(BLINK, 'esp32');
    assert.ok(writes.some(([p, l]) => p === 2 && l === 1), 'no encendió la 2');
    assert.deepEqual(avisos, [], 'avisó de algo que sí existe');
  });

  await test('en el ESP32, la pata 21 existe en la placa pero no en el dibujo: avisa y no escribe', () => {
    /* Sin el corte de `MCU_IO_PINS`, esta escritura iría a la pata 22 de la
       pieza, que es GND: se caería el montaje entero. */
    const { writes, avisos } = micro(`void setup(){ pinMode(21, OUTPUT); }
void loop(){ digitalWrite(21, HIGH); delay(5); digitalWrite(21, LOW); delay(5); }`, 'esp32');
    assert.ok(!writes.some(([p]) => p === 21), 'escribió en la 21, que no está dibujada');
    assert.ok(!writes.some(([p]) => p === 22), 'escribió en la pata 22, que es GND');
    assert.ok(avisos.some(a => /patas 0–19/.test(a)), 'no avisó: ' + JSON.stringify(avisos));
  });

  await test('en la Pico, una pata dentro del dibujo (la 15) funciona', () => {
    const { writes, avisos } = micro(BLINK.replace(/2/g, '15'), 'pico');
    assert.ok(writes.some(([p]) => p === 15));
    assert.deepEqual(avisos, []);
  });

  await test('en el Uno no cambia nada: sus 20 patas caben justas', () => {
    const { writes, avisos } = micro(`void setup(){ pinMode(19, OUTPUT); }
void loop(){ digitalWrite(19, HIGH); delay(5); digitalWrite(19, LOW); delay(5); }`, 'uno');
    assert.ok(writes.some(([p]) => p === 19), 'la 19 del Uno es A5 y tiene que funcionar');
    assert.deepEqual(avisos, []);
  });

  /* ---------- interrupciones: dos en el Uno, cualquiera en las otras ----------
     El motor tenía las interrupciones clavadas en dos ranuras (0 → D2,
     1 → D3), que es lo que tiene el ATmega328P. En el ESP32 y la Pico
     cualquier GPIO interrumpe, y su `digitalPinToInterrupt(p)` devuelve la
     pata. */
  function microIrq(src, board) {
    const c = compile(src, { board });
    assert.ok(c.ok, 'no compila: ' + JSON.stringify(c.errors));
    const writes = [];
    const avisos = [];
    let nivel = 0;
    const m = createMcu(c, {
      write: (pin, level) => writes.push([pin, level]),
      read: () => nivel,
      warn: w => avisos.push(w.msg)
    }, { board });
    m.reset();
    /* `setup()` corre en el primer `run()`: hasta que no se avanza, la
       interrupción no está registrada y un flanco no dispararía nada. */
    m.run(5);
    /* Un flanco: se cambia lo que lee la pata y se avisa al motor, que es
       lo que hace el laboratorio cuando resuelve. */
    const pulso = v => { nivel = v; m.sense(); m.run(20); };
    return { m, writes, avisos, pulso };
  }

  const ISR = pin => `volatile int n = 0;
void isr() { n++; digitalWrite(13, HIGH); }
void setup() {
  pinMode(${pin}, INPUT);
  pinMode(13, OUTPUT);
  attachInterrupt(digitalPinToInterrupt(${pin}), isr, RISING);
}
void loop() { delay(1); }`;

  await test('en el ESP32 interrumpe cualquier pata: la 5 también', () => {
    const { writes, avisos, pulso } = microIrq(ISR(5), 'esp32');
    assert.deepEqual(avisos, [], 'avisó de algo: ' + avisos.join(' | '));
    pulso(1);
    assert.ok(writes.some(([p, v]) => p === 13 && v === 1), 'la ISR no corrió: ' + JSON.stringify(writes));
  });

  await test('y en la Pico, la 15', () => {
    const { writes, avisos, pulso } = microIrq(ISR(15), 'pico');
    assert.deepEqual(avisos, []);
    pulso(1);
    assert.ok(writes.some(([p, v]) => p === 13 && v === 1), JSON.stringify(writes));
  });

  await test('en el Uno las de siempre siguen siendo D2 (0) y D3 (1)', () => {
    const dos = microIrq(ISR(2), 'uno');
    dos.pulso(1);
    assert.ok(dos.writes.some(([p, v]) => p === 13 && v === 1), 'la 0 (D2) no dispara');
    const tres = microIrq(ISR(3), 'uno');
    tres.pulso(1);
    assert.ok(tres.writes.some(([p, v]) => p === 13 && v === 1), 'la 1 (D3) no dispara');
  });

  await test('en el Uno, una pata que no es D2 ni D3 avisa y no registra nada', () => {
    const { writes, avisos, pulso } = microIrq(ISR(5), 'uno');
    assert.ok(avisos.some(w => /sólo tiene las interrupciones/.test(w)), 'no avisó: ' + avisos.join(' | '));
    pulso(1);
    assert.ok(!writes.some(([p, v]) => p === 13 && v === 1), 'disparó donde no debía');
  });

  await test('el flanco es lo que dispara: un nivel quieto no repite la ISR', () => {
    const { writes, pulso } = microIrq(ISR(5), 'esp32');
    pulso(1);
    const primera = writes.filter(([p, v]) => p === 13 && v === 1).length;
    pulso(1);
    const segunda = writes.filter(([p, v]) => p === 13 && v === 1).length;
    assert.equal(segunda, primera, 'con la pata quieta en 1 volvió a disparar');
  });

  await test('`detachInterrupt` deja de disparar', () => {
    const src = `volatile int n = 0;
void isr() { n++; digitalWrite(13, HIGH); }
void setup() {
  pinMode(5, INPUT);
  pinMode(13, OUTPUT);
  attachInterrupt(digitalPinToInterrupt(5), isr, RISING);
  detachInterrupt(digitalPinToInterrupt(5));
}
void loop() { delay(1); }`;
    const { writes, pulso } = microIrq(src, 'esp32');
    pulso(1);
    assert.ok(!writes.some(([p, v]) => p === 13 && v === 1), 'disparó después de soltarla');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
