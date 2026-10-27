'use strict';

// Run: node tests/eeprom.test.js
//
// Comprueba la EEPROM (RAM no volátil con Chip Enable) del catálogo
// digital, sin navegador: escritura en el flanco con WE+CE, lectura
// combinacional, dirección desalineada con lineSize, y que la memoria
// SOBREVIVE a resetLibState (no volátil). Era un hueco del catálogo:
// la EEPROM que se programa con un grabador de fuera.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', name)).href;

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
    console.log('        ' + (e && e.message));
  }
}

async function run() {
  const L = await import(mod('lib.js'));
  // IN pins de la EEPROM: A(addrBits), D(dataBits), WE, CE, CLK.
  const mk = o => Object.assign(
    { lib: 'eeprom', addrBits: 4, dataBits: 8, lineSize: 1, transparente: true, state: null }, o);

  test('la EEPROM existe en el catálogo y es secuencial', () => {
    assert.ok(L.LIB_DEFS.eeprom, 'falta la definición eeprom');
    assert.ok(L.SEQUENTIAL.has('eeprom'), 'la EEPROM debe ser secuencial');
  });

  test('escribe y lee en la misma dirección', () => {
    const c = mk();
    // A=2, D=0xAB, WE=1, CE=1, CLK=1  → escribe
    L.nextLib(c, [2, 0xAB, 1, 1, 1]);
    // A=2, D=0,  WE=0, CE=0, CLK=0  → lee
    const out = L.evalLib(c, [2, 0, 0, 0, 0]);
    assert.equal(out[0], 0xAB);
  });

  test('CE inactivo no escribe', () => {
    const c = mk();
    L.nextLib(c, [3, 0x55, 1, 0, 1]); // WE=1 pero CE=0
    const out = L.evalLib(c, [3, 0, 0, 0, 0]);
    assert.equal(out[0], 0);
  });

  test('dirección desalineada con lineSize=2 no lee ni escribe', () => {
    const c = mk({ lineSize: 2 });
    L.nextLib(c, [1, 0x77, 1, 1, 1]); // dir 1 no es múltiplo de 2
    assert.equal(L.evalLib(c, [1, 0, 0, 0, 0])[0], 0);
    L.nextLib(c, [2, 0x77, 1, 1, 1]); // dir 2 sí es múltiplo
    assert.equal(L.evalLib(c, [2, 0, 0, 0, 0])[0], 0x77);
  });

  test('NO volátil: la memoria sobrevive a resetLibState', () => {
    const c = mk();
    L.nextLib(c, [5, 0x3C, 1, 1, 1]);
    assert.equal(L.evalLib(c, [5, 0, 0, 0, 0])[0], 0x3C);
    L.resetLibState(c); // el botón «Reiniciar»
    assert.equal(c.state.mem[5], 0x3C, 'la EEPROM se borró al reiniciar');
    assert.equal(L.evalLib(c, [5, 0, 0, 0, 0])[0], 0x3C);
  });

  test('una RAM SÍ se borra al reiniciar (contraste)', () => {
    const c = { lib: 'ram', addrBits: 4, dataBits: 8, lineSize: 1, transparente: true, state: null };
    L.nextLib(c, [1, 0x99, 1, 1]);
    L.resetLibState(c);
    assert.notEqual(c.state.mem[1], 0x99, 'la RAM no debería conservar memoria');
  });

  console.log(`\nEEPROM: ${passed} ok · ${failed} fallos`);
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
