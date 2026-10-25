/* ============================================================
   Simulador · circuitos de ejemplo
   ------------------------------------------------------------
   Cuatro montajes de libro para no empezar con el lienzo en blanco.
   Cada uno se construye desde cero con las mismas piezas que pone el
   usuario, así que se puede desmontar y cambiar a gusto.

   Los valores son los típicos de las prácticas de los libros de la
   carpeta `libros/` (Floyd cap. 5-7, Malvino cap. 4).
   ============================================================ */

import { newCircuit, addComp, addWire } from './model.js';

const link = (c, a, ap, b, bp) => addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });

/* LED con resistencia limitadora: el «hola mundo» de la electrónica. */
function ledCircuit() {
  const c = newCircuit();
  const g = addComp(c, 'ground', 200, 560);
  const v = addComp(c, 'vsource', 200, 420, { value: 9 });
  const r = addComp(c, 'resistor', 420, 220, { value: 1000 });
  const d = addComp(c, 'led', 640, 420, { color: 'red' });
  link(c, v, 0, r, 0);
  link(c, r, 1, d, 0);
  link(c, d, 1, v, 1);
  link(c, v, 1, g, 0);
  return c;
}

/* Divisor de tensión: la mitad de 9 V en el punto medio. */
function dividerCircuit() {
  const c = newCircuit();
  const g = addComp(c, 'ground', 200, 560);
  const v = addComp(c, 'vsource', 200, 420, { value: 9 });
  const r1 = addComp(c, 'resistor', 400, 220, { value: 1000 });
  const r2 = addComp(c, 'resistor', 400, 420, { value: 1000, rot: 90 });
  link(c, v, 0, r1, 0);
  link(c, r1, 1, r2, 0);
  link(c, r2, 1, g, 0);
  link(c, v, 1, g, 0);
  return c;
}

/* Dos LED en paralelo: la corriente se reparte (Floyd, cap. 6). */
function parallelCircuit() {
  const c = newCircuit();
  const g = addComp(c, 'ground', 220, 620);
  const v = addComp(c, 'vsource', 200, 420, { value: 9 });
  const r = addComp(c, 'resistor', 400, 420, { value: 470 });
  const d1 = addComp(c, 'led', 640, 280, { color: 'green' });
  const d2 = addComp(c, 'led', 640, 540, { color: 'blue' });
  link(c, v, 0, r, 0);
  link(c, r, 1, d1, 0);
  link(c, r, 1, d2, 0);
  link(c, d1, 1, g, 0);
  link(c, d2, 1, g, 0);
  link(c, v, 1, g, 0);
  return c;
}

/* Diodo de silicio con polarización directa (Malvino, cap. 4). */
function diodeCircuit() {
  const c = newCircuit();
  const g = addComp(c, 'ground', 200, 560);
  const v = addComp(c, 'vsource', 200, 420, { value: 5 });
  const r = addComp(c, 'resistor', 420, 220, { value: 220 });
  const d = addComp(c, 'diode', 640, 420, { value: 0.7 });
  link(c, v, 0, r, 0);
  link(c, r, 1, d, 0);
  link(c, d, 1, v, 1);
  link(c, v, 1, g, 0);
  return c;
}

/* Serie-paralelo: 220 Ω + (1 kΩ ∥ 1 kΩ) sobre 12 V. */
function seriesParallelCircuit() {
  const c = newCircuit();
  const g = addComp(c, 'ground', 220, 620);
  const v = addComp(c, 'vsource', 200, 420, { value: 12 });
  const r1 = addComp(c, 'resistor', 380, 220, { value: 220 });
  const r2 = addComp(c, 'resistor', 600, 400, { value: 1000, rot: 90 });
  const r3 = addComp(c, 'resistor', 780, 400, { value: 1000, rot: 90 });
  link(c, v, 0, r1, 0);
  link(c, r1, 1, r2, 0);
  link(c, r1, 1, r3, 0);
  link(c, r2, 1, g, 0);
  link(c, r3, 1, g, 0);
  link(c, v, 1, g, 0);
  return c;
}

/* ---------- plan 03 §R3: en el tiempo ---------- */

/* Carga de un condensador: τ = R·C = 0,1 s. El polímetro lee la tensión
   final y el osciloscopio enseña la curva V(1 − e^(−t/τ)). */
function rcChargeCircuit() {
  const c = newCircuit();
  const g = addComp(c, 'ground', 200, 600);
  const v = addComp(c, 'vsource', 200, 420, { value: 5 });
  const r = addComp(c, 'resistor', 420, 240, { value: 1000 });
  const k = addComp(c, 'capacitor', 640, 420, { value: 100e-6, rot: 90 });
  const m = addComp(c, 'meter', 860, 420, { mode: 'V', rot: 90 });
  link(c, v, 0, r, 0);
  link(c, r, 1, k, 0);
  link(c, k, 1, g, 0);
  link(c, m, 0, k, 0);
  link(c, m, 1, g, 0);
  link(c, v, 1, g, 0);
  return c;
}

/* Filtro RC paso bajo en su frecuencia de corte (159 Hz): la salida es
   1/√2 de la entrada y va 45° por detrás. Se ve con los dos canales. */
function lowPassCircuit() {
  const c = newCircuit();
  const g = addComp(c, 'ground', 200, 600);
  const f = addComp(c, 'fgen', 200, 420, { wave: 'sine', freq: 159, amp: 1, offset: 0, rot: 90 });
  const r = addComp(c, 'resistor', 420, 240, { value: 1000 });
  const k = addComp(c, 'capacitor', 640, 420, { value: 1e-6, rot: 90 });
  link(c, f, 0, r, 0);
  link(c, r, 1, k, 0);
  link(c, k, 1, g, 0);
  link(c, f, 1, g, 0);
  return c;
}

/* Rectificador de media onda con condensador de filtro: el diodo deja
   pasar los semiciclos positivos y el condensador los alisa (rizado). */
function rectifierCircuit() {
  const c = newCircuit();
  const g = addComp(c, 'ground', 200, 620);
  const f = addComp(c, 'fgen', 200, 420, { wave: 'sine', freq: 50, amp: 10, offset: 0, rot: 90 });
  const d = addComp(c, 'diode', 420, 240, { value: 0.7 });
  const k = addComp(c, 'capacitor', 640, 420, { value: 100e-6, rot: 90 });
  const r = addComp(c, 'resistor', 860, 420, { value: 1000, rot: 90 });
  link(c, f, 0, d, 0);
  link(c, d, 1, k, 0);
  link(c, d, 1, r, 0);
  link(c, k, 1, g, 0);
  link(c, r, 1, g, 0);
  link(c, f, 1, g, 0);
  return c;
}

export const EXAMPLES = [
  { id: 'led', name: 'LED con resistencia', build: ledCircuit },
  { id: 'divider', name: 'Divisor de tensión', build: dividerCircuit },
  { id: 'parallel', name: 'Dos LED en paralelo', build: parallelCircuit },
  { id: 'diode', name: 'Diodo en directa', build: diodeCircuit },
  { id: 'seriesParallel', name: 'Serie y paralelo', build: seriesParallelCircuit },
  { id: 'rcCharge', name: 'Carga de un condensador (RC)', build: rcChargeCircuit },
  { id: 'lowPass', name: 'Filtro RC paso bajo', build: lowPassCircuit },
  { id: 'rectifier', name: 'Rectificador de media onda', build: rectifierCircuit }
];
