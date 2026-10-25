/* ============================================================
   Datos reales del circuito para «explícame» · plan 04 · B-09
   ============================================================
   Cuando el usuario pide «¿qué hace este circuito?», el modelo no
   puede inventarse tensiones, tablas ni expresiones. Aquí se recoge
   lo que breadwire YA sabe del circuito que hay en pantalla:

     · analógico: las piezas, la alimentación y los avisos del ERC
       (los mismos que ve el panel de revisión);
     · digital: la tabla de verdad guardada (`wireboard.digital.table.v1`)
       y sus expresiones mínimas, calculadas con Quine–McCluskey.

   El prompt de sistema prohíbe dar cifras que no estén en `facts`, así
   que esto es la lista cerrada de números que el modelo puede usar.
   No se inventan tensiones de nodo: si el simulador no las ha
   calculado, no van.

   Módulo sin DOM: se prueba en `tests/bot.test.js`.
   ============================================================ */

import { checkAnalog } from '../design/erc.js';
import { expressionOf } from '../digital/table.js';

export const TABLE_KEY = 'wireboard.digital.table.v1';
const VAR_NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
const OUT_NAMES = ['Y0', 'Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6'];

function store() {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (_) { return null; }
}

/* La tabla que guarda el entorno digital, comprobada antes de usarla. */
export function readDigitalTable() {
  const s = store();
  if (!s) return null;
  let d = null;
  try { d = JSON.parse(s.getItem(TABLE_KEY) || 'null'); } catch (_) { return null; }
  if (!d || d.v !== 1) return null;
  const nVars = Number(d.nVars);
  const nOuts = Number(d.nOuts);
  if (!(nVars >= 1 && nVars <= 9) || !(nOuts >= 1 && nOuts <= 7)) return null;
  if (!Array.isArray(d.cells) || d.cells.length !== 1 << nVars) return null;
  const cells = d.cells.map(r => (Array.isArray(r) ? r.slice(0, nOuts) : []));
  const names = {
    inputs: VAR_NAMES.slice(0, nVars),
    outputs: OUT_NAMES.slice(0, nOuts)
  };
  const expressions = [];
  for (let o = 0; o < nOuts; o++) {
    let e = '';
    try { e = expressionOf(cells, o, nVars, 'sop').expression || ''; } catch (_) { e = ''; }
    expressions.push(e);
  }
  return {
    nVars, nOuts, names, expressions,
    rows: cells.map(row => row.map(v => (v === 1 || v === 'x' ? String(v) : '0')).join('')),
    ones: expressions.map((_, o) => cells.reduce((list, row, i) => {
      if (row[o] === 1) list.push(i);
      return list;
    }, []))
  };
}

/* Los datos del analógico que ya calcula breadwire: piezas, pila y ERC. */
export function analogFacts(netlist) {
  if (!netlist || !Array.isArray(netlist.components) || !netlist.components.length) return null;
  const supplies = netlist.components
    .filter(c => ['battery', 'vsource', 'vsource_ac', 'isource', 'isource_ac', 'mcu', 'regulator'].includes(c.type))
    .map(c => ({ ref: c.ref, type: c.type, value: c.value || (c.type === 'mcu' ? '5V' : ''), pins: c.pins }));
  const parts = netlist.components.map(c => {
    const o = { ref: c.ref, type: c.type };
    if (c.value) o.value = c.value;
    if (c.color) o.color = c.color;
    return o;
  });
  const review = checkAnalog(netlist).map(i => ({ level: i.level, code: i.code, refs: i.refs, vars: i.vars, msg: i.msg }));
  return { parts, supplies, review, nets: Object.keys(netlist.nets || {}).length };
}

/* Todo lo que el asistente puede decir del circuito actual. */
export function currentFacts({ netlist, digital } = {}) {
  const facts = {};
  const d = digital || readDigitalTable();
  if (d) facts.digital = d;
  const a = analogFacts(netlist);
  if (a) facts.analog = a;
  return Object.keys(facts).length ? facts : null;
}
