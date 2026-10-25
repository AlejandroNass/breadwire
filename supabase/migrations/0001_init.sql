-- ============================================================
-- breadwire · 0001 · perfiles, proyectos y seguridad por filas
-- ============================================================
-- Cómo se usa (lo hace el dueño del proyecto de Supabase, una vez):
--   Supabase → SQL Editor → New query → pegar este archivo → Run.
-- Es idempotente en lo esencial (`if not exists`), así que se puede
-- volver a pasar sin miedo mientras no haya datos que migrar.
--
-- Qué protege qué:
--   · `profiles` y `projects` tienen RLS ACTIVADA. Sin política, nadie
--     lee nada; con estas políticas, cada usuario ve lo suyo y, si un
--     proyecto es público, lo ve todo el mundo (solo lectura).
--   · La `anon key` del navegador es pública por diseño: lo que impide
--     leer datos ajenos son estas políticas, no el secreto de la clave.
--   · `service_role` NO se usa aquí: solo en la Edge Function
--     `delete-account`, que corre en el servidor.
-- ============================================================

-- ---------- perfiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  avatar_url text,
  lang text default 'es' check (lang in ('es', 'en', 'ja')),
  theme jsonb,
  created_at timestamptz not null default now()
);

-- ---------- proyectos ----------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('analog', 'digital')),
  title text not null default 'Sin título' check (char_length(title) <= 120),
  -- El proyecto entero (js/project-model.js). El tope de 2 MB es el
  -- mismo que el del plan: un circuito real ocupa decenas de KB, y un
  -- archivo de 2 MB en una columna jsonb ya es un montaje enorme.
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

create index if not exists projects_owner_updated on public.projects (owner, updated_at desc);
create index if not exists projects_public on public.projects (is_public, updated_at desc) where is_public;

-- ---------- updated_at automático ----------
-- `search_path` vacío: el linter de Supabase avisa de las funciones con
-- `search_path` mutable, y esta no necesita ningún esquema.
create or replace function public.touch() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before update on public.projects
  for each row execute function public.touch();

-- ---------- perfil al registrarse ----------
-- `security definer` porque escribe en `public` desde un trigger de
-- `auth`; `set search_path` para que no se pueda secuestrar la función
-- creando un `profiles` en otro esquema.
create or replace function public.on_new_user() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', new.email),
          new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists auth_new_user on auth.users;
create trigger auth_new_user after insert on auth.users
  for each row execute function public.on_new_user();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.projects enable row level security;

drop policy if exists profiles_own on public.profiles;
create policy profiles_own on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists projects_own on public.projects;
create policy projects_own on public.projects
  for all using (auth.uid() = owner) with check (auth.uid() = owner);

-- Un proyecto público se lee, pero no se escribe: `projects_own` ya
-- cubre la escritura del dueño y esta política es solo de lectura.
drop policy if exists projects_public_read on public.projects;
create policy projects_public_read on public.projects
  for select using (is_public);

-- ---------- miniaturas (Storage) ----------
-- Bucket privado; cada usuario escribe solo dentro de su carpeta
-- (`<uid>/<projectId>.webp`). Si más adelante se quieren miniaturas
-- públicas para la galería, se añade una política de lectura para
-- `is_public` en la fase 5.
insert into storage.buckets (id, name, public)
values ('thumbs', 'thumbs', false)
on conflict (id) do nothing;

drop policy if exists thumbs_read on storage.objects;
create policy thumbs_read on storage.objects
  for select using (
    bucket_id = 'thumbs' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- La miniatura de un proyecto PÚBLICO la puede leer cualquiera: si no,
-- la vista compartida `projects.html?p=<id>` sale sin imagen para quien
-- no es el dueño.
drop policy if exists thumbs_public_read on storage.objects;
create policy thumbs_public_read on storage.objects
  for select using (
    bucket_id = 'thumbs' and exists (
      select 1 from public.projects p
      where p.is_public and p.thumb_path = storage.objects.name
    )
  );

drop policy if exists thumbs_write on storage.objects;
create policy thumbs_write on storage.objects
  for insert with check (
    bucket_id = 'thumbs' and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists thumbs_update on storage.objects;
create policy thumbs_update on storage.objects
  for update using (
    bucket_id = 'thumbs' and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists thumbs_delete on storage.objects;
create policy thumbs_delete on storage.objects
  for delete using (
    bucket_id = 'thumbs' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------- comprobación rápida de que RLS está puesta ----------
-- Debe devolver dos filas con `rowsecurity = true`.
--   select relname, relrowsecurity from pg_class
--   where relname in ('projects', 'profiles');
