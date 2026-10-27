# Plan 01 · Login profesional con Google y proyectos en la nube

Fecha: 25 oct 2026 · Estado: **plan, sin código** · Leer antes `00-LEEME.md`.

## 1. Objetivo y alcance

Que el usuario pueda **entrar con Google** (botón oficial «Continuar con Google»),
opcionalmente con **enlace mágico por correo**, y que sus circuitos (analógicos y
digitales) se guarden **en su cuenta** y le aparezcan en cualquier equipo.

No es objetivo (fuera de alcance de este plan): pagos, equipos/organizaciones,
edición colaborativa en tiempo real.

### Requisitos no negociables

1. **La app sigue funcionando entera sin cuenta**, igual que hoy (local).
2. Ningún dato se pierde: `localStorage` sigue siendo la copia primaria; la nube
   sincroniza encima.
3. La cabecera sigue siendo **marca + engranaje**; la cuenta vive en el engranaje.
4. Tres idiomas (ES, EN, JA) en todo texto nuevo.
5. Ningún secreto en el navegador ni en git.

## 2. Decisión técnica: Supabase

| Criterio | Supabase | Firebase | Clerk/Auth0 |
| --- | --- | --- | --- |
| Google OAuth | Sí | Sí | Sí |
| Base de datos incluida | Postgres + RLS | Firestore | No |
| Funciona como módulo ES desde CDN, sin compilar | Sí | Sí | Sí |
| Plan gratis | Sí (límites en supabase.com/pricing) | Sí | Limitado |
| Salida (no quedar atado) | Es Postgres estándar | Difícil | — |

**Elegido: Supabase** (`@supabase/supabase-js` v2). Motivo: auth + datos +
ficheros en un servicio, seguridad por filas (RLS) y SQL estándar.

Conceptos que quien implemente debe entender:
- **Flujo PKCE**: el navegador inicia OAuth sin secretos; Supabase devuelve un
  `code` en la URL de retorno y el SDK lo canjea por la sesión.
- La **anon key es pública** por diseño. Lo que protege los datos son las
  **políticas RLS**. La **service_role key** salta RLS: solo en servidor.
- La sesión es un JWT que el SDK renueva solo y guarda en `localStorage`
  (clave `sb-<ref>-auth-token`).

## 3. Arquitectura

```
breadwire (estático, Vercel)
 ├─ js/auth/config.js        URL + anon key (públicas)
 ├─ js/auth/client.js        createClient(...)  ← SDK fijado en vendor/
 ├─ js/auth/session.js       login, logout, usuario actual, eventos
 ├─ js/auth/project-model.js serializar/deserializar un proyecto (ver 02/P1-08)
 ├─ js/auth/cloud.js         CRUD de proyectos + cola offline + conflictos
 ├─ js/auth/account-menu.js  bloque «Cuenta» dentro de #settingsPop
 ├─ login.html               pantalla de entrada
 └─ projects.html            «Mis proyectos»
        │  HTTPS (PKCE, JWT)
        ▼
Supabase: Auth (Google, email) · Postgres (profiles, projects) · Storage (thumbs)
        ▲
Edge Function delete-account (usa service_role, solo servidor)
```

## 4. Tareas

### Fase 1 · Configuración externa (manual, la hace el dueño)

#### L-01 · Proyecto en Google Cloud
- **Depende de**: —
- **Pasos**:
  1. console.cloud.google.com → Nuevo proyecto «breadwire».
  2. APIs y servicios → **Pantalla de consentimiento OAuth** → Externo.
     Nombre de la app «breadwire», correo de soporte, logo PNG 120×120
     (exportar `breadwire-logo.svg`), dominio autorizado (el de producción),
     enlaces a `/privacidad.html` y `/condiciones.html` (tarea L-16).
  3. Ámbitos: solo `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
  4. Credenciales → Crear ID de cliente OAuth → **Aplicación web**.
     Orígenes JS: `https://<dominio>` y `http://localhost:3000`.
     URI de redirección: `https://<ref>.supabase.co/auth/v1/callback`.
  5. Guardar **Client ID** y **Client Secret** en un gestor de contraseñas.
