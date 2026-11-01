'use strict';

// Run: node tests/potencia.test.js
//
// V5.11 · corrección del factor de potencia.
//
// El caso de trabajo es el de siempre en clase: **10 kW con fp 0,6 en
// atraso, a 220 V y 60 Hz**, que se quiere llevar a **0,9**. Las cuentas
// están hechas a mano:
//
//   Q₁ = 10 000 · tan(acos 0,6) = 13 333 var
//   Q_C = 10 000 · (tan 53,13° − tan 25,84°) = 8 490 var
//   C = 8 490 / (2π·60 · 220²) = 465,3 µF
//   I antes = 16 667/220 = 75,76 A   ·   I después = 10 000/(220·0,9) = 50,51 A
//
// **Contra el libro: `sin verificar`**, con motivo: en este equipo no hay
// extractor de PDF y no se copia un enunciado a ojo. Los números son los
// de la aritmética de arriba, que es la que se examina.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const cerca = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

(async () => {
  const P = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'potencia.js')).href);

  console.log('Análisis · corrección del factor de potencia (V5.11)');

  const caso = { p: 10000, q: 10000 * Math.tan(Math.acos(0.6)), f: 60, v: 220, objetivo: 0.9 };

  await test('el condensador que lleva 10 kW de fp 0,6 a 0,9 son 465 µF', () => {
    const r = P.corregirFP(caso);
    assert.ok(cerca(r.fpAntes, 0.6, 1e-9), 'el fp de partida no es 0,6: ' + r.fpAntes);
    assert.ok(cerca(r.qc, 8490.1, 1e-4), 'Q_C no es 8 490 var: ' + r.qc);
    assert.ok(cerca(r.c, 4.6530e-4, 1e-3), 'C no es 465 µF: ' + (r.c * 1e6) + ' µF');
    assert.ok(cerca(r.fpDespues, 0.9, 1e-9), 'el fp final no es 0,9: ' + r.fpDespues);
  });

  await test('la potencia activa no cambia; lo que baja es la corriente', () => {
    const r = P.corregirFP(caso);
    assert.ok(cerca(r.iAntes, 75.7576, 1e-4), 'la corriente de antes no es 75,76 A: ' + r.iAntes);
    assert.ok(cerca(r.iDespues, 50.5051, 1e-4), 'la de después no es 50,51 A: ' + r.iDespues);
    /* Y el ahorro: (75,76 − 50,51)/75,76 = 33,3 %. */
    const a = P.ahorroCorriente(r);
    assert.ok(cerca(a.pct, 33.3333, 1e-4), 'el ahorro no es 33,3 %: ' + a.pct);
  });

  await test('una carga resistiva no necesita condensador', () => {
    const r = P.corregirFP({ p: 5000, q: 0, f: 50, v: 230, objetivo: 0.95 });
    assert.strictEqual(r.c, 0, 'se ha inventado un condensador para una carga resistiva');
    assert.ok(r.yaEsta, 'no dice que ya está');
    assert.ok(cerca(r.fpAntes, 1, 1e-9), 'el fp de una resistencia no es 1');
  });

  await test('si ya está por encima del objetivo, no se añade nada', () => {
    /* fp 0,98 con objetivo 0,95: sobra corrección. */
    const q = 10000 * Math.tan(Math.acos(0.98));
    const r = P.corregirFP({ p: 10000, q, f: 60, v: 220, objetivo: 0.95 });
    assert.strictEqual(r.c, 0, 'ha añadido un condensador cuando ya se pasaba');
    assert.ok(r.yaEsta, 'no dice que ya está');
  });

  await test('una carga capacitiva tampoco: el condensador la empeoraría', () => {
    const r = P.corregirFP({ p: 10000, q: -3000, f: 60, v: 220, objetivo: 0.95 });
    assert.strictEqual(r.c, 0, 'ha añadido un condensador a una carga capacitiva');
    assert.strictEqual(r.kindAntes, 'lead', 'no la reconoce como capacitiva: ' + r.kindAntes);
  });

  await test('sin tensión o sin frecuencia no hay condensador que calcular', () => {
    for (const malo of [{ v: 0 }, { f: 0 }]) {
      const r = P.corregirFP({ ...caso, ...malo });
      assert.strictEqual(r.c, 0, 'con ' + JSON.stringify(malo) + ' ha devuelto un condensador');
    }
  });

  await test('el condensador crece con la potencia y baja con la tensión al cuadrado', () => {
    /* Doble potencia → doble condensador; doble tensión → la cuarta parte. */
    const a = P.corregirFP(caso);
    const dobleP = P.corregirFP({ ...caso, p: 20000, q: 20000 * Math.tan(Math.acos(0.6)) });
    assert.ok(cerca(dobleP.c, 2 * a.c, 1e-6), 'al doblar P el condensador no se dobla');
    const dobleV = P.corregirFP({ ...caso, v: 440 });
    assert.ok(cerca(dobleV.c, a.c / 4, 1e-6), 'al doblar V el condensador no baja a la cuarta parte');
  });

  await test('los ángulos que se enseñan son 53,13° y 25,84°', () => {
    const r = P.corregirFP(caso);
    assert.ok(cerca(r.phi1, 53.1301, 1e-4), 'φ₁ no es 53,13°: ' + r.phi1);
    assert.ok(cerca(r.phi2, 25.8419, 1e-4), 'φ₂ no es 25,84°: ' + r.phi2);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
