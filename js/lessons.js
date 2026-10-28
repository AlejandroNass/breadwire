/* ============================================================
   Lecciones guiadas (plan 06 · N-13) — BASE
   ------------------------------------------------------------
   Carga `ejemplos/lecciones/index.json`, valida cada lección y guarda
   en qué paso va cada una (`wireboard.lessons.v1`). Un paso abre un
   entorno con un ejemplo (`href`, las mismas URL de las plantillas) y
   dice qué observar; `check.kind` deja sitio para pasos que se
   comprueben solos (un reto, una medida) cuando exista la interfaz.

   Falta: la tarjeta de la lección en la portada y la barra «paso 2 de
   3» dentro de cada entorno (ver planes/ESTADO.md).
   ============================================================ */

export const LESSONS_URL = 'ejemplos/lecciones/index.json';
export const PROGRESS_KEY = 'wireboard.lessons.v1';
const ENVS = new Set(['traductor', 'digital', 'simulador', 'circuitos']);
const HREF = /^(index|digital|simulador|circuitos)\.html(\?|#|$)/;

export function validLesson(l) {
  return !!(l && typeof l.id === 'string' && l.title && l.title.es &&
    Array.isArray(l.steps) && l.steps.length &&
    l.steps.every(s => s && ENVS.has(s.env) && HREF.test(s.href || '') && s.text && s.text.es));
}

export async function loadLessons(fetchJson) {
  const get = fetchJson || (async () => (await fetch(LESSONS_URL, { cache: 'no-cache' })).json());
  const data = await get();
  return (data && Array.isArray(data.items) ? data.items : []).filter(validLesson);
}

function store(opts) {
  if (opts && opts.storage) return opts.storage;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (_) { return null; }
}
function readProgress(st) {
  try { const v = JSON.parse(st.getItem(PROGRESS_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; }
}

export function lessonStep(id, opts) {
  const st = store(opts);
  return st ? (readProgress(st)[id] || 0) : 0;
}

/* Avanza (o fija) el paso de una lección; devuelve el paso nuevo. */
export function setLessonStep(lesson, step, opts) {
  const st = store(opts);
  const n = Math.max(0, Math.min(lesson.steps.length, step | 0));
  if (st) {
    const p = readProgress(st);
    p[lesson.id] = n;
    try { st.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch (_) { /* sin almacén */ }
  }
  return n;
}

export const lessonDone = (lesson, opts) => lessonStep(lesson.id, opts) >= lesson.steps.length;
