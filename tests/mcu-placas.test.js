'use strict';

// Run: node tests/mcu-placas.test.js
//
// Las tres placas del entorno digital (plan 06 · N-07). Hasta el 29 de oct la
// pieza se llamaba «UNO» y tenía su serigrafía aunque por dentro fuera un
// ESP32: se cableaba y simulaba bien, pero no se parecía a la placa elegida.
//
// La PIEZA es la misma en las tres —26 patas: las 20 primeras de propósito
// general, que son los pines 0–19 del núcleo, y las seis últimas de
// alimentación—. Lo que cambia es el dibujo y dónde cae cada pata.
//
// Lo que se comprueba:
//   · las tres piezas existen, tienen las 26 patas numeradas 1–26 sin repetir
//     y todas caen dentro del contorno;
//   · las 20 de propósito general se rotulan con el pin del núcleo en las
//     tres, y la alimentación con su nombre (y el 25 de la Pico es VSYS);
//   · **el Uno no se ha movido ni un ápice** (es lo que ya estaba dibujado);
//   · cada placa de `boards.js` tiene pieza: añadir una placa sin dibujarla
//     rompe aquí, no en la pantalla;
//   · `unoPinXY` coloca la misma pata según la placa de la pieza, `mcuXY`
//     suma anchos y `mcuBottom` se queda con la más alta.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const B = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'digital', 'board.js')).href);
  const { UNO, ESP32, PICO, MCU_PIECES, MCU_IO_PINS, UNO_PIN_COUNT,
    mcuPiece, mcuPin, unoPin, unoPinXY, mcuXY, mcuBottom } = B;
  const { BOARDS } = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'digital', 'arduino', 'boards.js')).href);

  console.log('Las placas del entorno digital (N-07)');

  await test('las tres placas existen y no se llaman igual', () => {
    assert.deepStrictEqual(Object.keys(MCU_PIECES).sort(), ['esp32', 'pico', 'uno']);
    const titulos = Object.values(MCU_PIECES).map(p => p.title);
    assert.strictEqual(new Set(titulos).size, 3, 'dos placas se llaman igual: ' + titulos.join(' '));
    for (const pc of Object.values(MCU_PIECES)) {
      assert.ok(pc.w > 0 && pc.h > 0, pc.id + ' sin tamaño');
      assert.ok(pc.mcuLabel, pc.id + ' sin nombre de chip');
    }
  });

  await test('cada pieza tiene las 26 patas, numeradas 1–26 sin repetir', () => {
    for (const pc of Object.values(MCU_PIECES)) {
      /* El Uno dibuja además seis de adorno (AREF, SDA, SCL, RESET, IOREF y
         un hueco): no se cablean y no cuentan como pata. */
      const nums = pc.pins.filter(p => !p.deco).map(p => p.pin);
      assert.strictEqual(nums.length, UNO_PIN_COUNT, pc.id + ': no tiene 26 patas');
      assert.deepStrictEqual(nums.slice().sort((a, b) => a - b),
        Array.from({ length: UNO_PIN_COUNT }, (_, i) => i + 1), pc.id + ': faltan números de pata');
    }
  });

  await test('todas las patas caen dentro del contorno de su placa', () => {
    for (const pc of Object.values(MCU_PIECES)) {
      for (const p of pc.pins) {
        assert.ok(p.x > 0 && p.x < pc.w, pc.id + ': la pata ' + p.pin + ' se sale por el ancho');
        assert.ok(p.y > 0 && p.y < pc.h, pc.id + ': la pata ' + p.pin + ' se sale por el alto');
      }
    }
  });

  await test('las 20 de propósito general se rotulan como en su placa', () => {
    for (const pc of Object.values(MCU_PIECES)) {
      const io = pc.pins.filter(p => !p.deco && p.pin <= MCU_IO_PINS);
      assert.strictEqual(io.length, MCU_IO_PINS, pc.id + ': no saca 20 patas de propósito general');
    }
    /* El ESP32 y la Pico numeran por GPIO, que es el pin del núcleo: la pata
       N es el pin N-1. */
    for (const pc of [ESP32, PICO]) {
      for (const p of pc.pins) {
        if (p.deco || p.pin > MCU_IO_PINS) continue;
        assert.strictEqual(p.label, String(p.pin - 1),
          pc.id + ': la pata ' + p.pin + ' dice «' + p.label + '» y es el pin ' + (p.pin - 1));
      }
    }
    /* El Uno conserva sus nombres: D0–D13 arriba y A0–A5 abajo. */
    const uno = p => UNO.pins.find(x => x.pin === p).label;
    assert.deepStrictEqual(Array.from({ length: 14 }, (_, i) => uno(i + 1)),
      Array.from({ length: 14 }, (_, i) => String(i)), 'los D del Uno');
    assert.deepStrictEqual(Array.from({ length: 6 }, (_, i) => uno(i + 15)),
      ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'], 'las analógicas del Uno');
  });

  await test('la alimentación lleva su nombre, y el 25 de la Pico es VSYS', () => {
    for (const pc of Object.values(MCU_PIECES)) {
      const nombre = n => (pc.pins.find(p => p.pin === n) || {}).name;
      assert.strictEqual(nombre(22), 'GND', pc.id + ': la 22 no es GND');
      assert.strictEqual(nombre(23), 'GND', pc.id + ': la 23 no es GND');
      assert.strictEqual(nombre(26), 'GND', pc.id + ': la 26 no es GND');
      assert.strictEqual(nombre(24), '3V3', pc.id + ': la 24 no es 3V3');
    }
    assert.strictEqual(PICO.pins.find(p => p.pin === 25).name, 'VSYS', 'la Pico no llama VSYS a su entrada');
    assert.strictEqual(UNO.pins.find(p => p.pin === 25).name, 'VIN', 'el Uno no llama VIN a su entrada');
  });

  await test('el Uno no se ha movido: mismas cotas y mismas patas que antes', () => {
    assert.strictEqual(UNO.w, 405, 'ancho del Uno');
    assert.strictEqual(UNO.h, 315, 'alto del Uno');
    const pata = n => UNO.pins.find(p => p.pin === n);
    assert.deepStrictEqual([pata(1).x, pata(1).y], [390, 15], 'la pata 1 del Uno');
    assert.deepStrictEqual([pata(15).x, pata(15).y], [285, 300], 'la A0 del Uno');
    assert.strictEqual(pata(1).label, '0', 'la pata 1 se rotula 0, sin la D');
    assert.strictEqual(unoPin(1), pata(1), 'unoPin ya no devuelve la pata del Uno');
  });

  await test('el Uno conserva sus patas de adorno y las de pie no las llevan', () => {
    const deco = pc => pc.pins.filter(p => p.deco).map(p => p.name);
    assert.ok(deco(UNO).includes('AREF') && deco(UNO).includes('RESET'), 'el Uno perdió sus adornos');
    assert.strictEqual(deco(ESP32).length, 0, 'el ESP32 tiene patas de adorno');
    assert.strictEqual(deco(PICO).length, 0, 'la Pico tiene patas de adorno');
  });

  await test('cada placa de `boards.js` tiene pieza dibujada', () => {
    for (const id of Object.keys(BOARDS)) {
      assert.ok(MCU_PIECES[id], 'la placa «' + id + '» se puede elegir en el IDE y no se sabe dibujar');
      assert.strictEqual(mcuPiece(id), MCU_PIECES[id]);
    }
    assert.strictEqual(mcuPiece('inventada'), UNO, 'una placa desconocida no cae en el Uno');
  });

  await test('`mcuPin` lee la tabla de la placa que se le pide', () => {
    assert.strictEqual(mcuPin(1, 'esp32').x, 9, 'la pata 1 del ESP32');
    assert.strictEqual(mcuPin(1, 'pico').x, 9, 'la pata 1 de la Pico');
    assert.strictEqual(mcuPin(1, 'uno').x, 390, 'la pata 1 del Uno');
    assert.strictEqual(mcuPin(99, 'esp32'), null, 'una pata que no existe devuelve null');
    assert.strictEqual(mcuPin(26, 'pico').name, 'GND', 'la 26 de la Pico');
  });

  await test('`unoPinXY` coloca la misma pata donde toca según la placa', () => {
    const uno = { x: 100, y: 200, board: 'uno' };
    const esp = { x: 100, y: 200, board: 'esp32' };
    assert.deepStrictEqual(unoPinXY(uno, 1), { x: 490, y: 215 });
    assert.deepStrictEqual(unoPinXY(esp, 1), { x: 109, y: 245 });
    /* Sin placa en la pieza se dibuja el Uno, que es lo que había antes. */
    assert.deepStrictEqual(unoPinXY({ x: 0, y: 0 }, 1), { x: 390, y: 15 });
  });

  await test('`mcuXY` suma anchos: el ESP32 ocupa la mitad que el Uno', () => {
    const unos = [{ board: 'uno' }, { board: 'uno' }];
    const esps = [{ board: 'esp32' }, { board: 'esp32' }];
    const a = mcuXY(unos, 1, 1), b = mcuXY(esps, 1, 1);
    assert.strictEqual(a.x, mcuXY(unos, 0, 1).x + UNO.w + 60, 'la segunda del Uno no va detrás');
    assert.strictEqual(b.x, mcuXY(esps, 0, 1).x + ESP32.w + 60, 'la segunda del ESP32 no va detrás');
    assert.ok(b.x < a.x, 'el ESP32 no es más estrecho que el Uno');
  });

  await test('`mcuBottom` se queda con la más alta de la fila', () => {
    const y0 = mcuXY([], 0, 1).y;
    assert.strictEqual(mcuBottom([], 1), 0, 'sin placas no hay alto');
    assert.strictEqual(mcuBottom([{ board: 'esp32' }], 1), y0 + ESP32.h + 20);
    const dos = mcuBottom([{ board: 'esp32' }, { board: 'uno' }], 1);
    assert.strictEqual(dos, y0 + UNO.h + 20, 'con un ESP32 y un Uno manda el Uno');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
