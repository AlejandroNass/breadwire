/* ============================================================
   De la propuesta al circuito · plan 04 · B-06/B-08
   ============================================================
   Con el JSON ya validado (`validate.js`), breadwire construye el
   circuito con sus propias herramientas deterministas y lo comprueba:

     digital_table / digital_expr → celdas → Quine–McCluskey →
                                    esquemático de puertas (`fromTable`)
     analog / arduino / edit      → netlist → revisión (ERC) → montaje
                                    en protoboard verificado (si la
                                    página tiene el traductor) → sketch
                                    compilado (Arduino)

   Lo que sale mal aquí también vuelve al modelo (en inglés): un LED
   sin resistencia o un sketch que no compila son errores que el modelo
   puede corregir. Los avisos y notas del ERC se quedan para el usuario.

   Las dependencias pesadas llegan en `deps` para que este módulo se
   pueda probar en node sin cargar el editor:
     deps.fromTable(cells, nVars, nOuts, mode)
     deps.expressionOf(cells, out, nVars, format)
     deps.fillFromExpression(cells, out, nVars, src)
     deps.makeCells(nVars, nOuts)
     deps.compile(src)            → { ok, errors }
     deps.translateCheck(netlist) → { ok, errors: [texto] }   (opcional)
   ============================================================ */

import { checkAnalog } from '../design/erc.js';
import { EN } from '../design/i18n-en.js';
import { toNetlist, applyChanges, tableToCells, parseValue, ledColor } from './validate.js';

const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? String(vars[k]) : m));
/* El texto de un aviso del ERC en inglés, para el modelo. */
export const issueForModel = i => fill(EN[i.msg] || i.msg, i.vars);

const VAR = ['A', 'B', 'C', 'D', 'E', 'F'];

/* ------------------------------------------------------------
   build(json, ctx, deps) → { ok, kind, errors: [texto], issues,
                              netlist?, cells?, circuit?, … }
   ------------------------------------------------------------ */
export function build(json, ctx = {}, deps = {}) {
  switch (json.intent) {
    case 'digital_table': return buildTable(json, deps);
    case 'digital_expr': return buildExpr(json, deps);
    case 'analog':
    case 'arduino': return buildAnalog(json, toNetlist(json.components), deps);
    case 'edit': return buildAnalog(json, applyChanges(ctx.netlist, json.changes, ctx.catalog), deps, ctx.netlist);
    case 'explain':
    case 'refuse': return { ok: true, kind: 'text', errors: [], issues: [] };
    default: return { ok: false, kind: 'none', errors: ['unknown intent'], issues: [] };
  }
}

function digitalResult(json, cells, nVars, nOuts, names, deps) {
  const mode = json.mode || 'sop';
  const errors = [];
  /* Una salida constante no necesita circuito: casi siempre es una tabla
     mal escrita (filas desplazadas, la salida al revés). */
  for (let o = 0; o < nOuts; o++) {
    const col = cells.map(r => r[o]);
    if (col.every(v => v === 0)) errors.push(`output ${names.outputs[o]} is 0 in every row: check the table (row i is the binary number i, first input = MSB).`);
  }
  if (errors.length) return { ok: false, kind: 'digital', errors, issues: [] };
  const exprs = [];
  if (deps.expressionOf) {
    for (let o = 0; o < nOuts; o++) {
      try { exprs.push(deps.expressionOf(cells, o, nVars, mode === 'pos' ? 'pos' : 'sop').expression); } catch (_) { exprs.push(''); }
    }
  }
  let circuit = null;
  if (deps.fromTable) {
    try { circuit = deps.fromTable(cells, nVars, nOuts, mode); } catch (e) { return { ok: false, kind: 'digital', errors: ['could not build the gates: ' + (e && e.message)], issues: [] }; }
    /* Los nombres del modelo en las entradas y salidas del esquemático. */
    const ins = circuit.comps.filter(c => c.kind === 'in');
    const outs = circuit.comps.filter(c => c.kind === 'out');
    ins.forEach((c, i) => { if (names.inputs[i]) c.name = names.inputs[i]; });
    outs.forEach((c, i) => { if (names.outputs[i]) c.name = names.outputs[i]; });
  }
  return { ok: true, kind: 'digital', errors: [], issues: [], cells, nVars, nOuts, names, mode, exprs, circuit };
}

