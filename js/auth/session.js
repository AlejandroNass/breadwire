/* ============================================================
   Sesión: entrar, salir, saber quién eres
   ============================================================
   Envoltorio fino sobre `sb.auth`. Tres cosas que se hacen aquí y no
   en el SDK:

   1. **Nunca lanza**: todo devuelve `{ ok, error }` con un mensaje que
      ya es una clave de traducción (la cadena española exacta), para
      que la pantalla solo tenga que hacer `t(res.error)`.
   2. **Limpia la URL** después de volver de Google (`?code=…`), porque
      si se queda ahí, recargar canjea un código ya usado y da error.
   3. **No toca `wireboard.*`**: cerrar sesión no borra los circuitos
      del equipo. La copia local es la primaria; la nube va encima.

   `createSession(resolveClient)` existe para poder probarlo con un
   cliente de mentira. El módulo exporta además una sesión ya montada
   sobre el cliente real.
   ============================================================ */

import { getClient } from './client.js';

/* Claves de traducción (la cadena española es la clave). */
export const MSG = {
  noCloud: 'La cuenta no está disponible en este equipo.',
  login: 'No se pudo iniciar sesión. Inténtalo de nuevo.',
  cancelled: 'Has cancelado el inicio de sesión.',
  emailSent: 'Revisa tu correo: te enviamos un enlace para entrar.',
  emailBad: 'Escribe un correo válido.',
  emailRate: 'Se han pedido demasiados enlaces seguidos. Espera unos minutos o entra con Google.',
  emailOff: 'El acceso con correo está desactivado. Entra con Google.',
  expired: 'El enlace ha caducado. Pide otro.',
  logout: 'No se pudo cerrar sesión.'
};

/* El SDK devuelve `{ code, status, message }`. De todo eso sólo se mira
   lo que el usuario puede provocar sin que haya un fallo: pedir muchos
   enlaces seguidos (429, el tope del correo de serie de Supabase), que
   el proveedor esté apagado, o un correo que el servidor rechaza. Antes
   los cuatro casos decían «No se pudo iniciar sesión», que invita a
   reintentar justo cuando reintentar es lo único que no sirve. */
export function otpMessage(err) {
  if (!err) return null;
  const code = String(err.code || err.error_code || '');
  const status = Number(err.status) || 0;
  if (status === 429 || /rate_limit/.test(code)) return MSG.emailRate;
  if (/provider_disabled|signup_disabled/.test(code)) return MSG.emailOff;
  if (/email_address_invalid|validation_failed/.test(code)) return MSG.emailBad;
  return MSG.login;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value) {
  return EMAIL_RE.test(String(value || '').trim());
}

/* Quita de la barra de direcciones lo que dejó el proveedor: el `code`
   de PKCE, los tokens del fragmento y los errores. Sin esto, recargar
   vuelve a canjear un código gastado. */
export function cleanAuthUrl(href, hist) {
  /* Sin argumentos usa los del navegador. (Antes los parámetros se
     llamaban `history` y `location` y tapaban a los globales: llamada
     sin argumentos, no limpiaba nunca nada.) */
  const h = href || (typeof location !== 'undefined' ? location.href : '');
  if (hist === undefined && typeof history !== 'undefined') hist = history;
  if (!h) return null;
  let url;
  try { url = new URL(h); } catch (_) { return null; }
  const params = url.searchParams;
  const basura = ['code', 'state', 'error', 'error_code', 'error_description'];
  let tocada = false;
  for (const k of basura) {
    if (params.has(k)) { params.delete(k); tocada = true; }
  }
  const hash = url.hash || '';
  if (/access_token|refresh_token|error=/.test(hash)) { url.hash = ''; tocada = true; }
  if (!tocada) return null;
  const clean = url.toString();
  if (hist && typeof hist.replaceState === 'function') {
    try { hist.replaceState(hist.state, '', clean); } catch (_) {}
  }
  return clean;
}

