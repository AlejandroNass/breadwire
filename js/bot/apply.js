/* ============================================================
   Aplicar la propuesta del asistente · plan 04 · B-08
   ============================================================
   Analógico (analog / arduino / edit):
     · en el editor (index.html): se dibuja el netlist con `layout.js`,
       se sustituye el esquema con `commit()` —así Ctrl+Z lo deshace
       entero— y se COMPRUEBA con el `analyze()` del propio editor que
       el dibujo da exactamente las redes pedidas;
     · en otra página: se guarda el dibujo y se abre el editor.
   Digital (digital_table / digital_expr): el esquemático de puertas se
   guarda como circuito del entorno digital (la placa se monta sola a
   partir de él) y se abre/recarga digital.html.
   ============================================================ */

import { netlistToDrawing } from './layout.js';
import { parseValue } from './validate.js';

const LS_EDITOR = 'wireboard.v1';
const LS_NET = 'wireboard.netlist.v1';
const LS_DIG_CIRCUIT = 'wireboard.digital.circuit.v1';
const LS_DIG_LAB = 'wireboard.digital.lab.v1';

const page = () => (typeof location !== 'undefined' ? location.pathname.split('/').pop() || 'index.html' : '');

/* Bandas, color y demás para que la pieza salga como la pondría el
   usuario (las bandas las calcula el traductor, que está en el editor). */
function decorator() {
  const RES = typeof window !== 'undefined' ? window.WIREBOARD_RES : null;
  return (comp, src) => {
    if (comp.type === 'resistor') {
      const ohms = parseValue(src.value);
      if (RES && RES.bandsForOhms && ohms > 0) comp.bands = RES.bandsForOhms(ohms);
      else comp.bands = { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' };
    }
    if (comp.type === 'led') comp.color = src.color || 'rojo';
  };
}

const canon = lists => lists.map(l => l.slice().sort().join(',')).sort().join(' | ');

/* ¿El dibujo da las redes pedidas? (con las patas unidas por dentro). */
export function sameNets(requested, analyzedNets, DEFS) {
  const want = {};
  for (const c of requested.components) for (const [p, n] of Object.entries(c.pins)) (want[n] = want[n] || []).push(c.ref + '.' + p);
  for (const c of requested.components) for (const [a, b] of ((DEFS[c.type] || {}).internalPairs || [])) {
    if (c.pins[a] && !c.pins[b]) want[c.pins[a]].push(c.ref + '.' + b);
    if (c.pins[b] && !c.pins[a]) want[c.pins[b]].push(c.ref + '.' + a);
  }
  return canon(Object.values(want).filter(l => l.length >= 2)) === canon(analyzedNets);
}

export async function applyAnalog(result) {
  const { DEFS } = await import('../editor/components.js');
  const drawing = netlistToDrawing(result.netlist, DEFS, { decorate: decorator() });
  if (page() === 'index.html') {
    const { state } = await import('../editor/state.js');
    const { commit } = await import('../editor/actions.js');
    const { resetView } = await import('../editor/viewport.js');
    state.comps = drawing.comps;
    state.wires = drawing.wires;
    state.uid = drawing.uid;
    state.sel = null;
    if (state.multiSel) state.multiSel.clear();
    commit();
    try { resetView(); } catch (_) { /* sin vista, nada */ }
    const nets = state.A.nets.filter(n => n.kind === 'net').map(n => n.pins);
    return { ok: true, verified: sameNets(result.netlist, nets, DEFS), here: true };
  }
  /* Desde otra página: se guarda y se abre el editor. El netlist lo
     reconstruye el editor al cargar. */
  try {
    localStorage.setItem(LS_EDITOR, JSON.stringify({ comps: drawing.comps, wires: drawing.wires, uid: drawing.uid }));
    localStorage.removeItem(LS_NET);
  } catch (_) { return { ok: false }; }
  location.href = 'index.html';
  return { ok: true, here: false };
}

export async function applyDigital(result) {
  if (!result.circuit) return { ok: false };
  let pinmap = 2;
  try { pinmap = (await import('../digital/lab/pinmap.js')).PINMAP_VERSION || 2; } catch (_) { /* por defecto */ }
  const c = result.circuit;
  const data = {
    v: 1,
    pinmap,
    seq: c.seq || 0,
    comps: c.comps.map(x => JSON.parse(JSON.stringify(x))),
    wires: c.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b } }))
  };
  try {
    localStorage.setItem(LS_DIG_CIRCUIT, JSON.stringify(data));
    /* El montaje se rehace a partir del circuito nuevo. */
    localStorage.removeItem(LS_DIG_LAB);
  } catch (_) { return { ok: false }; }
  if (page() === 'digital.html') location.reload();
  else location.href = 'digital.html';
  return { ok: true };
}

/* El circuito que hay ahora en el lienzo, para `edit` y `explain`. */
export function currentNetlist() {
  try {
    const nl = JSON.parse(localStorage.getItem(LS_NET) || 'null');
    return nl && Array.isArray(nl.components) && nl.components.length ? nl : null;
  } catch (_) { return null; }
}
