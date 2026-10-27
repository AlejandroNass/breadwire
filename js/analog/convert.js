/* ============================================================
   Un solo idioma para el circuito analógico · plan 07 · E-03
   ------------------------------------------------------------
   breadwire tiene dos modelos del mismo circuito analógico:

     · el del Simulador (`js/sim/model.js`): piezas con `id`, patas
       numeradas 0/1 y cables `{ a: {comp, pin}, b: {comp, pin} }`;
     · el netlist del Traductor (lo que entienden `translator.js`, el
       ERC y el asistente): `{ components: [{ ref, type, pins: {
       <pata>: <red> } }], nets: { <red>: ['REF.pata', …] } }`.

   Decisión (plan 07 · E-03): **el netlist es la verdad**. Es el formato
   más probado y el que ya hablan el traductor, el ERC y el asistente.
   Este módulo traduce el Simulador a netlist y vuelta, sin tocar a
   ninguno de los dos. Es puro: no sabe de DOM ni de `window`, y se
   prueba en Node (`tests/analog-convert.test.js`).

   Lo que no tiene equivalente en el otro lado NO se inventa: va a
   `skipped` con su motivo, para que la interfaz lo diga.
   ============================================================ */

/* Pata del Simulador (índice) ↔ pata del netlist (nombre). La 0 de una
   fuente es el «+» y la 0 de un diodo o LED es el ánodo: así lo lee
   `js/sim/solver.js` (`p: n[0]`, `a: n[0]`). */
const SIM_TO_NET = {
  vsource:   { type: 'vsource',    pins: ['+', '-'] },
  isource:   { type: 'isource',    pins: ['+', '-'] },
  fgen:      { type: 'vsource_ac', pins: ['+', '-'] },
  resistor:  { type: 'resistor',   pins: ['1', '2'] },
  capacitor: { type: 'capacitor',  pins: ['1', '2'] },
  inductor:  { type: 'inductor',   pins: ['1', '2'] },
  switch:    { type: 'switch',     pins: ['1', '2'] },
  diode:     { type: 'diode',      pins: ['A', 'K'] },
  led:       { type: 'led',        pins: ['A', 'K'] }
};

/* Al revés: tipo del netlist → tipo del Simulador y qué pata del
   netlist va a la 0 y cuál a la 1. Las piezas de cuatro patas con dos
   pares internos (el pulsador) se ven como un interruptor entre sus dos
   pares. */
export const NET_TO_SIM = {
  battery:      { type: 'vsource',   pins: ['+', '-'] },
  vsource:      { type: 'vsource',   pins: ['+', '-'] },
  isource:      { type: 'isource',   pins: ['+', '-'] },
  vsource_ac:   { type: 'fgen',      pins: ['+', '-'] },
  resistor:     { type: 'resistor',  pins: ['1', '2'] },
  capacitor:    { type: 'capacitor', pins: ['1', '2'] },
  capacitor_el: { type: 'capacitor', pins: ['+', '-'] },
  inductor:     { type: 'inductor',  pins: ['1', '2'] },
  switch:       { type: 'switch',    pins: ['1', '2'] },
  pushbutton:   { type: 'switch',    pins: [['1a', '1b'], ['2a', '2b']] },
  diode:        { type: 'diode',     pins: ['A', 'K'] },
  led:          { type: 'led',       pins: ['A', 'K'] }
};

export const SIM_TYPES = Object.keys(SIM_TO_NET);
export const NETLIST_TYPES = Object.keys(NET_TO_SIM);

/* Nombre de la red de la tierra en el netlist. El traductor clasifica
   las redes por el nombre de las patas, no por el de la red, así que
   llamarla «GND» no cambia el montaje y la hace legible. */
export const GROUND_NET = 'GND';

/* «4,7k», «330 Ω», «1M», «100n», «2.2u», 470 → número. Devuelve null si
   no se entiende (se queda el valor por defecto del Simulador). */
export function parseValue(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (v == null) return null;
  const s = String(v).trim().replace(',', '.').replace(/\s+/g, '')
    .replace(/(ohmios|ohms?|Ω|v|a|f|h)$/i, '');
  const m = /^(-?\d+(?:\.\d+)?)([pnuµmkMG]?)$/.exec(s);
  if (!m) return null;
  const mult = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1;
  const n = parseFloat(m[1]) * mult;
  return isFinite(n) ? n : null;
}

