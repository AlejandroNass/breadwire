/* ============================================================
   Configuración de la cuenta en la nube
   ============================================================
   Aquí van los dos datos PÚBLICOS del proyecto de Supabase. Se pegan
   tal cual los da el panel (Project Settings → API):

     export const SUPABASE_URL = 'https://abcdefghijkl.supabase.co';
     export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIs…';

   Los dos son públicos por diseño: viajan en el navegador de
   cualquiera que abra la página. Lo que protege los datos son las
   políticas RLS de `supabase/migrations/0001_init.sql`, no el secreto.
   La clave `service_role` NO se pone aquí nunca: esa salta RLS y solo
   vive en el servidor (Edge Function `delete-account`).

   **Con estos dos valores vacíos la aplicación funciona igual que
   siempre**: no se descarga el SDK, no se hace ninguna petición y todo
   se queda en `localStorage`. Ese es el modo por defecto del repo, y
   así tiene que seguir siendo (una sonda lo comprueba).
   ============================================================ */

/* Permite probar contra otro proyecto sin editar el archivo (por
   ejemplo en una sonda o en un *preview*):
   `window.__BW_SUPABASE__ = { url: '…', anonKey: '…' }` antes de cargar
   los módulos. No se documenta en la interfaz: es una puerta de
   desarrollo, no una función del producto. */
const OVERRIDE = (typeof window !== 'undefined' && window.__BW_SUPABASE__) || {};

export const SUPABASE_URL = OVERRIDE.url || '';
export const SUPABASE_ANON_KEY = OVERRIDE.anonKey || '';

/* A dónde vuelve el usuario tras entrar. Debe estar en la lista de
   «Redirect URLs» de Supabase (Authentication → URL Configuration). */
export const AFTER_LOGIN = 'home.html';

/* `true` sólo cuando hay config de verdad. Todo el código de nube
   pregunta esto antes de tocar nada. */
export const CLOUD_ENABLED = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
