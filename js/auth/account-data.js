/* ============================================================
   Mis datos: preferencias, exportar y borrar la cuenta
   ============================================================
   Tres cosas que la ley y el sentido común piden a cualquiera que
   guarde datos de otros, y que el plan 01 lista como L-14:

   - **Las preferencias viajan.** Idioma y tema se guardan también en
     `profiles`, para que entrar en otro equipo no devuelva a alguien a
     un tema que no eligió.
   - **Exportar mis datos**: un JSON con la cuenta y todos los
     proyectos, entero y legible. Sin esto, «borrar mi cuenta» es una
     promesa que no se puede cumplir con tranquilidad.
   - **Eliminar mi cuenta**: confirmación escrita (el correo) y, si
     todo va bien, fuera. El borrado real lo hace la Edge Function
     `delete-account`, porque hace falta `service_role` y eso no puede
     vivir en el navegador.

   Regla de las preferencias: **lo local manda**. Si en este equipo ya
   se había elegido tema o idioma, no se pisa con lo de la cuenta; si
   no se había elegido nunca (la clave no está), se adopta lo de la
   cuenta. Es la única manera de no sorprender a nadie.
   ============================================================ */

import { t } from '../i18n.js';
import { lang as currentLang } from '../i18n.js';
import { THEME_KEY } from '../theme.js';

export const LANG_KEY = 'wireboard.lang.v1';
export const LANGS_OK = ['es', 'en', 'ja'];

/* ------------------------------------------------------------
   Preferencias
   ------------------------------------------------------------ */
function store(storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  return st && typeof st.getItem === 'function' ? st : null;
}

function readJson(st, key) {
  try {
    const raw = st.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (_) { return null; }
}

/* Lo que la cuenta recuerda, saneado: la columna `lang` tiene un
   `check` de tres valores y `theme` es jsonb libre, así que cualquier
   cosa rara se descarta aquí y no revienta el guardado. */
export function prefsOf(profile) {
  const out = { lang: null, theme: null };
  if (!profile || typeof profile !== 'object') return out;
  if (typeof profile.lang === 'string' && LANGS_OK.includes(profile.lang)) out.lang = profile.lang;
  const th = profile.theme;
  if (th && typeof th === 'object' && typeof th.base === 'string') {
    out.theme = { base: th.base, accent: typeof th.accent === 'string' ? th.accent : null };
  }
  return out;
}

/* Lo que hay en este equipo, y si alguien lo eligió de verdad. */
export function localPrefs(storage) {
  const st = store(storage);
  if (!st) return { lang: null, theme: null, hasLang: false, hasTheme: false };
  const rawLang = (() => { try { return st.getItem(LANG_KEY); } catch (_) { return null; } })();
  const rawTheme = readJson(st, THEME_KEY);
  const theme = rawTheme && typeof rawTheme === 'object' && typeof rawTheme.base === 'string'
    ? { base: rawTheme.base, accent: typeof rawTheme.accent === 'string' ? rawTheme.accent : null }
    : null;
  return {
    lang: rawLang && LANGS_OK.includes(rawLang) ? rawLang : null,
    theme,
    hasLang: rawLang != null && rawLang !== '',
    hasTheme: theme !== null
  };
}

/* Adopta lo de la cuenta SOLO donde este equipo no había elegido nada.
   Devuelve qué se aplicó, que es lo que la prueba necesita ver. */
export function adoptPrefs(profile, storage) {
  const st = store(storage);
  const applied = [];
  if (!st) return { applied };
  const remote = prefsOf(profile);
  const local = localPrefs(st);
  if (remote.lang && !local.hasLang) {
    try { st.setItem(LANG_KEY, remote.lang); applied.push('lang'); } catch (_) {}
  }
  if (remote.theme && !local.hasTheme) {
    try { st.setItem(THEME_KEY, JSON.stringify(remote.theme)); applied.push('theme'); } catch (_) {}
  }
  return { applied };
}

/* Qué habría que subir: solo lo que difiere. `null` = no tocar nada
   (una escritura por carga de página sin motivo es ruido, y ruido en
   una tabla con RLS se paga en cuota). */
export function prefsPatch(profile, local) {
  const remote = prefsOf(profile);
  const patch = {};
  const now = local || localPrefs();
  if (now.lang && now.lang !== remote.lang) patch.lang = now.lang;
  if (now.theme && (now.theme.base !== (remote.theme && remote.theme.base)
      || now.theme.accent !== (remote.theme && remote.theme.accent))) {
    patch.theme = now.theme;
  }
  return Object.keys(patch).length ? patch : null;
}

/* Lo que se lee de este equipo ahora mismo, sin pasar por el almacén:
   `i18n` y `theme` ya lo tienen en memoria. */
export function currentPrefs() {
  let theme = null;
  try {
    theme = readJson(store(), THEME_KEY);
  } catch (_) { theme = null; }
  return {
    lang: currentLang(),
    theme: theme && typeof theme === 'object' && typeof theme.base === 'string'
      ? { base: theme.base, accent: typeof theme.accent === 'string' ? theme.accent : null }
      : null
  };
}

/* ------------------------------------------------------------
   Exportar
   ------------------------------------------------------------ */
export function exportPayload(user, profile, projects, when) {
  const list = Array.isArray(projects) ? projects : [];
  return {
    app: 'breadwire',
    kind: 'account-export',
    format: 1,
    exportedAt: (when || new Date()).toISOString(),
    account: {
      id: (user && user.id) || null,
      email: (user && user.email) || null,
      name: (user && user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name)) || null,
      createdAt: (user && user.created_at) || null,
      profile: profile ? { lang: profile.lang || null, theme: profile.theme || null, createdAt: profile.created_at || null } : null
    },
    projects: list.map(p => ({
      id: p.id,
      kind: p.kind,
      title: p.title,
      folder: p.folder || null,
      isPublic: !!p.is_public,
      createdAt: p.created_at || null,
      updatedAt: p.updated_at || null,
      data: p.data || null
    })),
    count: list.length
  };
}

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  /* Revocar en el acto corta la descarga en Safari: se deja un margen. */
  setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 4000);
}

