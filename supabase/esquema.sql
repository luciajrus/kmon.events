-- Kmon · Base de datos en Supabase (registro de usuarios y datos de cada cuenta)
-- Cómo usarlo: en Supabase, menú SQL Editor > New query, pega TODO este archivo y pulsa Run.
-- Se puede ejecutar más de una vez sin problema.

-- 1. Perfil de cada usuario (nombre y empresa). El correo se copia de la cuenta y no se puede editar.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  nombre text not null default '',
  empresa text not null default '',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "Ver mi perfil" on public.profiles;
create policy "Ver mi perfil" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Editar mi perfil" on public.profiles;
create policy "Editar mi perfil" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
-- Desde la app solo se pueden cambiar nombre y empresa (nunca el correo).
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (nombre, empresa) on public.profiles to authenticated;

-- 2. Datos de la app de cada usuario (eventos, equipo, chat y ajustes), uno por clave.
create table if not exists public.app_data (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  value text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.app_data enable row level security;
drop policy if exists "Mis datos" on public.app_data;
create policy "Mis datos" on public.app_data for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.app_data from anon;
grant select, insert, update, delete on public.app_data to authenticated;

-- 3. Pruebas gratis usadas: guarda solo la huella (SHA-256) del correo. No se borra al eliminar la cuenta,
--    para que un mismo correo no pueda repetir la prueba. Nadie puede leerla desde la app.
create table if not exists public.trial_emails (
  email_hash text primary key,
  plan text not null,
  used_at timestamptz not null default now()
);
alter table public.trial_emails enable row level security;
revoke all on public.trial_emails from anon, authenticated;

create or replace function public.huella_correo(correo text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(lower(trim(correo)), 'UTF8')), 'hex')
$$;

-- ¿Este correo ya usó la prueba? Devuelve {plan, date} o null.
create or replace function public.prueba_usada() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('plan', t.plan, 'date', to_char(t.used_at, 'YYYY-MM-DD'))
  from public.trial_emails t
  where t.email_hash = public.huella_correo(auth.jwt() ->> 'email')
$$;

-- Empieza la prueba si el correo no la ha usado nunca. Devuelve {ok, plan, date}.
create or replace function public.usar_prueba(p_plan text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  h text;
  r public.trial_emails;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  if p_plan not in ('individual', 'professional', 'agency') then raise exception 'Plan no válido'; end if;
  h := public.huella_correo(auth.jwt() ->> 'email');
  insert into public.trial_emails (email_hash, plan) values (h, p_plan) on conflict (email_hash) do nothing;
  if found then
    return json_build_object('ok', true, 'plan', p_plan, 'date', to_char(now(), 'YYYY-MM-DD'));
  end if;
  select * into r from public.trial_emails where email_hash = h;
  return json_build_object('ok', false, 'plan', r.plan, 'date', to_char(r.used_at, 'YYYY-MM-DD'));
end
$$;

revoke execute on function public.prueba_usada() from public, anon;
revoke execute on function public.usar_prueba(text) from public, anon;
grant execute on function public.prueba_usada() to authenticated;
grant execute on function public.usar_prueba(text) to authenticated;

-- 4. Al registrarse alguien, se crea su perfil con el nombre que escribió.
create or replace function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, nombre)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'nombre', ''))
  on conflict (id) do nothing;
  return new;
end
$$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.crear_perfil();

-- 5. El correo de registro no se puede cambiar.
create or replace function public.impedir_cambio_correo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.email is not null and new.email is distinct from old.email then
    raise exception 'El correo de registro no se puede cambiar';
  end if;
  return new;
end
$$;
drop trigger if exists correo_fijo on auth.users;
create trigger correo_fijo before update of email on auth.users
  for each row execute function public.impedir_cambio_correo();

