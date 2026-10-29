'use strict';

// Run: node tests/lcd.test.js
//
// El LCD 16×2 por I²C (plan 06 · N-08), en el compilador, en el motor y en el
// montaje.
//
// La librería `LiquidCrystal_I2C` no se simula: `print()` escribe en la
// memoria del controlador, que vive **en la pieza** del montaje (es lo que la
// vista dibuja y lo que se guarda con el archivo). Y la memoria de un HD44780
// tiene 40 caracteres por fila aunque la ventana enseñe 16: escribir en la
// columna 20 no se ve, igual que en la placa.
//
// Lo que se comprueba:
//   · `#include <LiquidCrystal_I2C.h>` compila y no avisa de biblioteca;
//   · `print` formatea como Arduino (`print(3.14159, 2)` son dos decimales);
//   · `setCursor`, `clear`, `home`, `write` y `println` mueven el cursor como
//     el controlador;
//   · lo que cae fuera de la ventana sigue en la memoria;
//   · sin módulo cableado avisa y no inventa;
//   · un constructor o un método mal puestos se dicen con claridad;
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

  console.log('LCD 16×2 por I²C (N-08)');

  /* Un módulo de mentira con la misma forma que la pieza. */
  const modulo = () => ({
    lines: ['', ''], cx: 0, cy: 0, rows: 2, cols: 16,
    backlight: false, on: true, cursor: false, blink: false
  });

  /* Corre un sketch con un LCD cableado a `dev` (o a nada) y devuelve el
     módulo, los avisos y el valor de `n` si el sketch lo apunta. */
  function correr(cuerpo, dev = modulo()) {
    const src = `#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
int n = 0;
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
      lcd: a => (dev && a === 0x27 ? dev : null)
    }, { board: 'uno' });
    m.reset();
    m.run(30);
    return { dev, warns, m, g: name => {
      const v = (m.globals() || []).find(o => o.name === name);
      return v ? v.value : null;
    } };
  }

  await test('`#include <LiquidCrystal_I2C.h>` compila sin avisar de biblioteca', () => {
    const c = compile('#include <LiquidCrystal_I2C.h>\nvoid setup() {}\nvoid loop() {}', { board: 'uno' });
    assert.ok(c.ok, JSON.stringify(c.errors));
    const faltan = (c.warnings || []).filter(w => /biblioteca/i.test(w.msg || w));
    assert.deepStrictEqual(faltan, [], 'avisó de una biblioteca que sí está');
  });

  await test('`print` escribe en la memoria del módulo', () => {
    const r = correr('  lcd.init(); lcd.print("Hola");');
    assert.strictEqual(r.dev.lines[0], 'Hola');
  });

  await test('y formatea como Arduino: `print(3.14159, 2)` son dos decimales', () => {
    const r = correr('  lcd.setCursor(0, 1); lcd.print(3.14159, 2);');
    assert.strictEqual(r.dev.lines[1], '3.14');
  });

  await test('`setCursor` pone el cursor donde se le dice, y `println` baja', () => {
    const r = correr('  lcd.setCursor(3, 0); lcd.print("A"); lcd.println(); lcd.print("B");');
    assert.strictEqual(r.dev.lines[0], '   A');
    assert.strictEqual(r.dev.lines[1], 'B');
  });

  await test('`clear` vacía las dos filas y vuelve a empezar', () => {
    const r = correr('  lcd.print("algo"); lcd.setCursor(2, 1); lcd.clear(); lcd.print("X");');
    assert.deepStrictEqual(r.dev.lines, ['X', '']);
  });

  await test('`home` deja el cursor en la primera columna de la primera fila', () => {
    const r = correr('  lcd.setCursor(5, 1); lcd.print("Z"); lcd.home(); lcd.print("H");');
    assert.strictEqual(r.dev.lines[0], 'H');
    assert.strictEqual(r.dev.lines[1], '     Z');
  });

  await test('`write(65)` escribe la A, como la librería', () => {
    const r = correr('  lcd.write(65);');
    assert.strictEqual(r.dev.lines[0], 'A');
  });

  await test('la memoria tiene 40 columnas: la 20 no se ve, pero está', () => {
    const r = correr('  lcd.setCursor(20, 0); lcd.print("X");');
    assert.strictEqual(r.dev.lines[0].length, 21, 'no guardó el hueco');
    assert.strictEqual(r.dev.lines[0][20], 'X');
    assert.strictEqual(r.dev.lines[0].slice(0, 16).trim(), '', 'la ventana no debería verlo');
  });

  await test('`backlight` y `display` se pueden apagar y encender', () => {
    const r = correr('  lcd.backlight(); lcd.noDisplay();');
    assert.strictEqual(r.dev.backlight, true);
    assert.strictEqual(r.dev.on, false);
  });

  await test('sin módulo cableado avisa y no inventa', () => {
    const r = correr('  lcd.init(); n = lcd.print("Hola");', null);
    assert.strictEqual(r.dev, null);
    assert.strictEqual(r.g('n'), 0, 'devolvió caracteres escritos sin módulo');
    assert.ok(r.warns.some(w => /LCD/.test(w)), 'no avisó: ' + JSON.stringify(r.warns));
  });

  await test('un LCD sin dirección ni tamaño se explica', () => {
    const c = compile('#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27);\nvoid setup() {}\nvoid loop() {}', { board: 'uno' });
    assert.strictEqual(c.ok, false, 'compiló un LCD sin tamaño');
    assert.ok(/dirección y su tamaño/i.test(JSON.stringify(c.errors)), JSON.stringify(c.errors));
  });

  await test('un método que la librería no tiene se dice con su nombre', () => {
    const c = compile('#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup() { lcd.borrar(); }\nvoid loop() {}', { board: 'uno' });
    assert.strictEqual(c.ok, false, 'aceptó un método inventado');
    assert.ok(/LiquidCrystal_I2C no tiene/.test(JSON.stringify(c.errors)), JSON.stringify(c.errors));
  });

  /* ---------- el montaje ---------- */
  await test('`labToBoard` lleva el LCD con sus dos filas y su tamaño', () => {
    const lab = E.createLab();
    const lc = E.addLcd(lab);
    lc.lines = ['Hola', 'mundo'];
    lc.backlight = false;
    const board = E.labToBoard(lab, new Map());
    assert.strictEqual(board.lcds.length, 1, 'no salió el LCD');
    assert.deepStrictEqual(board.lcds[0].lines, ['Hola', 'mundo']);
    assert.strictEqual(board.lcds[0].cols, 16);
    assert.strictEqual(board.lcds[0].rows, 2);
    assert.strictEqual(board.lcds[0].backlight, false);
    for (const p of [1, 2, 3, 4]) {
      assert.ok(board.terms.get(lc.id + ':' + p), 'falta la pata ' + p);
    }
  });

  /* ---------- de punta a punta ---------- */
  await test('el sketch escribe en la pieza cableada y lo que dice se queda', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, `#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
void setup() {
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Hola");
  lcd.setCursor(0, 1);
  lcd.print(21.5, 1);
}
void loop() { }`);
    const lc = E.addLcd(lab);
    /* SDA y SCL a A4 y A5, que es donde van en el Uno. */
    E.addWire(lab, { comp: lc.id, pin: 3 }, { comp: ard.id, pin: 19 });
    E.addWire(lab, { comp: lc.id, pin: 4 }, { comp: ard.id, pin: 20 });
    const m = attachMcu(lab, ard);
    m.reset(); m.run(30);
    assert.deepStrictEqual(lc.lines, ['Hola', '21.5']);
    assert.strictEqual(lc.backlight, true);
    const board = E.labToBoard(lab, new Map());
    assert.deepStrictEqual(board.lcds[0].lines, ['Hola', '21.5'], 'la vista no vería lo que escribió el sketch');
    assert.deepStrictEqual(lab.errors, []);
  });

  await test('sin cablear, el sketch no escribe nada en la pieza', () => {
    const lab = E.createLab();
    const ard = E.addMcu(lab, `#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
void setup() { lcd.init(); lcd.print("Hola"); }
void loop() { }`);
    const lc = E.addLcd(lab);
    const m = attachMcu(lab, ard);
    m.reset(); m.run(30);
    assert.deepStrictEqual(lc.lines, ['', ''], 'escribió en un módulo que no está cableado');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
