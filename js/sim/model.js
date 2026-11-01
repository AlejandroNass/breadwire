/* ============================================================
   Simulador · modelo del circuito
   ------------------------------------------------------------
   Piezas, cables y nodos. Nada de DOM: este módulo se puede probar
   suelto, y el solucionador (solver.js) trabaja solo con lo que sale
   de aquí.

   TEORÍA:
     · Voltaje, corriente, resistencia y ley de Ohm; serie y paralelo.
     · Análisis de nodos por tensiones.
     · Diodos: ecuación de Shockley y circuitos con diodos.

   Un NODO es un conjunto de terminales unidas por cables (y por los
   interruptores cerrados). Unir terminales es exactamente lo que hace
   un cable ideal: no hay caída de tensión en él.
   ============================================================ */

/* ---------- Tipos de componente ---------- */
export const DEVICES = {
  vsource: { pins: 2, prefix: 'V', unit: 'V', def: 9, label: 'Fuente de tensión' },
  isource: { pins: 2, prefix: 'I', unit: 'A', def: 0.01, label: 'Fuente de corriente' },
  resistor: { pins: 2, prefix: 'R', unit: 'Ω', def: 1000, label: 'Resistencia' },
  diode: { pins: 2, prefix: 'D', unit: 'V', def: 0.7, label: 'Diodo' },
  led: { pins: 2, prefix: 'D', unit: 'V', def: 2.0, label: 'LED' },
  switch: { pins: 2, prefix: 'S', unit: '', def: 0, label: 'Interruptor' },
  ground: { pins: 1, prefix: 'GND', unit: '', def: 0, label: 'Tierra' },
  /* Plan 03 §R3: piezas que almacenan energía (necesitan el análisis
     transitorio, `transient.js`), el generador de funciones y el
     polímetro. En continua el condensador es un circuito abierto y la
     bobina un cable; el generador vale su nivel medio. */
  capacitor: { pins: 2, prefix: 'C', unit: 'F', def: 100e-6, label: 'Condensador' },
  inductor: { pins: 2, prefix: 'L', unit: 'H', def: 10e-3, label: 'Bobina' },
  fgen: { pins: 2, prefix: 'G', unit: 'V', def: 5, label: 'Generador de funciones' },
  meter: { pins: 2, prefix: 'XMM', unit: '', def: 0, label: 'Polímetro' },
  /* El 555 (plan 06 · N-17). Ocho patas y, en vez de un `value`, sus
     cuatro números: R1, R2, C y Vcc. **No son piezas de fuera**: en modo
     comportamiento viven en el panel de la propia pieza y de ellos salen
     la frecuencia y el ciclo (`js/parts/ne555.js`). Cablear R1, R2 y C de
     verdad —y ver el condensador cargarse— es la tarea que queda. */
  ne555: { pins: 8, prefix: 'U', unit: '', def: 0, label: 'Temporizador 555' },
  /* Entorno «Análisis de circuitos» (análisis fasorial): fuentes de
     alterna como fasor (magnitud y fase) e impedancia genérica R + jX.
     El Simulador no las pone en su paleta ni las resuelve. */
  vac: { pins: 2, prefix: 'V', unit: 'V', def: 120, label: 'Fuente de tensión alterna' },
  iac: { pins: 2, prefix: 'I', unit: 'A', def: 1, label: 'Fuente de corriente alterna' },
  impedance: { pins: 2, prefix: 'Z', unit: 'Ω', def: 10, label: 'Impedancia' },
  /* V5.04: la admitancia (Y en siemens), las cuatro fuentes controladas
     y el operacional ideal. Las controladas tienen cuatro patas: 0 y 1 la
     salida, 2 y 3 el mando. El operacional, tres: +, − y salida. */
  admittance: { pins: 2, prefix: 'Y', unit: 'S', def: 0.01, label: 'Admitancia' },
  vcvs: { pins: 4, prefix: 'E', unit: '', def: 2, label: 'Tensión controlada por tensión' },
  vccs: { pins: 4, prefix: 'G', unit: 'S', def: 0.01, label: 'Corriente controlada por tensión' },
  ccvs: { pins: 4, prefix: 'H', unit: 'Ω', def: 1000, label: 'Tensión controlada por corriente' },
  cccs: { pins: 4, prefix: 'F', unit: '', def: 2, label: 'Corriente controlada por corriente' },
  opamp: { pins: 3, prefix: 'U', unit: '', def: 0, label: 'Amplificador operacional' },
  /* V5.06: transformador ideal. Cuatro patas —0 y 1 el primario, 2 y 3 el
     secundario— y `value` es la relación de espiras n = N₁/N₂. El real se
     monta con dos bobinas acopladas y su `r`; el autotransformador, con esas
     dos bobinas cableadas en serie. */
  transformer: { pins: 4, prefix: 'T', unit: '', def: 2, label: 'Transformador ideal' },
  /* V5.07: fuente trifásica. Cuatro patas —A, B, C y el neutro— y `value`
     es el valor eficaz de FASE; la de línea sale de multiplicar por √3. */
  trifasica: { pins: 4, prefix: 'TS', unit: 'V', def: 220, label: 'Fuente trifásica' }
};

