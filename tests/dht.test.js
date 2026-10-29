'use strict';

// Run: node tests/dht.test.js
//
// El DHT11 (plan 06 · N-08), en el compilador, en el motor y en el montaje.
//
// La librería `DHT` no se simula: `readTemperature()` y `readHumidity()`
// preguntan a la pieza del montaje qué está midiendo, igual que el HC-SR04
// contesta con su eco y el potenciómetro con su cursor. Sin sensor cableado,
// la librería de verdad devuelve NaN; aquí se avisa y se devuelve 0, porque
// un NaN se propaga por toda la cuenta sin decir de dónde salió.
//
// Lo que se comprueba:
//   · `#include <DHT.h>` compila y no avisa de biblioteca que falta;
//   · `DHT dht(2, DHT11)` guarda su pata, y las dos lecturas la preguntan;
//   · con sensor devuelve lo que mide; sin él, 0 y un aviso;
//   · un DHT sin constructor o con un método inventado se dice con claridad;
//   · de punta a punta: cablear los datos y mover los deslizadores cambia lo
//     que lee el sketch.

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

  console.log('DHT11 (N-08)');

  const SKETCH = `#include <DHT.h>
DHT dht(2, DHT11);
float t = 0;
long h = 0;
void setup() { dht.begin(); }
void loop() { t = dht.readTemperature(); h = dht.readHumidity(); delay(10); }`;

  /* El mismo sketch con los datos en otra pata. */
  const sketchEn = pin => SKETCH.replace('DHT dht(2, DHT11);', `DHT dht(${pin}, DHT11);`);

  /* Corre el sketch y devuelve las dos lecturas y lo que se preguntó. */
  function leer(sensor, board = 'uno') {
    const c = compile(SKETCH, { board });
    assert.ok(c.ok, 'no compila: ' + JSON.stringify(c.errors));
    const pedidas = [], warns = [];
    const m = createMcu(c, {
      write: () => {}, read: () => 0,
      warn: x => warns.push(x && x.msg ? x.msg : String(x)),
      dht: p => { pedidas.push(p); return sensor; }
    }, { board });
    m.reset();
    m.run(30);
    const g = m.globals() || [];
    const val = n => { const x = g.find(o => o.name === n); return x ? x.value : null; };
    return { t: val('t'), h: val('h'), pedidas, warns, m };
  }

  await test('`#include <DHT.h>` compila sin avisar de biblioteca que falta', () => {
    const c = compile(SKETCH, { board: 'uno' });
    assert.ok(c.ok, JSON.stringify(c.errors));
    const faltan = (c.warnings || []).filter(w => /biblioteca/i.test(w.msg || w));
    assert.deepStrictEqual(faltan, [], 'avisó de una biblioteca que sí está');
  });

  await test('con sensor devuelve la temperatura y la humedad que mide', () => {
    const r = leer({ t: 31.5, h: 62 });
    assert.strictEqual(r.t, 31.5, 'la temperatura no llegó: ' + r.t);
    assert.strictEqual(r.h, 62, 'la humedad no llegó: ' + r.h);
  });

  await test('las dos lecturas preguntan por la pata del constructor', () => {
    const r = leer({ t: 20, h: 40 });
    assert.ok(r.pedidas.length > 0, 'no preguntó nada');
    assert.deepStrictEqual([...new Set(r.pedidas)], [2], 'preguntó por otra pata: ' + r.pedidas.join(','));
  });

  await test('sin sensor devuelve 0 y lo dice, en vez de inventar', () => {
    const r = leer(null);
    assert.strictEqual(r.t, 0, 'devolvió una temperatura sin sensor');
    assert.strictEqual(r.h, 0, 'devolvió una humedad sin sensor');
    assert.ok(r.warns.some(w => /DHT/.test(w)), 'no avisó: ' + JSON.stringify(r.warns));
  });

  await test('la pata puede ser una constante del sketch', () => {
    const c = compile(`#include <DHT.h>
const int PIN = 7;
DHT dht(PIN, DHT22);
float t = 0;
void setup() { dht.begin(); }
void loop() { t = dht.readTemperature(); delay(10); }`, { board: 'uno' });
    assert.ok(c.ok, JSON.stringify(c.errors));
    const pedidas = [];
    const m = createMcu(c, { write: () => {}, read: () => 0, warn: () => {}, dht: p => { pedidas.push(p); return { t: 22, h: 45 }; } }, { board: 'uno' });
    m.reset(); m.run(20);
    assert.deepStrictEqual([...new Set(pedidas)], [7], 'la pata no salió de la constante');
  });

  await test('un DHT sin constructor se explica, no se rompe', () => {
    const c = compile(`#include <DHT.h>
DHT dht;
void setup() { dht.begin(); }
void loop() {}`, { board: 'uno' });
    assert.strictEqual(c.ok, false, 'compiló un DHT sin pata');
    assert.ok(/pata y el tipo/i.test(JSON.stringify(c.errors)), JSON.stringify(c.errors));
  });

  await test('un método que la librería no tiene se dice con su nombre', () => {
    const c = compile(`#include <DHT.h>
DHT dht(2, DHT11);
void setup() { dht.empezar(); }
void loop() {}`, { board: 'uno' });
    assert.strictEqual(c.ok, false, 'aceptó un método inventado');
    assert.ok(/DHT no tiene/.test(JSON.stringify(c.errors)), JSON.stringify(c.errors));
  });

  /* ---------- el montaje ---------- */
  await test('`labToBoard` lleva el DHT a la columna de módulos, con sus dos medidas', () => {
    const lab = E.createLab();
    const d = E.addDht(lab);
    d.temp = 28; d.hum = 65;
    const board = E.labToBoard(lab, new Map());
    assert.strictEqual(board.analogs.length, 1, 'no salió el DHT');
    assert.strictEqual(board.analogs[0].kind, 'dht');
    assert.strictEqual(board.analogs[0].temp, 28);
    assert.strictEqual(board.analogs[0].hum, 65);
  });

  await test('un DHT no contesta a `analogValue`: no es una lectura analógica', () => {
    assert.strictEqual(E.analogValue({ kind: 'dht', temp: 20, hum: 50 }), null);
  });

  /* ---------- de punta a punta ---------- */
  await test('cablear los datos y mover los deslizadores cambia lo que lee', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, sketchEn(7));
    const d = E.addDht(lab);
    d.temp = 24; d.hum = 50;
    /* Datos (pata 2) → D7 de la pieza, que es la 8. */
    E.addWire(lab, { comp: d.id, pin: 2 }, { comp: ard.id, pin: 8 });
    const m = attachMcu(lab, ard);
    const val = n => {
      const g = m.globals() || [];
      const x = g.find(o => o.name === n);
      return x ? x.value : null;
    };
    m.reset(); m.run(40);
    assert.strictEqual(val('t'), 24, 'no leyó la temperatura de la pieza');
    assert.strictEqual(val('h'), 50, 'no leyó la humedad de la pieza');
    d.temp = 33; d.hum = 80;
    m.run(40);
    assert.strictEqual(val('t'), 33, 'mover el deslizador no cambió la lectura');
    assert.strictEqual(val('h'), 80, 'la humedad se quedó clavada');
    assert.deepStrictEqual(lab.errors, []);
  });

  await test('sin cable no hay lectura: el sensor no contesta por otra pata', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, sketchEn(7));
    const d = E.addDht(lab);
    d.temp = 40;
    E.addWire(lab, { comp: d.id, pin: 2 }, { comp: ard.id, pin: 9 });   /* a D8, no a D7 */
    const m = attachMcu(lab, ard);
    m.reset(); m.run(30);
    const g = m.globals() || [];
    const t = g.find(o => o.name === 't');
    assert.strictEqual(t.value, 0, 'leyó un sensor que no está en su pata');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
