'use strict';

/* ============================================================
   breadwire · V4.09: memoria — mil arranques sin crecer
   ------------------------------------------------------------
   Uso:  node tests/leak.test.js

   Una simulación no puede dejar nada colgando. Se mide el heap **después
   de un calentamiento** (para que el motor tenga sus cachés hechas) y se
   exige que mil pasadas más no lo muevan. El margen no es cero porque el
   recolector de basura no es determinista: lo que se busca es una
   **tendencia**, no un byte.

   Medido el 1 nov antes de escribir la prueba: `simulate` −1,0 MB en 1 000
   pasadas y `transient` +0,3 MB en 500. El margen de la prueba es 8 MB,
   veinte veces lo medido: si algún día hay fuga, no será de 8 MB.
   ============================================================ */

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
  const M = await at('js/sim/model.js');
  const S = await at('js/sim/solver.js');
  const T = await at('js/sim/transient.js');

  console.log('Memoria: mil arranques sin crecer (V4.09)');

  /* Si el proceso lleva `--expose-gc`, se recolecta antes de medir: así la
     cifra no depende de cuándo decida el GC hacer su ronda. Sin la marca
     (el caso normal: `node tools/test.js`) se mide igual, con el margen
     ancho, porque lo que se busca es una tendencia y no un byte. */
  const gc = () => { if (typeof global.gc === 'function') global.gc(); };
  const mb = () => { gc(); return process.memoryUsage().heapUsed / 1048576; };
  const MARGEN = 8;

  /* Un circuito pequeño con las tres piezas que más allocan: fuente,
     resistencia y condensador. */
  const circuito = () => {
    const c = M.newCircuit();
    const g = M.addComp(c, 'ground', 0, 0);
    const v = M.addComp(c, 'vsource', 0, 0, { value: 9 });
    const r = M.addComp(c, 'resistor', 0, 0, { value: 1000 });
    const cap = M.addComp(c, 'capacitor', 0, 0, { value: 1e-6 });
    M.addWire(c, { comp: v.id, pin: 1 }, { comp: g.id, pin: 0 });
    M.addWire(c, { comp: v.id, pin: 0 }, { comp: r.id, pin: 0 });
    M.addWire(c, { comp: r.id, pin: 1 }, { comp: cap.id, pin: 0 });
    M.addWire(c, { comp: cap.id, pin: 1 }, { comp: g.id, pin: 0 });
    return c;
  };

  await test('1 000 puntos de trabajo seguidos no crecen el heap', () => {
    const c = circuito();
    for (let i = 0; i < 200; i++) S.simulate(c, {});      /* calentar */
    const antes = mb();
    for (let i = 0; i < 1000; i++) S.simulate(c, {});
    const despues = mb();
    const delta = despues - antes;
    assert.ok(delta < MARGEN, `el heap creció ${delta.toFixed(1)} MB en 1 000 pasadas`);
    console.log(`         simulate ×1 000: ${antes.toFixed(1)} → ${despues.toFixed(1)} MB (Δ ${delta.toFixed(1)})`);
  });

  await test('500 transitorios seguidos tampoco', () => {
    const c = circuito();
    for (let i = 0; i < 100; i++) T.transient(c, { tEnd: 5e-3 });   /* calentar */
    const antes = mb();
    for (let i = 0; i < 500; i++) T.transient(c, { tEnd: 5e-3 });
    const despues = mb();
    const delta = despues - antes;
    assert.ok(delta < MARGEN, `el heap creció ${delta.toFixed(1)} MB en 500 transitorios`);
    console.log(`         transient ×500: ${antes.toFixed(1)} → ${despues.toFixed(1)} MB (Δ ${delta.toFixed(1)})`);
  });

  await test('cada resultado es suyo: no se acumulan piezas entre pasadas', () => {
    /* La otra forma de «fuga»: que el motor guarde estado en un módulo y
       el resultado número 1 000 traiga mil veces más piezas. Se compara el
       tamaño del resultado con el de la primera pasada. */
    const c = circuito();
    const a = S.simulate(c, {});
    for (let i = 0; i < 200; i++) S.simulate(c, {});
    const b = S.simulate(c, {});
    assert.strictEqual(b.el.size, a.el.size, `el mapa de piezas pasó de ${a.el.size} a ${b.el.size}`);
    assert.strictEqual(b.v.length, a.v.length, `las tensiones pasaron de ${a.v.length} a ${b.v.length}`);
    assert.strictEqual(b.unknowns, a.unknowns, 'cambian las incógnitas entre pasadas');
    /* Y los nodos: `buildNets` no puede ir acumulando redes. */
    assert.strictEqual(b.nets.count, a.nets.count, `las redes pasaron de ${a.nets.count} a ${b.nets.count}`);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