/* ------------------------------------------------------------
   Los diálogos
   ------------------------------------------------------------ */
function veil(html) {
  const back = document.createElement('div');
  back.className = 'bw-cloud-dlg';
  back.innerHTML = html;
  document.body.appendChild(back);
  return back;
}

function confirmDialog({ title, text, label, ok, danger }) {
  return new Promise(resolve => {
    if (typeof document === 'undefined' || !document.body) { resolve(null); return; }
    const back = veil(
      '<form class="bw-cloud-card" role="dialog" aria-modal="true">' +
      '<h2>' + title + '</h2>' +
      '<p>' + text + '</p>' +
      '<label class="pj-ask-l" for="bwDelMail">' + label + '</label>' +
      '<input class="lgn-input" id="bwDelMail" type="email" autocomplete="off" spellcheck="false">' +
      '<div class="bw-cloud-acts">' +
      '<button type="submit" class="primary' + (danger ? ' danger' : '') + '">' + ok + '</button>' +
      '<button type="button" data-pick="no">' + t('Ahora no') + '</button>' +
      '</div></form>');
    const input = back.querySelector('#bwDelMail');
    const done = v => { back.remove(); resolve(v); };
    back.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      done(input.value.trim());
    });
    back.addEventListener('click', e => {
      if (e.target === back) done(null);
      const b = e.target && e.target.closest ? e.target.closest('[data-pick="no"]') : null;
      if (b) done(null);
    });
    document.addEventListener('keydown', function esc(ev) {
      if (ev.key === 'Escape') { document.removeEventListener('keydown', esc); done(null); }
    });
    input.focus();
  });
}

/* ------------------------------------------------------------
   Llevar y traer las preferencias
   ------------------------------------------------------------
   Se llama al entrar y cada vez que cambia el tema. Trae lo de la
   cuenta cuando este equipo no había elegido nada, y sube lo de aquí
   cuando difiere. Sin conexión no hace nada y no se queja: las
   preferencias son lo último que importa cuando falla la red.
   ------------------------------------------------------------ */
