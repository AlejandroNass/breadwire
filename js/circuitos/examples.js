/* ============================================================
   Circuitos · ejemplos de clase
   ------------------------------------------------------------
   Los montajes típicos de Circuitos 1 (CC) y Circuitos 2 (CA). Cada
   ejemplo dice en qué análisis se abre y a qué frecuencia. Las fuentes
   van en vertical con el «+» arriba (giro de 90°).
   ============================================================ */

import { newCircuit, addComp, addWire } from '../sim/model.js';

const link = (c, a, ap, b, bp) => addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
const up = { rot: 90 };

/* Divisor de tensión: V(R2) = 12 · 1k / 3k = 4 V. */
function divisor() {
  const c = newCircuit();
  const v = addComp(c, 'vsource', 200, 400, { value: 12, ...up });
  const r1 = addComp(c, 'resistor', 340, 300, { value: 2000 });
  const r2 = addComp(c, 'resistor', 480, 400, { value: 1000, ...up });
  const g = addComp(c, 'ground', 340, 540);
  link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 1, g, 0); link(c, v, 1, g, 0);
  return c;
}

/* Dos mallas con dos fuentes: el ejercicio de mallas y nodos de siempre. */
function mallas() {
  const c = newCircuit();
  const v1 = addComp(c, 'vsource', 160, 400, { value: 10, ...up });
  const r1 = addComp(c, 'resistor', 290, 300, { value: 2000 });
  const r3 = addComp(c, 'resistor', 420, 400, { value: 1000, ...up });
  const r2 = addComp(c, 'resistor', 550, 300, { value: 4000 });
  const v2 = addComp(c, 'vsource', 680, 400, { value: 6, ...up });
  const g = addComp(c, 'ground', 420, 540);
  link(c, v1, 0, r1, 0); link(c, r1, 1, r3, 0); link(c, r3, 0, r2, 0); link(c, r2, 1, v2, 0);
  link(c, v1, 1, g, 0); link(c, r3, 1, g, 0); link(c, v2, 1, g, 0);
  return c;
}

/* Thévenin: la carga RL ve una fuente de Thévenin. Pulsa el nodo de
   arriba de RL en «Nodos» para ver Vth y Zth. */
function thevenin() {
  const c = newCircuit();
  const v = addComp(c, 'vsource', 160, 400, { value: 12, ...up });
  const r1 = addComp(c, 'resistor', 290, 300, { value: 4000 });
  const r2 = addComp(c, 'resistor', 420, 400, { value: 6000, ...up });
  const r3 = addComp(c, 'resistor', 550, 300, { value: 3000 });
  const rl = addComp(c, 'resistor', 680, 400, { value: 2000, ...up });
  const g = addComp(c, 'ground', 420, 540);
  link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 0, r3, 0); link(c, r3, 1, rl, 0);
  link(c, v, 1, g, 0); link(c, r2, 1, g, 0); link(c, rl, 1, g, 0);
  return c;
}

/* Fuente de corriente en paralelo con dos resistencias (divisor de
   corriente). */
function corriente() {
  const c = newCircuit();
  const i = addComp(c, 'isource', 200, 400, { value: 0.01, ...up });
  const r1 = addComp(c, 'resistor', 360, 400, { value: 300, ...up });
  const r2 = addComp(c, 'resistor', 500, 400, { value: 600, ...up });
  const g = addComp(c, 'ground', 360, 540);
  link(c, i, 0, r1, 0); link(c, r1, 0, r2, 0);
  link(c, i, 1, g, 0); link(c, r1, 1, g, 0); link(c, r2, 1, g, 0);
  return c;
}

/* RLC serie a 60 Hz: impedancia, desfase y triángulo de potencias. */
function rlcSerie() {
  const c = newCircuit();
  const v = addComp(c, 'vac', 180, 400, { value: 120, phase: 0, ...up });
  const r = addComp(c, 'resistor', 310, 300, { value: 10 });
  const l = addComp(c, 'inductor', 450, 300, { value: 0.05 });
  const k = addComp(c, 'capacitor', 590, 400, { value: 200e-6, ...up });
  const g = addComp(c, 'ground', 380, 540);
  link(c, v, 0, r, 0); link(c, r, 1, l, 0); link(c, l, 1, k, 0); link(c, k, 1, g, 0); link(c, v, 1, g, 0);
  return c;
}

/* Filtro RC paso bajo a su frecuencia de corte (1,59 kHz): la salida
   vale 0,707 de la entrada y va 45° atrasada. */
function rcFiltro() {
  const c = newCircuit();
  const v = addComp(c, 'vac', 200, 400, { value: 10, phase: 0, ...up });
  const r = addComp(c, 'resistor', 340, 300, { value: 1000 });
  const k = addComp(c, 'capacitor', 480, 400, { value: 100e-9, ...up });
  const g = addComp(c, 'ground', 340, 540);
  link(c, v, 0, r, 0); link(c, r, 1, k, 0); link(c, k, 1, g, 0); link(c, v, 1, g, 0);
  return c;
}

