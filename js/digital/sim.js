/* ============================================================
   Electrónica digital · simulador lógico
   ------------------------------------------------------------
   Evaluación por relajación: se recorre la lista de compuertas
   varias veces hasta que ninguna salida cambia. Así funciona igual
   con circuitos combinacionales (converge en una o dos pasadas) y
   con realimentaciones (converge si el lazo es estable, y si no se
   detecta la oscilación en vez de colgarse).

   Es el mismo criterio que usa un simulador de eventos para una red
   sin retardos: el resultado es el punto fijo de las ecuaciones.
   ============================================================ */

import { gateEval } from './gates.js';

const MAX_PASSES = 200;

/* Devuelve { ok, values:Map(net→0/1), passes, error }. */
export function simulate(netlist, inputs = {}) {
  const values = new Map();

  for (const i of netlist.inputs) {
    values.set(i.net, inputs[i.name] ? 1 : 0);
  }

  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let changed = false;
    for (const g of netlist.gates) {
      const ins = g.ins.map(n => (values.get(n) ? 1 : 0));
      const out = gateEval(g.type, ins);
      if (values.get(g.out) !== out) {
        values.set(g.out, out);
        changed = true;
      }
    }
    if (!changed) {
      return { ok: true, values, passes: pass + 1, error: null };
    }
  }
  return { ok: false, values, passes: MAX_PASSES, error: 'oscillate' };
}

/* Tabla de verdad completa del netlist (para comprobar que el circuito
   hace lo que dice la tabla). */
export function truthTable(netlist) {
  const vars = netlist.vars;
  const n = vars.length;
  const rows = [];
  for (let i = 0; i < (1 << n); i++) {
    const env = {};
    for (let b = 0; b < n; b++) env[vars[b]] = (i >> (n - 1 - b)) & 1;
    const r = simulate(netlist, env);
    rows.push({
      bits: vars.map(v => env[v]),
      out: netlist.outputs.length ? (r.values.get(netlist.outputs[0].net) ? 1 : 0) : 0,
      ok: r.ok
    });
  }
  return rows;
}

/* Valores de todas las redes para una fila concreta (para pintar el
   esquemático: cada cable en 0 o en 1). */
export function valuesFor(netlist, env) {
  return simulate(netlist, env);
}

/* Número de compuertas y de integrados estimados. */
export function stats(netlist) {
  const per = {};
  for (const g of netlist.gates) per[g.type] = (per[g.type] || 0) + 1;
  return per;
}