/* Formas de onda del generador. */
export const WAVES = ['sine', 'square', 'triangle'];
/* Modos del polímetro: voltímetro, amperímetro, óhmetro. */
export const METER_MODES = ['V', 'A', 'Ω'];

/* Valores de partida del 555: 10 kΩ, 47 kΩ y 1 µF dan 13,9 Hz (un periodo
   de 72 ms), que se ve bien en el osciloscopio y es un montaje de libro. */
export const NE555_DEF = { r1: 10e3, r2: 47e3, c: 1e-6, vcc: 5 };

/* Los cuatro números del 555, saneados: lo que no sea un número positivo
   vuelve al valor por defecto. Una pieza guardada a medias no puede dejar
   el simulador con una frecuencia NaN. */
export function ne555Params(comp) {
  const p = {};
  for (const k of ['r1', 'r2', 'c', 'vcc']) {
    const v = Number(comp && comp[k]);
    p[k] = Number.isFinite(v) && v > 0 ? v : NE555_DEF[k];
  }
  return p;
}

/* ¿El 555 está **cableado** o es la caja negra del panel? Lo decide el montaje,
   no un ajuste: con TRIG (pata 2), THRESH (pata 6) y DISCH (pata 7) puestas hay
   astable de verdad —el condensador de fuera se carga y se descarga—; sin ellas,
   el 555 saca la onda de las fórmulas con las R y C del panel. Lo usan el
   transitorio, la continua y el panel, para que los tres digan lo mismo. */
export function ne555Cableado(comp, nets, live) {
  const n = (nets && nets.compNodes.get(comp.id)) || [];
  const vivo = nd => nd !== undefined && live.has(nd);
  return vivo(n[1]) && vivo(n[5]) && vivo(n[6]) && vivo(n[2]) && n[2] !== n[0];
}

/* Valor del generador en el instante `t` (segundos). `amp` es la
   amplitud de pico; `offset`, el nivel medio. */
export function fgenValue(c, t) {
  const amp = Number(c.amp != null ? c.amp : c.value) || 0;
  const f = Math.max(0, Number(c.freq) || 0);
  const off = Number(c.offset) || 0;
  if (!f) return off;
  const ph = (t * f) % 1;
  switch (c.wave) {
    case 'square': return off + (ph < 0.5 ? amp : -amp);
    case 'triangle': return off + amp * (ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4);
    default: return off + amp * Math.sin(2 * Math.PI * f * t);
  }
}

/* Colores de LED: tensión directa nominal y color de la luz. */
export const LED_COLORS = {
  red: { label: 'Rojo', vf: 1.8, rgb: '#ff4d4d', en: 'Red' },
  orange: { label: 'Ámbar', vf: 2.0, rgb: '#ff9f1c', en: 'Amber' },
  yellow: { label: 'Amarillo', vf: 2.1, rgb: '#ffe14d', en: 'Yellow' },
  green: { label: 'Verde', vf: 2.2, rgb: '#4ade80', en: 'Green' },
  blue: { label: 'Azul', vf: 3.2, rgb: '#5b8cff', en: 'Blue' },
  white: { label: 'Blanco', vf: 3.1, rgb: '#f4f8ff', en: 'White' }
};

export function newCircuit() {
  return { comps: [], wires: [], seq: {} };
}

function nextRef(circuit, type) {
  const p = DEVICES[type].prefix;
  circuit.seq[p] = (circuit.seq[p] || 0) + 1;
  return p + circuit.seq[p];
}

export function addComp(circuit, type, x, y, extra = {}) {
  const dev = DEVICES[type];
  if (!dev) throw new Error('tipo desconocido: ' + type);
  const c = {
    id: 'c' + Math.random().toString(36).slice(2, 9),
    type,
    x: Math.round(x),
    y: Math.round(y),
    rot: 0,
    ref: nextRef(circuit, type),
    value: dev.def,
    ...extra
  };
  if (type === 'led') c.color = c.color || 'red';
  if (type === 'switch') c.closed = c.closed !== false;
  if (type === 'ground') c.ref = 'GND';
  if (type === 'fgen') {
    c.wave = WAVES.includes(c.wave) ? c.wave : 'sine';
    c.freq = Number(c.freq) > 0 ? Number(c.freq) : 50;
    c.amp = Number.isFinite(Number(c.amp)) ? Number(c.amp) : c.value;
    c.offset = Number(c.offset) || 0;
  }
  if (type === 'meter') c.mode = METER_MODES.includes(c.mode) ? c.mode : 'V';
  /* El 555 trae sus cuatro números puestos: la pieza se pone y ya oscila,
     sin tener que rellenar nada. */
  if (type === 'ne555') Object.assign(c, ne555Params(c));
  if (type === 'vac' || type === 'iac') c.phase = Number(c.phase) || 0;
  /* La reactancia va en `reac` (`x` es la posición en el lienzo). */
  if (type === 'impedance') c.reac = Number.isFinite(Number(c.reac)) ? Number(c.reac) : 5;
  circuit.comps.push(c);
  return c;
}

