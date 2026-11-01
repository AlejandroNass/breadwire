/* Guardar el circuito del simulador analógico en el navegador.

   Hasta ahora `js/sim/` no tocaba `localStorage`: recargar borraba el
   circuito y era lo único del programa que perdía trabajo del usuario.
   Aquí va lo mínimo para que no se pierda, con dos reglas:

   1. **Se guarda lo que se ve, no el resultado.** Se guardan las piezas y
      los cables; las tensiones y corrientes se recalculan al abrir. Un
      resultado guardado envejecería en cuanto el solver cambie.
   2. **Lo que se lee se comprueba.** Un `localStorage` se corrompe (una
      pestaña cerrada a mitad de escritura, una versión vieja, alguien
      tocando las herramientas del navegador). Si lo que hay no tiene
      forma de circuito, se ignora y se arranca con el ejemplo: es mejor
      perder el circuito que quedarse con una pantalla en blanco.

   La clave lleva versión (`v1`): si algún día cambia la forma del
   circuito, se sube y los datos viejos se descartan solos. */

import { ne555Params } from './model.js';

export const CLAVE = 'wireboard.sim.v1';
export const VERSION = 1;

/* Lista blanca de tipos: lo que no está aquí **se descarta al cargar**, sin
   avisar. `ne555` entró el 28 oct (plan 06 · N-17) al añadir la pieza; sin
   esta línea el 555 se guardaba y desaparecía al recargar. */
const TIPOS = new Set(['vsource', 'isource', 'resistor', 'diode', 'led', 'switch', 'ground',
  'capacitor', 'inductor', 'fgen', 'meter', 'ne555']);
const ONDAS = new Set(['sine', 'square', 'triangle']);
const MODOS = new Set(['V', 'A', 'Ω']);
const num = (v, def) => (Number.isFinite(Number(v)) ? Number(v) : def);

function almacen() {
  try {
    const a = globalThis.localStorage;
    if (!a) return null;
    /* Safari en modo privado deja `localStorage` pero falla al escribir. */
    const sonda = CLAVE + '.probe';
    a.setItem(sonda, '1');
    a.removeItem(sonda);
    return a;
  } catch (_) {
    return null;
  }
}

/** ¿Esto tiene forma de circuito? Devuelve el circuito limpio o null. */
export function sane(circuito) {
  if (!circuito || typeof circuito !== 'object') return null;
  const comps = Array.isArray(circuito.comps) ? circuito.comps : null;
  const wires = Array.isArray(circuito.wires) ? circuito.wires : null;
  if (!comps || !wires) return null;
  const ids = new Set();
  const limpios = [];
  for (const c of comps) {
    if (!c || typeof c.id !== 'string' || !TIPOS.has(c.type)) continue;
    if (ids.has(c.id)) continue;
    ids.add(c.id);
    limpios.push({
      id: c.id,
      type: c.type,
      x: Number(c.x) || 0,
      y: Number(c.y) || 0,
      rot: [0, 90, 180, 270].includes(Number(c.rot)) ? Number(c.rot) : 0,
      ref: typeof c.ref === 'string' ? c.ref : '',
      value: Number.isFinite(Number(c.value)) ? Number(c.value) : undefined,
      ...(c.type === 'led' ? { color: typeof c.color === 'string' ? c.color : 'red' } : {}),
      ...(c.type === 'switch' ? { closed: c.closed !== false } : {}),
      ...(c.type === 'fgen' ? {
        wave: ONDAS.has(c.wave) ? c.wave : 'sine',
        freq: num(c.freq, 50) > 0 ? num(c.freq, 50) : 50,
        amp: num(c.amp, 5),
        offset: num(c.offset, 0)
      } : {}),
      ...(c.type === 'meter' ? { mode: MODOS.has(c.mode) ? c.mode : 'V' } : {}),
      /* Los cuatro números del 555 (plan 06 · N-17). Si faltan o no son
         números, vuelven al valor de partida: sin esto el 555 se guardaba
         sin R1, R2 ni C y al recargar salía con la frecuencia por defecto
         sin decir nada. */
      ...(c.type === 'ne555' ? ne555Params(c) : {})
    });
  }
  const cables = [];
  for (const w of wires) {
    if (!w || !w.a || !w.b) continue;
    if (!ids.has(w.a.comp) || !ids.has(w.b.comp)) continue;
    cables.push({
      id: typeof w.id === 'string' ? w.id : 'w' + cables.length,
      a: { comp: w.a.comp, pin: Number(w.a.pin) || 0 },
      b: { comp: w.b.comp, pin: Number(w.b.pin) || 0 }
    });
  }
  /* `seq` es lo que numera las piezas nuevas (R1, R2…). Si se perdió, se
     reconstruye del `ref` más alto para que no salgan dos R1. */
  const seq = {};
  for (const c of limpios) {
    const m = /^([A-Za-z]+)(\d+)$/.exec(c.ref || '');
    if (!m) continue;
    const k = m[1];
    seq[k] = Math.max(Number(seq[k]) || 0, Number(m[2]) || 0);
  }
  return { comps: limpios, wires: cables, seq };
}

/** Guarda el circuito. Devuelve true si de verdad se guardó. */
export function save(circuito) {
  const a = almacen();
  if (!a) return false;
  const limpio = sane(circuito);
  if (!limpio) return false;
  try {
    a.setItem(CLAVE, JSON.stringify({ v: VERSION, at: Date.now(), circuit: limpio }));
    return true;
  } catch (_) {
    /* Cuota llena: se pierde el guardado, no el circuito en pantalla. */
    return false;
  }
}

/** Lee el circuito guardado. `null` si no hay nada o no sirve. */
export function load() {
  const a = almacen();
  if (!a) return null;
  let data = null;
  try {
    const raw = a.getItem(CLAVE);
    if (!raw) return null;
    data = JSON.parse(raw);
  } catch (_) {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  /* **Migración** (V4.11): un guardado sin versión —de antes de que el
     campo existiera— o de una versión vieja se pasa por `sane()`, que ya
     rellena lo que falte y descarta lo que no conoce. Antes se tiraba sin
     decir nada, y el circuito del usuario desaparecía al recargar.
     Uno del **futuro** sí se rechaza: no se sabe qué significa, y leerlo a
     medias es peor que no leerlo. */
  const v = Number(data.v) || 0;
  if (v > VERSION) return null;
  return sane(data.circuit);
}

/** Cuándo se guardó, en milisegundos. `0` si no hay nada. */
export function savedAt() {
  const a = almacen();
  if (!a) return 0;
  try {
    const data = JSON.parse(a.getItem(CLAVE) || 'null');
    return data && data.v === VERSION ? Number(data.at) || 0 : 0;
  } catch (_) {
    return 0;
  }
}

/** Tira lo guardado (botón «Limpiar»). */
export function forget() {
  const a = almacen();
  if (!a) return false;
  try { a.removeItem(CLAVE); return true; } catch (_) { return false; }
}
