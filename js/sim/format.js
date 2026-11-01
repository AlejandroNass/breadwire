/* ============================================================
   Simulador · formato de números y valores
   ------------------------------------------------------------
   Un simulador se lee por los números: 4,5 V, 7,4 mA, 33 mW. Aquí
   viven las dos funciones que los escriben, para que el esquemático,
   el panel y la vista 2D digan exactamente lo mismo.
   ============================================================ */

import { LED_COLORS, ne555Params } from './model.js';
import { astable } from '../parts/ne555.js';

/* Tres cifras significativas, sin ceros de más. */
function sig(n, digits = 3) {
  if (!isFinite(n)) return '—';
  if (n === 0) return '0';
  const a = Math.abs(n);
  if (a >= 100) return String(Math.round(n));
  if (a >= 10) return String(Math.round(n * 10) / 10);
  return String(Math.round(n * 100) / 100);
}

/* 0,0045 → «4.5 mA». */
export function si(value, unit = '') {
  if (value == null || !isFinite(value)) return '—';
  const a = Math.abs(value);
  let out;
  if (a === 0) out = '0';
  else if (a >= 1e6) out = sig(value / 1e6) + ' M';
  else if (a >= 1e3) out = sig(value / 1e3) + ' k';
  else if (a >= 1) out = sig(value) + ' ';
  else if (a >= 1e-3) out = sig(value * 1e3) + ' m';
  else if (a >= 1e-6) out = sig(value * 1e6) + ' µ';
  else out = value.toExponential(2) + ' ';
  return (out + unit).trim();
}

/* Por debajo de 1 µV o 1 nA es ruido numérico (la conductancia mínima
   de los condensadores, el redondeo): se enseña como 0, que es lo que
   marcaría un polímetro. */
export const fmtV = v => si(Math.abs(v) < 1e-6 ? 0 : v, 'V');
export const fmtI = i => si(Math.abs(i) < 1e-9 ? 0 : i, 'A');
export const fmtP = p => si(p, 'W');
export const fmtR = r => si(r, 'Ω');

/* Valor de placa de un componente, para la etiqueta del esquema. */
export function compValue(comp) {
  switch (comp.type) {
    case 'resistor': return fmtR(comp.value);
    case 'vsource': return fmtV(comp.value);
    case 'isource': return fmtI(comp.value);
    case 'diode': return fmtV(comp.value);
    case 'led': {
      const c = LED_COLORS[comp.color] || LED_COLORS.red;
      return fmtV(comp.vf || c.vf);
    }
    case 'switch': return comp.closed ? 'cerrado' : 'abierto';
    case 'capacitor': return si(comp.value, 'F');
    case 'inductor': return si(comp.value, 'H');
    case 'fgen': {
      const amp = Number(comp.amp != null ? comp.amp : comp.value) || 0;
      return si(amp, 'V') + ' · ' + si(Number(comp.freq) || 0, 'Hz');
    }
    case 'meter': return comp.mode === 'A' ? 'A' : comp.mode === 'Ω' ? 'Ω' : 'V';
    /* El 555 no tiene un valor: lo que se pinta al lado es su frecuencia,
       que es lo que interesa del montaje. */
    case 'ne555': {
      const p = ne555Params(comp);
      const a = astable(p.r1, p.r2, p.c);
      return a ? si(a.freq, 'Hz') : '';
    }
    /* Entorno «Análisis de circuitos»: el fasor de la fuente y Z = R + jX. */
    case 'vac': return si(Number(comp.value) || 0, 'V') + ' ∠ ' + (Number(comp.phase) || 0) + '°';
    case 'iac': return si(Number(comp.value) || 0, 'A') + ' ∠ ' + (Number(comp.phase) || 0) + '°';
    case 'impedance': {
      const r = Number(comp.value) || 0, x = Number(comp.reac) || 0;
      return x ? `${sig(r)} ${x < 0 ? '−' : '+'} j${sig(Math.abs(x))} Ω` : fmtR(r);
    }
    /* V5.04: la admitancia en siemens y el factor de cada controlada, con
       su unidad. El operacional no tiene valor de placa: no se pinta. */
    case 'admittance': return si(Number(comp.value) || 0, 'S');
    case 'vcvs': return 'μ = ' + sig(Number(comp.value) || 0);
    case 'vccs': return 'g = ' + si(Number(comp.value) || 0, 'S');
    case 'ccvs': return 'r = ' + fmtR(Number(comp.value) || 0);
    case 'cccs': return 'β = ' + sig(Number(comp.value) || 0);
    case 'opamp': return '';
    default: return '';
  }
}

/* Medida de un componente ya simulado: «1.59 V · 7.4 mA». En una fuente
   de tensión la tensión ya está en el valor de placa, así que sólo se
   enseña la corriente (si no, «9 V» aparecía dos veces). */
export function compMeasure(el, comp) {
  if (!el || el.ideal || el.floating) return '';
  /* Quien resuelve con otro motor (el análisis fasorial) trae ya su
     rótulo escrito. */
  if (typeof el.label === 'string') return el.label;
  if (comp && (comp.type === 'vsource' || comp.type === 'fgen')) return fmtI(el.i);
  if (comp && comp.type === 'capacitor') return fmtV(el.v);
  if (comp && comp.type === 'inductor') return fmtI(el.i);
  if (comp && comp.type === 'meter') return meterText(el);
  return fmtV(el.v) + ' · ' + fmtI(el.i);
}

/* Pantalla del polímetro: «6.00 V», «3.00 mA», «667 Ω» u «OL» (fuera
   de escala: circuito abierto), como un polímetro de verdad. */
export function meterText(el) {
  if (!el || el.reading == null) return '—';
  if (el.mode === 'Ω') return el.reading === Infinity ? 'OL' : si(el.reading, 'Ω');
  if (el.mode === 'A') return si(el.reading, 'A');
  return si(el.reading, 'V');
}

/* ------------------------------------------------------------
   Código de colores de resistencias (IEC 60062)
   ------------------------------------------------------------
   Se usa en la vista 2D para pintar las bandas reales del cuerpo.
   ------------------------------------------------------------ */
const BANDS = [
  ['#1a1a1a', '#1a1a1a'], /* 0 negro */
  ['#7a4a1e', '#7a4a1e'], /* 1 marrón */
  ['#e03a3a', '#e03a3a'], /* 2 rojo */
  ['#ff8c1a', '#ff8c1a'], /* 3 naranja */
  ['#ffe14d', '#ffe14d'], /* 4 amarillo */
  ['#4ade80', '#4ade80'], /* 5 verde */
  ['#5b8cff', '#5b8cff'], /* 6 azul */
  ['#a855f7', '#a855f7'], /* 7 violeta */
  ['#9ca3af', '#9ca3af'], /* 8 gris */
  ['#f4f8ff', '#f4f8ff']  /* 9 blanco */
];

/* Devuelve los colores de las bandas (dígitos + multiplicador + tolerancia). */
export function resistorBands(value) {
  let v = Number(value);
  if (!isFinite(v) || v <= 0) return ['#1a1a1a', '#1a1a1a', '#7a4a1e', '#d4af37'];
  let exp = Math.floor(Math.log10(v)) - 1;
  let digits = Math.round(v / Math.pow(10, exp));
  if (digits >= 100) { digits = Math.round(digits / 10); exp += 1; }
  if (digits < 10) { digits *= 10; exp -= 1; }
  const d1 = Math.floor(digits / 10) % 10;
  const d2 = digits % 10;
  const mult = Math.max(0, Math.min(9, exp));
  return [BANDS[d1][0], BANDS[d2][0], BANDS[mult][0], '#d4af37'];
}
