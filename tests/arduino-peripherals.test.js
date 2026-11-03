'use strict';

// Run: node tests/arduino-peripherals.test.js
//
// V7.08 (sigue) · los periféricos del micro: servo, DHT, LCD y tira WS2812.
//
// Son las cuatro librerías de Arduino que el motor reduce a lo que se ve en
// el montaje. Lo que se comprueba aquí son sus reglas, que no son las de un
// sketch cualquiera:
//
//   · el servo guarda **el ángulo y el pulso**, con los márgenes del SG90
//     (544 µs a 0°, 2400 µs a 180°), y recorta lo que se salga;
//   · el DHT **sin sensor cableado devuelve 0 y avisa**, en vez del NaN de
//     la librería de verdad —un NaN se propaga por toda la cuenta sin decir
//     de dónde salió—;
//   · el LCD escribe en una memoria de **40 caracteres por fila** aunque la
//     ventana enseñe 16: la columna 20 no se ve, igual que en la placa;
//   · la tira WS2812 escribe en el **búfer** y no se enciende hasta `show()`.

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

  const micro = (io = {}) => {
    const prog = compile('void setup() {}\nvoid loop() {}', { board: 'uno' });
    return createMcu(prog, io);
  };

  console.log('Arduino · periféricos (V7.08)');

  /* ------------------------------------------------------------ servo */
  await test('un servo nuevo está a 90° y a 1500 µs', () => {
    const m = micro({});
    const s = m.rt.servoNew();
    assert.equal(s.deg, 90);
    assert.equal(s.us, 1500);
    assert.equal(m.rt.servoRead(s), 90);
  });

  await test('los extremos del SG90: 0° son 544 µs y 180° son 2400 µs', () => {
    const m = micro({});
    const s = m.rt.servoNew();
    m.rt.servoWrite(s, 0);
    assert.equal(s.deg, 0);
    assert.equal(s.us, 544, 'el mínimo del SG90 no es 544 µs');
    m.rt.servoWrite(s, 180);
    assert.equal(s.deg, 180);
    assert.equal(s.us, 2400, 'el máximo del SG90 no es 2400 µs');
  });

  await test('el servo recorta fuera de 0..180 y redondea los grados', () => {
    const m = micro({});
    const s = m.rt.servoNew();
    m.rt.servoWrite(s, -40);
    assert.equal(s.deg, 0, 'no recortó por abajo');
    m.rt.servoWrite(s, 300);
    assert.equal(s.deg, 180, 'no recortó por arriba');
    m.rt.servoWrite(s, 45.6);
    assert.equal(s.deg, 46, 'no redondeó los grados');
  });

  await test('escribir microsegundos mueve el ángulo, y también se recorta', () => {
    const m = micro({});
    const s = m.rt.servoNew();
    m.rt.servoWriteMicroseconds(s, 544);
    assert.equal(s.us, 544);
    assert.equal(s.deg, 0);
    m.rt.servoWriteMicroseconds(s, 2400);
    assert.equal(s.deg, 180);
    m.rt.servoWriteMicroseconds(s, 99999);
    assert.equal(s.us, 2400, 'no recortó por arriba');
    m.rt.servoWriteMicroseconds(s, 1);
    assert.equal(s.us, 544, 'no recortó por abajo');
  });

  await test('attach pone la pata de salida y detach la suelta', () => {
    const escritos = [];
    const m = micro({ write: (p, l) => escritos.push([p, l]) });
    const s = m.rt.servoNew();
    m.rt.servoAttach(s, 9);
    assert.equal(s.pin, 9);
    assert.equal(m.mode[9], 1, 'la pata no pasó a salida');
    assert.deepEqual(escritos.at(-1), [9, 0], 'no dejó la pata a 0 al enganchar');
    m.rt.servoDetach(s);
    assert.equal(s.pin, null, 'no soltó la pata');
  });

  await test('un servo nulo no revienta nada', () => {
    const m = micro({});
    m.rt.servoAttach(null, 9);
    m.rt.servoWrite(null, 45);
    m.rt.servoWriteMicroseconds(null, 1000);
    m.rt.servoDetach(null);
    assert.equal(m.rt.servoRead(null), 0);
  });

  /* ------------------------------------------------------------ DHT */
  await test('sin sensor cableado, el DHT devuelve 0 en vez de NaN', () => {
    const m = micro({});
    const h = m.rt.dhtNew(4);
    assert.equal(m.rt.dhtReadTemperature(h), 0, 'devolvió algo que no es 0');
    assert.equal(m.rt.dhtReadHumidity(h), 0, 'devolvió algo que no es 0');
  });

  await test('con un sensor en su pata, el DHT da su temperatura y su humedad', () => {
    const m = micro({ dht: () => ({ t: 23, h: 40 }) });
    const h = m.rt.dhtNew(4);
    m.rt.dhtBegin(h);
    assert.equal(m.rt.dhtReadTemperature(h), 23);
    assert.equal(m.rt.dhtReadHumidity(h), 40);
  });

  /* ------------------------------------------------------------ LCD */
  const lcdDoble = () => {
    const dev = { lines: ['', ''], cx: 0, cy: 0 };
    return { dev, io: { lcd: () => dev } };
  };

  await test('un LCD nuevo es de 16×2 en la dirección de siempre', () => {
    const m = micro({});
    const h = m.rt.lcdNew();
    assert.equal(h.cols, 16);
    assert.equal(h.rows, 2);
    assert.equal(h.addr, 0x27, 'la dirección por defecto no es 0x27');
  });

  await test('init deja la pantalla encendida y sin cursor', () => {
    const { dev, io } = lcdDoble();
    const m = micro(io);
    const h = m.rt.lcdNew();
    m.rt.lcdInit(h);
    assert.equal(dev.on, true, 'no encendió la pantalla');
    assert.equal(dev.cursor, false);
    assert.equal(dev.blink, false);
    assert.equal(dev.cx, 0);
    assert.equal(dev.cy, 0);
  });

  await test('lo que se imprime llega a la memoria del LCD', () => {
    const { dev, io } = lcdDoble();
    const m = micro(io);
    const h = m.rt.lcdNew();
    m.rt.lcdInit(h);
    m.rt.lcdPrint(h, 'Hola', 'str', undefined, false);
    assert.match(dev.lines.join('|'), /Hola/, 'el texto no llegó a la memoria');
  });

  await test('setCursor aparca el cursor fuera de la ventana, como la placa', () => {
    const { dev, io } = lcdDoble();
    const m = micro(io);
    const h = m.rt.lcdNew();
    m.rt.lcdInit(h);
    m.rt.lcdSetCursor(h, 20, 1);
    assert.equal(dev.cx, 20, 'no dejó el cursor en la columna 20');
    assert.equal(dev.cy, 1);
    /* Y no se sale de la memoria ni de las filas que tiene. */
    m.rt.lcdSetCursor(h, 999, 99);
    assert.ok(dev.cx < 40, 'el cursor se salió de la memoria de 40');
    assert.ok(dev.cy <= 1, 'el cursor se salió de las filas');
  });

  await test('clear y home devuelven el cursor y vacían la pantalla', () => {
    const { dev, io } = lcdDoble();
    const m = micro(io);
    const h = m.rt.lcdNew();
    m.rt.lcdInit(h);
    m.rt.lcdPrint(h, 'Algo', 'str', undefined, false);
    m.rt.lcdClear(h);
    assert.equal(dev.cx, 0);
    assert.equal(dev.cy, 0);
    assert.ok(!dev.lines.join('').includes('Algo'), 'clear no vació la pantalla');
    m.rt.lcdSetCursor(h, 5, 1);
    m.rt.lcdHome(h);
    assert.equal(dev.cx, 0, 'home no devolvió el cursor');
    assert.equal(dev.cy, 0);
  });

  await test('los mandos de pantalla y luz cambian el estado del LCD', () => {
    const { dev, io } = lcdDoble();
    const m = micro(io);
    const h = m.rt.lcdNew();
    m.rt.lcdInit(h);
    m.rt.lcdNoDisplay(h); assert.equal(dev.on, false);
    m.rt.lcdDisplay(h); assert.equal(dev.on, true);
    m.rt.lcdBacklight(h); assert.equal(dev.backlight, true);
    m.rt.lcdNoBacklight(h); assert.equal(dev.backlight, false);
    m.rt.lcdCursorOn(h); assert.equal(dev.cursor, true);
    m.rt.lcdNoCursor(h); assert.equal(dev.cursor, false);
    m.rt.lcdBlinkOn(h); assert.equal(dev.blink, true);
    m.rt.lcdNoBlink(h); assert.equal(dev.blink, false);
  });

  await test('sin LCD en esa dirección, imprimir avisa y devuelve 0', () => {
    const m = micro({ lcd: () => null });
    const h = m.rt.lcdNew();
    assert.equal(m.rt.lcdPrint(h, 'x', 'str', undefined, false), 0);
  });

  /* ------------------------------------------------------- WS2812 */
  await test('neoColor empaqueta el color como la librería', () => {
    const m = micro({});
    assert.equal(m.rt.neoColor(255, 0, 0), 0xff0000);
    assert.equal(m.rt.neoColor(0, 255, 0), 0x00ff00);
    assert.equal(m.rt.neoColor(0, 0, 255), 0x0000ff);
    /* Y recorta cada canal a un byte. */
    assert.equal(m.rt.neoColor(256, 0, 0), 0, '256 debería quedar en 0');
  });

  await test('la tira escribe en el búfer y no se enciende hasta show', () => {
    const m = micro({});
    const h = m.rt.neoNew(8, 6);
    assert.equal(m.rt.neoNumPixels(h), 8);
    assert.equal(h.buf[0], 0, 'la tira nace encendida');
    m.rt.neoSetPixelColor(h, 0, 255, 0, 0);
    assert.equal(h.buf[0], 0xff0000, 'no escribió en el búfer');
    m.rt.neoClear(h);
    assert.equal(h.buf[0], 0, 'clear no apagó el búfer');
  });

  await test('un píxel fuera de la tira avisa y no escribe', () => {
    const m = micro({});
    const h = m.rt.neoNew(4, 6);
    m.rt.neoSetPixelColor(h, 99, 255, 255, 255);
    assert.equal(h.buf[99], undefined, 'escribió fuera del búfer');
  });

  await test('el brillo se recorta a 0..255 y se puede leer', () => {
    const m = micro({});
    const h = m.rt.neoNew(4, 6);
    m.rt.neoBrightness(h, 300);
    assert.equal(m.rt.neoGetBrightness(h), 255);
    m.rt.neoBrightness(h, -5);
    assert.equal(m.rt.neoGetBrightness(h), 0);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
