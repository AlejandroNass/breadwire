/* ============================================================
   ¿Se puede montar en protoboard? · plan 04 §7
   ============================================================
   «El 100 % de lo que se aplica al lienzo pasa el validador y
   `verify`.» Esto monta el netlist con el traductor de verdad (el
   mismo de la vista 2D/3D) en tableros cada vez más largos y comprueba
   el montaje con su `verify`, que repasa red a red.

   Las tres funciones llegan de fuera (en el navegador son globales del
   traductor; en las pruebas, el mismo fichero cargado en node).
   ============================================================ */

const SIZES = [63, 100, 150];

export function makeTranslateCheck({ makeBoard, translateCircuit, verify }) {
  return netlist => {
    const total = netlist.components.length;
    let last = null;
    for (const cols of SIZES) {
      const board = makeBoard({ cols, rails: true });
      const tr = translateCircuit(netlist, board, { optimize: false, geometric: false });
      last = tr;
      if (tr.placements.length < total) continue;
      const v = verify(netlist, tr);
      return v.ok ? { ok: true, errors: [], cols } : { ok: false, errors: v.errors.slice(0, 3) };
    }
    const placed = new Set(((last && last.placements) || []).map(p => p.ref));
    const missing = netlist.components.filter(c => !placed.has(c.ref)).map(c => c.ref);
    return { ok: false, errors: [`these parts do not fit on a breadboard of ${SIZES[SIZES.length - 1]} columns: ${missing.join(', ')}`] };
  };
}
