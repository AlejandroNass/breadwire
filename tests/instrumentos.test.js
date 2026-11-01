'use strict';

// Run: node tests/instrumentos.test.js
//
// V5.18 · los instrumentos, con su error por carga.
//
// La lección no es «el polímetro mide», es **cuánto se desvía** y por qué:
//
//   · el **voltímetro** va en paralelo y su resistencia finita (10 MΩ) se
//     lleva corriente, así que mide un poco MENOS que la tensión en vacío;
//   · el **amperímetro** va en serie y su resistencia (0,1 Ω) añade una
//     caída, así que mide un poco MENOS que la corriente que habría sin él;
//   · el **vatímetro** mide P = Re(V·I*), y su bobina de corriente es la
//     misma de 0,1 Ω.
//
// Cada desviación se compara con la cuenta escrita al lado, no con «se
// parece». Los valores de Rv y Ra son los del modelo (arriba, en
// `analysis.js`) y están escritos aquí otra vez a propósito: si alguien los
// cambia sin querer, la prueba se cae.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const cerca = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const mod = z => Math.hypot(z.re, z.im);

(async () => {
  const M = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'sim', 'model.js')).href);
  const AN = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);
  const STORE = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'circuitos', 'store.js')).href);

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
  const gnd = c => M.addComp(c, 'ground', 0, 600);
  const dc = { mode: 'dc' };

  const RV = 10e6, RA = 0.1;      // los del modelo, repetidos a propósito

  console.log('Análisis · instrumentos y su error por carga (V5.18)');

  /* Divisor de 9 V con dos 10 kΩ: en vacío la salida son 4,5 V y la
     resistencia de Thévenin son 5 kΩ. */
  function divisorConVoltimetro() {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0, { value: 9 });
    const r1 = M.addComp(c, 'resistor', 0, 100, { value: 10000 });
    const r2 = M.addComp(c, 'resistor', 0, 200, { value: 10000 });
    const g = gnd(c);
    link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 1, g, 0); link(c, v, 1, g, 0);
    const m = M.addComp(c, 'meter', 100, 300, {});
    m.mode = 'V';
    /* En paralelo con R2: es como se conecta un voltímetro. */
    link(c, m, 0, r1, 1); link(c, m, 1, g, 0);
    return { c, v, r1, r2, m, g };
  }

  await test('el voltímetro mide un poco menos que la tensión en vacío', () => {
    const { c, m } = divisorConVoltimetro();
    const r = AN.analyze(c, dc);
    assert.ok(r.ok, 'el análisis falló: ' + r.error);
    const leido = mod(r.el.get(m.id).v);
    /* V = 4,5 · Rv/(Rv + Rth) con Rth = 5 kΩ. */
    const esperado = 4.5 * RV / (RV + 5000);
    assert.ok(cerca(leido, esperado, 1e-9), `el voltímetro lee ${leido} y debería leer ${esperado}`);
    assert.ok(leido < 4.5, 'con carga tiene que leer MENOS que en vacío');
    /* Y el error es el que dice la cuenta: 0,05 %. */
    const error = (4.5 - leido) / 4.5;
    assert.ok(cerca(error, 5000 / (RV + 5000), 1e-9), 'el error relativo no es Rth/(Rv+Rth): ' + error);
  });

  await test('sin el voltímetro, la tensión en vacío sí es 4,5 V', () => {
    const { c } = divisorConVoltimetro();
    const sin = { comps: c.comps.filter(x => x.type !== 'meter'), wires: c.wires.filter(w => !w.a.comp.startsWith('c') || true) };
    /* Se quita el polímetro y sus cables, y se vuelve a resolver. */
    const ids = new Set(c.comps.filter(x => x.type === 'meter').map(x => x.id));
    sin.wires = c.wires.filter(w => !ids.has(w.a.comp) && !ids.has(w.b.comp));
    const r = AN.analyze(sin, dc);
    assert.ok(r.ok, 'el análisis sin polímetro falló: ' + r.error);
    const nodo = r.nets.compNodes.get(c.comps.find(x => x.type === 'resistor' && x.value === 10000 && x.id !== c.comps.find(y => y.type === 'resistor').id).id);
    assert.ok(nodo, 'no se encontró el nodo');
    assert.ok(cerca(mod(r.v[nodo[0]]), 4.5, 1e-9), 'en vacío no son 4,5 V');
  });

  await test('el amperímetro añade su caída: mide menos que sin él', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0, { value: 9 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: 1000 });
    const m = M.addComp(c, 'meter', 0, 200, {});
    m.mode = 'A';
    const g = gnd(c);
    link(c, v, 0, r, 0); link(c, r, 1, m, 0); link(c, m, 1, g, 0); link(c, v, 1, g, 0);
    const res = AN.analyze(c, dc);
    assert.ok(res.ok, 'el análisis falló: ' + res.error);
    const leido = mod(res.el.get(m.id).i);
    const esperado = 9 / (1000 + RA);
    assert.ok(cerca(leido, esperado, 1e-9), `el amperímetro lee ${leido} y debería leer ${esperado}`);
    assert.ok(leido < 9 / 1000, 'con su resistencia tiene que leer MENOS que 9 mA');
  });

  await test('el vatímetro mide la potencia que absorbe la carga', () => {
    /* Carga RL en alterna: P = I²·R, y el vatímetro va en serie con ella. */
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 0, 0, { value: 10, phase: 0 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: 100 });
    const l = M.addComp(c, 'inductor', 0, 200, { value: 0.01 });
    const m = M.addComp(c, 'meter', 0, 300, {});
    m.mode = 'W';
    const g = gnd(c);
    /* El vatímetro va del lado de la FUENTE: su bobina de tensión se pone
       entre el nudo de alimentación y la tierra, que es lo que mide. Si se
       pone después de la carga, lo que ve es su propia caída. */
    link(c, v, 0, m, 0); link(c, m, 1, r, 0); link(c, r, 1, l, 0); link(c, l, 1, g, 0); link(c, v, 1, g, 0);
    const res = AN.analyze(c, { mode: 'ac', freq: 1000 });
    assert.ok(res.ok, 'el análisis falló: ' + res.error);
    const e = res.el.get(m.id);
    const p = e.watt.re;                    // la potencia del ramal, no la de su bobina
    const i = mod(e.i);
    /* Lo que mide es lo que ENTREGA la fuente: la carga más su propia
       bobina de corriente, que son los 0,1 Ω que él añade. La diferencia
       con I²R no es un error: es la bobina, y se dice. */
    const esperado = i * i * (100 + RA);
    assert.ok(cerca(p, esperado, 1e-6), `el vatímetro da ${p} W y debería dar ${esperado} W`);
    assert.ok(p > i * i * 100, 'tiene que incluir lo que disipa su propia bobina');
    assert.ok(p > 0, 'la potencia tiene que salir positiva');
  });

  await test('el vatímetro de una carga puramente reactiva marca cero', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 0, 0, { value: 10, phase: 0 });
    const l = M.addComp(c, 'inductor', 0, 100, { value: 0.01 });
    const m = M.addComp(c, 'meter', 0, 200, {});
    m.mode = 'W';
    const g = gnd(c);
    link(c, v, 0, m, 0); link(c, m, 1, l, 0); link(c, l, 1, g, 0); link(c, v, 1, g, 0);
    const res = AN.analyze(c, { mode: 'ac', freq: 1000 });
    assert.ok(res.ok, 'el análisis falló: ' + res.error);
    /* Una bobina no consume activa; lo único que marca el vatímetro es lo
       que disipa SU bobina de 0,1 Ω, que es I²·Ra y no cero. */
    const e = res.el.get(m.id);
    const i = mod(e.i);
    assert.ok(cerca(e.watt.re, i * i * RA, 1e-9), 'lo único que puede marcar es su propia bobina');
    /* Frente a la aparente es Ra/|Z| = 0,1/62,8 = 1,6·10⁻³: pequeño, pero
       no cero, y ese es justo el error que introduce el instrumento. */
    assert.ok(e.watt.re < 1e-2 * (10 * i), 'y tiene que ser pequeño frente a la aparente');
  });

  await test('los tres modos dan impedancias distintas, y son las del modelo', () => {
    assert.ok(cerca(AN.impedanceOf({ type: 'meter', mode: 'V' }, 100).re, RV), 'el voltímetro no es 10 MΩ');
    assert.ok(cerca(AN.impedanceOf({ type: 'meter', mode: 'A' }, 100).re, RA), 'el amperímetro no es 0,1 Ω');
    assert.ok(cerca(AN.impedanceOf({ type: 'meter', mode: 'W' }, 100).re, RA), 'el vatímetro no es 0,1 Ω');
  });

  await test('el polímetro sobrevive al guardado con su modo', () => {
    const c = M.newCircuit();
    const m = M.addComp(c, 'meter', 0, 0, {});
    m.mode = 'W';
    const sano = STORE.sane({ comps: c.comps, wires: [] });
    const sm = sano.comps.find(x => x.id === m.id);
    assert.ok(sm, 'el polímetro no sobrevivió');
    assert.strictEqual(sm.mode, 'W', 'el modo no sobrevivió');
    /* Y un modo que no existe cae a V, no se queda raro. */
    const raro = STORE.sane({ comps: [{ ...c.comps[0], mode: 'X' }], wires: [] });
    assert.strictEqual(raro.comps[0].mode, 'V', 'un modo inventado no cae a V');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
