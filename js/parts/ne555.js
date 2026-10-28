// @ts-check
/* ============================================================
   El 555 (plan 06 · N-17) — BASE
   ------------------------------------------------------------
   Las cuentas del NE555 en sus dos montajes de libro, para el panel de
   la pieza y para el modelo de simulación que falta:

     · astable:  t_alto = 0,693·(R1 + R2)·C,  t_bajo = 0,693·R2·C,
                 f = 1,44 / ((R1 + 2·R2)·C), ciclo = t_alto / T
     · monoestable: t = 1,1·R·C

   Y un modelo de COMPORTAMIENTO del astable en el tiempo (umbrales de
   1/3 y 2/3 de Vcc sobre la carga del condensador), que es la base del
   modelo transitorio del Simulador (`js/sim/transient.js`).
   ============================================================ */

const LN2 = Math.LN2;   // 0,693

export function astable(r1, r2, c) {
  if (!(r1 > 0 && r2 > 0 && c > 0)) return null;
  const tHigh = LN2 * (r1 + r2) * c;
  const tLow = LN2 * r2 * c;
  const T = tHigh + tLow;
  return { tHigh, tLow, period: T, freq: 1 / T, duty: tHigh / T };
}

export function monostable(r, c) {
  if (!(r > 0 && c > 0)) return null;
  return { width: 1.1 * r * c };
}

/* R1 y R2 para una frecuencia y un ciclo de trabajo (> 50 % en el astable
   clásico) con un C dado. */
export function designAstable(freq, duty, c) {
  if (!(freq > 0 && c > 0 && duty > 0.5 && duty < 1)) return null;
  const T = 1 / freq;
  const r2 = (1 - duty) * T / (LN2 * c);
  const r1 = duty * T / (LN2 * c) - r2;
  return r1 > 0 ? { r1, r2 } : null;
}

/* Simulación de comportamiento del astable: tensión del condensador y
   salida, paso fijo `dt`, durante `tEnd`. Arranca descargado (el primer
   ciclo es más largo, como en el real). */
export function simulateAstable({ r1, r2, c, vcc = 9, tEnd, dt }) {
  const a = astable(r1, r2, c);
  if (!a) return null;
  tEnd = tEnd || a.period * 4;
  dt = dt || a.period / 400;
  const lo = vcc / 3, hi = 2 * vcc / 3;
  let vc = 0, out = 1;
  const t = [], vC = [], vOut = [];
  for (let k = 0; k * dt <= tEnd; k++) {
    t.push(k * dt); vC.push(vc); vOut.push(out ? vcc : 0);
    if (out) {   // carga por R1 + R2 hacia Vcc
      vc += (vcc - vc) * (1 - Math.exp(-dt / ((r1 + r2) * c)));
      if (vc >= hi) out = 0;
    } else {     // descarga por R2 hacia 0
      vc -= vc * (1 - Math.exp(-dt / (r2 * c)));
      if (vc <= lo) out = 1;
    }
  }
  return { t, vC, vOut, expected: a };
}
