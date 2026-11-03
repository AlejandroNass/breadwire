'use strict';

// Run: node tests/libro-digital.test.js
//
// V5.14 · un integrado del catálogo comprobado contra la figura de un libro.
//
// El catálogo ya se comprueba a sí mismo (`catalog-chips.test.js`): que el
// 74151 se comporte como un multiplexor. Lo que faltaba era el paso de
// fuera — que la **numeración de patas** sea la del libro y no la que a
// nosotros nos parezca —, porque un pinout cambiado no rompe ninguna
// prueba de lógica y sí rompe un montaje real.
//
// Fuente: Floyd, *Fundamentos de Sistemas Digitales* (9ª), figura 6.50(a),
// página 371 del libro (391 del PDF): diagrama de pines del 74LS151.
//
// Lo que se guarda es la figura traducida a números, nada de prosa.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', 'lab', name)).href;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

/* La figura, pata a pata. `Ȳ` y `ENABLE` son los nombres del libro; el
   catálogo los llama `W` y `G`, y las selecciones `C B A` son `S2 S1 S0`. */
const FIGURA = {
  1: 'D3', 2: 'D2', 3: 'D1', 4: 'D0', 5: 'Y', 6: 'W', 7: 'G', 8: 'GND',
  9: 'C', 10: 'B', 11: 'A', 12: 'D7', 13: 'D6', 14: 'D5', 15: 'D4', 16: 'VCC'
};

(async () => {
  const { LAB_CHIPS } = await import(mod('catalog.js'));
  const chip = LAB_CHIPS['74151'];

  console.log('Digitales · el 74LS151 contra la figura del libro (V5.14)');

  test('el 74151 existe en el catálogo y es de 16 patas con VCC en 16 y GND en 8', () => {
    assert.ok(chip, 'el catálogo no tiene el 74151');
    assert.equal(chip.pins, 16);
    assert.equal(chip.vcc, 16);
    assert.equal(chip.gnd, 8);
  });

  test('la numeración de patas es la de la figura 6.50(a)', () => {
    for (const [pata, nombre] of Object.entries(FIGURA)) {
      assert.equal(chip.pinNames[pata], nombre,
        'la pata ' + pata + ' dice «' + chip.pinNames[pata] + '» y la figura «' + nombre + '»');
    }
    assert.equal(Object.keys(chip.pinNames).length, 16, 'sobran o faltan patas con nombre');
  });

  /* El libro dice: «un nivel BAJO en la habilitación permite que los datos
     de entrada seleccionados pasen a la salida». Se prueban las ocho
     selecciones con un 1 en su dato y 0 en los demás, y luego la
     habilitación en alto. */
  test('con G a 0 pasa el dato seleccionado, y sólo ese', () => {
    const datos = [4, 3, 2, 1, 15, 14, 13, 12];       // D0…D7
    const sel = [11, 10, 9];                            // S0 S1 S2
    for (let k = 0; k < 8; k++) {
      const v = { 7: 0 };                               // G = 0
      datos.forEach((p, j) => { v[p] = j === k ? 1 : 0; });
      sel.forEach((p, bit) => { v[p] = (k >> bit) & 1; });
      const y = chip.eval(v);
      assert.equal(y[5], 1, 'con la selección ' + k + ' la salida no es 1');
      assert.equal(y[6], 0, 'el complemento de la salida no es 0');
    }
  });

  test('con G a 1 la salida se apaga aunque el dato valga 1', () => {
    for (let k = 0; k < 8; k++) {
      const v = { 7: 1 };                               // G = 1
      const datos = [4, 3, 2, 1, 15, 14, 13, 12];
      datos.forEach((p, j) => { v[p] = j === k ? 1 : 0; });
      [11, 10, 9].forEach((p, bit) => { v[p] = (k >> bit) & 1; });
      const y = chip.eval(v);
      assert.equal(y[5], 0, 'con G a 1 la salida debería ser 0 (selección ' + k + ')');
      assert.equal(y[6], 1, 'y su complemento 1');
    }
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
