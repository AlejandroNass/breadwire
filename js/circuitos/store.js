/* ============================================================
   Circuitos · guardado en el navegador
   ------------------------------------------------------------
   Clave propia (`wireboard.circ.v1`): este entorno no comparte el
   circuito con el Simulador. Se guarda el circuito y los ajustes del
   análisis (CC/CA, frecuencia, eficaces o pico).
   ============================================================ */

export const CLAVE = 'wireboard.circ.v1';
export const VERSION = 1;

const TIPOS = new Set(['vsource', 'isource', 'vac', 'iac', 'resistor', 'capacitor', 'inductor',
  'impedance', 'admittance', 'switch', 'ground',
  /* V5.04: las cuatro fuentes controladas y el operacional ideal. */
  'vcvs', 'vccs', 'ccvs', 'cccs', 'opamp',
  /* V5.06: el transformador ideal. V5.07: la fuente trifásica. */
  'transformer', 'trifasica',
  /* V5.18: el polímetro, con su modo. */
  'meter']);
const num = (v, def) => (Number.isFinite(Number(v)) ? Number(v) : def);

function almacen() {
  try {
    const a = globalThis.localStorage;
    if (!a) return null;
    const sonda = CLAVE + '.probe';
    a.setItem(sonda, '1');
    a.removeItem(sonda);
    return a;
  } catch (_) { return null; }
}

/** Circuito limpio o null si no tiene forma de circuito. */
export function sane(circuito) {
  if (!circuito || typeof circuito !== 'object') return null;
  const comps = Array.isArray(circuito.comps) ? circuito.comps : null;
  const wires = Array.isArray(circuito.wires) ? circuito.wires : null;
  if (!comps || !wires) return null;
  const ids = new Set();
  const limpios = [];
  for (const c of comps) {
    if (!c || typeof c.id !== 'string' || !TIPOS.has(c.type) || ids.has(c.id)) continue;
    ids.add(c.id);
    limpios.push({
      id: c.id, type: c.type,
      x: Number(c.x) || 0, y: Number(c.y) || 0,
      rot: [0, 90, 180, 270].includes(Number(c.rot)) ? Number(c.rot) : 0,
      ref: typeof c.ref === 'string' ? c.ref : '',
      value: num(c.value, 0),
      ...(c.type === 'vac' || c.type === 'iac' ? { phase: num(c.phase, 0) } : {}),
      ...(c.type === 'impedance' ? { reac: num(c.reac, 0) } : {}),
      ...(c.type === 'switch' ? { closed: c.closed !== false } : {}),
      /* Acoplamiento magnético: sólo en bobinas, y `k` acotado a 0…1
         (un k mayor no existe; el motor lo recortaría igual). */
      ...(c.type === 'inductor' && typeof c.couple === 'string' ? { couple: c.couple } : {}),
      ...(c.type === 'inductor' && Number.isFinite(Number(c.k))
        ? { k: Math.max(0, Math.min(1, Number(c.k))) } : {}),
      ...(c.type === 'inductor' && c.dot === false ? { dot: false } : {}),
      /* V5.06 · resistencia de devanado: convierte el par acoplado en un
         transformador real, y el autotransformador sale de cablearlo. */
      ...(c.type === 'inductor' && Number.isFinite(Number(c.r))
        ? { r: Math.max(0, Number(c.r)) } : {}),
      ...(c.type === 'transformer' && c.dot === false ? { dot: false } : {}),
      ...(c.type === 'trifasica' ? { seq: c.seq === 'acb' ? 'acb' : 'abc' } : {}),
      ...(c.type === 'meter' ? { mode: ['V', 'A', 'W'].includes(c.mode) ? c.mode : 'V' } : {})
    });
  }

  /* Un acoplamiento sólo vale si la otra bobina sigue en el circuito:
     si se borró la pareja, la bobina se queda suelta (y no rota al
     cargar un fichero viejo o editado a mano). */
  const bobinas = new Set(limpios.filter(c => c.type === 'inductor').map(c => c.id));
  for (const c of limpios) {
    if (c.couple && (c.couple === c.id || !bobinas.has(c.couple))) delete c.couple;
  }
  const cables = [];
  for (const w of wires) {
    if (!w || !w.a || !w.b || !ids.has(w.a.comp) || !ids.has(w.b.comp)) continue;
    cables.push({
      id: typeof w.id === 'string' ? w.id : 'w' + cables.length,
      a: { comp: w.a.comp, pin: Number(w.a.pin) || 0 },
      b: { comp: w.b.comp, pin: Number(w.b.pin) || 0 }
    });
  }
  const seq = {};
  for (const c of limpios) {
    const m = /^([A-Za-z]+)(\d+)$/.exec(c.ref || '');
    if (m) seq[m[1]] = Math.max(Number(seq[m[1]]) || 0, Number(m[2]) || 0);
  }
  return { comps: limpios, wires: cables, seq };
}

/** Guarda circuito y ajustes. */
export function save(circuito, ajustes = {}) {
  const a = almacen();
  const limpio = sane(circuito);
  if (!a || !limpio) return false;
  try {
    a.setItem(CLAVE, JSON.stringify({
      v: VERSION, at: Date.now(), circuit: limpio,
      mode: ajustes.mode === 'ac' ? 'ac' : 'dc',
      freq: num(ajustes.freq, 60) > 0 ? num(ajustes.freq, 60) : 60,
      peak: !!ajustes.peak
    }));
    return true;
  } catch (_) { return false; }
}

/** { circuit, mode, freq, peak } o null. */
export function load() {
  const a = almacen();
  if (!a) return null;
  try {
    const data = JSON.parse(a.getItem(CLAVE) || 'null');
    if (!data || data.v !== VERSION) return null;
    const circuit = sane(data.circuit);
    if (!circuit) return null;
    return {
      circuit,
      mode: data.mode === 'ac' ? 'ac' : 'dc',
      freq: num(data.freq, 60) > 0 ? num(data.freq, 60) : 60,
      peak: !!data.peak
    };
  } catch (_) { return null; }
}
