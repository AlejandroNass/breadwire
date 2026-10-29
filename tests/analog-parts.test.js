'use strict';

// Run: node tests/analog-parts.test.js
//
// El potenciómetro y la LDR (plan 06 · N-08), en el motor y en el laboratorio.
//
// El motor es de 1 y 0 y no resuelve tensiones, así que el divisor no se
// simula: la pieza **contesta** con lo que leería el ADC, de 0 a 1, y
// `analogRead()` lo escala a la resolución de su placa (1023 en el Uno, 4095
// en el ESP32). Es el mismo trato que el HC-SR04 con `pulseIn()`.
//
// Lo que se comprueba:
//   · el valor de la pieza, acotado a 0–1, con su valor de fábrica al 50 %;
//   · `analogRead()` lo escala a la placa y le pregunta por la pata del AO;
//   · sin sensor sigue siendo digital: 0, o 1023 si la red está a 1;
//   · en el montaje, `labToBoard` saca las tres patas y las coloca sin pisar
//     a los servos ni a los sensores;
//   · de punta a punta: cablear el AO a A0 y mover el cursor cambia lo que
//     lee el sketch.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const at = p => import(pathToFileURL(path.join(__dirname, '..', p)).href);
  const { compile } = await at('js/digital/arduino/compiler.js');
  const { createMcu } = await at('js/digital/arduino/runtime.js');
  const { attachMcu } = await at('js/digital/arduino/attach.js');
  const E = await at('js/digital/lab/engine.js');

  console.log('Potenciómetro y LDR (N-08)');

  /* ---------- el motor ---------- */
  /* Un sketch que lee A0 y deja el número en `v`. `vuelta` es lo que
     contesta el sensor (0–1) o null si no hay ninguno. */
  function leer(vuelta, board = 'uno') {
    const c = compile(`long v = 0;
void setup() { pinMode(A0, INPUT); }
void loop() { v = analogRead(A0); delay(5); }`, { board });
    assert.ok(c.ok, 'no compila: ' + JSON.stringify(c.errors));
    const pedidas = [];
    const m = createMcu(c, {
      write: () => {},
      read: () => 0,
      warn: () => {},
      analog: p => { pedidas.push(p); return vuelta; }
    }, { board });
    m.reset();
    m.run(20);
    const g = m.globals() || [];
    const v = g.find(x => x.name === 'v');
    return { v: v ? v.value : null, pedidas, m };
  }

  await test('medio cursor en el Uno son 512 de 1023', () => {
    assert.strictEqual(leer(0.5).v, 512, 'no escaló a la resolución del Uno');
  });

  await test('el cursor a tope son 1023 y al mínimo 0', () => {
    assert.strictEqual(leer(1).v, 1023);
    assert.strictEqual(leer(0).v, 0);
  });

  await test('el ESP32 lee a 12 bits: medio cursor son 2048', () => {
    assert.strictEqual(leer(0.5, 'esp32').v, 2048, 'no usó los 4095 del ESP32');
  });

  await test('le pregunta al sensor por la pata del AO (A0 = 14 en el Uno)', () => {
    /* `loop()` da varias vueltas en 20 ms, así que pregunta varias veces;
       lo que importa es que pregunte SIEMPRE por la pata del AO. */
    const uno = leer(0.5).pedidas;
    assert.ok(uno.length > 0, 'no preguntó nada');
    assert.deepStrictEqual([...new Set(uno)], [14], 'preguntó por otra pata: ' + uno.join(','));
    assert.deepStrictEqual([...new Set(leer(0.5, 'esp32').pedidas)], [36], 'en el ESP32 A0 es la 36');
  });

  await test('sin sensor sigue siendo digital: 0 al aire, 1023 con la red a 1', () => {
    assert.strictEqual(leer(null).v, 0, 'inventó un valor sin sensor');
    /* `read` a 1 es una red que alguien lleva a VCC. */
    const c = compile(`long v = 0;
void setup() { pinMode(A0, INPUT); }
void loop() { v = analogRead(A0); delay(5); }`, { board: 'uno' });
    const m = createMcu(c, { write: () => {}, read: () => 1, warn: () => {}, analog: () => null }, { board: 'uno' });
    m.reset(); m.run(20);
    const v = (m.globals() || []).find(x => x.name === 'v');
    assert.strictEqual(v.value, 1023, 'con la red a 1 debería leer el fondo de escala');
  });

  await test('un valor fuera de rango se acota, no se sale de la escala', () => {
    assert.strictEqual(leer(1.4).v, 1023);
    assert.strictEqual(leer(-0.3).v, 0);
  });

  /* ---------- el valor de la pieza ---------- */
  await test('`analogValue` da 0–1 y nace al 50 %', () => {
    assert.strictEqual(E.analogValue({ kind: 'pot' }), 0.5);
    assert.strictEqual(E.analogValue({ kind: 'ldr' }), 0.5);
    assert.strictEqual(E.analogValue({ kind: 'pot', pos: 25 }), 0.25);
    assert.strictEqual(E.analogValue({ kind: 'ldr', lux: 80 }), 0.8);
  });

  await test('y acota lo que se le pida de más o de menos', () => {
    assert.strictEqual(E.analogValue({ kind: 'pot', pos: 150 }), 1);
    assert.strictEqual(E.analogValue({ kind: 'ldr', lux: -20 }), 0);
    assert.strictEqual(E.analogValue({ kind: 'led' }), null, 'una pieza que no es un sensor no contesta');
  });

  /* ---------- el montaje ---------- */
  await test('`labToBoard` saca las tres patas y las pone en `analogs`', () => {
    const lab = E.createLab();
    const pot = E.addPot(lab);
    const ldr = E.addLdr(lab);
    pot.pos = 40;
    ldr.lux = 70;
    const board = E.labToBoard(lab, new Map());
    assert.strictEqual(board.analogs.length, 2, 'no salieron las dos piezas');
    assert.strictEqual(board.analogs[0].pos, 40);
    assert.strictEqual(board.analogs[1].pos, 70);
    for (const p of [1, 2, 3]) {
      const t = board.terms.get(pot.id + ':' + p);
      assert.ok(t, 'falta la pata ' + p + ' del potenciómetro');
      assert.strictEqual(t.pin, p);
    }
  });

  await test('los módulos no se pisan con servos ni con el sensor', () => {
    const lab = E.createLab();
    E.addServo(lab);
    E.addSonar(lab);
    E.addPot(lab);
    E.addLdr(lab);
    const board = E.labToBoard(lab, new Map());
    const ys = [
      ...board.servos.map(s => s.y),
      ...board.sonars.map(s => s.y),
      ...board.analogs.map(a => a.y)
    ];
    assert.strictEqual(new Set(ys).size, ys.length, 'dos piezas en el mismo alto: ' + ys.join(', '));
    for (let i = 1; i < ys.length; i++) {
      assert.ok(ys[i] > ys[i - 1], 'el alto no baja: ' + ys.join(', '));
    }
  });

  /* ---------- de punta a punta ---------- */
  await test('cablear el AO a A0 y mover el cursor cambia lo que lee el sketch', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, `long v = 0;
void setup() { pinMode(A0, INPUT); }
void loop() { v = analogRead(A0); delay(5); }`);
    const pot = E.addPot(lab);
    pot.pos = 50;
    /* AO (pata 2) → A0 de la pieza, que es la 15 (el pin 14 del núcleo). */
    E.addWire(lab, { comp: pot.id, pin: 2 }, { comp: ard.id, pin: 15 });
    const m = attachMcu(lab, ard);
    const valor = () => {
      const g = m.globals() || [];
      const x = g.find(o => o.name === 'v');
      return x ? x.value : null;
    };
    m.reset(); m.run(20);
    assert.strictEqual(valor(), 512, 'no leyó el potenciómetro cableado');
    pot.pos = 100;
    m.run(20);
    assert.strictEqual(valor(), 1023, 'mover el cursor no cambió la lectura');
    pot.pos = 0;
    m.run(20);
    assert.strictEqual(valor(), 0, 'el cursor a cero debería dar 0');
    assert.deepStrictEqual(lab.errors, []);
  });

  await test('una LDR cableada a A1 también contesta, y con su luz', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, `long v = 0;
void setup() { pinMode(A1, INPUT); }
void loop() { v = analogRead(A1); delay(5); }`);
    const ldr = E.addLdr(lab);
    ldr.lux = 25;
    E.addWire(lab, { comp: ldr.id, pin: 2 }, { comp: ard.id, pin: 16 });  /* A1 = 16 */
    const m = attachMcu(lab, ard);
    m.reset(); m.run(20);
    const v = (m.globals() || []).find(x => x.name === 'v');
    assert.strictEqual(v.value, 256, 'la luz al 25 % no dio 256');
  });

  await test('sin cable no hay lectura: el sensor no contesta por otra pata', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, `long v = 0;
void setup() { pinMode(A0, INPUT); }
void loop() { v = analogRead(A0); delay(5); }`);
    const pot = E.addPot(lab);
    pot.pos = 100;
    /* El potenciómetro está, pero su AO va a otra pata: D7. */
    E.addWire(lab, { comp: pot.id, pin: 2 }, { comp: ard.id, pin: 8 });
    const m = attachMcu(lab, ard);
    m.reset(); m.run(20);
    const v = (m.globals() || []).find(x => x.name === 'v');
    assert.strictEqual(v.value, 0, 'leyó un sensor que no está en su pata');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
