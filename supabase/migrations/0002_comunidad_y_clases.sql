-- ============================================================
-- breadwire · 0002 · comunidad y clases — BASE
-- ------------------------------------------------------------
-- Plan 03 · T1 (moderación de la galería) y T4 / plan 08 · C-01
-- (clases ligeras). Se aplica DESPUÉS de 0001_init.sql, en el editor
-- SQL de Supabase, cuando el dueño tenga el proyecto creado (L-02).
--
-- Qué deja:
--   · reports: «Denunciar» un proyecto público. Una denuncia por
--     persona y proyecto. Con 3 denuncias el proyecto deja de ser
--     público hasta que el dueño de breadwire lo revise.
--   · classes, class_members, assignments, submissions: un profesor
--     crea una clase con un código, los alumnos se unen con él, la
--     clase tiene tareas (retos de ejemplos/retos/) y cada alumno
--     entrega su resultado (la corrección la hace el cliente, como hoy
--     en los retos sin cuenta).
--
-- Nada de esto lo usa todavía la aplicación: es la base del modelo de
-- datos con sus políticas (RLS). Ver planes/ESTADO.md.
-- ============================================================

-- ---------- moderación de la galería ----------
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  project uuid not null references public.projects on delete cascade,
  reporter uuid not null references auth.users on delete cascade default auth.uid(),
  reason text not null check (char_length(reason) between 3 and 500),
  created_at timestamptz not null default now(),
  unique (project, reporter)
);
alter table public.reports enable row level security;

-- Se puede denunciar un proyecto público que no sea propio. Nadie lee
-- las denuncias desde el cliente: se revisan con la clave de servicio.
drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports
  for insert with check (
    auth.uid() = reporter
    and exists (select 1 from public.projects p where p.id = project and p.is_public and p.owner <> auth.uid())
  );

create or replace function public.hide_reported() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports r where r.project = new.project) >= 3 then
    update public.projects set is_public = false where id = new.project;
  end if;
  return new;
end $$;

drop trigger if exists reports_hide on public.reports;
create trigger reports_hide after insert on public.reports
  for each row execute function public.hide_reported();

-- ---------- clases ----------
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 80),
  -- Código para unirse: 6 caracteres (de gen_random_uuid, que no pide
  -- extensiones), sin 0 ni 1 para que no se confundan con O e I.
  code text not null unique default upper(translate(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6), '01', 'gh')),
  created_at timestamptz not null default now()
);

create table if not exists public.class_members (
  class uuid not null references public.classes on delete cascade,
  member uuid not null references auth.users on delete cascade default auth.uid(),
  joined_at timestamptz not null default now(),
  primary key (class, member)
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  class uuid not null references public.classes on delete cascade,
  challenge text not null,                     -- id de ejemplos/retos/index.json
  due timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.submissions (
  assignment uuid not null references public.assignments on delete cascade,
  student uuid not null references auth.users on delete cascade default auth.uid(),
  passed boolean not null default false,
  result jsonb not null default '{}'::jsonb check (pg_column_size(result) < 200000),
  submitted_at timestamptz not null default now(),
  primary key (assignment, student)
);

alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;

-- ¿Es profesor de esta clase? ¿Es alumno? (security definer: evita la
-- recursión de políticas entre classes y class_members).
create or replace function public.is_teacher(c uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.classes where id = c and owner = auth.uid())
$$;
create or replace function public.is_member(c uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.class_members where class = c and member = auth.uid())
$$;

drop policy if exists classes_teacher on public.classes;
create policy classes_teacher on public.classes
  for all using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists classes_member_read on public.classes;
create policy classes_member_read on public.classes
  for select using (public.is_member(id));

-- Unirse: el alumno se apunta a sí mismo. El código se busca con la
-- función join_class (abajo), que no expone las clases ajenas.
drop policy if exists members_self on public.class_members;
create policy members_self on public.class_members
  for all using (member = auth.uid()) with check (member = auth.uid());
drop policy if exists members_teacher_read on public.class_members;
create policy members_teacher_read on public.class_members
  for select using (public.is_teacher(class));

drop policy if exists assignments_teacher on public.assignments;
create policy assignments_teacher on public.assignments
  for all using (public.is_teacher(class)) with check (public.is_teacher(class));
drop policy if exists assignments_member_read on public.assignments;
create policy assignments_member_read on public.assignments
  for select using (public.is_member(class));

drop policy if exists submissions_student on public.submissions;
create policy submissions_student on public.submissions
  for all using (student = auth.uid()) with check (
    student = auth.uid()
    and exists (select 1 from public.assignments a where a.id = assignment and public.is_member(a.class))
  );
drop policy if exists submissions_teacher_read on public.submissions;
create policy submissions_teacher_read on public.submissions
  for select using (exists (select 1 from public.assignments a where a.id = assignment and public.is_teacher(a.class)));

-- Unirse por código sin poder listar clases ajenas.
create or replace function public.join_class(join_code text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  select id into cid from public.classes where code = upper(trim(join_code));
  if cid is null then raise exception 'class_not_found'; end if;
  insert into public.class_members (class, member) values (cid, auth.uid())
    on conflict do nothing;
  return cid;
end $$;
revoke all on function public.join_class(text) from public;
grant execute on function public.join_class(text) to authenticated;
