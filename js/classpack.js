/* ============================================================
   Paquete de clase sin servidor (plan 06 · N-12) — BASE
   ------------------------------------------------------------
   Un profesor sin cuenta ni nube prepara un archivo
   `clase.breadwire-class.json` con la lista de retos (los de
   `ejemplos/retos/`), el orden y unas instrucciones; los alumnos lo
   abren y ven sus tareas; al terminar, exportan un «resultado» que el
   profesor recoge (por correo o en la plataforma del colegio) y lee
   con `readResults()`. Nada viaja a ningún servidor.

   Falta la interfaz: crear el paquete, abrirlo y la hoja de
   resultados (ver planes/ESTADO.md).
   ============================================================ */

export const CLASSPACK_FORMAT = 1;
export const CLASSPACK_EXT = '.breadwire-class.json';

export function buildClassPack({ title, teacher = '', notes = '', challenges = [] }, now = Date.now()) {
  /* Se limpia ANTES de `String()`: al revés, un `null` se convierte en la
     cadena "null", que es verdadera y se cuela como si fuera un reto. */
  const ids = [...new Set((challenges || [])
    .filter(id => id !== null && id !== undefined)
    .map(id => String(id).trim())
    .filter(Boolean))];
  return {
    app: 'breadwire', type: 'classpack', format: CLASSPACK_FORMAT,
    title: String(title || 'Clase').slice(0, 120),
    teacher: String(teacher).slice(0, 120),
    notes: String(notes).slice(0, 4000),
    challenges: ids,
    created: new Date(now).toISOString()
  };
}

/* Valida un paquete leído de un archivo; `known` son los ids de reto
   que existen (para avisar de los que no). */
export function parseClassPack(raw, known = null) {
  let p = raw;
  if (typeof raw === 'string') { try { p = JSON.parse(raw); } catch (_) { return { ok: false, error: 'json' }; } }
  if (!p || p.app !== 'breadwire' || p.type !== 'classpack') return { ok: false, error: 'not_classpack' };
  if (p.format !== CLASSPACK_FORMAT) return { ok: false, error: 'format' };
  if (!Array.isArray(p.challenges) || !p.challenges.length) return { ok: false, error: 'empty' };
  const missing = known ? p.challenges.filter(id => !known.includes(id)) : [];
  return { ok: true, pack: p, missing };
}

/* Lo que entrega un alumno: los retos del paquete que tiene resueltos. */
export function studentResult(pack, student, doneIds, now = Date.now()) {
  const done = new Set(doneIds || []);
  return {
    app: 'breadwire', type: 'classresult', format: CLASSPACK_FORMAT,
    pack: pack.title, student: String(student || '').slice(0, 120),
    results: pack.challenges.map(id => ({ id, passed: done.has(id) })),
    at: new Date(now).toISOString()
  };
}

/* La hoja del profesor: una fila por alumno, una columna por reto. */
export function readResults(pack, results) {
  const rows = (results || []).filter(r => r && r.type === 'classresult' && r.pack === pack.title)
    .map(r => ({ student: r.student, passed: pack.challenges.map(id => !!(r.results.find(x => x.id === id) || {}).passed) }));
  const totals = pack.challenges.map((_, k) => rows.filter(r => r.passed[k]).length);
  return { columns: pack.challenges, rows, totals };
}
