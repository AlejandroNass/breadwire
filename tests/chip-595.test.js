'use strict';

// Run: node tests/chip-595.test.js
//
// El 74HC595 no es un registro más: tiene dos estados (registro de
// desplazamiento y latch) y tres patas de control que hacen cosas
// distintas. Si el modelo confunde el latch con el registro, el circuito
// parece funcionar y luego parpadea; si QH' sale del latch en vez del
// registro, el encadenado de dos 595 pierde un bit y nadie sabe por qué.
// Aquí se prueba pata a pata, contra el datasheet.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message ? e.message.split('\n')[0] : e));
  }
}

const QA = 15, QB = 1, QC = 2, QD = 3, QE = 4, QF = 5, QG = 6, QH = 7;
const QHp = 9, SRCLR = 10, SRCLK = 11, RCLK = 12, OE = 13, SER = 14;

async function run() {
  const { LAB_CHIPS } = await import(pathToFileURL(path.join(ROOT, 'js', 'digital', 'lab', 'catalog.js')).href);
  const def = LAB_CHIPS['74595'];

  /* Banco de pruebas: un estado y un `prev` que se puede mover para hacer
     flancos. `pulse(pata)` sube la pata, deja que el modelo vea el flanco
     y la baja otra vez. */
  const banco = () => {
    const s = def.init();
    const v = {};
    for (let p = 1; p <= 16; p++) v[p] = 0;
    v[SRCLR] = 1;      // sin borrado
    v[OE] = 0;         // salidas encendidas
    let prev = { ...v };
    const paso = () => {
      def.update(v, s, { prev, tick: 0 });
      prev = { ...v };
    };
    const pulse = pata => {
      v[pata] = 1; paso();
      v[pata] = 0; paso();
    };
    const lee = () => def.outputs(v, s);
    const byte = () => {
      const o = lee();
      return [QA, QB, QC, QD, QE, QF, QG, QH].reduce((n, p, i) => n | ((o[p] ? 1 : 0) << i), 0);
    };
    const meter = bit => { v[SER] = bit; pulse(SRCLK); };
    return { s, v, paso, pulse, lee, byte, meter };
  };

  test('la pieza está en el catálogo con sus 16 patas', () => {
    assert.ok(def, 'no está el 74595');
    assert.equal(def.pins, 16);
    assert.equal(def.vcc, 16);
    assert.equal(def.gnd, 8);
    assert.equal(def.name, '74HC595');
  });

  test('las patas se llaman como en el datasheet', () => {
    const nombres = def.pinNames;
    assert.equal(nombres[QA], 'QA');
    assert.equal(nombres[QH], 'QH');
    assert.equal(nombres[QHp], "QH'");
    assert.equal(nombres[SER], 'SER');
    assert.equal(nombres[SRCLK], 'SRCLK');
    assert.equal(nombres[RCLK], 'RCLK');
    assert.equal(nombres[SRCLR], 'SRCLR');
    assert.equal(nombres[OE], 'OE');
  });

  test('lo que entra por SER sale por QA tras el primer flanco', () => {
    const b = banco();
    b.meter(1);
    const o = b.lee();
    assert.equal(o[QA], 0, 'QA no debe cambiar: el latch no se ha copiado');
    assert.equal(b.s.sr, 1, 'el registro debería tener un 1');
  });

  test('sin RCLK, el registro se llena y las salidas no se mueven', () => {
    const b = banco();
    for (const bit of [1, 0, 1, 1, 0, 0, 1, 0]) b.meter(bit);
    /* El último bit que entra se queda abajo (QA) y el primero sube hasta
       QH: por eso el registro leído como byte es «al revés» de como se
       metió. */
    assert.equal(b.s.sr, 0b10110010, 'el registro no se llenó en orden');
    assert.equal(b.byte(), 0, 'las salidas del latch no deberían haberse movido');
  });

  test('RCLK copia el registro al latch de una vez', () => {
    const b = banco();
    for (const bit of [1, 0, 1, 1, 0, 0, 1, 0]) b.meter(bit);
    b.pulse(RCLK);
    assert.equal(b.byte(), 0b10110010, 'el latch no copió el registro');
    const o = b.lee();
    assert.equal(o[QA], 0, 'QA es el último bit que entró');
    assert.equal(o[QH], 1, 'QH es el primero que entró');
  });

  test('el latch aguanta mientras el registro sigue desplazándose', () => {
    const b = banco();
    for (let i = 0; i < 8; i++) b.meter(1);
    b.pulse(RCLK);
    const antes = b.byte();
    for (let i = 0; i < 4; i++) b.meter(0);
    assert.equal(b.byte(), antes, 'las salidas no deben moverse sin RCLK');
    assert.equal(b.s.sr, 0b11110000, 'el registro sí debería haberse movido');
  });

  test('QH’ saca el registro, no el latch (es lo que permite encadenar)', () => {
    const b = banco();
    /* Un solo 1, ocho flancos: llega al final del registro. */
    b.meter(1);
    for (let i = 0; i < 7; i++) b.meter(0);
    assert.equal(b.lee()[QHp], 1, 'QH\' debería sacar el bit que llegó al final');
    b.pulse(RCLK);
    /* Y sigue ahí aunque el latch ya lo tenga: no se apaga al copiar. */
    assert.equal(b.lee()[QHp], 1);
    b.meter(0);
    assert.equal(b.lee()[QHp], 0, 'tras otro flanco el 1 sale del registro');
  });

  test('SRCLR borra el registro y no el latch', () => {
    const b = banco();
    for (let i = 0; i < 8; i++) b.meter(1);
    b.pulse(RCLK);
    assert.equal(b.byte(), 255, 'el latch debería estar a 1');
    b.v[SRCLR] = 0;
    b.paso();
    assert.equal(b.s.sr, 0, 'SRCLR debe vaciar el registro');
    assert.equal(b.byte(), 255, 'SRCLR no toca el latch');
    b.v[SRCLR] = 1;
    b.paso();
  });

  test('SRCLR es asíncrono: no hace falta reloj', () => {
    const b = banco();
    b.meter(1);
    b.v[SRCLR] = 0;
    b.paso();                       // sólo cambia la pata, sin flanco de SRCLK
    assert.equal(b.s.sr, 0);
  });

  test('OE a 1 apaga las ocho salidas y deja QH’', () => {
    const b = banco();
    for (let i = 0; i < 8; i++) b.meter(1);
    b.pulse(RCLK);
    b.v[OE] = 1;
    const o = b.lee();
    for (const p of [QA, QB, QC, QD, QE, QF, QG, QH]) {
      assert.equal(o[p], 0, 'la pata ' + p + ' debería estar apagada');
    }
    assert.equal(o[QHp], 1, 'QH\' no depende de OE');
  });

  test('encadenar dos 595 pasa el bit del primero al segundo', () => {
    const a = banco();
    const c = banco();
    const reloj = bit => {
      /* Los dos chips comparten el reloj: el segundo muestra la salida del
         primero **tal como estaba antes del flanco**, que es lo que ve un
         chip de verdad con su tiempo de establecimiento. Leerla después
         adelantaría un bit todo el tren. */
      const salida = a.lee()[QHp] ? 1 : 0;
      a.v[SER] = bit; a.pulse(SRCLK);
      c.v[SER] = salida; c.pulse(SRCLK);
    };
    /* Ocho unos llenan el primero; el segundo todavía no ha visto nada. */
    for (let i = 0; i < 8; i++) reloj(1);
    a.pulse(RCLK); c.pulse(RCLK);
    assert.equal(a.byte(), 255, 'el primero debería tener los ocho 1');
    assert.equal(c.byte(), 0, 'el segundo todavía no debería tener nada');
    /* Ocho ceros empujan los unos del primero al segundo. */
    for (let i = 0; i < 8; i++) reloj(0);
    a.pulse(RCLK); c.pulse(RCLK);
    assert.equal(a.byte(), 0, 'el primero debería haberse vaciado');
    assert.equal(c.byte(), 255, 'el segundo debería haber recibido los ocho 1');
  });

  test('todas las salidas se declaran siempre (el símbolo las necesita)', () => {
    /* `outPinsOf` prueba el modelo con varios patrones: si alguna salida
       desaparece según el estado, el símbolo dibuja una pata de menos. */
    const b = banco();
    const o = b.lee();
    for (const p of [QA, QB, QC, QD, QE, QF, QG, QH, QHp]) {
      assert.ok(p in o, 'falta la salida ' + p);
    }
  });

  test('el catálogo sigue cuadrando: el 595 está en su grupo', async () => {
    const { CHIP_GROUPS } = await import(pathToFileURL(path.join(ROOT, 'js', 'digital', 'lab', 'catalog.js')).href);
    const grupo = CHIP_GROUPS.find(g => g.chips.includes('74595'));
    assert.ok(grupo, 'el 595 no está en ningún grupo de la paleta');
    assert.equal(grupo.name, 'Registros y contadores');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