- **Aceptación**: existe el cliente OAuth con esa redirección exacta.

#### L-02 · Proyecto en Supabase
- **Depende de**: L-01
- **Pasos**:
  1. supabase.com → New project (región cercana a los usuarios).
  2. Authentication → Providers → **Google**: activar, pegar Client ID/Secret.
  3. Authentication → URL Configuration:
     - Site URL: `https://<dominio>/start.html`
     - Redirect URLs: `https://<dominio>/**`, `http://localhost:3000/**`
       (+ URLs de *preview* de Vercel si se usan, nunca dominios ajenos).
  4. (Opcional) Provider **Email** con *magic link*; activar CAPTCHA
     (Cloudflare Turnstile) en Authentication → Attack Protection.
  5. Authentication → Email Templates: traducir a ES/EN/JA.
  6. Project Settings → API: copiar **Project URL** y **anon key**.
- **Aceptación**: en «Users» aparece un usuario tras probar el login (L-06).

#### L-03 · Base de datos y seguridad
- **Depende de**: L-02
- **Ficheros**: `supabase/migrations/0001_init.sql` (nuevo, versionado en git).
- **Pasos**: ejecutar en SQL Editor (y guardar en el fichero):

```sql
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  avatar_url text,
  lang text default 'es' check (lang in ('es','en','ja')),
  theme jsonb,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('analog','digital')),
  title text not null default 'Sin título' check (char_length(title) <= 120),
  data jsonb not null check (pg_column_size(data) < 2000000),
  format int not null default 1,
  pinmap int,
  folder text,
  thumb_path text,
  is_public boolean not null default false,
  remix_of uuid references public.projects on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index projects_owner_updated on public.projects (owner, updated_at desc);
create index projects_public on public.projects (is_public, updated_at desc) where is_public;

-- updated_at automático
create function public.touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger projects_touch before update on public.projects
  for each row execute function public.touch();

-- perfil al registrarse
create function public.on_new_user() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', new.email),
          new.raw_user_meta_data->>'avatar_url');
  return new;
end $$;
create trigger auth_new_user after insert on auth.users
  for each row execute function public.on_new_user();

alter table public.profiles enable row level security;
alter table public.projects enable row level security;

create policy profiles_own on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);
create policy projects_own on public.projects
  for all using (auth.uid() = owner) with check (auth.uid() = owner);
create policy projects_public_read on public.projects
  for select using (is_public);
```

  Storage: crear bucket **`thumbs`** (privado) con políticas: `insert/update/delete`
  solo si `(storage.foldername(name))[1] = auth.uid()::text`; `select` igual, o
  público si el proyecto es público (se puede dejar para la fase 5).
- **Aceptación**: con dos usuarios de prueba, A no puede leer ni escribir
  proyectos de B (probar en SQL con `set request.jwt.claims`, o desde la app).

### Fase 2 · Cliente de autenticación

#### L-04 · SDK sin compilar
- **Depende de**: —
- **Ficheros**: `vendor/supabase-js/` (nuevo), `js/auth/client.js`, `js/auth/config.js`.
- **Pasos**:
  1. Descargar el bundle ESM de `@supabase/supabase-js@2.<versión exacta>` (p. ej. de
     `https://esm.sh/@supabase/supabase-js@2.x.y?bundle` o jsDelivr `+esm`) y
     guardarlo en `vendor/supabase-js/supabase.mjs`, igual que se hace con three.js.
  2. `config.js`: `export const SUPABASE_URL = '…'; export const SUPABASE_ANON_KEY = '…';`
  3. `client.js`:
     ```js
     import { createClient } from '../../vendor/supabase-js/supabase.mjs';
     import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
     export const sb = SUPABASE_URL ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
       auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
     }) : null;   // sin config → modo local puro
     ```
- **Aceptación**: con `config.js` vacío, todas las páginas cargan sin errores
  (la app no depende de la nube). `node tools/test.js --fast` en verde.