/* Union-find mínimo. */
function uf() {
  const parent = new Map();
  const find = k => {
    if (!parent.has(k)) parent.set(k, k);
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r);
    while (parent.get(k) !== r) { const n = parent.get(k); parent.set(k, r); k = n; }
    return r;
  };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  return { find, union };
}

/* ------------------------------------------------------------
   simToNetlist(circuit, { res }) → { netlist, skipped }
   ------------------------------------------------------------
   `res` es opcional: `window.WIREBOARD_RES` en el navegador. Si está,
   cada resistencia lleva también sus bandas (`bandsForOhms`), que es lo
   que dibuja el Traductor.
   ------------------------------------------------------------ */
export function simToNetlist(circuit, opts = {}) {
  const res = opts.res || null;
  const comps = (circuit && circuit.comps) || [];
  const wires = (circuit && circuit.wires) || [];
  const byId = new Map(comps.map(c => [c.id, c]));
  const { find, union } = uf();
  const key = (id, pin) => id + ':' + pin;

  for (const w of wires) {
    if (!byId.has(w.a.comp) || !byId.has(w.b.comp)) continue;
    union(key(w.a.comp, w.a.pin), key(w.b.comp, w.b.pin));
  }
  /* Todas las tierras son el mismo nodo, como en `buildNets`. */
  const grounds = comps.filter(c => c.type === 'ground');
  for (let i = 1; i < grounds.length; i++) union(key(grounds[0].id, 0), key(grounds[i].id, 0));
  const groundRoot = grounds.length ? find(key(grounds[0].id, 0)) : null;

  const skipped = [];
  const entries = [];
  for (const c of comps) {
    if (c.type === 'ground') continue;
    const map = SIM_TO_NET[c.type];
    if (!map) {
      skipped.push({ ref: c.ref, type: c.type, reason: c.type === 'meter' ? 'instrument' : 'unsupported' });
      continue;
    }
    entries.push({ c, map });
  }

  /* Redes: sólo las que unen dos patas o más de piezas que viajan (la
     tierra cuenta como pata: una pata sola contra tierra sí es red). */
  const members = new Map();      /* raíz → ['REF.pata'] */
  for (const { c, map } of entries) {
    map.pins.forEach((name, i) => {
      const r = find(key(c.id, i));
      if (!members.has(r)) members.set(r, []);
      members.get(r).push(c.ref + '.' + name);
    });
  }
  const netName = new Map();
  let n = 0;
  for (const [root, pins] of members) {
    const isGround = root === groundRoot;
    if (pins.length < 2 && !isGround) continue;
    netName.set(root, isGround ? GROUND_NET : 'N' + (++n));
  }

  const components = entries.map(({ c, map }) => {
    const pins = {};
    map.pins.forEach((name, i) => { pins[name] = netName.get(find(key(c.id, i))) || null; });
    const out = { ref: c.ref, type: map.type, pins };
    const v = Number(c.value);
    if (c.type === 'fgen') {
      out.value = Number(c.amp != null ? c.amp : c.value) || 0;
      out.freq = Number(c.freq) || 0;
      if (c.wave) out.wave = c.wave;
      if (Number(c.offset)) out.offset = Number(c.offset);
    } else if (c.type !== 'switch' && isFinite(v)) {
      out.value = v;
    }
    if (c.type === 'switch') out.closed = c.closed !== false;
    if (c.type === 'led' && c.color) out.color = c.color;
    if (c.type === 'resistor' && res && typeof res.bandsForOhms === 'function' && isFinite(v) && v > 0) {
      const b = res.bandsForOhms(v);
      if (b) out.bands = b;
    }
    return out;
  });

  const nets = {};
  for (const [root, name] of netName) nets[name] = members.get(root).slice();
  return { netlist: { components, nets }, skipped };
}