/* Lee el error que el proveedor dejó en la URL, si lo hay. */
export function urlAuthError(href) {
  const h = href || (typeof location !== 'undefined' ? location.href : '');
  if (!h) return null;
  let url;
  try { url = new URL(h); } catch (_) { return null; }
  /* El error puede venir en la query (`?error=…`, flujo PKCE) o en el
     fragmento (`#error=…`, flujo implícito de los enlaces de correo). */
  const fromHash = new URLSearchParams((url.hash || '').replace(/^#/, ''));
  const code = url.searchParams.get('error') || fromHash.get('error');
  const desc = url.searchParams.get('error_description') || fromHash.get('error_description');
  if (!code) return null;
  if (code === 'access_denied' || /denied|cancel/i.test(desc || '')) return MSG.cancelled;
  return MSG.login;
}

export function createSession(resolveClient) {
  let client = null;
  let user = null;
  let booted = null;
  let lastError = null;
  const listeners = new Set();

  function emit() {
    for (const cb of [...listeners]) {
      try { cb(user); } catch (_) { /* un oyente roto no rompe a los demás */ }
    }
  }

  function setUser(next) {
    const before = user && user.id;
    user = next || null;
    if ((user && user.id) !== before) emit();
  }

  async function ready() {
    if (booted) return booted;
    booted = (async () => {
      /* Si venimos de un error del proveedor, se apunta para que la
         pantalla lo diga. La URL NO se limpia todavía: el SDK lee el
         `?code=` de PKCE al crearse el cliente y lo canjea dentro de
         `getSession()`. Quitarlo antes deja el login a medias. */
      try {
        const err = urlAuthError();
        if (err) lastError = err;
      } catch (_) {}
      try { client = await resolveClient(); } catch (_) { client = null; }
      if (client) {
        try {
          const { data } = await client.auth.getSession();
          setUser(data && data.session ? data.session.user : null);
        } catch (_) { setUser(null); }
      }
      /* Ya canjeado (o sin cliente que lo canjee): fuera la basura. */
      try { cleanAuthUrl(); } catch (_) {}
      if (!client) return null;
      try {
        client.auth.onAuthStateChange((_evt, session) => {
          setUser(session ? session.user : null);
        });
      } catch (_) {}
      return user;
    })();
    return booted;
  }

  async function signInWithGoogle(returnTo) {
    await ready();
    if (!client) return { ok: false, error: MSG.noCloud };
    const redirectTo = returnTo || (typeof location !== 'undefined' ? location.href : undefined);
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo }
      });
      if (error) return { ok: false, error: MSG.login };
      /* Con redirección el navegador ya se está yendo: no hay nada más
         que hacer aquí (y por eso no se usa ventana emergente). */
      return { ok: true, redirect: true };
    } catch (_) {
      return { ok: false, error: MSG.login };
    }
  }

  async function signInWithEmail(email, returnTo) {
    await ready();
    if (!isValidEmail(email)) return { ok: false, error: MSG.emailBad };
    if (!client) return { ok: false, error: MSG.noCloud };
    try {
      const { error } = await client.auth.signInWithOtp({
        email: String(email).trim(),
        options: { emailRedirectTo: returnTo || (typeof location !== 'undefined' ? location.href : undefined) }
      });
      if (error) return { ok: false, error: otpMessage(error) };
      return { ok: true, message: MSG.emailSent };
    } catch (_) {
      return { ok: false, error: MSG.login };
    }
  }

  async function signOut() {
    await ready();
    if (!client) return { ok: true };
    try {
      const { error } = await client.auth.signOut();
      if (error) return { ok: false, error: MSG.logout };
      setUser(null);
      return { ok: true };
    } catch (_) {
      return { ok: false, error: MSG.logout };
    }
  }

  function onAuth(cb) {
    if (typeof cb !== 'function') return () => {};
    listeners.add(cb);
    /* Si ya se sabe quién es, se avisa en el acto: así quien se suscribe
       tarde no se queda sin el primer estado. */
    if (booted) { try { cb(user); } catch (_) {} }
    return () => listeners.delete(cb);
  }

  /* El token de la sesión, para lo que tiene que demostrar quién es ante
     el servidor (plan 04 · B-11: la cuota del asistente se cuenta por
     usuario cuando llega esta cabecera). Devuelve null si no hay sesión o
     si el SDK no está: quien llame sigue sin ella. */
  async function token() {
    await ready();
    if (!client) return null;
    try {
      const { data } = await client.auth.getSession();
      return (data && data.session && data.session.access_token) || null;
    } catch (_) { return null; }
  }

  return {
    ready,
    token,
    signInWithGoogle,
    signInWithEmail,
    signOut,
    onAuth,
    currentUser: () => user,
    takeError: () => { const e = lastError; lastError = null; return e; },
    /* Sólo pruebas/sondas. */
    _setUser: setUser,
    _client: () => client
  };
}

/* La sesión de verdad, sobre el cliente de verdad. */
export const session = createSession(getClient);

export const ready = () => session.ready();
export const signInWithGoogle = (returnTo) => session.signInWithGoogle(returnTo);
export const signInWithEmail = (email, returnTo) => session.signInWithEmail(email, returnTo);
export const signOut = () => session.signOut();
export const onAuth = (cb) => session.onAuth(cb);
export const currentUser = () => session.currentUser();
export const takeError = () => session.takeError();
