/* ============================================================
   «El proyecto ha cambiado»
   ============================================================
   Un módulo de veinte líneas a propósito: lo que avisa a la capa de
   cuenta de que hay algo nuevo que guardar. Vive separado de
   `js/auth/autosave.js` para que el editor y el entorno digital no
   arrastren medio sistema de cuentas sólo por lanzar un evento.

   Quien escribe el proyecto en `localStorage` llama a
   `announceChange('analog' | 'digital')`. Si no hay sesión, no hay
   nadie escuchando y no pasa nada.
   ============================================================ */

export const PROJECT_EVENT = 'bw:project-changed';

export function announceChange(kind) {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    window.dispatchEvent(new CustomEvent(PROJECT_EVENT, { detail: { kind: kind || null } }));
  } catch (_) { /* navegador sin CustomEvent: sin autoguardado, nada roto */ }
}

/* ------------------------------------------------------------
   «Y esto es lo que hay ahora mismo»
   ------------------------------------------------------------
   No todo el proyecto vive en `localStorage`. El entorno digital
   guarda el montaje y el circuito SOLO cuando se tocan a mano
   (`saveLab()`/`saveCircuit()` borran la clave cuando son la
   traducción automática de la tabla), así que un proyecto digital
   recién abierto no tiene ni una clave escrita: está entero en
   memoria. Sacarlo de allí es cosa del propio entorno, que es el único
   que sabe leerlo.

   Cada entorno registra aquí una función que devuelve su proyecto con
   la MISMA forma que el archivo exportado (la de `migrateProject`), y
   `collectProject()` la usa para rellenar lo que falte en el almacén.
   Sin registro —o en node, donde no hay `window`— no pasa nada.
   ------------------------------------------------------------ */
const proveedores = new Map();

export function registerProjectSnapshot(kind, fn) {
  if (kind !== 'analog' && kind !== 'digital') return;
  if (typeof fn !== 'function') { proveedores.delete(kind); return; }
  proveedores.set(kind, fn);
}

export function liveProject(kind) {
  const fn = proveedores.get(kind === 'analog' ? 'analog' : 'digital');
  if (!fn) return null;
  try {
    const p = fn();
    return p && typeof p === 'object' ? p : null;
  } catch (_) { return null; }
}
