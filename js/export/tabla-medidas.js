/* ============================================================
   La tabla de medidas · común a Simulador y Análisis (F1.17 · D-19)
   ------------------------------------------------------------
   Los dos entornos miden lo mismo por elemento: tensión, corriente y
   potencia. Lo que cambia es de dónde salen los números. Esto decide cómo se
   escriben y cómo se entregan, una vez, para que los dos no se separen.

   Es puro: entra una lista de medidas y sale texto. El CSV lo escribe
   `csvDeTabla` (js/export/hoja.js), con el BOM y el CRLF de la casa.

   El formato de las cifras es el del simulador (`si`): 1,5 kΩ, 12 mA, 3,3 V.
   Se reutiliza en vez de escribir otro, porque dos formatos distintos para la
   misma medida es la clase de detalle que hace desconfiar de un informe.
   ============================================================ */

import { csvDeTabla } from './hoja.js';
import { si } from '../sim/format.js';

const COLUMNAS = ['pieza', 'tipo', 'tensión', 'corriente', 'potencia'];

/* Una fila por elemento. `v`, `i` y `p` son números o null; lo que no se
   midió queda **vacío**, no con un cero que se leería como una medida. */
export function filasMedidas(items) {
  return (items || []).map(it => [
    it && it.ref != null ? String(it.ref) : '',
    it && it.tipo != null ? String(it.tipo) : '',
    cifra(it && it.v, 'V'),
    cifra(it && it.i, 'A'),
    cifra(it && it.p, 'W')
  ]);
}

function cifra(v, unidad) {
  if (v == null || !isFinite(v)) return '';
  return si(v, unidad);
}

export function csvMedidas(items) {
  return csvDeTabla(COLUMNAS, filasMedidas(items));
}