function buildTable(json, deps) {
  const cells = tableToCells(json.table);
  return digitalResult(json, cells, json.table.inputs.length, json.table.outputs.length,
    { inputs: json.table.inputs.map(String), outputs: json.table.outputs.map(String) }, deps);
}

function buildExpr(json, deps) {
  const src = json.expression.toUpperCase();
  const used = VAR.filter(v => src.includes(v));
  const nVars = Math.max(1, VAR.indexOf(used[used.length - 1]) + 1);
  const cells = deps.makeCells ? deps.makeCells(nVars, 1) : Array.from({ length: 1 << nVars }, () => [0]);
  try {
    deps.fillFromExpression(cells, 0, nVars, src);
  } catch (e) {
    return { ok: false, kind: 'digital', errors: ['the expression could not be parsed: ' + (e && e.message) + '. Use A..F, + for OR, · or * for AND, \' for NOT, parentheses.'], issues: [] };
  }
  return digitalResult(json, cells, nVars, 1, { inputs: VAR.slice(0, nVars), outputs: ['Y'] }, deps);
}

function buildAnalog(json, netlist, deps, before) {
  const errors = [];
  const issues = checkAnalog(netlist);
  for (const i of issues) if (i.level === 'error') errors.push(issueForModel(i));
  /* Resistencias: el valor tiene que poder leerse (el editor lo pinta
     con sus bandas de colores). */
  for (const c of netlist.components) {
    if (c.type === 'resistor' && c.value != null && !(parseValue(c.value) > 0)) errors.push(`${c.ref}: resistor value ${c.value} is not valid.`);
  }
  if (json.intent === 'arduino' && deps.compile) {
    const res = deps.compile(json.sketch);
    if (res && !res.ok) for (const e of (res.errors || []).slice(0, 3)) errors.push(`sketch: compile error at line ${e.line}, column ${e.col}: ${e.text || e.msg || e.message || e.code}`);
  }
  if (!errors.length && deps.translateCheck) {
    let tr = null;
    try { tr = deps.translateCheck(netlist); } catch (e) { tr = { ok: false, errors: [String(e && e.message)] }; }
    if (tr && !tr.ok) for (const m of tr.errors.slice(0, 3)) errors.push('breadboard assembly: ' + m);
  }
  const diff = before ? diffNetlists(before, netlist) : null;
  return { ok: errors.length === 0, kind: 'analog', errors, issues, netlist, diff, sketch: json.sketch || '' };
}

/* Qué cambia una edición: piezas añadidas, quitadas y cambiadas.
   Se comparan sólo los datos que cambian el circuito (tipo, valor, color
   y patas). El netlist que viene del editor trae además `bands` —las
   bandas de color del resistor— y puede traer las patas en otro orden;
   comparar el objeto entero marcaba "Cambia" en piezas intactas. */
function sigOf(c) {
  const pins = Object.entries(c.pins || {})
    .filter(([, n]) => n)
    .map(([p, n]) => [String(p), String(n)])
    .sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
  const color = c.type === 'led' ? (ledColor(c.color) || 'rojo') : '';
  return JSON.stringify([c.type, c.value == null ? '' : String(c.value), color, pins]);
}

export function diffNetlists(a, b) {
  const A = new Map(a.components.map(c => [c.ref, c]));
  const B = new Map(b.components.map(c => [c.ref, c]));
  const added = [...B.keys()].filter(r => !A.has(r));
  const removed = [...A.keys()].filter(r => !B.has(r));
  const changed = [...B.keys()].filter(r => A.has(r) && sigOf(A.get(r)) !== sigOf(B.get(r)));
  return { added, removed, changed };
}