export function removeComp(circuit, id) {
  circuit.comps = circuit.comps.filter(c => c.id !== id);
  circuit.wires = circuit.wires.filter(w => w.a.comp !== id && w.b.comp !== id);
}

export function addWire(circuit, a, b) {
  if (a.comp === b.comp && a.pin === b.pin) return null;
  const dup = circuit.wires.some(w =>
    (w.a.comp === a.comp && w.a.pin === a.pin && w.b.comp === b.comp && w.b.pin === b.pin) ||
    (w.b.comp === a.comp && w.b.pin === a.pin && w.a.comp === b.comp && w.a.pin === b.pin));
  if (dup) return null;
  const w = { id: 'w' + Math.random().toString(36).slice(2, 9), a: { ...a }, b: { ...b } };
  circuit.wires.push(w);
  return w;
}

export function removeWire(circuit, id) {
  circuit.wires = circuit.wires.filter(w => w.id !== id);
}

export function compById(circuit, id) {
  return circuit.comps.find(c => c.id === id) || null;
}

export function pinKey(compId, pin) {
  return compId + ':' + pin;
}

/* Terminales de un componente, en el orden en que los usa el modelo:
   2 patas → [0, 1]; tierra → [0]. */
export function pinsOf(comp) {
  const n = DEVICES[comp.type].pins;
  return Array.from({ length: n }, (_, i) => i);
}

/* ------------------------------------------------------------
   buildNets(circuit)
   ------------------------------------------------------------
   Agrupa terminales en nodos eléctricos con un union-find:
     · cada cable une sus dos terminales;
     · un interruptor cerrado también (ideal, 0 Ω);
     · todas las tierras son el mismo nodo 0.
   Si no hay tierra explícita se elige el nodo con más terminales y se
   avisa (`autoGrounded`): sin referencia, el sistema no tiene solución
   única.
   ------------------------------------------------------------ */
export function buildNets(circuit) {
  const parent = new Map();

  const find = k => {
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r);
    while (parent.get(k) !== r) { const n = parent.get(k); parent.set(k, r); k = n; }
    return r;
  };
  const union = (a, b) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  for (const c of circuit.comps) {
    for (const p of pinsOf(c)) {
      const k = pinKey(c.id, p);
      parent.set(k, k);
    }
  }
  for (const w of circuit.wires) {
    const ka = pinKey(w.a.comp, w.a.pin);
    const kb = pinKey(w.b.comp, w.b.pin);
    if (parent.has(ka) && parent.has(kb)) union(ka, kb);
  }
  for (const c of circuit.comps) {
    if (c.type === 'switch' && c.closed) union(pinKey(c.id, 0), pinKey(c.id, 1));
  }

  /* Todas las tierras al mismo nodo. */
  const grounds = circuit.comps.filter(c => c.type === 'ground');
  for (let i = 1; i < grounds.length; i++) {
    union(pinKey(grounds[0].id, 0), pinKey(grounds[i].id, 0));
  }

  /* Índices de nodo. */
  const groups = new Map();          // root -> { index, keys: [] }
  const of = new Map();              // pinKey -> índice
  let count = 0;

  let groundRoot = grounds.length ? find(pinKey(grounds[0].id, 0)) : null;
  let autoGrounded = false;

  if (!groundRoot) {
    /* Sin tierra: se toma el nodo con más terminales. */
    const size = new Map();
    for (const k of parent.keys()) {
      const r = find(k);
      size.set(r, (size.get(r) || 0) + 1);
    }
    let best = null;
    for (const [r, n] of size) if (!best || n > best.n) best = { r, n };
    groundRoot = best ? best.r : null;
    autoGrounded = !!groundRoot;
  }

  if (groundRoot) {
    groups.set(groundRoot, { index: 0, keys: [] });
    count = 1;
  }

  for (const k of parent.keys()) {
    const r = find(k);
    if (!groups.has(r)) {
      groups.set(r, { index: count++, keys: [] });
    }
    groups.get(r).keys.push(k);
    of.set(k, groups.get(r).index);
  }

  const compNodes = new Map();
  for (const c of circuit.comps) {
    compNodes.set(c.id, pinsOf(c).map(p => of.get(pinKey(c.id, p))));
  }

  const nets = [];
  for (const [, g] of groups) {
    nets.push({ index: g.index, terminals: g.keys.slice() });
  }
  nets.sort((a, b) => a.index - b.index);

  return {
    count,
    hasGround: grounds.length > 0,
    autoGrounded,
    of,
    compNodes,
    nets
  };
}

/* Número de terminales de cada nodo (para el suelo automático y para
   las etiquetas de la vista 2D). */
export function netDegree(nets) {
  const d = new Array(nets.count).fill(0);
  for (const n of nets.nets) d[n.index] = n.terminals.length;
  return d;
}
