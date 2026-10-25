/* ============================================================
   El «hablar con Supabase» de los proyectos
   ============================================================
   Traduce las operaciones de `cloud.js` a llamadas del SDK. Es la única
   parte de la capa de nube que no se puede probar sin servidor, así que
   se mantiene **delgada y sin lógica**: nada de decisiones aquí, solo
   consultas. Todo lo que se decide (cola, conflictos, reintentos) vive en
   `cloud.js`, que sí tiene pruebas.

   El conflicto se detecta en el `update`: si se pide con el
   `updated_at` recordado y la fila cambió, PostgREST no encuentra
   ninguna fila que cumpla y devuelve `null`. Eso es un conflicto, no un
   error.
   ============================================================ */

const TABLE = 'projects';
const BUCKET = 'thumbs';

/* Columnas que se piden en los listados: `data` (el proyecto entero)
   pesa y no hace falta para pintar una tarjeta. */
const LIST_COLS = 'id,owner,kind,title,folder,thumb_path,is_public,remix_of,updated_at,created_at';

/* El `uid` de la sesión. Hace falta para filtrar por dueño: la RLS deja
   leer también los proyectos PÚBLICOS de cualquiera (`projects_public_read`),
   así que un listado sin `owner = uid` mezclaría en «Mis proyectos» y en
   «Exportar mis datos» lo que otros han publicado. */
async function ownerId(sb) {
  try {
    const { data } = await sb.auth.getSession();
    const id = data && data.session && data.session.user && data.session.user.id;
    if (id) return id;
  } catch (_) {}
  const err = new Error('sin sesión');
  err.status = 401;
  throw err;
}

export function supabaseDb(sb) {
  if (!sb || !sb.from) throw new Error('supabaseDb necesita un cliente de Supabase');

  return {
    async list({ kind, folder, search, limit = 50, offset = 0 } = {}) {
      let q = sb.from(TABLE)
        .select(LIST_COLS)
        .eq('owner', await ownerId(sb))
        .order('updated_at', { ascending: false })
        .range(offset, offset + limit - 1);
      if (kind) q = q.eq('kind', kind);
      if (folder) q = q.eq('folder', folder);
      /* `ilike` con comodines: buscar «cont» encuentra «Contador». Se
         escapan los comodines del usuario para que no se conviertan en
         patrón. */
      if (search) q = q.ilike('title', '%' + String(search).replace(/[%_]/g, '\\$&') + '%');
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },

    async get(id) {
      const { data, error } = await sb.from(TABLE).select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data || null;
    },

    async insert(row) {
      const { data, error } = await sb.from(TABLE).insert(row).select().single();
      if (error) throw error;
      return data;
    },

    /* `expected` = `updated_at` que se recordaba. Si no coincide, no se
       toca nada y se devuelve `null`. */
    async update(id, patch, expected) {
      let q = sb.from(TABLE).update(patch).eq('id', id);
      if (expected) q = q.eq('updated_at', expected);
      const { data, error } = await q.select().maybeSingle();
      if (error) throw error;
      return data || null;
    },

    async remove(id) {
      const { error } = await sb.from(TABLE).delete().eq('id', id);
      if (error) throw error;
      return true;
    },

    async rename(id, title) {
      const { data, error } = await sb.from(TABLE).update({ title }).eq('id', id).select(LIST_COLS).maybeSingle();
      if (error) throw error;
      return data || null;
    },

    async uploadThumb(path, blob) {
      const { error } = await sb.storage.from(BUCKET).upload(path, blob, {
        upsert: true,
        contentType: 'image/webp',
        cacheControl: '3600'
      });
      if (error) throw error;
      return path;
    },

    /* El bucket es privado: para enseñar la miniatura hace falta una URL
       firmada. Caduca en una hora, que es más que una sesión de trabajo. */
    async thumbUrl(path, seconds = 3600) {
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, seconds);
      if (error) throw error;
      return data && data.signedUrl ? data.signedUrl : null;
    },

    async removeThumbs(prefix) {
      const { data, error } = await sb.storage.from(BUCKET).list(prefix);
      if (error) throw error;
      const names = (data || []).map(f => prefix + '/' + f.name);
      if (!names.length) return 0;
      const { error: err2 } = await sb.storage.from(BUCKET).remove(names);
      if (err2) throw err2;
      return names.length;
    },

    /* ---------- perfiles ----------
       Dos columnas y sin lógica: el idioma y el tema con los que se
       entra en otro equipo. La fila la crea un trigger al registrarse
       (`0001_init.sql`), así que aquí nunca hay que insertar. */
    async getProfile(id) {
      const { data, error } = await sb.from('profiles').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data || null;
    },

    async updateProfile(id, patch) {
      const { data, error } = await sb.from('profiles').update(patch).eq('id', id).select().maybeSingle();
      if (error) throw error;
      return data || null;
    },

    /* Proyectos enteros, por páginas: es lo que necesita «Exportar mis
       datos». Se pide `*` porque el export lleva el proyecto dentro. */
    async listFull({ limit = 100, offset = 0 } = {}) {
      const { data, error } = await sb.from(TABLE)
        .select('*')
        .eq('owner', await ownerId(sb))
        .order('updated_at', { ascending: false })
        .range(offset, offset + limit - 1);
      if (error) throw error;
      return data || [];
    },

    /* Borrar la cuenta es de la Edge Function (necesita `service_role`,
       que no puede vivir en el navegador). Aquí solo se llama. */
    async deleteAccount() {
      const { data, error } = await sb.functions.invoke('delete-account', { body: {} });
      if (error) throw error;
      return data || {};
    }
  };
}