/* Corrección del factor de potencia: un motor Z = 8 + j6 Ω (fp 0,8 en
   atraso) y un condensador en paralelo que lo sube a casi 1. */
function factorPotencia() {
  const c = newCircuit();
  const v = addComp(c, 'vac', 180, 400, { value: 120, phase: 0, ...up });
  const z = addComp(c, 'impedance', 380, 400, { value: 8, reac: 6, ...up });
  const k = addComp(c, 'capacitor', 540, 400, { value: 130e-6, ...up });
  const g = addComp(c, 'ground', 380, 540);
  link(c, v, 0, z, 0); link(c, z, 0, k, 0);
  link(c, v, 1, g, 0); link(c, z, 1, g, 0); link(c, k, 1, g, 0);
  return c;
}

/* Dos fuentes de alterna desfasadas 90°: análisis nodal con fasores. */
function dosFuentes() {
  const c = newCircuit();
  const v1 = addComp(c, 'vac', 160, 400, { value: 10, phase: 0, ...up });
  const r = addComp(c, 'resistor', 290, 300, { value: 4 });
  const l = addComp(c, 'inductor', 420, 400, { value: 0.01, ...up });
  const k = addComp(c, 'capacitor', 550, 300, { value: 470e-6 });
  const v2 = addComp(c, 'vac', 680, 400, { value: 5, phase: 90, ...up });
  const g = addComp(c, 'ground', 420, 540);
  link(c, v1, 0, r, 0); link(c, r, 1, l, 0); link(c, l, 0, k, 0); link(c, k, 1, v2, 0);
  link(c, v1, 1, g, 0); link(c, l, 1, g, 0); link(c, v2, 1, g, 0);
  return c;
}


/* Fuente trifásica en estrella equilibrada (V6.02): 220 V de fase y 100 Ω
   por fase. La tensión de línea es √3·220 = 381 V, la corriente de fase
   220/100 = 2,2 A y la potencia total 3·220²/100 = 1 452 W. */
function trifasicaEstrella() {
  const c = newCircuit();
  const ts = addComp(c, 'trifasica', 200, 400, { value: 220, phase: 0 });
  const r1 = addComp(c, 'resistor', 400, 320, { value: 100 });
  const r2 = addComp(c, 'resistor', 400, 420, { value: 100 });
  const r3 = addComp(c, 'resistor', 400, 520, { value: 100 });
  const g = addComp(c, 'ground', 200, 540);
  link(c, ts, 0, r1, 0); link(c, r1, 1, ts, 3);
  link(c, ts, 1, r2, 0); link(c, r2, 1, ts, 3);
  link(c, ts, 2, r3, 0); link(c, r3, 1, ts, 3);
  link(c, ts, 3, g, 0);
  return c;
}

/* Dos bobinas acopladas en serie y en el mismo sentido (V6.02): k = 0,5,
   L1 = 100 mH y L2 = 400 mH → M = k·√(L1·L2) = 100 mH y la inductancia
   que ve la fuente es L1 + L2 + 2M = 0,7 H. */
function bobinasAcopladas() {
  const c = newCircuit();
  const v = addComp(c, 'vac', 180, 400, { value: 10, phase: 0, ...up });
  const l1 = addComp(c, 'inductor', 340, 300, { value: 0.1 });
  const l2 = addComp(c, 'inductor', 500, 300, { value: 0.4 });
  const g = addComp(c, 'ground', 340, 540);
  l1.couple = l2.id;
  l1.k = 0.5;
  link(c, v, 0, l1, 0); link(c, l1, 1, l2, 0); link(c, l2, 1, g, 0); link(c, v, 1, g, 0);
  return c;
}


/* Escalera de tres resistencias (V6.02, Circuitos 1): 12 V con 1k, 1k y 2k.
   La tensión del último nudo es 12 · (1k ∥ 2k)/(1k + 1k ∥ 2k) · … y se
   comprueba contra el motor en `tests/circuitos-libro.test.js`. */
function escalera() {
  const c = newCircuit();
  const v = addComp(c, 'vsource', 160, 400, { value: 12, ...up });
  const r1 = addComp(c, 'resistor', 300, 300, { value: 1000 });
  const r2 = addComp(c, 'resistor', 440, 400, { value: 1000, ...up });
  const r3 = addComp(c, 'resistor', 580, 300, { value: 2000 });
  const g = addComp(c, 'ground', 440, 540);
  link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0); link(c, r2, 0, r3, 0);
  link(c, r3, 1, g, 0); link(c, r2, 1, g, 0); link(c, v, 1, g, 0);
  return c;
}

