'use strict';

// Run: node tests/ne555-behaviour.test.js
//
// El 555, ya enchufado al Simulador (plan 06 · N-17), sin navegador.
//
// Las cuentas (`ne555.test.js`), el biestable (`ne555-model.test.js`) y la
// pieza (`ne555-symbol.test.js`) ya estaban probados. Lo que faltaba era lo
// único que se ve en pantalla: **que la salida oscile a la frecuencia que
// dicen las fórmulas al pasar por el motor de verdad**.
//
// El 28 oct se intentó dos veces meterlo con comparadores y biestable dentro
// del solucionador y las dos se revirtió: la segunda ya no daba error, pero
// oscilaba a 50 Hz en vez de 687, y un 555 que simula mal y en silencio es
// peor que uno que no simula. Lo que hay hoy es el **modo comportamiento**:
// una fuente de tensión en OUT que sigue `astableOut()`, con R1, R2 y C en el
// panel de la pieza. El motor no se toca y por eso esto se puede probar.
//
// Se comprueba:
//
//   · que `astableOut()` da la frecuencia de `astable()` (medida contando
//     flancos, no mirando la fórmula);
//   · que el primer semiciclo es más largo, como en un 555 de verdad;
//   · que al pasar por `transient()` la traza oscila a esa misma frecuencia
//     entre 0 y Vcc — esto es lo que se ve en el osciloscopio;
//   · que en continua da su nivel medio (Vcc · ciclo);
//   · que sin su GND cableado no inventa una fuente;
//   · que `pickStep` no se salta ciclos en un astable rápido;
//   · que el osciloscopio elige una base de tiempos de dos periodos y medio;
//   · y que al guardar no se pierden R1, R2 ni C.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

/* Frecuencia medida contando flancos ascendentes, sin creerse la fórmula. */
function contarFlancos(f, tEnd, paso) {
  const cruces = [];
  let prev = f(0) ? 1 : 0;
  for (let t = paso; t <= tEnd; t += paso) {
    const v = f(t) ? 1 : 0;
    if (v > prev) cruces.push(t);
    prev = v;
  }
  return cruces.length > 1 ? (cruces.length - 1) / (cruces[cruces.length - 1] - cruces[0]) : null;
}

/* Montaje mínimo para que el 555 tenga dónde sacar su salida: su GND a
   tierra y OUT con una resistencia a tierra (si no, OUT no cuelga de nada y
   no hay nada que mover). */
function montaje(extra = {}) {
  const M = extra.modelo;
  const c = M.newCircuit();
  const g = M.addComp(c, 'ground', 100, 300);
  const u = M.addComp(c, 'ne555', 300, 200, extra.comp || {});
  const r = M.addComp(c, 'resistor', 520, 200, { value: 1000 });
  /* `addWire` quiere ids, no objetos de pieza: con el objeto, todas las
     conexiones se pierden en silencio. Es una de las trampas que dejó el
     segundo intento del 28 oct. */
  M.addWire(c, { comp: u.id, pin: 0 }, { comp: g.id, pin: 0 });
  M.addWire(c, { comp: u.id, pin: 2 }, { comp: r.id, pin: 0 });
  M.addWire(c, { comp: r.id, pin: 1 }, { comp: g.id, pin: 0 });
  return { c, u, r, g };
}