-- 6. Invitaciones sin cuenta. Cada evento tiene un enlace con un código secreto (/i/<código>/...).
--    El invitado NO entra en la base de datos: la página pública habla con la función del servidor
--    api/invitacion.js, que solo enseña el título, la fecha, el lugar, el mensaje y la foto del evento,
--    y guarda la respuesta aquí. Desde la app, cada organizador solo ve y borra las respuestas de sus eventos,
--    que se pasan solas a su lista de invitados.
create table if not exists public.invitaciones (
  token text primary key check (token ~ '^[a-z0-9]{20}$'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.invitaciones enable row level security;
drop policy if exists "Mis invitaciones" on public.invitaciones;
create policy "Mis invitaciones" on public.invitaciones for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.invitaciones from anon, authenticated;
grant select, insert, delete on public.invitaciones to authenticated;

create table if not exists public.respuestas_invitacion (
  id bigint generated always as identity primary key,
  token text not null references public.invitaciones (token) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  datos jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists respuestas_invitacion_user on public.respuestas_invitacion (user_id);
alter table public.respuestas_invitacion enable row level security;
drop policy if exists "Ver respuestas de mis invitaciones" on public.respuestas_invitacion;
create policy "Ver respuestas de mis invitaciones" on public.respuestas_invitacion for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Borrar respuestas ya pasadas a mi lista" on public.respuestas_invitacion;
create policy "Borrar respuestas ya pasadas a mi lista" on public.respuestas_invitacion for delete to authenticated
  using ((select auth.uid()) = user_id);
-- Las respuestas solo las escribe el servidor (con la clave secreta); nadie puede escribirlas desde el navegador.
revoke all on public.respuestas_invitacion from anon, authenticated;
grant select, delete on public.respuestas_invitacion to authenticated;

-- 7. Permisos de las funciones del servidor (api/), que usan la clave secreta (service_role).
--    En los proyectos nuevos de Supabase las tablas no dan permisos a service_role por defecto.
grant usage on schema public to service_role;
grant select on public.app_data to service_role;
grant select, insert, delete on public.invitaciones to service_role;
grant select, insert, delete on public.respuestas_invitacion to service_role;
grant select, insert on public.trial_emails to service_role;

-- 8. Invitaciones al equipo de trabajo (Zona de trabajo > Equipo).
--    Al añadir a alguien con su correo, el servidor (api/equipo.js) crea aquí una invitación con un código
--    secreto y le envía un correo con el enlace /equipo/<código>. Al abrirlo, la persona crea su cuenta (o entra
--    con la que ya tiene) y queda unida al equipo: miembro = su cuenta. Solo el servidor escribe esta tabla;
--    desde la app, cada organizador solo puede ver las invitaciones de su equipo (para saber quién se ha unido).
create table if not exists public.equipo_invitaciones (
  token text primary key check (token ~ '^[a-z0-9]{32}$'),
  owner_id uuid not null references auth.users (id) on delete cascade,
  colab_id text not null,
  nombre text not null default '',
  email text not null,
  rol text not null default '',
  estado text not null default 'pendiente' check (estado in ('pendiente', 'unido')),
  miembro_id uuid references auth.users (id) on delete set null,
  miembro_email text,
  enviado_at timestamptz,
  unido_at timestamptz,
  created_at timestamptz not null default now(),
  unique (owner_id, colab_id)
);
create index if not exists equipo_invitaciones_miembro on public.equipo_invitaciones (miembro_id);
alter table public.equipo_invitaciones enable row level security;
drop policy if exists "Ver las invitaciones de mi equipo" on public.equipo_invitaciones;
create policy "Ver las invitaciones de mi equipo" on public.equipo_invitaciones for select to authenticated
  using ((select auth.uid()) = owner_id);
revoke all on public.equipo_invitaciones from anon, authenticated;
grant select (colab_id, estado, miembro_email, enviado_at, unido_at, owner_id) on public.equipo_invitaciones to authenticated;
grant select, insert, update, delete on public.equipo_invitaciones to service_role;
grant select on public.profiles to service_role;
