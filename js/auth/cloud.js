/* ============================================================
   Proyectos en la nube: listar, abrir, guardar, borrar
   ============================================================
   La lógica vive aquí y el «hablar con Supabase» vive en
   `db-supabase.js`. La separación no es decorativa: es lo que permite
   probar la cola sin red, los conflictos y los reintentos **sin un
   servidor** (ver `tests/cloud.test.js`), que es justo la parte que se
   rompe en silencio cuando falla la cobertura.

   Reglas:
   - **Nada de esto se ejecuta sin sesión.** La copia primaria sigue
     siendo `localStorage`; la nube sincroniza encima.
   - **Sin red no se pierde nada**: lo que no se puede subir se apila en
     `wireboard.cloud.queue.v1` y se reintenta al volver la conexión.
   - **No se pisa trabajo ajeno**: antes de un `update` se comprueba el
     `updated_at` que se recordaba. Si en la nube hay una versión más
     nueva, no se sobrescribe: se devuelve el conflicto con la remota.
   ============================================================ */

export const LS_CURRENT = 'wireboard.cloud.current.v1';
export const LS_QUEUE = 'wireboard.cloud.queue.v1';
export const LS_IMPORTED = 'wireboard.cloud.imported.v1';

export const MSG = {
  noCloud: 'La cuenta no está disponible en este equipo.',
  noSession: 'Entra en tu cuenta para guardar en la nube.',
  offline: 'Sin conexión: se guardará al volver.',
  conflict: 'Hay una versión más reciente en tu cuenta.',
  expired: 'Tu sesión ha caducado. Vuelve a entrar.',
  generic: 'No se pudo guardar en tu cuenta. Se reintentará.',
  notFound: 'Ese proyecto ya no existe en tu cuenta.'
};

function store(storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!st || typeof st.getItem !== 'function') throw new Error('cloud necesita un almacén');
  return st;
}

function read(st, key, def) {
  try {
    const raw = st.getItem(key);
    if (raw == null || raw === '') return def;
    return JSON.parse(raw);
  } catch (_) { return def; }
}