#### L-05 · `session.js`
- **Depende de**: L-04
- **API a exponer**:
  ```js
  export async function signInWithGoogle(returnTo = location.href)
    // sb.auth.signInWithOAuth({ provider:'google', options:{ redirectTo: returnTo } })
  export async function signInWithEmail(email)          // signInWithOtp
  export async function signOut()                       // sb.auth.signOut(); NO borra wireboard.*
  export function currentUser()                         // usuario en memoria o null
  export function onAuth(cb)                            // onAuthStateChange → cb(user|null)
  export async function ready()                         // resuelve tras getSession() inicial
  ```
- **Detalles**:
  - Al volver de Google la URL trae `?code=…`; el SDK la canjea solo
    (`detectSessionInUrl`). Después, limpiar la URL con `history.replaceState`.
  - Errores traducibles: `'No se pudo iniciar sesión. Inténtalo de nuevo.'`,
    `'Revisa tu correo: te enviamos un enlace para entrar.'`, etc.
  - Usar **redirección**, no ventana emergente (los bloqueadores y Safari iOS
    rompen los popups).
- **Aceptación**: login → vuelve a la misma página con `currentUser()` ≠ null;
  recargar mantiene la sesión; `signOut()` la quita y conserva los circuitos locales.
- **Prueba**: manual con Google (no se automatiza). Unitaria con un `sb` falso.

#### L-06 · Pantalla `login.html`
- **Depende de**: L-05
- **Ficheros**: `login.html`, `css/login.css`, claves i18n.
- **Diseño** (mismo sistema visual: `css/shell.css`, temas, `js/theme.js`):
  ```
  ┌──────────────────────────────────────┐
  │            [logo] breadwire          │
  │   Diseña, monta y simula circuitos   │
  │                                      │
  │  [ G  Continuar con Google        ]  │  ← botón oficial
  │  ─────────────── o ───────────────   │
  │  [ tu@correo.com              ] [→]  │  ← enlace mágico (opcional)
  │                                      │
  │      Seguir sin cuenta  →            │
  │                                      │
  │  Al continuar aceptas Condiciones    │
  │  y Política de privacidad.           │
  └──────────────────────────────────────┘
  ```
- **Botón de Google**: cumplir las *Sign in with Google Branding Guidelines*
  (developers.google.com/identity/branding-guidelines): logo «G» multicolor
  oficial (SVG), fondo `#FFFFFF` borde `#747775` (claro) o fondo `#131314` borde
  `#8E918F` (oscuro), fuente Roboto Medium 14px, textos oficiales
  «Continuar con Google» / «Continue with Google» / 「Googleで続ける」.
- **Estados**: normal, cargando (spinner dentro del botón, deshabilitado),
  error (mensaje bajo el botón, `role="alert"`), ya con sesión (redirige a
  `?next=` o a `start.html`).
- **Accesibilidad**: foco visible, orden de tabulación lógico, `lang` correcto.
- **Aceptación**: funciona en los 6 temas y 3 idiomas; ancho 360 px sin scroll
  horizontal; `t-i18n-scan` = 0.

#### L-07 · Bloque «Cuenta» en el engranaje
- **Depende de**: L-05
- **Ficheros**: `js/auth/account-menu.js` (nuevo); punto de enganche en
  `js/theme.js` donde se construye `#settingsPop` (exportar un *hook*
  `registerSettingsSection(fn)` o similar, sin reescribir el menú).
- **Contenido**:
  - Sin sesión: «Iniciar sesión» (va a `login.html?next=<página actual>`).
  - Con sesión: avatar (img de `avatar_url`, `referrerpolicy="no-referrer"`),
    nombre, correo; «Mis proyectos», «Guardar en mi cuenta» (si el proyecto
    actual no está en la nube), «Cerrar sesión».
  - El engranaje muestra un punto/avatar diminuto cuando hay sesión (opcional).
- **Aceptación**: presente en todas las páginas que muestran el engranaje; la
  cabecera no gana botones; sonda `t-menu-all` sigue en verde.

### Fase 3 · Proyectos en la nube

