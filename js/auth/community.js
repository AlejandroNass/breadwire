/* ============================================================
   Comunidad y clases · cliente — BASE
   ------------------------------------------------------------
   Plan 03 · T1 (denunciar en la galería) y T4 (clases ligeras).
   Funciones sobre el cliente de Supabase (`sb`, el de
   `js/auth/session.js`) contra las tablas de
   `supabase/migrations/0002_comunidad_y_clases.sql`.

   Nada de la interfaz las llama todavía: falta el botón «Denunciar» en
   `projects.html` y la página de la clase (ver planes/ESTADO.md). Sin
   nube configurada, todas devuelven { ok: false, error: 'offline' }.

   Puro respecto al DOM: se prueba con un cliente simulado.
   ============================================================ */

const OFF = { ok: false, error: 'offline' };
/* El error del servidor casi siempre trae `message`, pero no siempre: un
   `PGRST205` (tabla que no existe) llega con `code` y sin mensaje, y
   `String(error)` de eso es «[object Object]», que no le dice nada a nadie.
   Se cae al código y, si tampoco, a un JSON corto. */
const res = ({ data, error }) => (error
  ? { ok: false, error: error.message || error.code || error.details || JSON.stringify(error) }
  : { ok: true, data });

/* ---------- galería: denunciar ---------- */
export async function reportProject(sb, projectId, reason) {
  if (!sb) return OFF;
  const r = String(reason || '').trim();
  if (r.length < 3 || r.length > 500) return { ok: false, error: 'reason' };
  return res(await sb.from('reports').insert({ project: projectId, reason: r }));
}

/* ---------- clases (profesor) ---------- */
export async function createClass(sb, name) {
  if (!sb) return OFF;
  const n = String(name || '').trim();
  if (!n || n.length > 80) return { ok: false, error: 'name' };
  return res(await sb.from('classes').insert({ name: n }).select('id, name, code').single());
}

export async function myClasses(sb) {
  if (!sb) return OFF;
  return res(await sb.from('classes').select('id, name, code, created_at').order('created_at', { ascending: false }));
}

export async function assign(sb, classId, challengeId, due = null) {
  if (!sb) return OFF;
  return res(await sb.from('assignments').insert({ class: classId, challenge: challengeId, due }).select('id').single());
}

/* Las entregas de una tarea, con quién aprobó. */
export async function submissionsOf(sb, assignmentId) {
  if (!sb) return OFF;
  return res(await sb.from('submissions').select('student, passed, submitted_at').eq('assignment', assignmentId));
}

/* ---------- clases (alumno) ---------- */
export async function joinClass(sb, code) {
  if (!sb) return OFF;
  const c = String(code || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(c)) return { ok: false, error: 'code' };
  return res(await sb.rpc('join_class', { join_code: c }));
}

export async function myAssignments(sb, classId) {
  if (!sb) return OFF;
  return res(await sb.from('assignments').select('id, challenge, due').eq('class', classId));
}

/* Entregar el resultado de un reto (el cliente ya lo corrigió con
   `js/challenge.js`). Una entrega por alumno y tarea: se reescribe. */
export async function submit(sb, assignmentId, passed, result = {}) {
  if (!sb) return OFF;
  return res(await sb.from('submissions').upsert({ assignment: assignmentId, passed: !!passed, result, submitted_at: new Date().toISOString() }));
}
