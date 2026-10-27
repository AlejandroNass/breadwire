/* ============================================================
   Compartir un proyecto por enlace, sin nube · plan 06 · N-10
   ============================================================
   Un proyecto de breadwire es JSON pequeño. Cabe en la URL si se
   comprime: `home.html#p=<código>`. No hace falta cuenta, ni Supabase,
   ni subir nada a ningún sitio; el enlace ES el proyecto.

   Formato del código (versión 1):

       '1' + método + base64url
       método 'z' = JSON comprimido con deflate-raw
       método 'j' = JSON en claro (navegador sin CompressionStream)

   `CompressionStream` existe en Chrome, Edge, Firefox y Safari
   modernos; el camino sin comprimir es la red de seguridad, no el
   normal. El código se valida al abrirlo con el MISMO `isProject()`
   que usa un archivo: un enlace roto no puede dejar el navegador a
   medias.

   Límite: 8 000 caracteres de código. Más que eso no cabe en una URL
   que se pueda pegar en un chat sin que la recorten; en ese caso se
   avisa y se ofrece el archivo (lo hace el panel, no este módulo).
   ============================================================ */

import { applyProject, isProject, migrateProject, hasLocalProject } from './project-model.js';

export const SHARE_PARAM = 'p';
export const MAX_CODE = 8000;
export const HOME_PAGE = 'home.html';
const VERSION = '1';

/* ------------------------------------------------------------
   base64url sin dependencias (browser y node)
   ------------------------------------------------------------ */
function bytesToB64url(bytes) {
  let bin = '';
  /* Por trozos: `fromCharCode(...bytes)` revienta con proyectos grandes. */
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlToBytes(text) {
  const b64 = String(text).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* ------------------------------------------------------------
   deflate-raw con CompressionStream, si el navegador lo tiene
   ------------------------------------------------------------ */
async function deflate(bytes) {
  if (typeof CompressionStream !== 'function' || typeof Blob !== 'function'
      || typeof Response !== 'function') return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (_) { return null; }
}

async function inflate(bytes) {
  if (typeof DecompressionStream !== 'function' || typeof Blob !== 'function'
      || typeof Response !== 'function') return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (_) { return null; }
}

/* ------------------------------------------------------------
   Código ⇄ proyecto
   ------------------------------------------------------------ */
export async function encodeProject(project, opts = {}) {
  const p = migrateProject(project);
  if (!isProject(p)) throw new Error('El proyecto no es válido.');
  const json = new TextEncoder().encode(JSON.stringify(p));
  const packed = await deflate(json);
  const method = packed ? 'z' : 'j';
  const code = VERSION + method + bytesToB64url(packed || json);
  const max = Number(opts.max) || MAX_CODE;
  if (code.length > max) {
    const err = new Error('El proyecto no cabe en un enlace (' + code.length + ' caracteres).');
    err.code = 'TOO_LONG';
    err.length = code.length;
    err.max = max;
    throw err;
  }
  return code;
}

export async function decodeProject(code) {
  const text = String(code || '').trim();
  if (!text) return { project: null, error: 'El enlace no trae ningún proyecto.' };
  if (text[0] !== VERSION) return { project: null, error: 'El enlace es de otra versión de breadwire.' };
  const method = text[1];
  if (method !== 'z' && method !== 'j') return { project: null, error: 'El enlace está dañado.' };
  let bytes;
  try { bytes = b64urlToBytes(text.slice(2)); } catch (_) { return { project: null, error: 'El enlace está dañado.' }; }
  let json = bytes;
  if (method === 'z') {
    json = await inflate(bytes);
    if (!json) return { project: null, error: 'Este navegador no puede abrir el enlace comprimido.' };
  }
  let raw;
  try { raw = JSON.parse(new TextDecoder().decode(json)); } catch (_) { return { project: null, error: 'El enlace no trae un proyecto válido.' }; }
  const p = migrateProject(raw);
  if (!isProject(p)) return { project: null, error: 'El enlace no trae un proyecto de breadwire.' };
  return { project: p, error: null };
}

/* ------------------------------------------------------------
   Enlace
   ------------------------------------------------------------ */
/* `href` se puede pasar en las pruebas. En el navegador, el enlace
   apunta siempre a la portada: es la única página que sabe abrir un
   proyecto y mandarlo al entorno correcto. */
export function projectLink(project, opts = {}) {
  return encodeProject(project, opts).then(code => {
    const base = opts.href || (typeof location !== 'undefined'
      ? location.origin + '/' + HOME_PAGE
      : HOME_PAGE);
    const url = new URL(base, typeof location !== 'undefined' ? location.href : undefined);
    url.hash = SHARE_PARAM + '=' + code;
    return url.href;
  });
}

/* ------------------------------------------------------------
   Abrir lo que venga en el hash
   ------------------------------------------------------------ */
export function shareHash(hash) {
  const raw = String(hash == null ? (typeof location !== 'undefined' ? location.hash : '') : hash)
    .replace(/^#/, '');
  const prefix = SHARE_PARAM + '=';
  return raw.startsWith(prefix) ? raw.slice(prefix.length) : '';
}

/* Devuelve `{ ok, skipped, cancelled, project, kind, error }`. `skipped` es
   el caso normal de una página sin enlace: no es un error.

   Antes de aplicar pregunta si el usuario ya tiene un proyecto guardado en
   ese entorno (lo mismo que hacen las plantillas): abrir un enlace no puede
   pisar el trabajo sin avisar. `opts.confirm` inyecta el diálogo en las
   pruebas; por defecto es el `confirm` del navegador con el texto ya
   traducido. Si se cancela, no se toca nada y vuelve `cancelled: true`. */
export async function openSharedProject(hash, opts = {}) {
  const code = shareHash(hash);
  if (!code) return { ok: false, skipped: true, cancelled: false, project: null, kind: null, error: null };
  const { project, error } = await decodeProject(code);
  if (error) return { ok: false, skipped: false, cancelled: false, project: null, kind: null, error };
  const kind = project.kind;
  if (!opts.force && hasLocalProject(kind, opts)) {
    const ask = opts.confirm || (typeof window !== 'undefined' && window.confirm && window.confirm.bind(window));
    const msg = typeof opts.message === 'string' ? opts.message
      : 'Se reemplazará el proyecto que tienes abierto. ¿Continuar?';
    if (ask && !ask(msg)) {
      return { ok: false, skipped: false, cancelled: true, project, kind, error: null };
    }
  }
  const out = applyProject(project, opts);
  if (!out.ok) return { ok: false, skipped: false, cancelled: false, project, kind, error: out.error };
  /* Quitar el hash: recargar la página no debe volver a pisar el proyecto
     que el usuario acaba de abrir. */
  if (opts.clean !== false && typeof history !== 'undefined' && history.replaceState) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (_) { /* da igual */ }
  }
  return { ok: true, skipped: false, cancelled: false, project, kind, error: null };
}
