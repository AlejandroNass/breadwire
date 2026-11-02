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
/* Lo que entrega el alumno lleva otra extensión: así el profesor no confunde
   un resultado con un paquete al recogerlos. */
export const CLASSPACK_RESULT_EXT = '.breadwire-result.json';

/* Un id para la clase: es lo que evita que dos clases con el mismo título se
   mezclen al corregir. `crypto.randomUUID()` no está en todas partes (ni en
   Node viejo), así que si no está se compone con la hora y un aleatorio; no
   es criptográfico, sólo tiene que no repetirse. */
export function newPackId(now = Date.now()) {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return 'c' + Number(now).toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

export function buildClassPack({ title, teacher = '', notes = '', challenges = [] }, now = Date.now()) {
  /* Se limpia ANTES de `String()`: al revés, un `null` se convierte en la
     cadena "null", que es verdadera y se cuela como si fuera un reto. */
  const ids = [...new Set((challenges || [])
    .filter(id => id !== null && id !== undefined)
    .map(id => String(id).trim())
    .filter(Boolean))];
  return {
    app: 'breadwire', type: 'classpack', format: CLASSPACK_FORMAT,
    /* El título se sigue guardando porque es lo que se enseña; el id es lo
       que se usa para emparejar. */
    id: newPackId(now),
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
    packId: pack.id || null,
    pack: pack.title, student: String(student || '').slice(0, 120),
    results: pack.challenges.map(id => ({ id, passed: done.has(id) })),
    at: new Date(now).toISOString()
  };
}

/* La hoja del profesor: una fila por alumno, una columna por reto.
   Se empareja por `packId`. Un resultado viejo —de antes de que el paquete
   tuviera id— no lo trae: cae al título, como se hacía antes, y su fila sale
   con `legacy: true` para que la pantalla pueda decirlo. Un paquete viejo,
   sin id, empareja todo por título. */
export function readResults(pack, results) {
  const id = pack.id || null;
  const rows = [];
  for (const r of results || []) {
    if (!r || r.type !== 'classresult') continue;
    const legacy = !r.packId;
    const same = id && !legacy ? r.packId === id : r.pack === pack.title;
    if (!same) continue;
    const done = Array.isArray(r.results) ? r.results : [];
    rows.push({
      student: r.student,
      legacy,
      passed: pack.challenges.map(c => !!(done.find(x => x && x.id === c) || {}).passed)
    });
  }
  const totals = pack.challenges.map((_, k) => rows.filter(r => r.passed[k]).length);
  return { columns: pack.challenges, rows, totals };
}

/* La hoja en CSV, que es lo que se entrega en la plataforma del colegio.
   El separador es `;` y no `,` porque es lo que espera Excel en español: con
   comas, el profesor abre el archivo y ve la clase entera en una columna.
   Los campos con comillas, punto y coma o salto de línea van entre comillas y
   sus comillas se duplican, que es lo que dice el RFC 4180. Las cabeceras
   llegan ya traducidas (`labels`), porque esto no sabe de idiomas. */
export function toCsv(pack, sheet, labels = {}) {
  const L = {
    student: labels.student || 'Alumno',
    yes: labels.yes || 'Sí',
    no: labels.no || 'No',
    total: labels.total || 'Total',
    hits: labels.hits || 'Aciertos'
  };
  const cols = (sheet && sheet.columns) || [];
  const rows = (sheet && sheet.rows) || [];
  const celda = v => {
    const s = String(v === null || v === undefined ? '' : v);
    return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const linea = cs => cs.map(celda).join(';');
  const out = [linea([L.student, ...cols, L.hits])];
  for (const r of rows) {
    const marcas = cols.map((_, k) => (r.passed && r.passed[k] ? L.yes : L.no));
    const n = (r.passed || []).filter(Boolean).length;
    out.push(linea([r.student, ...marcas, n + '/' + cols.length]));
  }
  const totales = cols.map((_, k) => ((sheet.totals && sheet.totals[k]) || 0) + '/' + rows.length);
  out.push(linea([L.total, ...totales, '']));
  return out.join('\r\n') + '\r\n';
}
