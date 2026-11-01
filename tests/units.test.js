'use strict';

// Run: node tests/units.test.js
//
// V5.19 · las unidades como se escriben en un esquema.
//
// La calculadora ya sabía leer `10µ` y `2.2k`. Lo que no sabía era la
// notación **RKM** —`4k7`, `2M2`, `1n5`—, que es la que se usa para rotular
// una resistencia o un condensador y en la que el multiplicador va EN MEDIO
// y los dígitos que le siguen son los decimales. Sin esto, `4k7` se leía
// como 4·k·7 y no había ninguna `k` que multiplicar.
//
// Las 300 entradas de abajo están calculadas por la cuenta del propio test
// —multiplicador × mantisa, o módulo y ángulo pasados a rectangular—, no
// copiadas de la salida del evaluador: si el analizador cambia de criterio,
// esto se pone rojo.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const CA = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'calc.js')).href);

  console.log('Calculadora · unidades (V5.19)');

  /* Los nueve multiplicadores del SI que usa la aplicación. `µ` y `u` son
     el mismo; `m` y `M` se distinguen por la caja, que es justo la trampa
     que hay que probar. */
  const PRE = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, M: 1e6, G: 1e9 };

  /* ---------- la tabla de las 300 ---------- */
  const casos = [];

  /* A · RKM: 160. El multiplicador en medio, el resto decimales. */
  for (const [suf, mult] of Object.entries(PRE)) {
    for (const entero of [1, 2, 4, 7, 9]) {
      for (const dec of ['1', '2', '5', '8']) {
        casos.push([`${entero}${suf}${dec}`, (entero + Number('0.' + dec)) * mult, 0]);
      }
    }
  }

  /* B · sufijo al final: 40. Incluye el par que se confunde, 1M y 1m. */
  for (const [suf, mult] of Object.entries(PRE)) {
    for (const mantisa of [1, 2.2, 4.7, 47, 100]) {
      casos.push([`${mantisa}${suf}`, mantisa * mult, 0]);
    }
  }

  /* C · coma decimal: 24. En español se escribe con coma y el analizador
     tiene que aceptar las dos. */
  for (const [suf, mult] of Object.entries(PRE)) {
    for (const [texto, valor] of [['4,7', 4.7], ['0,5', 0.5], ['1,25', 1.25]]) {
      casos.push([`${texto}${suf}`, valor * mult, 0]);
    }
  }

  /* C2 · seis a mano, con la coma y sin sufijo: 6. */
  casos.push(['0,5', 0.5, 0], ['1,25', 1.25, 0], ['2,75', 2.75, 0]);
  casos.push(['0,001', 0.001, 0], ['12,5', 12.5, 0], ['100,25', 100.25, 0]);

  /* D · polar con ∠: 30. m∠θ con el ángulo en grados. */
  for (const m of [1, 2, 5, 10, 120]) {
    for (const deg of [0, 30, 45, 60, 90, -30]) {
      const r = (deg * Math.PI) / 180;
      casos.push([`${m}∠${deg}`, m * Math.cos(r), m * Math.sin(r)]);
    }
  }

  /* E · rectangular: 40. `a+bj`, `a-bj` y el `j` delante. */
  for (const a of [1, 2, 3, 4, 5]) {
    for (const b of [1, 2, 3, 4]) {
      casos.push([`${a}+${b}j`, a, b]);
      casos.push([`${a}-${b}j`, a, -b]);
    }
  }
  for (const b of [1, 2, 3, 4, 5]) {
    casos.push([`j${b}`, 0, b]);
    casos.push([`${b}j`, 0, b]);
  }

  await test(`la tabla pasa de las 300 que pide la ficha (tiene ${casos.length})`, () => {
    assert.ok(casos.length >= 300, 'la tabla se ha quedado corta: ' + casos.length);
  });

  await test('las entradas se leen con el valor que dicen', () => {
    const malos = [];
    for (const [texto, re, im] of casos) {
      let v;
      try { v = CA.evaluate(texto); }
      catch (e) { malos.push(`${texto} → ${e.message}`); continue; }
      const escala = Math.max(1, Math.abs(re), Math.abs(im));
      if (Math.abs(v.re - re) > 1e-9 * escala || Math.abs(v.im - im) > 1e-9 * escala) {
        malos.push(`${texto} → ${v.re}${v.im >= 0 ? '+' : ''}${v.im}j, se esperaba ${re}${im >= 0 ? '+' : ''}${im}j`);
      }
    }
    assert.deepStrictEqual(malos.slice(0, 8), [], `${malos.length} de ` + casos.length + ` mal`);
  });

  /* ---------- los pares que se confunden ---------- */

  await test('1M y 1m no son lo mismo: 1 000 000 contra 0,001', () => {
    assert.ok(Math.abs(CA.evaluate('1M').re - 1e6) < 1e-9, '1M no es un millón');
    assert.ok(Math.abs(CA.evaluate('1m').re - 1e-3) < 1e-9, '1m no es una milésima');
    assert.ok(Math.abs(CA.evaluate('4k7').re - 4700) < 1e-9, '4k7 no son 4 700');
    assert.ok(Math.abs(CA.evaluate('4K7').re - 4700) < 1e-9, '4K7 (con K mayúscula) no son 4 700');
    assert.ok(Math.abs(CA.evaluate('1M5').re - 1.5e6) < 1e-9, '1M5 no son 1,5 M');
    assert.ok(Math.abs(CA.evaluate('2n2').re - 2.2e-9) < 1e-9, '2n2 no son 2,2 nF');
  });

  await test('RKM y sufijo normal dan lo mismo: 4k7 = 4.7k = 4700', () => {
    const a = CA.evaluate('4k7').re, b = CA.evaluate('4.7k').re, c = CA.evaluate('4700').re;
    assert.ok(Math.abs(a - b) < 1e-9 && Math.abs(b - c) < 1e-9, `${a} ${b} ${c}`);
  });

  await test('10m no se come el «m» de una palabra: 10max es un error, no 0,01', () => {
    /* El sufijo sólo cuenta si no empieza una palabra; si no, `10max` se
       leería como 0,01·max y el error saldría por otro sitio. */
    let fallo = false;
    try { CA.evaluate('10max'); } catch (e) { fallo = true; }
    assert.ok(fallo, '10max debería ser un error de nombre, no un número');
  });

  await test('la impedancia de un elemento suelto usa la misma notación', () => {
    const z = CA.elementZ('C', CA.evaluate('100n').re, 1000);
    /* ω = 2π·1000 y C = 100 nF → |Z| = 1/(ωC) = 1 591,55 Ω, y es capacitiva. */
    const esperado = 1 / (2 * Math.PI * 1000 * 100e-9);
    assert.ok(Math.abs(-z.im - esperado) < 1e-6, 'la reactancia capacitiva no es la de 100 nF a 1 kHz: ' + z.im);
    const zl = CA.elementZ('L', CA.evaluate('4k7').re, 1000);
    assert.ok(Math.abs(zl.im - 2 * Math.PI * 1000 * 4700) < 1e-3, '4k7 de bobina no da su reactancia');
  });

  await test('el paralelo de dos resistencias es la mitad, y con RKM también', () => {
    const v = CA.evaluate('par(4k7, 4k7)').re;
    assert.ok(Math.abs(v - 2350) < 1e-9, 'par(4k7, 4k7) no da 2 350: ' + v);
  });

  await test('∠ ata más fuerte que ×, y el ángulo va en grados', () => {
    const v = CA.evaluate('2 * 10∠90');
    assert.ok(Math.abs(v.re) < 1e-9 && Math.abs(v.im - 20) < 1e-9, '2·10∠90 no da 20j: ' + v.re + '+' + v.im + 'j');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