#### L-08 · Modelo de proyecto único
- **Depende de**: tarea `02/P1-08`.
- Un proyecto se serializa como:
  ```json
  { "format": 1, "kind": "analog" | "digital", "title": "…",
    "analog":  { "editor": <wireboard.v1>, "netlist": <wireboard.netlist.v1>,
                 "boardConfig": …, "batteryPositions": …, "sourcePositions": … },
    "digital": { "circuit": …, "lab": …, "sheets": …, "subs": …, "pinmap": 2 },
    "sim": <wireboard.sim.v1> }
  ```
  `project-model.js` exporta `collectProject(kind)` (lee las claves locales) y
  `applyProject(p)` (las escribe y recarga la vista), pasando por las
  migraciones ya existentes (`migrateLabData`, `migrateCircuitData`).
- **Aceptación**: `applyProject(collectProject(k))` deja `localStorage` idéntico
  (prueba unitaria con un `localStorage` falso).

#### L-09 · `cloud.js`
- **Depende de**: L-03, L-08
- **API**:
  ```js
  listProjects({ kind?, folder?, search?, limit=50, offset=0 })
  loadProject(id)               // → { id, title, kind, data, updated_at }
  saveProject({ id?, title, kind, data, thumbBlob? })  // insert o update
  renameProject(id, title) · duplicateProject(id) · deleteProject(id)
  setPublic(id, bool)
  ```
- **Proyecto actual**: la página recuerda `wireboard.cloud.current.v1 =
  { id, updated_at }` para saber a qué fila guarda.
- **Cola offline**: si `navigator.onLine` es falso o la petición falla, guardar
  en `wireboard.cloud.queue.v1` y reintentar en `online` / cada 30 s.
- **Conflictos**: antes de un `update`, si `updated_at` de la nube >
  `updated_at` recordado → no sobrescribir; mostrar diálogo «Hay una versión más
  reciente en tu cuenta: [Cargar esa] [Guardar la mía como copia]».
- **Aceptación**: pruebas unitarias con `sb` falso para: guardar nuevo, guardar
  existente, cola sin red, conflicto, error 401 (sesión caducada → pedir login).

#### L-10 · Autoguardado e indicador
- **Depende de**: L-09
- **Pasos**:
  1. En cada punto donde hoy se escribe `localStorage` del proyecto (editor:
     `js/editor/persistence.js`; digital: `saveLab`, `saveCircuit`, `saveSheets`
     en `js/digital/app.js`), emitir un evento `bw:project-changed`.
  2. `cloud.js` escucha y guarda con *debounce* de 2,5 s si hay sesión y el
     proyecto está vinculado a la nube.
  3. `Ctrl+S` guarda inmediatamente.
  4. Indicador en la barra de estado: «Guardado en tu cuenta · hace 5 s»,
     «Guardando…», «Sin conexión: se guardará al volver».
- **Aceptación**: editar → a los 3 s la fila de la nube cambia; sin red no hay
  errores en consola y al volver se sube.

#### L-11 · «Mis proyectos» (`projects.html`)
- **Depende de**: L-09
- **Diseño**: rejilla de tarjetas (miniatura 16:10, título, tipo con icono,
  «editado hace 2 h»), barra con búsqueda, filtro Analógico/Digital, orden
  (recientes, nombre), carpetas en un panel lateral, botón «Nuevo» (analógico /
  digital). Menú de tarjeta: Abrir, Renombrar, Duplicar, Mover a carpeta,
  Compartir (fase 5), Eliminar (con «Deshacer» 5 s).
- Estado vacío: ilustración + «Aún no tienes proyectos» + botones de ejemplo.
- **Aceptación**: 200 proyectos cargan paginados sin bloquear; teclado completo.

#### L-12 · Miniaturas
- **Depende de**: L-09
- 2D analógico: el SVG del protoboard → `canvas` → `toBlob('image/webp', 0.8)`.
  Digital: el canvas 2D del laboratorio. Tamaño 480×300. Se sube a
  `thumbs/<uid>/<projectId>.webp` al guardar (como mucho una vez por minuto).