export function createPrefsSync(opts = {}) {
  const storage = opts.storage || null;
  const getUser = opts.user || (() => null);
  const getCloud = opts.cloud || (() => null);
  const onAdoptTheme = opts.onAdoptTheme || (() => {});
  let ctx = null;   // { conn, uid, profile }

  async function pull() {
    const user = getUser();
    const cl = getCloud();
    if (!user || !cl) { ctx = null; return null; }
    const conn = await cl.ready();
    if (!conn || typeof conn.getProfile !== 'function') { ctx = null; return null; }
    let profile = null;
    try { profile = await conn.getProfile(user.id); } catch (_) { ctx = null; return null; }
    ctx = { conn, uid: user.id, profile };

    const res = adoptPrefs(profile, storage);
    if (res.applied.includes('theme')) {
      try {
        const th = JSON.parse((storage || localStorage).getItem(THEME_KEY));
        if (th) onAdoptTheme(th);
      } catch (_) {}
    }
    const patch = prefsPatch(profile, localPrefs(storage));
    if (patch) {
      try {
        const row = await conn.updateProfile(user.id, patch);
        if (row) ctx.profile = row;
      } catch (_) { /* se reintentará al cambiar el tema o al volver a entrar */ }
    }
    return { profile, adopted: res.applied, pushed: patch };
  }

  /* Empujón al cambiar el tema: no hay recarga, así que este es el
     único momento en que se puede subir sin esperar a la siguiente
     página. */
  async function pushNow() {
    if (!ctx) return null;
    const patch = prefsPatch(ctx.profile, currentPrefs());
    if (!patch) return null;
    try {
      const row = await ctx.conn.updateProfile(ctx.uid, patch);
      if (row) ctx.profile = row;
      return patch;
    } catch (_) { return null; }
  }

  return { pull, pushNow, reset: () => { ctx = null; } };
}

/* ------------------------------------------------------------
   Punto de entrada
   ------------------------------------------------------------ */
export function initAccountData(opts = {}) {
  const getCloud = opts.cloud || (() => null);
  const getUser = opts.user || (() => null);
  const onDone = opts.onDone || (() => {});

  async function exportAll() {
    const user = getUser();
    if (!user) return { ok: false, error: t('Entra en tu cuenta para descargar tus datos.') };
    const cl = getCloud();
    const conn = cl ? await cl.ready() : null;
    if (!conn) return { ok: false, error: t('La cuenta no está disponible en este equipo.') };
    try {
      const rows = [];
      /* De cien en cien hasta que una página venga corta: un usuario con
         doscientos proyectos tiene que salir entero. */
      for (let offset = 0; offset < 5000; offset += 100) {
        const page = await conn.listFull({ limit: 100, offset });
        rows.push(...page);
        if (page.length < 100) break;
      }
      const profile = await conn.getProfile(user.id).catch(() => null);
      const payload = exportPayload(user, profile, rows);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      saveBlob(blob, 'breadwire-mis-datos.json');
      return { ok: true, count: rows.length };
    } catch (_) {
      return { ok: false, error: t('No se pudieron descargar tus datos.') };
    }
  }

  async function deleteAccount() {
    const user = getUser();
    if (!user) return { ok: false, error: t('Entra en tu cuenta para borrarla.') };
    const typed = await confirmDialog({
      title: t('Eliminar tu cuenta'),
      text: t('Se borrarán tu cuenta y todos tus proyectos. Esto no se puede deshacer.'),
      label: t('Escribe tu correo para confirmar'),
      ok: t('Eliminar definitivamente'),
      danger: true
    });
    if (typed == null) return { ok: false, cancelled: true };
    if (typed.toLowerCase() !== String(user.email || '').toLowerCase()) {
      return { ok: false, error: t('El correo no coincide.') };
    }
    const cl = getCloud();
    const conn = cl ? await cl.ready() : null;
    if (!conn || typeof conn.deleteAccount !== 'function') {
      return { ok: false, error: t('La cuenta no está disponible en este equipo.') };
    }
    try {
      await conn.deleteAccount();
    } catch (_) {
      return { ok: false, error: t('No se pudo eliminar la cuenta. Inténtalo más tarde.') };
    }
    onDone();
    return { ok: true };
  }

  return { exportAll, deleteAccount };
}