/* Superposición (V6.02, Circuitos 1): dos fuentes de continua y dos
   resistencias en un nudo. Se apaga una, se suma, y sale lo mismo que con
   las dos puestas —el motor lo resuelve de una vez y el panel lo explica
   paso a paso—. */
function superposicion() {
  const c = newCircuit();
  const v1 = addComp(c, 'vsource', 160, 400, { value: 10, ...up });
  const r1 = addComp(c, 'resistor', 300, 300, { value: 1000 });
  const v2 = addComp(c, 'vsource', 440, 400, { value: 5, ...up });
  const r2 = addComp(c, 'resistor', 580, 300, { value: 1000 });
  const rl = addComp(c, 'resistor', 440, 520, { value: 1000, ...up });
  const g = addComp(c, 'ground', 440, 640);
  /* Las dos fuentes entran al MISMO nudo por su resistencia y la carga
     cuelga de ese nudo: V = (V1/R1 + V2/R2)/(1/R1 + 1/R2 + 1/RL) = 5 V. */
  link(c, v1, 0, r1, 0); link(c, r1, 1, rl, 0);
  link(c, v2, 0, r2, 0); link(c, r2, 1, rl, 0);
  link(c, rl, 1, g, 0);
  link(c, v1, 1, g, 0); link(c, v2, 1, g, 0);
  return c;
}

/* Máxima transferencia de potencia (V6.02, Circuitos 1): una fuente de
   12 V con 2 kΩ internos y una carga igual a la interna. La carga se
   lleva 12²/(4·2000) = 18 mW, que es el máximo. */
function maximaTransferencia() {
  const c = newCircuit();
  const v = addComp(c, 'vsource', 160, 400, { value: 12, ...up });
  const rs = addComp(c, 'resistor', 300, 300, { value: 2000 });
  const rl = addComp(c, 'resistor', 440, 400, { value: 2000, ...up });
  const g = addComp(c, 'ground', 440, 540);
  link(c, v, 0, rs, 0); link(c, rs, 1, rl, 0); link(c, rl, 1, g, 0); link(c, v, 1, g, 0);
  return c;
}

/* Puente de Wheatstone equilibrado (V6.02, Circuitos 1): 1k/2k en un lado
   y 1k/2k en el otro. La diferencia entre los dos nudos medios es 0 V, que
   es lo que se busca cuando se equilibra un puente de verdad. */
function wheatstone() {
  const c = newCircuit();
  const v = addComp(c, 'vsource', 160, 400, { value: 9, ...up });
  const r1 = addComp(c, 'resistor', 300, 300, { value: 1000 });
  const r2 = addComp(c, 'resistor', 440, 400, { value: 2000, ...up });
  const r3 = addComp(c, 'resistor', 300, 500, { value: 1000 });
  const r4 = addComp(c, 'resistor', 440, 300, { value: 2000 });
  const g = addComp(c, 'ground', 160, 540);
  link(c, v, 0, r1, 0); link(c, r1, 1, r2, 0);
  link(c, v, 0, r3, 0); link(c, r3, 1, r4, 0);
  link(c, v, 1, g, 0); link(c, r2, 1, g, 0); link(c, r4, 1, g, 0);
  return c;
}

export const EXAMPLES = [
  { id: 'divisor', name: 'Divisor de tensión', mode: 'dc', build: divisor },
  { id: 'mallas', name: 'Dos mallas, dos fuentes', mode: 'dc', build: mallas },
  { id: 'thevenin', name: 'Equivalente de Thévenin', mode: 'dc', build: thevenin },
  { id: 'corriente', name: 'Divisor de corriente', mode: 'dc', build: corriente },
  { id: 'rlc', name: 'RLC serie a 60 Hz', mode: 'ac', freq: 60, build: rlcSerie },
  { id: 'rc', name: 'Filtro RC a su frecuencia de corte', mode: 'ac', freq: 1591.55, build: rcFiltro },
  { id: 'fp', name: 'Corrección del factor de potencia', mode: 'ac', freq: 60, build: factorPotencia },
  { id: 'dosfuentes', name: 'Dos fuentes de alterna desfasadas', mode: 'ac', freq: 60, build: dosFuentes },
  { id: 'trifasica', name: 'Estrella trifásica equilibrada', mode: 'ac', freq: 60, build: trifasicaEstrella },
  { id: 'acoplamiento', name: 'Dos bobinas acopladas en serie', mode: 'ac', freq: 60, build: bobinasAcopladas },
  { id: 'escalera', name: 'Escalera de tres resistencias', mode: 'dc', build: escalera },
  { id: 'superposicion', name: 'Superposición con dos fuentes', mode: 'dc', build: superposicion },
  { id: 'maxima', name: 'Máxima transferencia de potencia', mode: 'dc', build: maximaTransferencia },
  { id: 'wheatstone', name: 'Puente de Wheatstone equilibrado', mode: 'dc', build: wheatstone }
];
