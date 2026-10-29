/* ============================================================
   Lo que se está pasando de la hoja de datos, pieza a pieza
   ============================================================
   Plan 09 · IF-08. El Simulador ya avisa en el panel de la pieza («disipa
   1,1 W, más que los 250 mW que aguanta»), pero eso hay que ir a leerlo.
   Aquí se reduce el mismo juicio a lo que la vista necesita para pintarlo:
   un mapa de `id → 'warn' | 'error'`, sin textos ni DOM.

   `error` = se pasa del máximo absoluto; la pieza se pinta en rojo y echa
   humo. `warn` = se pasa de lo recomendado; se marca en ámbar.

   Es puro a propósito: `tests/limits.test.js` lo prueba sin navegador, y
   las dos vistas (esquemático y 2D) leen el mismo mapa, así que no pueden
   decir cosas distintas de la misma pieza.
   ============================================================ */

import { checkLimits } from '../parts/catalog.js';

/* La pieza del catálogo que corresponde a un tipo de componente del
   simulador. El catálogo usa `type` igual que el circuito, así que es una
   búsqueda directa; si el tipo no está (un medidor, una fuente ideal), no
   hay ficha y no hay nada que comparar. */
export function partOfType(parts, type) {
  if (!Array.isArray(parts)) return null;
  return parts.find(p => p && p.type === type) || null;
}

/**
 * measuredOf(circuit, result) → Map(id → { i, v, p })
 *
 * Lo que ha medido el solver, pieza a pieza, en valores absolutos. Es lo que
 * come el ERC para sus dos reglas de corriente y potencia
 * (`checkAnalog(netlist, { measured })`, PLAN 2.3): aquí **no se juzga nada**,
 * sólo se recoge; el juicio lo hace `checkLimits` contra la ficha, igual que
 * en el panel de la pieza. Los medidores, las piezas al aire y lo ideal se
 * quedan fuera: no tienen corriente ni tensión propias que comparar.
 *
 * Las claves son los `id` del circuito del Simulador, que es lo mismo que el
 * `ref` del netlist (R1, D1…): por eso el ERC los encuentra.
 */
export function measuredOf(circuit, result) {
  const out = new Map();
  if (!circuit || !result || !result.ok || !result.el) return out;
  for (const c of circuit.comps || []) {
    const el = result.el.get(c.id);
    if (!el || el.meter || el.floating) continue;
    out.set(c.id, {
      i: Math.abs(Number(el.i) || 0),
      v: Math.abs(Number(el.v) || 0),
      p: Math.abs(Number(el.p) || 0)
    });
  }
  return out;
}

/**
 * overLimits(circuit, result, parts) → Map(id → 'warn' | 'error')
 *
 * Sólo entra lo que se puede medir: los medidores, las piezas al aire y las
 * conexiones ideales se quedan fuera (no tienen corriente ni tensión
 * propias que comparar).
 */
export function overLimits(circuit, result, parts) {
  const out = new Map();
  if (!circuit || !result || !result.ok || !result.el || !Array.isArray(parts) || !parts.length) return out;

  for (const c of circuit.comps || []) {
    const el = result.el.get(c.id);
    if (!el || el.meter || el.floating || el.ideal) continue;
    const part = partOfType(parts, c.type);
    if (!part) continue;
    const avisos = checkLimits(part, {
      i: Math.abs(Number(el.i) || 0),
      v: Math.abs(Number(el.v) || 0),
      p: Math.abs(Number(el.p) || 0)
    });
    if (!avisos.length) continue;
    out.set(c.id, avisos.some(a => a.level === 'error') ? 'error' : 'warn');
  }
  return out;
}