- **Aceptación**: tarjetas con miniatura real; sin miniatura → icono del tipo.

#### L-13 · Importar lo local la primera vez
- **Depende de**: L-09
- Tras el primer login, si hay datos en las claves `wireboard.*` de proyecto y
  el usuario no tiene proyectos: diálogo «Tienes circuitos guardados en este
  equipo. ¿Subirlos a tu cuenta?» [Subir] [Ahora no]. Recordar la respuesta en
  `wireboard.cloud.imported.v1`.

### Fase 4 · Legal, cuenta y producción

#### L-14 · Ajustes de cuenta
- Idioma y tema se guardan también en `profiles` (se aplican al entrar en otro equipo).
- **Exportar mis datos**: descarga un `.zip`/JSON con todos los proyectos.
- **Eliminar mi cuenta**: diálogo con confirmación escrita; llama a la Edge
  Function L-15; luego `signOut()`.

#### L-15 · Edge Function `delete-account`
- `supabase/functions/delete-account/index.ts`: verifica el JWT del usuario,
  borra sus ficheros de `thumbs/<uid>/`, y `auth.admin.deleteUser(uid)` con la
  service_role (variable de entorno del servidor). La cascada borra filas.
- **Aceptación**: el usuario desaparece de Auth y de las tablas.

#### L-16 · Textos legales
- `privacidad.html`: datos recogidos (correo, nombre, foto, proyectos, IP en
  registros del proveedor), finalidad, base legal, proveedor y región
  (Supabase/Vercel), conservación, derechos (acceso, rectificación, borrado,
  portabilidad), contacto, edad mínima (13 o la local), cookies/almacenamiento.
- `condiciones.html`: los circuitos son del usuario; licencia a breadwire solo
  para alojarlos/mostrarlos si son públicos; uso aceptable; sin garantía.
- **Revisar con alguien de derecho** antes de publicar en producción.

#### L-17 · Cabeceras de seguridad (`vercel.json`)
```json
{ "headers": [{ "source": "/(.*)", "headers": [
  { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self' 'unsafe-eval'; connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co; img-src 'self' data: blob: https://lh3.googleusercontent.com https://<ref>.supabase.co; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; frame-ancestors 'self'" },
  { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
  { "key": "X-Content-Type-Options", "value": "nosniff" } ] }] }
```
- `'unsafe-eval'`: comprobar si el compilador Arduino (`new Function`) lo
  necesita; si sí, mantenerlo y documentarlo. Ajustar la CSP probando **todas**
  las páginas (sondas) antes de desplegar: una CSP mala deja la app en blanco.

#### L-18 · Producción
- Dominio propio en Vercel; actualizar URLs en Google y Supabase.
- Google Cloud → pantalla de consentimiento → **Publicar app**.
- Copia de seguridad semanal: GitHub Action con `pg_dump` (cadena de conexión
  en *secrets*) a un artefacto privado.

### Fase 5 · Compartir (opcional, tras L-11)

#### L-19 · Enlace público y «Copiar y editar»
- `setPublic(id,true)` → URL `start.html?p=<id>` abre en solo lectura con
  botón «Copiar en mi cuenta» (`duplicateProject` + `remix_of`).
- Galería pública: ver `03-…` §T1.

## 5. Pruebas (resumen)

| Tipo | Qué |
| --- | --- |
| Unitarias (node) | `tests/cloud.test.js`: modelo de proyecto, cola offline, conflictos, errores, con cliente falso |
| Sonda | `tools/t-account.cjs`: inyecta una sesión falsa, comprueba menú de cuenta, autoguardado (con `sb` interceptado vía `page.route`), «Mis proyectos» |
| Manual | Login real con Google en Chrome, Firefox, Safari iOS y Android; dos usuarios no ven lo ajeno |
| Regresión | `node tools/test.js`, todas las sondas, `t-i18n-scan` = 0 |

## 6. Definición de terminado