/* ------------------------------------------------------------
   netlistToSim(netlist, { res }) → { circuit, skipped }
   ------------------------------------------------------------
   Devuelve un circuito del Simulador listo para `simulate()`: una pieza
   por componente que el Simulador sabe resolver, un cable por cada pata
   de una red hasta la primera pata de esa red (estrella), y una tierra
   en la red «GND» o, si no la hay, en el «−» de la primera fuente.
   Las posiciones son una rejilla provisional: la vista las recoloca
   con `layout()`.
   ------------------------------------------------------------ */
export function netlistToSim(netlist, opts = {}) {
  const res = opts.res || null;
  const list = (netlist && Array.isArray(netlist.components)) ? netlist.components : [];
  const circuit = { comps: [], wires: [], seq: {} };
  const skipped = [];
  const terminals = new Map();    /* red → [{ comp, pin }] */
  const at = (net, comp, pin) => {
    if (!net) return;
    if (!terminals.has(net)) terminals.set(net, []);
    terminals.get(net).push({ comp, pin });
  };
  let idn = 0;
  const newId = () => 'c' + (++idn).toString(36);
  const bump = ref => {
    const m = /^([A-Za-z]+)(\d+)$/.exec(ref || '');
    if (m) circuit.seq[m[1]] = Math.max(circuit.seq[m[1]] || 0, Number(m[2]));
  };

  list.forEach((e, i) => {
    const map = NET_TO_SIM[e && e.type];
    if (!map) { skipped.push({ ref: e && e.ref, type: e && e.type, reason: 'unsupported' }); return; }
    const pins = e.pins || {};
    /* Una pata puede ser un par interno (el pulsador): vale la primera
       de las dos que tenga red. */
    const netOfPin = p => (Array.isArray(p) ? (pins[p[0]] || pins[p[1]] || null) : (pins[p] || null));
    const c = {
      id: newId(),
      type: map.type,
      x: 160 + (i % 4) * 180,
      y: 160 + Math.floor(i / 4) * 150,
      rot: 0,
      ref: String(e.ref || (map.type + i))
    };
    bump(c.ref);
    let value = parseValue(e.value);
    if (value == null && e.type === 'resistor' && e.bands && res && typeof res.valueOf === 'function') {
      value = res.valueOf(e.bands);
    }
    if (map.type === 'fgen') {
      c.value = value != null ? value : 5;
      c.amp = c.value;
      c.freq = Number(e.freq) > 0 ? Number(e.freq) : 50;
      c.wave = ['sine', 'square', 'triangle'].includes(e.wave) ? e.wave : 'sine';
      c.offset = Number(e.offset) || 0;
    } else if (value != null) {
      c.value = value;
    } else {
      c.value = { vsource: 9, isource: 0.01, resistor: 1000, capacitor: 100e-6, inductor: 10e-3, diode: 0.7, led: 2, switch: 0 }[map.type];
    }
    if (map.type === 'switch') c.closed = e.closed !== false;
    if (map.type === 'led') c.color = e.color || 'red';
    circuit.comps.push(c);
    at(netOfPin(map.pins[0]), c.id, 0);
    at(netOfPin(map.pins[1]), c.id, 1);
  });

  /* La tierra: donde diga el netlist, o en el «−» de la primera fuente
     (sin referencia el Simulador elige un nodo él solo y lo avisa). */
  let groundNet = terminals.has(GROUND_NET) ? GROUND_NET : null;
  if (!groundNet) {
    const src = list.find(e => e && NET_TO_SIM[e.type] && NET_TO_SIM[e.type].pins[1] === '-' &&
      ['battery', 'vsource', 'isource', 'vsource_ac'].includes(e.type) && e.pins && e.pins['-']);
    if (src) groundNet = src.pins['-'];
  }
  if (groundNet) {
    const g = { id: newId(), type: 'ground', x: 160, y: 160 + Math.ceil(list.length / 4) * 150, rot: 0, ref: 'GND', value: 0 };
    circuit.comps.push(g);
    at(groundNet, g.id, 0);
  }

  let wn = 0;
  for (const [, ts] of terminals) {
    for (let i = 1; i < ts.length; i++) {
      circuit.wires.push({ id: 'w' + (++wn).toString(36), a: { ...ts[0] }, b: { ...ts[i] } });
    }
  }
  return { circuit, skipped };
}