function write(st, key, value) {
  try { st.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
}

function drop(st, key) {
  try { st.removeItem(key); } catch (_) {}
}

/* Un error de red o de sesión, clasificado. Lo que decide si se apila o
   se pide volver a entrar. */
function classify(err) {
  const status = err && (err.status || err.statusCode);
  const msg = String((err && err.message) || '');
  if (status === 401 || status === 403 || /jwt|token|session/i.test(msg)) return 'expired';
  return 'offline';
}

export function createCloud(opts = {}) {
  const st = store(opts.storage);
  const now = opts.now || (() => Date.now());
  const getAdapter = opts.adapter || (async () => null);
  const getUid = opts.uid || (() => null);
  const online = opts.online || (() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));

  let db = null;

  async function ready() {
    if (db) return db;
    try { db = await getAdapter(); } catch (_) { db = null; }
    return db;
  }

  /* ---------- el proyecto abierto ---------- */
  function current() {
    const c = read(st, LS_CURRENT, null);
    if (!c || typeof c !== 'object' || !c.id) return null;
    return { id: c.id, updated_at: c.updated_at || null, title: c.title || '', kind: c.kind || null };
  }

  function setCurrent(next) {
    if (!next || !next.id) { drop(st, LS_CURRENT); return null; }
    const c = { id: next.id, updated_at: next.updated_at || null, title: next.title || '', kind: next.kind || null };
    write(st, LS_CURRENT, c);
    return c;
  }

  /* ---------- cola ---------- */
  function queue() {
    const q = read(st, LS_QUEUE, []);
    return Array.isArray(q) ? q : [];
  }

  function enqueue(op) {
    if (!op.uid) op = { ...op, uid: getUid() };
    const q = queue();
    /* Un guardado del mismo proyecto sustituye al anterior: subir cinco
       versiones intermedias no sirve de nada, la última es la buena. */
    const idx = q.findIndex(x => x.op === op.op && x.id && x.id === op.id);
    if (idx >= 0) q[idx] = { ...op, at: now() };
    else q.push({ ...op, at: now() });
    write(st, LS_QUEUE, q.slice(-20));
    return q.length;
  }

  async function flush() {
    const pend = queue();
    if (!pend.length) return { ok: true, sent: 0, left: 0 };
    if (!online()) return { ok: false, error: MSG.offline, sent: 0, left: pend.length };
    const conn = await ready();
    if (!conn) return { ok: false, error: MSG.noCloud, sent: 0, left: pend.length };
    let sent = 0;
    const left = [];
    const uid = getUid();
    for (const op of pend) {
      /* La cola es del navegador, no de la persona: lo que apiló otra
         cuenta se le guarda para cuando vuelva, no se intenta subir con
         esta sesión (la RLS lo rechazaría en cada reintento). */
      if (op.uid && op.uid !== uid) { left.push(op); continue; }
      try {
        if (op.op === 'save') await push(op);
        else if (op.op === 'rename') await conn.rename(op.id, op.title);
        else if (op.op === 'delete') await conn.remove(op.id);
        sent += 1;
      } catch (err) {
        /* El proyecto ya no existe en la nube: reintentarlo no lo va a
           resucitar. Se suelta (la copia local sigue en el equipo). */
        if (err && err.status === 404) continue;
        left.push(op);
      }
    }
    write(st, LS_QUEUE, left);
    return { ok: left.length === 0, sent, left: left.length };
  }

  /* ---------- guardar ---------- */
  async function push(op) {
    const conn = await ready();
    if (!conn) throw new Error('sin cliente');
    if (op.id) {
      const row = await conn.update(op.id, op.row, op.expected || null);
      /* `null` = la fila cambió por debajo (o ya no está). */
      if (!row) {
        const remote = await conn.get(op.id).catch(() => null);
        if (!remote) throw Object.assign(new Error('no existe'), { status: 404 });
        return { conflict: true, remote };
      }
      setCurrent({ id: row.id, updated_at: row.updated_at, title: row.title, kind: row.kind });
      return { row };
    }
    const row = await conn.insert(op.row);
    setCurrent({ id: row.id, updated_at: row.updated_at, title: row.title, kind: row.kind });
    return { row };
  }

  async function saveProject(input = {}) {
    const { id, title, kind, project } = input;
    if (!project || typeof project !== 'object') {
      return { ok: false, error: MSG.generic };
    }
    const uid = getUid();
    if (!uid) return { ok: false, error: MSG.noSession };
    const row = {
      owner: uid,
      kind: kind === 'analog' ? 'analog' : 'digital',
      title: String(title || project.title || 'Sin título').slice(0, 120),
      data: project,
      format: Number(project.format) || 1,
      pinmap: project.digital && project.digital.pinmap ? Number(project.digital.pinmap) : null
    };
    /* De dónde salió una copia. Solo al crear: un guardado normal no
       puede cambiar el origen de un proyecto. */
    if (!id && input.remixOf) row.remix_of = input.remixOf;
    const cur = current();
    const expected = id && cur && cur.id === id ? cur.updated_at : null;
    const op = { op: 'save', id: id || null, row, expected };

    if (!online()) {
      enqueue(op);
      return { ok: false, queued: true, error: MSG.offline };
    }
    try {
      const res = await push(op);
      if (res.conflict) {
        return { ok: false, conflict: true, error: MSG.conflict, remote: res.remote };
      }
      if (input.thumbBlob && res.row) {
        /* La miniatura es lo último y no puede tumbar el guardado. */
        try {
          const path = uid + '/' + res.row.id + '.webp';
          await (await ready()).uploadThumb(path, input.thumbBlob);
          const after = await (await ready()).update(res.row.id, { thumb_path: path }, null);
          /* Apuntar la miniatura también mueve `updated_at` (el trigger
             `touch`). Si no se recuerda el nuevo, el siguiente guardado
             cree que alguien escribió por encima: un conflicto con uno
             mismo cada vez que hay miniatura. */
          if (after) {
            res.row = after;
            setCurrent({ id: after.id, updated_at: after.updated_at, title: after.title, kind: after.kind });
          }
        } catch (_) { /* sin miniatura, el proyecto sigue guardado */ }
      }
      return { ok: true, row: res.row, id: res.row.id };
    } catch (err) {
      const why = classify(err);
      if (why === 'expired') return { ok: false, error: MSG.expired, expired: true };
      enqueue(op);
      return { ok: false, queued: true, error: MSG.offline };
    }
  }

  /* ---------- leer ---------- */
  async function listProjects(q = {}) {
    const conn = await ready();
    if (!conn) return { ok: false, error: MSG.noCloud, rows: [] };
    if (!online()) return { ok: false, error: MSG.offline, rows: [] };
    try {
      const rows = await conn.list({
        kind: q.kind || null,
        folder: q.folder || null,
        search: q.search || null,
        limit: Math.min(200, Math.max(1, Number(q.limit) || 50)),
        offset: Math.max(0, Number(q.offset) || 0)
      });
      return { ok: true, rows: rows || [] };
    } catch (err) {
      return { ok: false, error: classify(err) === 'expired' ? MSG.expired : MSG.generic, rows: [] };
    }
  }

  async function loadProject(id) {
    const conn = await ready();
    if (!conn) return { ok: false, error: MSG.noCloud };
    try {
      const row = await conn.get(id);
      if (!row) return { ok: false, error: MSG.notFound };
      setCurrent({ id: row.id, updated_at: row.updated_at, title: row.title, kind: row.kind });
      return { ok: true, row };
    } catch (err) {
      return { ok: false, error: classify(err) === 'expired' ? MSG.expired : MSG.generic };
    }
  }

  /* ---------- el resto del CRUD ---------- */
  async function renameProject(id, title) {
    const clean = String(title || '').trim().slice(0, 120);
    if (!clean) return { ok: false, error: MSG.generic };
    const conn = await ready();
    if (!conn) return { ok: false, error: MSG.noCloud };
    if (!online()) { enqueue({ op: 'rename', id, title: clean }); return { ok: false, queued: true, error: MSG.offline }; }
    try {
      const row = await conn.rename(id, clean);
      const cur = current();
      if (cur && cur.id === id) setCurrent({ ...cur, title: clean, updated_at: (row && row.updated_at) || cur.updated_at });
      return { ok: true, row };
    } catch (err) {
      if (classify(err) === 'expired') return { ok: false, error: MSG.expired, expired: true };
      enqueue({ op: 'rename', id, title: clean });
      return { ok: false, queued: true, error: MSG.offline };
    }
  }

  async function duplicateProject(id) {
    const src = await loadProject(id);
    if (!src.ok) return src;
    const row = src.row;
    const copy = JSON.parse(JSON.stringify(row.data || {}));
    return saveProject({
      title: (row.title || 'Sin título') + ' (copia)',
      kind: row.kind,
      project: copy
    });
  }

  async function deleteProject(id) {
    const conn = await ready();
    if (!conn) return { ok: false, error: MSG.noCloud };
    if (!online()) { enqueue({ op: 'delete', id }); return { ok: false, queued: true, error: MSG.offline }; }
    try {
      await conn.remove(id);
      const cur = current();
      if (cur && cur.id === id) setCurrent(null);
      return { ok: true };
    } catch (err) {
      if (classify(err) === 'expired') return { ok: false, error: MSG.expired, expired: true };
      enqueue({ op: 'delete', id });
      return { ok: false, queued: true, error: MSG.offline };
    }
  }

  async function setPublic(id, isPublic) {
    const conn = await ready();
    if (!conn) return { ok: false, error: MSG.noCloud };
    try {
      const row = await conn.update(id, { is_public: !!isPublic }, null);
      if (!row) return { ok: false, error: MSG.notFound };
      /* Mismo motivo que con la miniatura: compartir mueve `updated_at`. */
      const cur = current();
      if (cur && cur.id === id) setCurrent({ ...cur, updated_at: row.updated_at });
      return { ok: true, row };
    } catch (err) {
      return { ok: false, error: classify(err) === 'expired' ? MSG.expired : MSG.generic };
    }
  }

  /* Volver a meter una fila que se acaba de borrar, con su mismo id: es
     lo que hace posible el «Deshacer» de 5 s de la rejilla. */
  async function restoreProject(row) {
    const conn = await ready();
    if (!conn) return { ok: false, error: MSG.noCloud };
    try {
      const back = await conn.insert(row);
      return { ok: true, row: back };
    } catch (err) {
      return { ok: false, error: classify(err) === 'expired' ? MSG.expired : MSG.generic };
    }
  }

  /* URL firmada de la miniatura (el bucket es privado). */
  async function thumbUrl(path) {
    if (!path) return null;
    const conn = await ready();
    if (!conn || typeof conn.thumbUrl !== 'function') return null;
    try { return await conn.thumbUrl(path); } catch (_) { return null; }
  }

  return {
    ready, current, setCurrent,
    listProjects, loadProject, saveProject, renameProject, duplicateProject, deleteProject, setPublic,
    restoreProject, thumbUrl,
    queue, flush, enqueue,
    isOnline: online,
    /* Sólo pruebas. */
    _queue: queue
  };
}

/* La instancia de la app, sobre el cliente real. El `uid` lo pone la capa
   de sesión (`setCloudUser`) en cuanto sabe quién ha entrado: así este
   módulo no tiene que leer la sesión por su cuenta ni duplicar claves. */
let real = null;
let realUid = null;

export function setCloudUser(user) {
  realUid = (user && user.id) || null;
  /* Al salir de la cuenta se suelta el proyecto abierto: el siguiente
     usuario del navegador no puede seguir guardando en el anterior. */
  if (!realUid && real) real.setCurrent(null);
}

export function cloud() {
  if (!real) {
    real = createCloud({
      adapter: async () => {
        const [{ getClient }, { supabaseDb }] = await Promise.all([
          import('./client.js'), import('./db-supabase.js')
        ]);
        const sb = await getClient();
        return sb ? supabaseDb(sb) : null;
      },
      uid: () => realUid
    });
  }
  return real;
}
