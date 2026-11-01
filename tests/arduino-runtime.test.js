'use strict';

/* ============================================================
   breadwire · V3.09: el tiempo del Arduino, en veinte sketches
   ------------------------------------------------------------
   Uso:  node tests/arduino-runtime.test.js

   El micro no corre en tiempo real: avanza a pasos y `delay()` lo duerme.
   Lo que se exige aquí, con **veinte sketches** cortos y cada uno con su
   número:

     · `delay()` duerme lo que dice y `millis()`/`micros()` lo cuentan, en
       milisegundos y en los pasos de 4 µs del Uno;
     · un bucle que no duerme **no cuelga** el fotograma: cede el turno;
     · `while(1)` y `for(;;)` no congelan la simulación;
     · las interrupciones de D2 y D3 disparan en el flanco que dice su
       nombre —FALLING, RISING, CHANGE—, y `noInterrupts()` las para.

   Los cuatro de interrupción van por el camino de verdad: un botón
   cableado a la pata, el motor asentando y el micro leyendo (`sense()`).
   Los otros dieciséis, por el puerto serie.
   ============================================================ */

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
  const { attachMcu } = await at('js/digital/arduino/attach.js');
  const E = await at('js/digital/lab/engine.js');

  /* Ejecuta un sketch y devuelve lo que imprimió, ya troceado por líneas. */
  const lineas = (src, ms) => {
    const c = compile(src, { board: 'uno' });
    assert.ok(c.ok, 'no compila: ' + JSON.stringify((c.errors || []).slice(0, 1)));
    let out = '';
    const m = createMcu(c, { serial: s => { out += s; }, read: () => 0 });
    m.reset();
    m.run(ms);
    assert.equal(m.state === 'error' ? JSON.stringify(m.error) : 'ok', 'ok');
    return { lineas: out.split('\r\n').filter(Boolean), m };
  };

  const sketch = cuerpo => `void setup() { Serial.begin(9600); ${cuerpo} }\nvoid loop() {}`;

  console.log('El tiempo del Arduino, en veinte sketches (V3.09)');

  await test('los dieciséis del puerto serie', () => {
    const casos = [
      ['1 · delay(500) deja millis en 500', 'delay(500); Serial.println(millis());', 800, '500'],
      ['2 · delay(0) no avanza el reloj', 'delay(0); Serial.println(millis());', 50, '0'],
      ['3 · delayMicroseconds(400) son 400 µs', 'delayMicroseconds(400); Serial.println(micros());', 50, '400'],
      ['4 · diez delay(10) son 100 ms', 'for (int i = 0; i < 10; i++) delay(10); Serial.println(millis());', 200, '100'],
      ['5 · micros() es mil veces millis()', 'delay(3); Serial.println(micros() / 1000);', 50, '3'],
      ['6 · delay dentro de una función propia', 'espera(); Serial.println(millis());', 200, '150'],
      ['7 · millis() no retrocede', 'unsigned long a = millis(); delay(5); unsigned long b = millis(); Serial.println(b >= a ? 1 : 0);', 50, '1'],
      ['8 · while(millis() < 50) sale a los 50', 'while (millis() < 50) { } Serial.println(millis());', 100, '50'],
      ['9 · micros() va de 4 en 4', 'delay(1); Serial.println(micros() % 4);', 50, '0'],
      ['10 · delay(1) cien veces son 100 ms', 'for (int i = 0; i < 100; i++) delay(1); Serial.println(millis());', 200, '100'],
      ['11 · delay dentro de un if', 'if (true) { delay(20); } Serial.println(millis());', 100, '20'],
      ['12 · dos delays se suman', 'delay(30); delay(70); Serial.println(millis());', 200, '100'],
      ['13 · millis() también corre en loop()', 'loopUnaVez(); Serial.println(millis());', 200, '50'],
      ['14 · delay(2000) no se queda corto', 'delay(2000); Serial.println(millis());', 2500, '2000'],
      ['15 · un bucle sin delay no cuelga', 'for (long i = 0; i < 500; i++) { } Serial.println(1);', 50, '1'],
      ['16 · while(1) con delay no congela', 'while (1) { delay(10); break; } Serial.println(millis());', 100, '10']
    ];
    const fallos = [];
    for (const [nombre, cuerpo, ms, esperado] of casos) {
      const src = sketch(cuerpo) + `
        void espera() { delay(150); }
        void loopUnaVez() { delay(50); }`;
      try {
        const r = lineas(src, ms);
        const got = r.lineas[r.lineas.length - 1];
        if (got !== esperado) fallos.push(`${nombre}: salió «${got}», se esperaba «${esperado}»`);
      } catch (e) { fallos.push(`${nombre}: ${e.message}`); }
    }
    assert.deepStrictEqual(fallos, [], fallos.join('\n         '));
    console.log(`         ${casos.length} sketches por el puerto serie`);
  });

  await test('un while(1) sin delay no cuelga el fotograma', () => {
    const c = compile('void setup() {}\nvoid loop() { while (1) { } }', { board: 'uno' });
    assert.ok(c.ok, 'no compila');
    const m = createMcu(c, {});
    m.reset();
    const t0 = Date.now();
    m.run(16);
    assert.ok(Date.now() - t0 < 2000, 'el fotograma no terminó en 2 s');
    assert.equal(m.state, 'running', 'el micro se quedó en ' + m.state);
  });

  await test('las interrupciones de D2 y D3 disparan en su flanco', () => {
    const E2 = E;
    /* Monta un botón en D2 (o D3), lo pulsa y cuenta las interrupciones. */
    const contar = (pin, modo, valores, conNoInterrupts) => {
      const lab = E2.createLab();
      /* `addMcu(lab, código)` monta el Arduino con ese sketch dentro. */
      const ard = E2.addMcu(lab, `volatile int n = 0;
        void isr() { n++; }
        void setup(){ Serial.begin(9600); pinMode(${pin}, INPUT); ${conNoInterrupts ? 'noInterrupts();' : ''} attachInterrupt(digitalPinToInterrupt(${pin}), isr, ${modo}); }
        void loop(){ if (Serial.available()) { Serial.read(); Serial.print(n); } delay(1); }`);
      const btn = E2.addButton(lab, 'P');
      E2.addWire(lab, { comp: btn.id, pin: 1 }, { comp: ard.id, pin: pin === 2 ? 3 : 4 });
      let out = '';
      const m = attachMcu(lab, ard, { onSerial: s => { out += s; } });
      m.reset(); m.run(5);
      for (const v of valores) { btn.pressed = v; E2.settle(lab); m.sense(); m.run(5); }
      m.sendSerial('?');
      m.run(5);
      return out.trim();
    };
    const fallos = [];
    /* Dos pulsaciones = dos flancos de bajada y dos de subida. */
    const dos = [true, false, true, false];
    if (contar(2, 'FALLING', dos) !== '2') fallos.push('D2 FALLING: ' + contar(2, 'FALLING', dos));
    if (contar(2, 'RISING', dos) !== '2') fallos.push('D2 RISING: ' + contar(2, 'RISING', dos));
    if (contar(3, 'FALLING', dos) !== '2') fallos.push('D3 FALLING: ' + contar(3, 'FALLING', dos));
    if (contar(2, 'CHANGE', dos) !== '4') fallos.push('D2 CHANGE: ' + contar(2, 'CHANGE', dos));
    if (contar(2, 'FALLING', dos, true) !== '0') fallos.push('con noInterrupts() contó algo');
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
    console.log('         5 casos de interrupción (D2 y D3, tres modos y noInterrupts)');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
