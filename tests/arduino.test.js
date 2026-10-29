'use strict';

// Run: node tests/arduino.test.js
//
// El Arduino del entorno digital, sin navegador:
//
//   · el compilador da lo que da avr-gcc en un Uno (int de 16 bits,
//     byte de 8, división entera que trunca, float de 32…);
//   · los errores salen con su línea, como en el IDE;
//   · el reloj del micro: delay(), millis() y micros();
//   · el micro montado en el laboratorio mueve integrados de verdad
//     (shiftOut al 74HC595) y lee sus salidas (un 74LS08);
//   · las interrupciones disparan en el flanco que dice su nombre, no al
//     revés: FALLING en bajada y RISING en subida;
//   · y los mensajes del compilador están en los tres idiomas.

const assert = require('node:assert/strict');
const fs = require('node:fs');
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
  const { attachMcu } = await at('js/digital/arduino/attach.js');
  const { SKETCHES } = await at('js/digital/arduino/examples.js');
  const E = await at('js/digital/lab/engine.js');
  const { DICT } = await at('js/i18n.js');

  /* Ejecuta un sketch sin circuito y devuelve lo que imprime. */
  const serialOf = (src, ms = 50, io = {}) => {
    const c = compile(src);
    assert.ok(c.ok, 'no compila: ' + JSON.stringify(c.errors));
    let out = '';
    const m = createMcu(c, { serial: s => { out += s; }, read: () => 0, ...io });
    m.reset();
    m.run(ms);
    assert.equal(m.state === 'error' ? JSON.stringify(m.error) : 'ok', 'ok');
    return { out, m };
  };
  const printsOf = body => serialOf(`void setup(){ Serial.begin(9600); ${body} }\nvoid loop(){}`).out.split('\r\n').slice(0, -1);

  /* ---------- aritmética del ATmega328P ---------- */
  await test('int es de 16 bits: 32767 + 1 = −32768 y 300 * 200 = −5536', () => {
    assert.deepEqual(printsOf('int a = 32767; a++; Serial.println(a); int b = 300 * 200; Serial.println(b);'), ['-32768', '-5536']);
  });
  await test('byte es de 8 bits y unsigned int de 16', () => {
    assert.deepEqual(printsOf('byte b = 250; b += 10; Serial.println(b); unsigned int u = 0; u--; Serial.println(u);'), ['4', '65535']);
  });
  await test('long y unsigned long son de 32 bits', () => {
    assert.deepEqual(printsOf('long x = 40000L * 2; Serial.println(x); unsigned long y = 0; y--; Serial.println(y); long z = 2147483647; z++; Serial.println(z);'),
      ['80000', '4294967295', '-2147483648']);
  });
  await test('la división entera trunca hacia cero y % lleva el signo del dividendo', () => {
    assert.deepEqual(printsOf('Serial.println(7 / 2); Serial.println(-7 / 2); Serial.println(-7 % 3); Serial.println(7.0 / 2);'),
      ['3', '-3', '-1', '3.50']);
  });
  await test('float es de 32 bits (0.1 + 0.2 con 7 decimales es 0.3000000)', () => {
    assert.deepEqual(printsOf('float f = 0.1; float g = 0.2; Serial.println(f + g, 7);'), ['0.3000000']);
  });
  await test('int con unsigned int compara como unsigned (−1 > 0u)', () => {
    assert.deepEqual(printsOf('int a = -1; unsigned int b = 0; Serial.println(a > b);'), ['1']);
  });
  await test('Serial.print con BIN, HEX y char', () => {
    assert.deepEqual(printsOf("Serial.println(5, BIN); Serial.println(255, HEX); Serial.println('A'); Serial.println((int)'A');"),
      ['101', 'FF', 'A', '65']);
  });
  await test('map() y constrain() como en el núcleo de Arduino', () => {
    assert.deepEqual(printsOf('Serial.println(map(512, 0, 1023, 0, 255)); Serial.println(constrain(300, 0, 255)); Serial.println(map(5, 0, 10, 100, 0));'),
      ['127', '255', '50']);
  });
  await test('bitRead, bitSet, bitClear, bitWrite, lowByte, highByte', () => {
    assert.deepEqual(printsOf('int x = 0; bitSet(x, 3); bitWrite(x, 0, 1); Serial.println(x); bitClear(x, 3); Serial.println(x); Serial.println(bitRead(6, 1)); Serial.println(lowByte(0x1234), HEX); Serial.println(highByte(0x1234), HEX);'),
      ['9', '1', '1', '34', '12']);
  });
  await test('String: concatenación, length, toInt', () => {
    assert.deepEqual(printsOf('String s = "v="; s += 42; Serial.println(s); Serial.println(s.length()); String n = "123"; Serial.println(n.toInt() + 1);'),
      ['v=42', '4', '124']);
  });

  /* ---------- el lenguaje ---------- */
  await test('arrays (1D y 2D), sizeof, for, while, do, switch con caída', () => {
    const out = printsOf(`
      int a[] = {3, 1, 4, 1, 5};
      int m[2][3] = {{1,2,3},{4,5,6}};
      int s = 0;
      for (int i = 0; i < sizeof(a) / sizeof(a[0]); i++) s += a[i];
      Serial.println(s);
      Serial.println(m[1][2]);
      int k = 0; while (k < 3) k++; Serial.println(k);
      do { k--; } while (k > 0); Serial.println(k);
      switch (2) { case 1: Serial.println("uno"); case 2: Serial.print("dos"); case 3: Serial.println("tres"); break; default: Serial.println("x"); }`);
    assert.deepEqual(out, ['14', '6', '3', '0', 'dostres']);
  });
  await test('funciones, recursión y prototipo implícito (se usa antes de definirla)', () => {
    const { out } = serialOf(`
      void setup() { Serial.begin(9600); Serial.println(fact(6)); Serial.println(fib(10)); }
      long fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }
      int fib(int n) { if (n < 2) return n; return fib(n - 1) + fib(n - 2); }
      void loop() {}`);
    assert.equal(out, '720\r\n55\r\n');
  });
  await test('#define de objeto y de función, enum, static local', () => {
    const { out } = serialOf(`
      #define N 3
      #define DOBLE(x) ((x) * 2)
      enum { ROJO, VERDE = 5, AZUL };
      int cuenta() { static int veces = 0; veces++; return veces; }
      void setup() { Serial.begin(9600); Serial.println(DOBLE(N)); Serial.println(AZUL); cuenta(); cuenta(); Serial.println(cuenta()); }
      void loop() {}`);
    assert.equal(out, '6\r\n6\r\n3\r\n');
  });
  await test('un índice fuera del array para el sketch con su línea', () => {
    const c = compile('int a[3];\nvoid setup() {\n  a[3] = 1;\n}\nvoid loop() {}');
    const m = createMcu(c, {});
    m.reset(); m.run(10);
    assert.equal(m.state, 'error');
    assert.equal(m.error.line, 3);
    assert.match(m.error.msg, /fuera del array/);
  });

  /* ---------- errores de compilación ---------- */
  await test('los errores dicen línea y columna', () => {
    const casos = [
      ['void setup() {\n  int x = 3\n}\nvoid loop() {}', 3, /se esperaba «;»/],
      ['void setup() {\n  y = 1;\n}\nvoid loop() {}', 2, /«y» no está declarado/],
      ['void setup() {}\n', 1, /void loop/],
      ['void setup() {\n  const int k = 1;\n  k = 2;\n}\nvoid loop() {}', 3, /const/],
      ['void setup() {\n  int *p;\n}\nvoid loop() {}', 2, /punteros/],
      ['void setup() {\n  digitalWrite(13);\n}\nvoid loop() {}', 2, /espera 2 argumento/]
    ];
    for (const [src, line, re] of casos) {
      const r = compile(src);
      assert.equal(r.ok, false, src);
      assert.equal(r.errors[0].line, line, src + ' → ' + r.errors[0].msg);
      assert.match(r.errors[0].msg, re);
    }
  });
  await test('los nueve ejemplos compilan', () => {
    for (const s of SKETCHES) {
      const r = compile(s.code);
      assert.ok(r.ok, s.id + ': ' + JSON.stringify(r.errors));
    }
  });
  await test('cada mensaje del compilador y del micro está en inglés y en japonés', () => {
    const keys = new Set();
    for (const f of ['js/digital/arduino/compiler.js', 'js/digital/arduino/runtime.js']) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
      const re = /(?:new CompileError|new SketchError|warnOf|warn|msgOf)\((?:[^,()'"]*, )?(['"])((?:\\.|(?!\1).)*)\1/g;
      let m;
      while ((m = re.exec(src))) keys.add(m[2].replace(/\\\\/g, '\\'));
    }
    assert.ok(keys.size > 90, 'se encontraron ' + keys.size + ' mensajes');
    const faltan = [...keys].filter(k => !(k in DICT.en) || !(k in DICT.ja));
    assert.deepEqual(faltan, []);
    for (const s of SKETCHES) assert.ok(s.name in DICT.en && s.name in DICT.ja, s.name);
  });

  /* ---------- reloj del micro ---------- */
  await test('delay() avanza el reloj: millis() y micros() cuentan tiempo del micro', () => {
    const { out } = serialOf(`
      void setup() {
        Serial.begin(9600);
        delay(250); Serial.println(millis());
        delayMicroseconds(1000); Serial.println(micros());
        delay(2000); Serial.println(millis());
      }
      void loop() {}`, 3000);
    const [t1, u, t2] = out.split(String.fromCharCode(13, 10)).map(Number);
    assert.equal(t1, 250);
    assert.ok(u >= 251000 && u < 251100, 'micros = ' + u);
    assert.equal(u % 4, 0, 'micros va de 4 en 4 µs, como en el Uno');
    assert.equal(t2, 2251);
  });
  await test('un delay de más de 32,7 s no se vuelve negativo (un short lo truncaría)', () => {
    const c = compile('void setup() { delay(40000); }\nvoid loop() {}');
    const m = createMcu(c, {});
    m.reset();
    m.run(20000);
    assert.ok(m.vt < 40000 * 1000, 'a los 20 s sigue dormido');
    m.run(25000);
    assert.ok(m.vt >= 40000 * 1000, 'a los 45 s ya ha salido del delay');
  });
  await test('un bucle sin delay no cuelga: cede el turno y se dice cuánto va de lento', () => {
    const c = compile('long n = 0;\nvoid setup() {}\nvoid loop() { n++; }');
    const m = createMcu(c, {});
    m.reset();
    const t0 = Date.now();
    m.run(16);
    assert.ok(Date.now() - t0 < 2000, 'el fotograma terminó');
    assert.equal(m.state, 'running');
  });

  /* ---------- montado en el laboratorio ---------- */
  await test('shiftOut al 74HC595: los LED enseñan el byte enviado', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, `
      void setup() { pinMode(11, OUTPUT); pinMode(12, OUTPUT); pinMode(8, OUTPUT);
        digitalWrite(8, LOW); shiftOut(11, 12, MSBFIRST, 0xA5); digitalWrite(8, HIGH); }
      void loop() {}`);
    const sr = E.addChip(lab, '74595', 10);
    const Q = [15, 1, 2, 3, 4, 5, 6, 7];
    const leds = Q.map((p, i) => { const l = E.addLed(lab, 'Q' + i); E.addWire(lab, { comp: sr.id, pin: p }, { comp: l.id, pin: 1 }); return l; });
    const gnd = E.addGnd(lab), vcc = E.addVcc(lab);
    E.addWire(lab, { comp: ard.id, pin: 12 }, { comp: sr.id, pin: 14 });
    E.addWire(lab, { comp: ard.id, pin: 13 }, { comp: sr.id, pin: 11 });
    E.addWire(lab, { comp: ard.id, pin: 9 }, { comp: sr.id, pin: 12 });
    E.addWire(lab, { comp: gnd.id, pin: 1 }, { comp: sr.id, pin: 13 });
    E.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: sr.id, pin: 10 });
    const m = attachMcu(lab, ard);
    m.reset(); m.run(20);
    const v = leds.reduce((acc, l, i) => acc | ((lab.values.get(lab.netOf(l.id, 1)) ? 1 : 0) << i), 0);
    assert.equal(v, 0xA5, 'QA..QH = ' + v.toString(16));
    assert.deepEqual(lab.errors, []);
  });
  await test('el Arduino lee la salida de un 74LS08 (el ejemplo «puerta»)', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, SKETCHES.find(s => s.id === 'puerta').code);
    const u = E.addChip(lab, '7408', 10);
    E.addWire(lab, { comp: ard.id, pin: 3 }, { comp: u.id, pin: 1 });   /* D2 → 1A */
    E.addWire(lab, { comp: ard.id, pin: 4 }, { comp: u.id, pin: 2 });   /* D3 → 1B */
    E.addWire(lab, { comp: u.id, pin: 3 }, { comp: ard.id, pin: 5 });   /* 1Y → D4 */
    let out = '';
    const m = attachMcu(lab, ard, { onSerial: s => { out += s; } });
    m.reset(); m.run(50);
    assert.match(out, /1 1 \| 1/);
    assert.match(out, /La compuerta hace AND/);
  });
  await test('dos salidas peleando (D13 contra un interruptor) es un conflicto, como en el laboratorio', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, 'void setup(){ pinMode(13, OUTPUT); digitalWrite(13, HIGH); }\nvoid loop(){}');
    const u = E.addChip(lab, '7404', 10);
    E.addWire(lab, { comp: ard.id, pin: 14 }, { comp: u.id, pin: 2 });  /* D13 contra la salida 1Y */
    const m = attachMcu(lab, ard);
    m.reset(); m.run(5);
    assert.ok(lab.errors.some(e => e.kind === 'conflict'), JSON.stringify(lab.errors));
  });
  await test('INPUT_PULLUP al aire lee 1; INPUT al aire lee 0', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, `int a, b;
      void setup(){ Serial.begin(9600); pinMode(2, INPUT_PULLUP); pinMode(3, INPUT); Serial.print(digitalRead(2)); Serial.print(digitalRead(3)); }
      void loop(){}`);
    let out = '';
    const m = attachMcu(lab, ard, { onSerial: s => { out += s; } });
    m.reset(); m.run(5);
    assert.equal(out, '10');
  });
  await test('analogWrite en una pata sin PWM: < 128 es LOW y ≥ 128 es HIGH (wiring_analog.c)', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, 'void setup(){ analogWrite(7, 200); analogWrite(8, 100); analogWrite(9, 100); }\nvoid loop(){}');
    const m = attachMcu(lab, ard);
    m.reset(); m.run(5);
    assert.equal(m.out[7], 1);
    assert.equal(m.out[8], 0);
    assert.equal(m.pwm[9], 100, 'la 9 sí tiene PWM');
  });

  /* ---------- interrupciones ---------- */
  await test('RISING dispara al subir y FALLING al bajar: 2, 2 y 4 disparos', () => {
    const contar = mode => {
      const lab = E.createLab();
      const ard = E.addMcu(lab, `volatile int n = 0;
        void isr() { n++; }
        void setup(){ Serial.begin(9600); pinMode(2, INPUT); attachInterrupt(0, isr, ${mode}); }
        void loop(){ if (Serial.available()) { Serial.read(); Serial.print(n); } delay(1); }`);
      const btn = E.addButton(lab, 'P');
      E.addWire(lab, { comp: btn.id, pin: 1 }, { comp: ard.id, pin: 3 });
      let out = '';
      const m = attachMcu(lab, ard, { onSerial: s => { out += s; } });
      m.reset(); m.run(5);
      for (const v of [true, false, true, false]) { btn.pressed = v; E.settle(lab); m.sense(); m.run(5); }
      m.sendSerial('?');
      m.run(5);
      return out;
    };
    assert.equal(contar('RISING'), '2');
    assert.equal(contar('FALLING'), '2');
    assert.equal(contar('CHANGE'), '4');
  });

  /* ---------- el sketch viaja con el montaje ---------- */
  await test('el sketch se guarda en la pieza y el micro no (no viaja al archivo)', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, 'void setup(){}\nvoid loop(){}');
    attachMcu(lab, ard).reset();
    const saved = {};
    for (const k of Object.keys(ard)) if (k.charAt(0) !== '_') saved[k] = ard[k];
    const json = JSON.stringify(saved);
    assert.match(json, /void setup/);
    assert.doesNotMatch(json, /_mcu/);
    assert.equal(E.pinsOf(ard).length, 26);
  });

  /* ---------- plan 08 · C-07: bibliotecas que no están ---------- */

  await test('una biblioteca que no está se dice con su nombre, en la línea donde se usa', () => {
    const casos = [
      ['#include <Wire.h>\nvoid setup() { Wire.begin(); }\nvoid loop() {}', 'Wire.h', 'Wire', 2],
      /* `Servo.h` ya está desde el 29 oct (plan 06 · N-08): aquí va otra
         que sigue sin estar. */
      ['#include <EEPROM.h>\nEEPROM.write(0, 1);\nvoid setup() {}\nvoid loop() {}', 'EEPROM.h', 'EEPROM', 2],
      /* `LiquidCrystal_I2C.h` y `Adafruit_NeoPixel.h` entraron el 29 oct
         (plan 06 · N-08): aquí va otra que sigue sin estar, la del LCD de
         toda la vida (el de seis cables, no el del módulo I²C). */
      ['#include <LiquidCrystal.h>\nLiquidCrystal lcd(12, 11, 5, 4, 3, 2);\nvoid setup() {}\nvoid loop() {}', 'LiquidCrystal.h', 'LiquidCrystal', 2]
    ];
    for (const [src, lib, a, line] of casos) {
      const r = compile(src);
      assert.equal(r.ok, false, lib);
      const e = r.errors[0];
      assert.equal(e.key, 'la biblioteca «{lib}» aún no está en el simulador: «{a}» viene de ella', lib + ': ' + e.msg);
      assert.deepEqual(e.params, { lib, a });
      assert.equal(e.line, line);
    }
  });

  await test('un error que no viene de la biblioteca no se le achaca', () => {
    const r = compile('#include <Servo.h>\nvoid setup() { pinMode(13, OUTPUT) }\nvoid loop() {}');
    assert.equal(r.ok, false);
    assert.notEqual(r.errors[0].key, 'la biblioteca «{lib}» aún no está en el simulador: «{a}» viene de ella', r.errors[0].msg);
  });

  await test('la lista pública de compatibilidad recoge todo lo que sabe el compilador', async () => {
    const { supportedApi } = await at('js/digital/arduino/compiler.js');
    const doc = fs.readFileSync(path.join(ROOT, 'docs', 'ARDUINO-COMPAT.md'), 'utf8');
    const api = supportedApi();
    const faltan = [...api.functions, ...api.libraries].filter(n => !doc.includes('`' + n + '`'));
    assert.deepEqual(faltan, [], 'docs/ARDUINO-COMPAT.md no las nombra');
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
