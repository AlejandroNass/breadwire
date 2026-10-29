'use strict';

// Run: node tests/ws2812.test.js
//
// La tira de LED WS2812 (plan 06 · N-08, PLAN 2.1), en el compilador, en el
// motor y en el montaje.
//
// La librería `Adafruit_NeoPixel` no se simula: `setPixelColor` y `fill`
// escriben en el **búfer** del mando, y `show()` lo vuelca en la pieza, que es
// lo que la vista dibuja. Hasta que no hay `show()`, la tira no se enciende:
// eso es lo que pasa en la placa y el error que más se comete.
//
// Lo que se comprueba:
//   · `#include <Adafruit_NeoPixel.h>` compila y no avisa de biblioteca;
//   · `Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800)` guarda su pata y su
//     número de píxeles, y las banderas no estorban;
//   · **sin `show()` no hay color** y con `show()` sí;
//   · `Color(r,g,b)` empaqueta como la librería, `(r << 16) | (g << 8) | b`;
//   · `fill` con sus tres formas, `clear`, `setBrightness` (se aplica al
//     enseñar) y `numPixels`;
//   · un píxel que no existe avisa y no rompe; sin tira cableada, avisa y no
//     inventa;
//   · de punta a punta: el sketch escribe y la pieza lo tiene.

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

  console.log('Tira WS2812 (N-08 · PLAN 2.1)');

  /* La pieza de mentira, con la forma que tiene la de verdad. */
  const pieza = (n = 8) => ({ n, pixels: Array.from({ length: n }, () => [0, 0, 0]), brightness: 255 });

  /* Corre un sketch con la tira cableada a `dev` (o a nada). */
  function correr(cuerpo, dev = pieza()) {
    const src = `#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800);
/* long, no int: en el Uno un int son 16 bits y 0x010203 no cabe (se
   queda en 515). Es el detalle que hace que un color se vea raro. */
long n = 0;
void setup() {
${cuerpo}
}
void loop() { }`;
    const c = compile(src, { board: 'uno' });
    assert.ok(c.ok, 'no compila: ' + JSON.stringify(c.errors));
    const warns = [];
    const m = createMcu(c, {
      write: () => {}, read: () => 0,
      warn: x => warns.push(x && x.msg ? x.msg : String(x)),
      neo: () => dev
    }, { board: 'uno' });
    m.reset();
    m.run(30);
    return { dev, warns, m, g: name => {
      const v = (m.globals() || []).find(o => o.name === name);
      return v ? v.value : null;
    } };
  }

  await test('`#include <Adafruit_NeoPixel.h>` compila sin avisar de biblioteca', () => {
    const c = compile('#include <Adafruit_NeoPixel.h>\nvoid setup() {}\nvoid loop() {}', { board: 'uno' });
    assert.ok(c.ok, JSON.stringify(c.errors));
    const faltan = (c.warnings || []).filter(w => /biblioteca/i.test(w.msg || w));
    assert.deepStrictEqual(faltan, [], 'avisó de una biblioteca que sí está');
  });

  await test('el constructor guarda la pata y los píxeles, y las banderas no estorban', () => {
    const r = correr('  tira.begin(); n = tira.numPixels();');
    assert.strictEqual(r.g('n'), 8, 'numPixels() no devuelve los del constructor');
  });

  await test('**sin `show()` no se enciende nada**', () => {
    const r = correr('  tira.setPixelColor(3, 255, 0, 0);');
    assert.deepStrictEqual(r.dev.pixels[3], [0, 0, 0], 'se encendió sin show()');
  });

  await test('con `show()` el píxel se enciende y los demás siguen apagados', () => {
    const r = correr('  tira.setPixelColor(3, 255, 0, 0); tira.show();');
    assert.deepStrictEqual(r.dev.pixels[3], [255, 0, 0]);
    assert.deepStrictEqual(r.dev.pixels[0], [0, 0, 0]);
    assert.strictEqual(r.dev.pixels.length, 8);
  });

  await test('`Color(r,g,b)` empaqueta como la librería: (r<<16)|(g<<8)|b', () => {
    const r = correr('  n = tira.Color(1, 2, 3); tira.setPixelColor(0, tira.Color(0, 128, 255)); tira.show();');
    assert.strictEqual(r.g('n'), (1 << 16) | (2 << 8) | 3, 'Color() no empaqueta como la librería');
    assert.deepStrictEqual(r.dev.pixels[0], [0, 128, 255], 'setPixelColor(i, color) no pintó');
  });

  await test('`fill` con sus tres formas', () => {
    const a = correr('  tira.fill(tira.Color(9, 9, 9)); tira.show();');
    assert.ok(a.dev.pixels.every(p => p[0] === 9 && p[2] === 9), 'fill(color) no llenó la tira');
    const b = correr('  tira.fill(tira.Color(9, 0, 0), 6); tira.show();');
    assert.deepStrictEqual(b.dev.pixels.slice(6).map(p => p[0]), [9, 9], 'fill(color, primero)');
    assert.strictEqual(b.dev.pixels[5][0], 0, 'fill(color, primero) pintó de más');
    const c = correr('  tira.fill(tira.Color(0, 0, 9), 2, 3); tira.show();');
    assert.deepStrictEqual(c.dev.pixels.map(p => p[2]), [0, 0, 9, 9, 9, 0, 0, 0], 'fill(color, primero, cuántos)');
  });

  await test('`clear()` apaga todo, y `setBrightness` se aplica **al enseñar**', () => {
    const r = correr('  tira.setPixelColor(1, 200, 100, 50); tira.setBrightness(128); tira.show(); n = tira.getBrightness();');
    assert.strictEqual(r.g('n'), 128, 'getBrightness() no devuelve lo puesto');
    assert.deepStrictEqual(r.dev.pixels[1], [100, 50, 25], 'el brillo no se aplicó al enseñar');
    const z = correr('  tira.fill(tira.Color(255, 255, 255)); tira.show(); tira.clear(); tira.show();');
    assert.ok(z.dev.pixels.every(p => p[0] === 0 && p[1] === 0 && p[2] === 0), 'clear() no apagó la tira');
  });

  await test('un píxel que no existe avisa y no rompe', () => {
    const r = correr('  tira.setPixelColor(99, 255, 0, 0); tira.show();');
    assert.ok(r.warns.some(w => /setPixelColor/.test(w)), 'no avisó: ' + JSON.stringify(r.warns));
    assert.deepStrictEqual(r.dev.pixels[0], [0, 0, 0]);
  });

  await test('sin tira cableada, `show()` avisa y no inventa', () => {
    const r = correr('  tira.setPixelColor(0, 255, 0, 0); tira.show();', null);
    assert.ok(r.warns.some(w => /tira de LED/.test(w)), 'no avisó: ' + JSON.stringify(r.warns));
  });

  await test('un constructor sin pata o un método inventado se dicen con claridad', () => {
    const c1 = compile('#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel tira(8);\nvoid setup() {}\nvoid loop() {}', { board: 'uno' });
    assert.strictEqual(c1.ok, false, 'compiló una tira sin pata');
    assert.ok(/sus píxeles y su pata/i.test(JSON.stringify(c1.errors)), JSON.stringify(c1.errors));
    const c2 = compile('#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel tira(8, 6);\nvoid setup() { tira.pintar(); }\nvoid loop() {}', { board: 'uno' });
    assert.strictEqual(c2.ok, false, 'aceptó un método inventado');
    assert.ok(/Adafruit_NeoPixel no tiene/.test(JSON.stringify(c2.errors)), JSON.stringify(c2.errors));
  });

  /* ---------- el montaje ---------- */
  await test('`labToBoard` lleva la tira con sus píxeles y su número', () => {
    const lab = E.createLab();
    const st = E.addStrip(lab);
    st.pixels[2] = [10, 20, 30];
    const board = E.labToBoard(lab, new Map());
    assert.strictEqual(board.strips.length, 1, 'no salió la tira');
    assert.strictEqual(board.strips[0].n, 8);
    assert.deepStrictEqual(board.strips[0].pixels[2], [10, 20, 30]);
    for (const p of [1, 2, 3]) assert.ok(board.terms.get(st.id + ':' + p), 'falta la pata ' + p);
  });

  /* ---------- de punta a punta ---------- */
  await test('cablear el DIN y hacer `show()` enciende la pieza; sin cable, no', () => {
    const SKETCH = `#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800);
void setup() { tira.begin(); tira.setPixelColor(3, 255, 0, 0); tira.show(); }
void loop() { }`;
    const lab = E.createLab();
    const ard = E.addMcu(lab, SKETCH);
    const st = E.addStrip(lab);
    E.addWire(lab, { comp: st.id, pin: 2 }, { comp: ard.id, pin: 7 });   /* DIN → D6 */
    const m = attachMcu(lab, ard);
    m.reset(); m.run(30);
    assert.deepStrictEqual(st.pixels[3], [255, 0, 0], 'la pieza no se enteró del show()');
    const board = E.labToBoard(lab, new Map());
    assert.deepStrictEqual(board.strips[0].pixels[3], [255, 0, 0], 'la vista no vería el color');
    assert.deepStrictEqual(lab.errors, []);

    /* Y sin el cable, la tira se queda apagada. */
    const lab2 = E.createLab();
    const ard2 = E.addMcu(lab2, SKETCH);
    const st2 = E.addStrip(lab2);
    attachMcu(lab2, ard2).reset().run(30);
    assert.deepStrictEqual(st2.pixels[3], [0, 0, 0], 'se encendió una tira que no está cableada');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