- [ ] Se entra con Google en producción y se sale. — **sólo falta L-01** (el
  cliente OAuth). **L-02 está hecho desde el 27 oct**: proyecto de Supabase
  `rmiucqnqducjzfeooywg`, `0001_init.sql` ejecutado (comprobado: `projects` y
  `profiles` responden 200 con `[]` al rol anónimo), claves en
  `supabase/cloud.json` y publicadas en `https://breadwire-beta.vercel.app`,
  donde el login ya no está en gris (Chrome real: `btnGoogle` y `btnEmail`
  habilitados, 0 errores de consola).
- [x] Sin cuenta todo funciona como antes (sonda sin `config.js`).
- [x] Guardar/abrir/duplicar/borrar proyectos funciona y respeta RLS.
- [x] Autoguardado con indicador; sin red no se pierde nada.
- [x] Exportar y borrar cuenta funcionan — el borrado real necesita la Edge
  Function desplegada; probado con la nube simulada.
- [x] Privacidad y condiciones **escritas y enlazadas**; falta publicarlas y que
  las revise alguien de derecho.
- [x] Suites y sondas en verde; documentado en `docs/PROYECTO.md` (§4.34 y §4.35).

## 7. Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Romper el modo local | `sb === null` → todo el código de nube se salta; sonda específica |
| RLS mal escrita (fuga de datos) | Prueba con dos usuarios en cada cambio de políticas |
| CSP deja páginas en blanco | Probar todas las sondas con la CSP antes de desplegar |
| Límites del plan gratis | Datos JSON pequeños; miniaturas WebP; vigilar el panel |
| Cambio de formato | Campo `format` + función `migrateProject(p)` por versión |

## Registro de cambios
- 2026-10-25: versión inicial.
- 2026-10-25 (ejecución, fases 1–2): hecho y verificado en
  `docs/PROYECTO.md` §4.34. Detalle de lo que se desvió del plan, con motivo:
  - **L-08 se adelantó y se hizo primero** (`js/project-model.js`): el plan lo
    daba como dependencia de `02/P1-08`, que no existía. Sin modelo de proyecto
    no hay nada que subir. Documentado en `docs/FORMATO-PROYECTO.md`.
  - **L-03 escrito** en `supabase/migrations/0001_init.sql`, con el bucket
    `thumbs` y sus cuatro políticas. Falta **ejecutarlo** (L-02, del dueño).
  - **L-04**: el SDK se pide con `import()` en `js/auth/client.js`, no con
    `import` estático. Motivo: 217 KB que la mayoría de las visitas no usa; con
    `config.js` vacío no se descarga (lo comprueba `tools/t-account.cjs`).
  - **L-07**: el gancho es `registerSettingsSection(fn)` en `js/theme.js`, no en
    `js/shell.js` (ese módulo no lo llama ninguna página). El grupo se llama
    **«Tu cuenta»**: «Cuenta» ya era la clave de «Count» en los contadores.
  - **L-06**: sin enlaces a `/privacidad.html` ni `/condiciones.html` todavía
    (no existen hasta L-16): un enlace roto es peor que un texto sin enlace.
    Cuando existan, se añaden al pie de la tarjeta.
  - **L-11** no está hecho, así que `accountState()` no ofrece «Mis proyectos»:
    se activa con `initAccountMenu({ projectsPage: true })` en cuanto exista
    `projects.html`.
  - `login.html` añadido a `tools/build-deploy.js` (`FILES`), a
    `tools/t-i18n-scan.cjs` y a `tools/t-dist-lab.cjs`.

