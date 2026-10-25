/* ============================================================
   El cliente de Supabase, cargado SÓLO si hace falta
   ============================================================
   El SDK completo son 217 KB minificados. Cargarlo en las siete
   páginas para que la mayoría de la gente (que no tiene cuenta) no lo
   use sería tirar el trabajo de tener la app en cero peticiones
   externas. Por eso aquí no hay `import` arriba: el módulo se pide con
   `import()` la primera vez que alguien pulsa «Iniciar sesión», y con
   `config.js` vacío no se pide nunca.

   `getClient()` siempre devuelve una promesa: `null` en modo local.
   ============================================================ */

import { CLOUD_ENABLED, SUPABASE_ANON_KEY, SUPABASE_URL } from './config.js';

const SDK_PATH = '../../vendor/supabase-js/supabase.mjs';

let pending = null;

/* Una sola instancia para toda la página. `createClient` guarda la
   sesión en localStorage (`sb-<ref>-auth-token`) y renueva el JWT solo. */
export function getClient() {
  if (!CLOUD_ENABLED) return Promise.resolve(null);
  if (!pending) {
    pending = import(SDK_PATH)
      .then(m => m.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          /* PKCE: el navegador nunca ve un secreto. Supabase devuelve un
             `code` en la URL y el SDK lo canjea por la sesión. */
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }))
      .catch(err => {
        /* Si el SDK no carga (archivo borrado, red rara), la app sigue
           funcionando en local: no se propaga el fallo. */
        console.warn('[breadwire] no se pudo cargar el cliente de cuenta:', err && err.message);
        return null;
      });
  }
  return pending;
}

/* Para las pruebas y las sondas: olvida la instancia creada. */
export function resetClient() {
  pending = null;
}
