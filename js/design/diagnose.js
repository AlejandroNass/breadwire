/* ============================================================
   «¿Por qué no funciona?» · plan 06 · N-04
   ------------------------------------------------------------
   La pregunta número uno del principiante, contestada con DATOS. No
   hay IA: se recorre una lista corta de preguntas y se apoya en el ERC
   que ya existe (`js/design/erc.js`). Cada pregunta falla si aparece
   alguno de sus códigos, y dice qué piezas mirar.

   El orden es el de un profesor: primero ¿hay corriente?, después ¿hay
   un corto?, luego el LED (sin resistencia, al revés) y al final las
   patas sueltas. Las piezas repetidas se juntan para no señalar cinco
   veces la misma.

   Devuelve `{ ok, checks, other, issues }`:
     checks: [{ id, label, ok, refs, codes }]
     other:  avisos del ERC que no son de esta lista (no se ocultan)
   ============================================================ */

import { checkAnalog } from './erc.js';

const unique = list => [...new Set(list)];

export const QUESTIONS = [
  { id: 'source', label: '¿Hay una fuente de alimentación?', codes: ['NO_SOURCE'] },
  { id: 'short', label: '¿Hay algún cortocircuito?', codes: ['SHORT'] },
  { id: 'led-resistor', label: '¿Cada LED lleva su resistencia?', codes: ['LED_NO_R'] },
  { id: 'led-polarity', label: '¿Los LED están en el sentido correcto?', codes: ['LED_REVERSE'] },
  { id: 'floating', label: '¿Todas las patas están conectadas?', codes: ['FLOATING_PIN'] }
];

export function diagnose(netlist) {
  const issues = checkAnalog(netlist);
  const used = new Set();
  const checks = QUESTIONS.map(q => {
    const hits = issues.filter(i => q.codes.includes(i.code));
    for (const i of hits) used.add(i);
    return {
      id: q.id,
      label: q.label,
      codes: q.codes,
      ok: hits.length === 0,
      refs: unique(hits.flatMap(i => i.refs || [])),
      issues: hits
    };
  });
  const other = issues.filter(i => !used.has(i));
  const errors = issues.filter(i => i.level === 'error').length;
  return { ok: checks.every(c => c.ok) && errors === 0, checks, other, issues };
}
