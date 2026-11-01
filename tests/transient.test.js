'use strict';

// Run: node tests/transient.test.js
//
// Análisis transitorio, instrumentos y piezas nuevas del simulador
// (plan 03 · R3). Cada caso se compara con su solución cerrada, no con otra
// simulación: la carga de un RC contra
// V(1 − e^(−t/RC)), un RL contra (V/R)(1 − e^(−tR/L)), un filtro RC en
// su frecuencia de corte contra 1/√2… Así un error de signo o de factor
// 2 en un modelo compañero no puede pasar.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const mod = rel => pathToFileURL(path.join(ROOT, rel)).href;

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); } catch (e) {
    failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message));
  }
}

async function run() {
  const M = await import(mod('js/sim/model.js'));
  const S = await import(mod('js/sim/solver.js'));
  const T = await import(mod('js/sim/transient.js'));
  const store = await import(mod('js/sim/store.js'));

  /* Montaje en serie: fuente → piezas → tierra. Devuelve las piezas. */
  function series(source, parts) {
    const c = M.newCircuit();
    const src = M.addComp(c, source.type, 0, 0, source.extra || {});
    if (source.value != null) src.value = source.value;
    const g = M.addComp(c, 'ground', 0, 0);
    const list = parts.map(p => {
      const x = M.addComp(c, p.type, 0, 0, p.extra || {});
      if (p.value != null) x.value = p.value;
      return x;
    });
    const w = (a, pa, b, pb) => M.addWire(c, { comp: a.id, pin: pa }, { comp: b.id, pin: pb });
    let prev = src, pin = 0;
    for (const x of list) { w(prev, pin, x, 0); prev = x; pin = 1; }
    w(prev, pin, g, 0);
    w(src, 1, g, 0);
    return { c, src, g, parts: list };
  }
  const nodeAt = (res, comp, pin) => res.nets.of.get(comp.id + ':' + pin);

  await test('RC: la carga del condensador sigue V(1 − e^(−t/RC)) con menos del 1 % de error', () => {
    const { c, parts } = series({ type: 'vsource', value: 5 }, [{ type: 'resistor', value: 1000 }, { type: 'capacitor', value: 1e-6 }]);
    const r = T.transient(c, { tEnd: 5e-3 });
    assert.ok(r.ok, r.error);
    const nd = nodeAt(r, parts[1], 0);
    let worst = 0;
    for (let k = 0; k < r.t.length; k++) {
      const ideal = 5 * (1 - Math.exp(-r.t[k] / 1e-3));
      worst = Math.max(worst, Math.abs(r.v[nd][k] - ideal));
    }
    assert.ok(worst < 0.05, 'error máximo ' + worst.toFixed(4) + ' V');
    assert.ok(Math.abs(r.v[nd][r.t.length - 1] - 5 * (1 - Math.exp(-5))) < 0.01);
  });

  await test('RL: la corriente de la bobina sigue (V/R)(1 − e^(−tR/L))', () => {
    const { c, parts } = series({ type: 'vsource', value: 5 }, [{ type: 'resistor', value: 100 }, { type: 'inductor', value: 10e-3 }]);
    const r = T.transient(c, { tEnd: 5e-4 });
    assert.ok(r.ok, r.error);
    const iL = r.i.get(parts[1].id);
    let worst = 0;
    for (let k = 0; k < r.t.length; k++) {
      const ideal = 0.05 * (1 - Math.exp(-r.t[k] * 100 / 10e-3));
      worst = Math.max(worst, Math.abs(iL[k] - ideal));
    }
    assert.ok(worst < 0.0005, 'error máximo ' + (worst * 1000).toFixed(3) + ' mA');
  });

  await test('RLC: los tres amortiguamientos contra su curva analítica', () => {
    /* Serie R-L-C con un escalón de 5 V. Con L = 10 mH y C = 1 µF,
       ω0 = 10 000 rad/s y la resistencia que marca el amortiguamiento es
       2√(L/C) = 200 Ω: por debajo, subamortiguado; justo, crítico; por
       encima, sobreamortiguado. La curva de v_C se compara punto a punto
       con la solución cerrada de cada caso, que se escribe aquí. */
    const V = 5, L = 10e-3, C = 1e-6;
    const w0 = 1 / Math.sqrt(L * C);
    /* Cada uno necesita su tiempo: el sobreamortiguado tiene la constante
       lenta en 2 ms y con 5 ms se queda a media carga (4,59 V de 5). Eso
       no es un fallo del motor, es que no le habíamos dado tiempo. */
    const casos = [
      { nombre: 'subamortiguado', R: 20, tEnd: 5e-3 },
      { nombre: 'crítico', R: 200, tEnd: 5e-3 },
      { nombre: 'sobreamortiguado', R: 2000, tEnd: 20e-3 }
    ];
    const fallos = [];
    for (const k of casos) {
      const { c, parts } = series({ type: 'vsource', value: V }, [
        { type: 'resistor', value: k.R }, { type: 'inductor', value: L }, { type: 'capacitor', value: C }
      ]);
      const r = T.transient(c, { tEnd: k.tEnd });
      if (!r.ok) { fallos.push(`${k.nombre}: no resolvió (${r.error})`); continue; }
      const nd = nodeAt(r, parts[2], 0);
      const zeta = (k.R / 2) * Math.sqrt(C / L);
      const analitica = t => {
        if (Math.abs(zeta - 1) < 1e-9) {
          return V * (1 - Math.exp(-w0 * t) * (1 + w0 * t));
        }
        if (zeta < 1) {
          const wd = w0 * Math.sqrt(1 - zeta * zeta);
          return V * (1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t)));
        }
        const raiz = Math.sqrt(zeta * zeta - 1);
        const s1 = -w0 * (zeta - raiz), s2 = -w0 * (zeta + raiz);
        return V * (1 - (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / (s2 - s1));
      };
      let peor = 0, cuando = 0;
      for (let i = 0; i < r.t.length; i++) {
        const d = Math.abs(r.v[nd][i] - analitica(r.t[i]));
        if (d > peor) { peor = d; cuando = r.t[i]; }
      }
      /* 2 % de 5 V = 0,1 V: el motor integra con paso fijo y esto es un
         escalón, no una rampa. */
      if (peor > 0.1) fallos.push(`${k.nombre} (ζ=${zeta.toFixed(2)}): se desvía ${peor.toFixed(4)} V en t=${(cuando * 1000).toFixed(2)} ms`);
      /* Y tiene que acabar en V, que es lo que distingue amortiguar de
         oscilar para siempre. */
      const fin = r.v[nd][r.t.length - 1];
      if (Math.abs(fin - V) > 0.1) fallos.push(`${k.nombre}: acaba en ${fin.toFixed(3)} V y toca ${V}`);
    }
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
  });

  await test('filtro RC paso bajo: en la frecuencia de corte la salida es 1/√2 de la entrada', () => {
    const R = 1000, C = 1e-6, fc = 1 / (2 * Math.PI * R * C);
    const { c, parts } = series({ type: 'fgen', extra: { wave: 'sine', freq: fc, amp: 1, offset: 0 } },
      [{ type: 'resistor', value: R }, { type: 'capacitor', value: C }]);
    const r = T.transient(c, { tEnd: 20 / fc });
    assert.ok(r.ok, r.error);
    const nd = nodeAt(r, parts[1], 0);
    /* Las últimas cinco vueltas, ya en régimen permanente. */
    const from = r.t.findIndex(t => t >= 15 / fc);
    const st = T.traceStats(r.t, r.v[nd], from);
    const amp = st.pp / 2;
    assert.ok(Math.abs(amp - Math.SQRT1_2) < 0.01, 'amplitud ' + amp.toFixed(4));
    assert.ok(Math.abs(st.freq - fc) / fc < 0.01, 'frecuencia ' + st.freq);
  });

  await test('rectificador de media onda: picos de ~Vp − 0,7 V y nada en el semiciclo negativo', () => {
    const { c, parts } = series({ type: 'fgen', extra: { wave: 'sine', freq: 50, amp: 10, offset: 0 } },
      [{ type: 'diode', value: 0.7 }, { type: 'resistor', value: 1000 }]);
    const r = T.transient(c, { tEnd: 0.06 });
    assert.ok(r.ok, r.error);
    const nd = nodeAt(r, parts[1], 0);
    const st = T.traceStats(r.t, r.v[nd]);
    assert.ok(st.max > 9.0 && st.max < 9.5, 'pico ' + st.max.toFixed(3));
    assert.ok(st.min > -0.05, 'mínimo ' + st.min.toFixed(4));
  });

  await test('generador: seno, cuadrada y triangular con su amplitud, offset y periodo', () => {
    const g = { wave: 'sine', freq: 100, amp: 2, offset: 1 };
    assert.ok(Math.abs(M.fgenValue(g, 0) - 1) < 1e-12);
    assert.ok(Math.abs(M.fgenValue(g, 0.0025) - 3) < 1e-9);
    assert.equal(M.fgenValue({ ...g, wave: 'square' }, 0.001), 3);
    assert.equal(M.fgenValue({ ...g, wave: 'square' }, 0.006), -1);
    assert.ok(Math.abs(M.fgenValue({ ...g, wave: 'triangle' }, 0.0025) - 3) < 1e-9);
    assert.ok(Math.abs(M.fgenValue({ ...g, wave: 'triangle' }, 0.0075) + 1) < 1e-9);
  });

  await test('LED con onda cuadrada: se enciende en la mitad alta y se apaga en la baja', () => {
    const { c, parts } = series({ type: 'fgen', extra: { wave: 'square', freq: 10, amp: 2.5, offset: 2.5 } },
      [{ type: 'resistor', value: 220 }, { type: 'led', extra: { color: 'red' } }]);
    const r = T.transient(c, { tEnd: 0.2 });
    assert.ok(r.ok, r.error);
    const iD = r.i.get(parts[1].id);
    const st = T.traceStats(r.t, iD);
    assert.ok(st.max > 0.010 && st.max < 0.016, 'corriente alta ' + (st.max * 1000).toFixed(2) + ' mA');
    assert.ok(st.min < 1e-5, 'corriente baja ' + st.min);
  });

  await test('el paso de tiempo respeta 60 muestras por periodo del generador', () => {
    const { c } = series({ type: 'fgen', extra: { freq: 1000 } }, [{ type: 'resistor', value: 100 }]);
    assert.ok(T.pickStep(c, 0.01) <= 1 / 60000 + 1e-12);
  });

  await test('continua: el condensador es un abierto y la bobina un cable', () => {
    const rc = series({ type: 'vsource', value: 9 }, [{ type: 'resistor', value: 1000 }, { type: 'capacitor', value: 1e-6 }]);
    const r1 = S.simulate(rc.c);
    assert.ok(r1.ok, r1.error);
    assert.ok(Math.abs(r1.el.get(rc.parts[0].id).i) < 1e-6, 'no pasa corriente');
    assert.ok(Math.abs(r1.el.get(rc.parts[1].id).v - 9) < 1e-3, 'el condensador ve los 9 V');
    const rl = series({ type: 'vsource', value: 9 }, [{ type: 'resistor', value: 1000 }, { type: 'inductor', value: 1e-3 }]);
    const r2 = S.simulate(rl.c);
    assert.ok(r2.ok, r2.error);
    assert.ok(Math.abs(r2.el.get(rl.parts[0].id).i - 0.009) < 1e-9, 'la bobina deja pasar 9 mA');
  });

  /* ---------- polímetro ---------- */
  function divider(mode) {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0); v.value = 9;
    const r1 = M.addComp(c, 'resistor', 0, 0); r1.value = 1000;
    const r2 = M.addComp(c, 'resistor', 0, 0); r2.value = 2000;
    const g = M.addComp(c, 'ground', 0, 0);
    const m = M.addComp(c, 'meter', 0, 0, { mode });
    const w = (a, pa, b, pb) => M.addWire(c, { comp: a.id, pin: pa }, { comp: b.id, pin: pb });
    w(v, 0, r1, 0);
    if (mode === 'A') { w(r1, 1, m, 0); w(m, 1, r2, 0); } else { w(r1, 1, r2, 0); w(m, 0, r2, 0); w(m, 1, g, 0); }
    w(r2, 1, g, 0); w(v, 1, g, 0);
    return { c, m };
  }

  await test('polímetro V: lee la tensión entre sus puntas sin cargar el circuito', () => {
    const { c, m } = divider('V');
    const r = S.simulate(c);
    assert.ok(Math.abs(r.el.get(m.id).reading - 6) < 1e-9);
  });

  await test('polímetro A: en serie, lee la corriente de la rama', () => {
    const { c, m } = divider('A');
    const r = S.simulate(c);
    assert.ok(Math.abs(r.el.get(m.id).reading - 0.003) < 1e-12);
  });

  await test('polímetro Ω: apaga las fuentes y mide R1 ∥ R2', () => {
    const { c, m } = divider('Ω');
    const r = S.simulate(c);
    assert.ok(Math.abs(r.el.get(m.id).reading - 2000 / 3) < 1e-6, String(r.el.get(m.id).reading));
  });

  await test('polímetro Ω: entre dos puntos sin camino lee «abierto»', () => {
    const c = M.newCircuit();
    const r1 = M.addComp(c, 'resistor', 0, 0);
    const r2 = M.addComp(c, 'resistor', 0, 0);
    const m = M.addComp(c, 'meter', 0, 0, { mode: 'Ω' });
    M.addWire(c, { comp: m.id, pin: 0 }, { comp: r1.id, pin: 0 });
    M.addWire(c, { comp: m.id, pin: 1 }, { comp: r2.id, pin: 0 });
    assert.equal(S.ohmmeter(c, m), Infinity);
  });

  /* ---------- guardado ---------- */
  await test('las piezas nuevas sobreviven a guardar y cargar, con sus ajustes', () => {
    const c = M.newCircuit();
    M.addComp(c, 'capacitor', 10, 20);
    M.addComp(c, 'fgen', 0, 0, { wave: 'square', freq: 1000, amp: 3, offset: 1.5 });
    M.addComp(c, 'meter', 0, 0, { mode: 'Ω' });
    const back = store.sane(JSON.parse(JSON.stringify(c)));
    const types = back.comps.map(x => x.type).sort();
    assert.deepEqual(types, ['capacitor', 'fgen', 'meter']);
    const g = back.comps.find(x => x.type === 'fgen');
    assert.deepEqual([g.wave, g.freq, g.amp, g.offset], ['square', 1000, 3, 1.5]);
    assert.equal(back.comps.find(x => x.type === 'meter').mode, 'Ω');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e); process.exit(1); });