(async () => {
  const M = await at('js/sim/model.js');
  const T = await at('js/sim/transient.js');
  const S = await at('js/sim/solver.js');
  const N = await at('js/parts/ne555.js');
  const Sc = await at('js/sim/scope.js');
  const St = await at('js/sim/store.js');

  const p = M.NE555_DEF;
  const a = N.astable(p.r1, p.r2, p.c);

  await test('monoastable y astable: las dos fórmulas de la hoja, con sus constantes', async () => {
    /* La hoja del 555 da dos números que no se inventan: el ancho del pulso
       del monoastable es **1,1·R·C**, y el periodo del astable es
       **0,693·(R1 + 2·R2)·C**, que es lo mismo que f = 1,44/((R1+2R2)·C).
       Aquí se comprueban las dos contra esos números, no contra el código.
       Lo que **no** está simulado es el monoastable: el modo comportamiento
       del 555 sólo oscila (eso es V4.06 y el condensador del montaje). */
    const { monostable, astable } = await at('js/parts/ne555.js');
    const fallos = [];

    /* Monoastable: 1,1·R·C en tres parejas y con R y C escalando. */
    for (const [r, c] of [[1000, 1e-6], [10000, 100e-9], [47000, 10e-6]]) {
      const m = monostable(r, c);
      const hoja = 1.1 * r * c;
      if (!m) { fallos.push(`monoastable(${r}, ${c}) devolvió null`); continue; }
      if (Math.abs(m.width - hoja) > 1e-12 * hoja) {
        fallos.push(`monoastable(${r}, ${c}) = ${m.width} y la hoja dice ${hoja}`);
      }
    }
    /* Doblar R dobla el ancho; doblar C también. */
    const base = monostable(1000, 1e-6).width;
    if (Math.abs(monostable(2000, 1e-6).width - 2 * base) > 1e-15) fallos.push('doblar R no dobla el ancho');
    if (Math.abs(monostable(1000, 2e-6).width - 2 * base) > 1e-15) fallos.push('doblar C no dobla el ancho');
    if (monostable(0, 1e-6) !== null || monostable(1000, 0) !== null) fallos.push('con R o C a 0 no devuelve null');

    /* Astable: f = 1,44/((R1+2R2)·C) y ciclo = (R1+R2)/(R1+2R2). */
    for (const [r1, r2, c] of [[1000, 1000, 1e-6], [10000, 10000, 100e-9], [4700, 22000, 470e-9]]) {
      const a = astable(r1, r2, c);
      const fHoja = 1.44 / ((r1 + 2 * r2) * c);
      const ciclo = (r1 + r2) / (r1 + 2 * r2);
      if (!a) { fallos.push(`astable(${r1}, ${r2}, ${c}) devolvió null`); continue; }
      /* 1/ln2 = 1,4427 frente al 1,44 que imprime la hoja: un 0,19 % de
         diferencia, que es del redondeo de la constante, no del motor. La
         tolerancia es del 0,3 % y se dice por qué. */
      if (Math.abs(a.freq - fHoja) / fHoja > 3e-3) fallos.push(`astable: f = ${a.freq} y la hoja ${fHoja}`);
      if (Math.abs(a.duty - ciclo) > 1e-12) fallos.push(`astable: ciclo ${a.duty} y la hoja ${ciclo}`);
    }
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
  });

  await test('la pieza nace con sus cuatro números puestos', () => {
    const c = M.newCircuit();
    const u = M.addComp(c, 'ne555', 0, 0);
    assert.equal(u.r1, p.r1);
    assert.equal(u.r2, p.r2);
    assert.equal(u.c, p.c);
    assert.equal(u.vcc, p.vcc);
  });

  await test('`astableOut()` da la frecuencia de `astable()`', () => {
    const f = contarFlancos(t => N.astableOut(t, p), 2, 2e-5);
    assert.ok(f, 'no osciló');
    assert.ok(Math.abs(f - a.freq) / a.freq < 1e-3, 'medida ' + f.toFixed(3) + ' Hz, fórmula ' + a.freq.toFixed(3));
  });

  await test('el primer semiciclo es más largo (arranca descargado)', () => {
    /* Sube de 0 a 2/3 de Vcc: τ·ln 3, no τ·ln 2. Es lo que hace un 555 de
       verdad y lo que hace que el primer periodo se mida más largo. */
    const primero = (p.r1 + p.r2) * p.c * Math.log(3);
    assert.equal(N.astableOut(primero * 0.99, p), 1);
    assert.equal(N.astableOut(primero * 1.01, p), 0);
    assert.ok(primero > a.tHigh * 1.5, 'el primero debería ser bastante más largo');
  });

  await test('la salida sólo vale 0 o 1 (nunca un valor raro)', () => {
    for (let k = 0; k < 500; k++) {
      const v = N.astableOut(k * a.period / 97, p);
      assert.ok(v === 0 || v === 1, 'salida ' + v);
    }
  });

  await test('pasa por el transitorio y oscila a la frecuencia de las fórmulas', () => {
    /* Esto es lo que se ve en el osciloscopio, y lo que las dos intentonas
       del 28 oct no consiguieron. */
    const { c, u } = montaje({ modelo: M });
    const nets = M.buildNets(c);
    const out = nets.of.get(u.id + ':2');
    const res = T.transient(c, { tEnd: 0.6, points: 4000 });
    assert.ok(res.ok, 'el transitorio falló: ' + res.error);
    /* Se mide a partir del primer cuarto de segundo: la muestra 0 es «todo
       en reposo» (una convención del motor, no un flanco) y contarla daría
       una frecuencia más baja. El osciloscopio hace lo mismo: dispara
       después de dejar asentar la señal. */
    const desde = res.t.findIndex(t => t >= 0.2);
    const st = T.traceStats(res.t, res.v[out], desde);
    assert.ok(st.freq, 'la traza no oscila');
    assert.ok(Math.abs(st.freq - a.freq) / a.freq < 0.01,
      'medida ' + st.freq.toFixed(3) + ' Hz, fórmula ' + a.freq.toFixed(3));
    /* Y oscila entre 0 y Vcc, no entre valores inventados. */
    assert.ok(Math.abs(st.max - p.vcc) < 1e-6, 'máximo ' + st.max);
    assert.ok(Math.abs(st.min) < 1e-6, 'mínimo ' + st.min);
  });

  await test('con R y C rápidas la traza sigue dando la cuenta', () => {
    /* 1 kΩ + 1 kΩ + 100 nF son 4,8 kHz: si el paso de tiempo fuera grueso,
       aquí es donde se vería un 555 que «oscila» a la mitad. */
    const comp = { r1: 1000, r2: 1000, c: 100e-9 };
    const { c, u } = montaje({ modelo: M, comp });
    const nets = M.buildNets(c);
    const res = T.transient(c, { tEnd: 0.02, points: 8000 });
    assert.ok(res.ok, 'el transitorio falló: ' + res.error);
    const desde = res.t.findIndex(t => t >= 0.008);
    const st = T.traceStats(res.t, res.v[nets.of.get(u.id + ':2')], desde);
    const esperada = N.astable(comp.r1, comp.r2, comp.c).freq;
    assert.ok(st.freq, 'la traza no oscila');
    assert.ok(Math.abs(st.freq - esperada) / esperada < 0.03,
      'medida ' + st.freq.toFixed(1) + ' Hz, fórmula ' + esperada.toFixed(1));
  });

  await test('en continua da su nivel medio (Vcc · ciclo)', () => {
    /* El 555 no tiene punto de trabajo, pero enseñar «nada que resolver» al
       pulsar Simular con un 555 en el montaje parece que está roto. Se
       resuelve su media, igual que el generador vale su nivel medio. */
    const { c, u } = montaje({ modelo: M });
    const nets = M.buildNets(c);
    const r = S.simulate(c);
    assert.ok(r.ok, 'la continua falló: ' + r.error);
    const out = nets.of.get(u.id + ':2');
    assert.ok(Math.abs(r.v[out] - p.vcc * a.duty) < 1e-6,
      'salida ' + r.v[out].toFixed(4) + ' V, esperado ' + (p.vcc * a.duty).toFixed(4));
  });

  await test('sin su GND cableado no inventa una fuente', () => {
    /* Sin referencia no hay tensión que sacar: el 555 se queda fuera en vez
       de meter una fila sin sentido en la matriz. */
    const c = M.newCircuit();
    const g = M.addComp(c, 'ground', 0, 0);
    const u = M.addComp(c, 'ne555', 100, 0);
    const r = M.addComp(c, 'resistor', 200, 0, { value: 1000 });
    M.addWire(c, { comp: u.id, pin: 2 }, { comp: r.id, pin: 0 });
    M.addWire(c, { comp: r.id, pin: 1 }, { comp: g.id, pin: 0 });
    const res = T.transient(c, { tEnd: 0.05 });
    assert.equal(res.ok, false);
    assert.equal(res.error, 'nothingToSolve');
  });

  await test('con OUT a masa avisa de cortocircuito, no lo resuelve a ciegas', () => {
    const c = M.newCircuit();
    const g = M.addComp(c, 'ground', 0, 0);
    const u = M.addComp(c, 'ne555', 100, 0);
    M.addWire(c, { comp: u.id, pin: 0 }, { comp: g.id, pin: 0 });
    M.addWire(c, { comp: u.id, pin: 2 }, { comp: g.id, pin: 0 });
    const res = T.transient(c, { tEnd: 0.05 });
    assert.equal(res.ok, false);
    assert.equal(res.error, 'sourceShort');
  });

  await test('el paso de tiempo no se salta ciclos en un astable rápido', () => {
    const { c } = montaje({ modelo: M, comp: { r1: 1000, r2: 1000, c: 100e-9 } });
    const dt = T.pickStep(c, 0.01);
    const esperada = N.astable(1000, 1000, 100e-9).freq;
    assert.ok(dt <= 1 / (60 * esperada) + 1e-12, 'dt ' + dt.toExponential(2) + ' s');
  });

  await test('el osciloscopio elige dos periodos y medio en la pantalla', () => {
    /* Sin esto la pantalla salía con una base de tiempos de continua (1 ms)
       y el 555 se veía como una raya. */
    const { c } = montaje({ modelo: M });
    const tb = Sc.autoTimebase(c);
    assert.ok(Math.abs(tb * 10 - 2.5 * a.period) / (2.5 * a.period) < 0.2,
      'ventana ' + (tb * 10 * 1e3).toFixed(1) + ' ms para un periodo de ' + (a.period * 1e3).toFixed(1) + ' ms');
  });

  await test('el osciloscopio lo trata como algo que oscila (dispara)', () => {
    const { c } = montaje({ modelo: M });
    assert.ok(Sc.osciladores(c).length === 1, 'no lo ve como oscilador');
  });

  await test('al guardar no se pierden R1, R2 ni C', () => {
    /* La misma trampa que la lista blanca de tipos: si `sane()` no copia
       estos campos, el 555 se guarda con la frecuencia por defecto y nadie
       se entera hasta que recarga. */
    const limpio = St.sane({
      comps: [{ id: 'a', type: 'ne555', ref: 'U1', x: 0, y: 0, rot: 0, r1: 22000, r2: 6800, c: 2.2e-6, vcc: 9 }],
      wires: [], seq: {}
    });
    const u = limpio.comps[0];
    assert.equal(u.r1, 22000);
    assert.equal(u.r2, 6800);
    assert.equal(u.c, 2.2e-6);
    assert.equal(u.vcc, 9);
  });

  await test('un 555 guardado a medias vuelve a sus valores, no a NaN', () => {
    const limpio = St.sane({
      comps: [{ id: 'a', type: 'ne555', ref: 'U1', x: 0, y: 0, rot: 0, r1: -5, r2: 'x', c: 0 }],
      wires: [], seq: {}
    });
    const u = limpio.comps[0];
    assert.equal(u.r1, M.NE555_DEF.r1);
    assert.equal(u.r2, M.NE555_DEF.r2);
    assert.equal(u.c, M.NE555_DEF.c);
    assert.equal(u.vcc, M.NE555_DEF.vcc);
  });

  /* ===================== N-19: el 555 cableado ===================== */

  /* El astable de libro, con las R y C **en el montaje**:
       VCC ─ R1 ─┬─ DISCH(7)
                 └─ R2 ─┬─ TRIG(2) ─ THRESH(6) ─┬─ C ─ GND
                        └───────────────────────┘
     Es el mismo montaje de `tools/trace-555.cjs`, que es donde se depuró. */
  function astableCableado(vcc = 9, r1 = 10e3, r2 = 47e3, c = 1e-6) {
    const k = M.newCircuit();
    const g = M.addComp(k, 'ground', 0, 0);
    const v = M.addComp(k, 'vsource', 0, 0, { value: vcc });
    const u = M.addComp(k, 'ne555', 0, 0, { vcc });
    const R1 = M.addComp(k, 'resistor', 0, 0, { value: r1 });
    const R2 = M.addComp(k, 'resistor', 0, 0, { value: r2 });
    const C1 = M.addComp(k, 'capacitor', 0, 0, { value: c });
    const RL = M.addComp(k, 'resistor', 0, 0, { value: 10e3 });
    const w = (a, pa, b, pb) => M.addWire(k, { comp: a.id, pin: pa }, { comp: b.id, pin: pb });
    w(v, 0, u, 7); w(v, 0, u, 3); w(v, 1, g, 0); w(u, 0, g, 0);
    w(v, 0, R1, 0); w(R1, 1, u, 6); w(R1, 1, R2, 0);
    w(R2, 1, u, 1); w(R2, 1, u, 5); w(R2, 1, C1, 0); w(C1, 1, g, 0);
    w(u, 2, RL, 0); w(RL, 1, g, 0);
    return { k, u, C1, vcc, r1, r2, c };
  }

  await test('cableado: el astable oscila a la frecuencia de las fórmulas', () => {
    /* Es la prueba que no existía: con R1, R2 y C cableadas de verdad, el
       condensador se carga y el biestable cambia solo. */
    const { k, u, r1, r2, c } = astableCableado();
    const nets = M.buildNets(k);
    const res = T.transient(k, { tEnd: 0.4 });
    assert.ok(res.ok, 'el transitorio falló: ' + res.error);
    const desde = res.t.findIndex(t => t >= 0.1);
    const st = T.traceStats(res.t, res.v[nets.of.get(u.id + ':2')], desde);
    const esperada = N.astable(r1, r2, c).freq;
    assert.ok(st.freq, 'la salida no oscila');
    assert.ok(Math.abs(st.freq - esperada) / esperada < 0.02,
      'medida ' + st.freq.toFixed(2) + ' Hz, fórmula ' + esperada.toFixed(2));
  });

  await test('cableado: el condensador se queda entre Vcc/3 y 2·Vcc/3', () => {
    /* Es lo que se ve con el osciloscopio en la pata del condensador, y lo
       que distingue el modo cableado del de comportamiento. */
    const { k, C1, vcc } = astableCableado();
    const nets = M.buildNets(k);
    const res = T.transient(k, { tEnd: 0.4 });
    const cap = res.v[nets.of.get(C1.id + ':0')];
    const desde = res.t.findIndex(t => t >= 0.1);
    const tarde = cap.subarray(desde);
    const min = Math.min(...tarde), max = Math.max(...tarde);
    assert.ok(Math.abs(min - vcc / 3) < 0.05 * vcc, 'mínimo ' + min.toFixed(3) + ' V, debería ser ' + (vcc / 3).toFixed(2));
    assert.ok(Math.abs(max - (2 * vcc) / 3) < 0.05 * vcc, 'máximo ' + max.toFixed(3) + ' V, debería ser ' + ((2 * vcc) / 3).toFixed(2));
  });

  await test('cableado: el modo lo dice el montaje, no un ajuste', () => {
    const conTodo = astableCableado();
    const r1 = S.simulate(conTodo.k);
    assert.equal(r1.modos555.get(conTodo.u.id), 'cableado', 'con las tres patas puestas debería estar cableado');
    /* Sin TRIG, THRESH ni DISCH: es la caja negra del panel. */
    const { c, u } = montaje({ modelo: M });
    const r2 = S.simulate(c);
    assert.equal(r2.modos555.get(u.id), undefined, 'sin cablear no debería decir cableado');
  });

  await test('cableado: en continua vale la mitad de la alimentación', () => {
    /* Sin las R y C del panel no se puede saber el ciclo; la media de una
       onda cuadrada es la mitad, y así el LED de la salida no sale apagado. */
    const { k, u, vcc } = astableCableado();
    const nets = M.buildNets(k);
    const r = S.simulate(k);
    assert.ok(r.ok, 'la continua falló: ' + r.error);
    const out = r.v[nets.of.get(u.id + ':2')];
    assert.ok(Math.abs(out - vcc / 2) < 0.3, 'salida ' + out.toFixed(2) + ' V, esperado ~' + (vcc / 2));
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