- 2026-10-25 (ejecución, fases 3–5): **plan cerrado en lo que se puede hacer
  desde el código**. Detalle en `docs/PROYECTO.md` §4.35. Lo que se desvió del
  plan, con motivo:
  - **L-09**: la lógica (cola, conflictos, reintentos) vive en `js/auth/cloud.js`
    y el «hablar con Supabase» en `js/auth/db-supabase.js`. El plan lo daba como
    un solo módulo; partirlo es lo que permite probar la cola sin red
    (`tests/cloud.test.js`, 17 comprobaciones).
  - **L-10**: el indicador es una pastilla flotante (`js/auth/cloud-status.js`),
    no un hueco en la barra de estado: cada página ya tiene la suya y no todas
    dicen lo mismo. El aviso entre editor y capa de cuenta va por un evento
    (`js/project-events.js`), no por un `import`, para que el editor no arrastre
    toda la cuenta.
  - **L-11**: `projects.html` es una página propia con su `css/projects.css` y
    toda la lógica en `js/auth/projects-page.js` (la página es solo esqueleto).
    El menú de tarjeta se abre con «⋯», no con clic derecho: en tableta no hay
    clic derecho. Las carpetas son filtros en la barra, no un panel lateral: con
    una lista de proyectos real, el panel se comía el ancho de la rejilla.
  - **L-12**: la miniatura **no** es una captura del SVG (el plan lo proponía):
    el SVG se pinta con clases de CSS y al rasterizarlo suelto se pierde todo,
    y además hay que poder hacerla desde «Mis proyectos», donde no hay montaje
    dibujado. Es un dibujo del proyecto sobre `canvas` (`js/auth/thumb.js`).
  - **L-13**: se apunta también el «Ahora no» en `wireboard.cloud.imported.v1`.
    El plan solo decía «recordar la respuesta»; si no se apunta el no, el
    diálogo sale en cada entrada.
  - **L-14**: las preferencias siguen la regla **«lo local manda»**: lo de la
    cuenta solo se adopta donde este equipo no había elegido nada, y solo se
    sube lo que difiere. Al revés, entrar en otro equipo cambiaría el tema que
    alguien acaba de elegir.
  - **L-15**: la función saca el `uid` del **token**, nunca del cuerpo, y no
    borra filas a mano: `projects` y `profiles` ya tienen `on delete cascade`.
  - **L-16**: los dos textos están traducidos a los tres idiomas, como el resto
    de la app. Enlazados desde `login.html` y desde el modal de información de
    la portada. **Falta la revisión de alguien de derecho.**
  - **L-17**: la CSP se midió contra el código: `'unsafe-eval'` porque el
    compilador de Arduino usa `new Function`, `'unsafe-inline'` porque los
    arranques de tema e idioma van en línea, `blob:` en `img-src` porque exportar
    a PNG pasa por ahí. `tools/t-csp.cjs` la aplica de verdad en las once
    páginas.
  - **L-19**: el enlace público es `projects.html?p=<id>` (el plan decía
    `start.html?p=`). Se queda donde está la rejilla, que es donde está el botón
    de compartir y donde el que llega puede copiarlo a su cuenta.
  - Sondas nuevas: `tools/t-projects.cjs` (79 ok) y `tools/t-csp.cjs` (52 ok).
    Suites nuevas: `tests/thumb.test.js`, `tests/import-local.test.js` y
    `tests/account-data.test.js`. `projects.html`, `privacidad.html` y
    `condiciones.html` añadidos al build, al barrido de i18n y a `t-dist-lab`.

- 2026-10-25 (revisión de Claude): cuatro fallos que no se veían con la nube
  simulada, corregidos y con prueba. Detalle en `docs/PROYECTO.md` §4.36:
  - **L-05**: `ready()` limpiaba la URL antes de crear el cliente (y la función
    de limpiar no limpiaba por un choque de nombres). Con Supabase real, el
    `?code=` de PKCE se habría perdido antes del canje.
  - **L-09/L-11/L-14**: los listados no filtraban por dueño; con la política de
    lectura pública, los proyectos públicos ajenos salían en «Mis proyectos» y
    en «Exportar mis datos».
  - **L-09/L-12**: guardar con miniatura (o compartir) dejaba un conflicto con
    uno mismo en el guardado siguiente.
  - **L-09**: la cola sin red no sabía de quién era cada operación.
  - **L-03/L-15/L-19**: `touch()` con `search_path` fijo, miniaturas públicas
    legibles en la vista compartida y borrado de miniaturas por páginas.
  - **L-06**: la tarjeta no tenía fondo (`--glass` no existía); aro de carga,
    etiqueta accesible y estados del campo de correo.
