// ============================================================
// breadwire · delete-account (Edge Function de Supabase)
// ============================================================
// Borra la cuenta del usuario que llama. Es la ÚNICA pieza del proyecto
// que usa `service_role`, y por eso vive aquí y no en el navegador: esa
// clave se salta RLS, así que no puede viajar al cliente ni por error.
//
// Qué hace, en orden:
//   1. Comprueba que quien llama tiene un JWT válido y saca su `uid`
//      del propio token (nunca de lo que mande el cuerpo: si se
//      aceptara un id del cliente, cualquiera borraría a cualquiera).
//   2. Borra los ficheros de `thumbs/<uid>/`.
//   3. `auth.admin.deleteUser(uid)`.
//
// Las filas de `projects` y `profiles` NO se borran a mano: las dos
// tienen `references auth.users on delete cascade` (0001_init.sql), así
// que se van con el usuario. Eso es a propósito: una sola operación
// destructiva, y la base de datos se encarga de que no quede nada
// suelto.
//
// Despliegue (lo hace el dueño del proyecto, una vez):
//   supabase functions deploy delete-account
//   supabase secrets set  (SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya
//                          las pone Supabase; no hay que inventarlas)
// ============================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const BUCKET = 'thumbs';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' }
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const auth = req.headers.get('Authorization') || '';
  const jwt = auth.replace(/^Bearer\s+/i, '').trim();
  if (!jwt) return json(401, { error: 'missing_token' });

  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anon || !service) return json(500, { error: 'missing_env' });

  // 1 · Quién llama. El cliente con la clave anónima y el JWT del
  // usuario solo puede leer su propio token: es la verificación.
  const asUser = createClient(url, anon, {
    global: { headers: { Authorization: 'Bearer ' + jwt } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: userData, error: userErr } = await asUser.auth.getUser(jwt);
  if (userErr || !userData || !userData.user) return json(401, { error: 'invalid_token' });
  const uid = userData.user.id;

  const admin = createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  // 2 · Miniaturas. Si el borrado de ficheros falla se sigue: dejar
  // cuatro WebP huérfanos es molesto, pero NO borrar la cuenta cuando el
  // usuario lo ha pedido sería mucho peor.
  let thumbs = 0;
  try {
    // Por páginas: `list` da como mucho `limit` ficheros, y con más de
    // mil proyectos quedarían miniaturas huérfanas. Se borra una página y
    // se vuelve a pedir la primera hasta que no quede nada.
    for (let vuelta = 0; vuelta < 100; vuelta++) {
      const { data: files } = await admin.storage.from(BUCKET).list(uid, { limit: 1000 });
      const names = (files || []).map((f: { name: string }) => uid + '/' + f.name);
      if (!names.length) break;
      const { error } = await admin.storage.from(BUCKET).remove(names);
      if (error) break;
      thumbs += names.length;
    }
  } catch (_) { /* se sigue: la cuenta se borra igual */ }

  // 3 · El usuario. La cascada se lleva `profiles` y `projects`.
  const { error: delErr } = await admin.auth.admin.deleteUser(uid);
  if (delErr) return json(500, { error: 'delete_failed', detail: delErr.message });

  return json(200, { ok: true, thumbs });
});
