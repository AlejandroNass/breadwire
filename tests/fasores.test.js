'use strict';

// Run: node tests/fasores.test.js
//
// V5.16 · la geometría del diagrama fasorial.
//
// Lo que se prueba aquí es lo que se puede probar con números: que la escala
// sea un **número redondo** de la escalera 1-2-5, que el fasor caiga donde
// toca (con el eje imaginario hacia arriba), que el ángulo salga en grados y
// de −180 a 180, y que la etiqueta se lea. El dibujo en sí lo mira la sonda
// `t-circuitos` en Chrome, que es donde se puede ver.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const cerca = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

(async () => {
  const CX = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'complex.js')).href);
  const F = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'fasores.js')).href);

  const C = (a, b = 0) => CX.C(a, b);

  console.log('Análisis · diagrama fasorial (V5.16)');

  await test('la escala es un número redondo de la escalera 1-2-5', () => {
    const casos = [[10, 10], [12, 20], [3.3, 5], [0.7, 1], [0.23, 0.5], [1, 1], [2, 2], [5, 5], [6, 10], [99, 100]];
    for (const [max, esperado] of casos) {
      assert.ok(cerca(F.escalonRedondo(max), esperado, 1e-12),
        `con máximo ${max} el escalón da ${F.escalonRedondo(max)} y debería ser ${esperado}`);
    }
  });

  await test('la circunferencia exterior nunca se queda corta', () => {
    for (const max of [0.01, 0.37, 1, 1.01, 4.99, 5.01, 47, 1234]) {
      const e = F.escalonRedondo(max);
      assert.ok(e >= max, `el escalón ${e} se queda corto para ${max}`);
      assert.ok(e <= max * 10 + 1e-12, `el escalón ${e} se pasa de largo para ${max}`);
    }
  });

  await test('la escala deja el fasor más largo dentro del radio útil', () => {
    const fasores = [C(10, 0), C(0, 7), C(3, 4)];
    const { k, tope } = F.escalaDe(fasores, 170);
    assert.ok(cerca(tope, 10, 1e-12), 'el tope no es 10');
    assert.ok(cerca(k, 17, 1e-12), 'la escala no es 17 px por unidad');
    /* El más largo mide 10 y cabe justo. */
    assert.ok(cerca(Math.hypot(...Object.values(F.proyectar(C(10, 0), k, 0, 0))), 170, 1e-9),
      'el fasor de 10 no llega al borde del radio');
  });

  await test('el eje imaginario va hacia arriba (como en la pizarra)', () => {
    const p = F.proyectar(C(0, 1), 10, 100, 100);
    assert.ok(cerca(p.x, 100), 'un fasor vertical no debería moverse en x');
    assert.ok(cerca(p.y, 90), 'un fasor vertical positivo debería subir (y menor): ' + p.y);
    const q = F.proyectar(C(1, 0), 10, 100, 100);
    assert.ok(cerca(q.x, 110) && cerca(q.y, 100), 'un fasor real positivo debería ir a la derecha');
  });

  await test('los ángulos de los cuatro cuadrantes', () => {
    assert.ok(cerca(F.anguloDe(C(1, 0)), 0), '0°');
    assert.ok(cerca(F.anguloDe(C(0, 1)), 90), '90°');
    assert.ok(cerca(F.anguloDe(C(-1, 0)), 180), '180°');
    assert.ok(cerca(F.anguloDe(C(0, -1)), -90), '−90°');
    assert.ok(cerca(F.anguloDe(C(1, 1)), 45), '45°');
    assert.ok(cerca(F.anguloDe(C(-1, -1)), -135), '−135°');
  });

  await test('la etiqueta se lee como en la pizarra', () => {
    assert.strictEqual(F.etiqueta(C(10, 0), 'V'), '10 V ∠ 0°');
    assert.strictEqual(F.etiqueta(C(0, 5), 'A'), '5 A ∠ 90°');
    /* 120∠−30 escrito de forma rectangular tiene que volver a 120∠−30. */
    const z = CX.polar(120, -30);
    assert.ok(/^120 V ∠ -30°$/.test(F.etiqueta(z, 'V')), 'la etiqueta de 120∠−30 es «' + F.etiqueta(z, 'V') + '»');
  });

  await test('un fasor nulo no se dibuja', () => {
    assert.ok(!F.dibujable(C(0, 0)), 'el cero no debería dibujarse');
    assert.ok(F.dibujable(C(1e-9, 0)), 'uno diminuto pero no nulo sí');
  });

  await test('el arco de ángulo no existe para 0° y sí para el resto', () => {
    assert.strictEqual(F.arcoDeAngulo(C(5, 0), 10, 100, 100), null, 'a 0° no hay arco');
    const a = F.arcoDeAngulo(C(0, 5), 10, 100, 100);
    assert.ok(a, 'a 90° tiene que haber arco');
    assert.ok(cerca(a.x2, 100, 1e-9) && cerca(a.y2, 100 - 34, 1e-9), 'el arco de 90° no acaba arriba');
    assert.ok(cerca(a.grados, 90), 'el arco no dice 90°');
    /* El sentido: positivo es antihorario, que en SVG es barrido 0. */
    assert.strictEqual(a.barrido, 0, 'el sentido positivo debería ser antihorario');
    const b = F.arcoDeAngulo(C(0, -5), 10, 100, 100);
    assert.strictEqual(b.barrido, 1, 'el sentido negativo debería ser horario');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
