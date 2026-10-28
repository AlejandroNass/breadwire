/* Traza del 555 en el transitorio (plan 06 · N-19) — el instrumento, no el modelo.

   Existe porque el 555 se intentó meter en el motor dos veces a ciegas y las dos
   se revirtió: la segunda ya no daba error, pero el astable oscilaba a 50 Hz
   donde tenían que salir trece, y no había forma de ver POR QUÉ. Esto imprime,
   paso a paso, lo que el motor cree que pasa:

     t · OUT · tensión del condensador · estado del biestable · si descarga

   y lo compara con la rampa que debería haber (`astableOut`), diciendo en qué
   paso se separan. **No toca nada**: monta el astable en memoria, llama a
   `transient()` y lee las trazas que devuelve.

   Uso:  node tools/trace-555.cjs
         node tools/trace-555.cjs --todo      (todas las muestras, no una de cada N)
         node tools/trace-555.cjs --rapido    (1 kΩ + 1 kΩ + 100 nF: 4,8 kHz)

   El montaje es el astable de libro:
        VCC ── R1 ──┬── DISCH (7)
                    └── R2 ──┬── TRIG (2) ── THRESH (6) ──┬── C ── GND
                             └────────────────────────────┘
   con RESET a VCC y OUT con una carga de 10 kΩ a masa (para que la salida
   tenga algo colgado y se pueda medir).
*/
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

const TODO = process.argv.includes('--todo');
const RAPIDO = process.argv.includes('--rapido');

(async () => {
  const M = await at('js/sim/model.js');
  const T = await at('js/sim/transient.js');
  const N = await at('js/parts/ne555.js');

  const r1 = RAPIDO ? 1e3 : 10e3;
  const r2 = RAPIDO ? 1e3 : 47e3;
  const c = RAPIDO ? 100e-9 : 1e-6;
  const vcc = 9;
  const esperado = N.astable(r1, r2, c);

  /* ---------- el montaje ---------- */
  const k = M.newCircuit();
  const g = M.addComp(k, 'ground', 0, 0);
  const v = M.addComp(k, 'vsource', 0, 0, { value: vcc });
  const u = M.addComp(k, 'ne555', 0, 0, { vcc });
  const R1 = M.addComp(k, 'resistor', 0, 0, { value: r1 });
  const R2 = M.addComp(k, 'resistor', 0, 0, { value: r2 });
  const C1 = M.addComp(k, 'capacitor', 0, 0, { value: c });
  const RL = M.addComp(k, 'resistor', 0, 0, { value: 10e3 });
  const w = (a, pa, b, pb) => M.addWire(k, { comp: a.id, pin: pa }, { comp: b.id, pin: pb });

  w(v, 0, u, 7);   /* VCC → pata 8 (VCC) */
  w(v, 0, u, 3);   /* VCC → pata 4 (RESET) */
  w(v, 1, g, 0);   /* masa de la fuente */
  w(u, 0, g, 0);   /* pata 1 (GND) */
  w(v, 0, R1, 0);  /* VCC → R1 */
  w(R1, 1, u, 6);  /* R1 → pata 7 (DISCH) */
  w(R1, 1, R2, 0); /* R1 → R2 */
  w(R2, 1, u, 1);  /* R2 → pata 2 (TRIG) */
  w(R2, 1, u, 5);  /* R2 → pata 6 (THRESH) */
  w(R2, 1, C1, 0); /* R2 → C */
  w(C1, 1, g, 0);  /* C → masa */
  w(u, 2, RL, 0);  /* pata 3 (OUT) → carga */
  w(RL, 1, g, 0);

  const nets = M.buildNets(k);
  const nOut = nets.of.get(u.id + ':2');
  const nCap = nets.of.get(C1.id + ':0');

  const tEnd = RAPIDO ? 0.01 : 0.4;
  const res = T.transient(k, { tEnd, points: 20000 });
  if (!res.ok) {
    console.log('el transitorio falló: ' + res.error);
    process.exit(1);
  }

  const cap = res.v[nCap];
  const out = res.v[nOut];
  const paso = TODO ? 1 : Math.max(1, Math.floor(res.t.length / 40));

  console.log(`R1 = ${r1 / 1e3} kΩ · R2 = ${r2 / 1e3} kΩ · C = ${c * 1e6} µF · Vcc = ${vcc} V`);
  console.log(`fórmula: T = ${(esperado.period * 1e3).toFixed(2)} ms · f = ${esperado.freq.toFixed(1)} Hz · ` +
    `t_alto = ${(esperado.tHigh * 1e3).toFixed(2)} ms · t_bajo = ${(esperado.tLow * 1e3).toFixed(2)} ms`);
  console.log(`motor: dt = ${(res.dt * 1e6).toFixed(1)} µs · ${res.steps} pasos · ${res.t.length} muestras\n`);

  console.log('      t (ms)    OUT     V(C)   esperado   umbrales');
  const lo = vcc / 3, hi = 2 * vcc / 3;
  for (let i = 0; i < res.t.length; i += paso) {
    const t = res.t[i];
    const e = N.astableOut(t, { r1, r2, c }) ? vcc : 0;
    /* La rampa esperada, sin estado: se compara con el condensador. */
    const marca = Math.abs(out[i] - e) > 0.5 ? '  ← OUT se separa' : '';
    console.log(
      `${(t * 1e3).toFixed(3).padStart(10)}  ${out[i].toFixed(1).padStart(5)}  ` +
      `${cap[i].toFixed(3).padStart(7)}   ${String(e).padStart(6)}   ` +
      `[${lo.toFixed(1)} … ${hi.toFixed(1)}]${marca}`);
  }

  /* ---------- resumen: qué mide de verdad ---------- */
  /* Se mide a partir del primer periodo: la muestra 0 es «todo en reposo» y en
     el primer paso RESET todavía vale 0 (la alimentación acaba de llegar), así
     que la salida arranca un paso abajo. Eso no es un fallo del modelo. */
  const desde = res.t.findIndex(t => t >= esperado.period * 1.2);
  const st = T.traceStats(res.t, out, desde);
  const capTarde = cap.subarray(desde);
  console.log('\nOUT: ' + (st.freq ? `f = ${st.freq.toFixed(2)} Hz (fórmula ${esperado.freq.toFixed(2)}, ` +
    `${(((st.freq - esperado.freq) / esperado.freq) * 100).toFixed(1)} %)` : 'no oscila'));
  console.log(`V(C): mín ${Math.min(...capTarde).toFixed(3)} V · máx ${Math.max(...capTarde).toFixed(3)} V ` +
    `(debería quedarse entre ${lo.toFixed(2)} y ${hi.toFixed(2)})`);

  /* Dónde se separa la salida del motor de la de la fórmula, ya asentado. */
  let primera = -1;
  for (let i = Math.max(1, desde); i < res.t.length; i++) {
    const e = N.astableOut(res.t[i], { r1, r2, c }) ? vcc : 0;
    if (Math.abs(out[i] - e) > 0.5) { primera = i; break; }
  }
  console.log(primera < 0
    ? 'la salida sigue a la fórmula en toda la ventana'
    : `la salida se separa de la fórmula en t = ${(res.t[primera] * 1e3).toFixed(3)} ms`);
})();
