-- 054 · La cuenta de desarrollador elige con qué rol trabaja
--
-- Comienzo del perfil debug (pendiente 6 de docs/estado-y-traspaso.md). «Ver como»
-- es un disfraz de pantalla: la base sigue viendo la cuenta real y no prueba ningún
-- permiso. Con esto, la cuenta con `is_dev` elige un rol en Ajustes → Debug y la base
-- la trata de verdad como ese rol, sin crear cuentas. Con el rol a nulo sigue siendo
-- el admin absoluto de la 053.
--
-- Solo cambia lo que tiene una cuenta con `is_dev`. Para las demás, las dos funciones
-- dan lo mismo: la columna no cuenta sin la marca, y nadie sin la marca puede escribirla.
--
-- Por qué la columna aguanta: `authenticated` solo tiene UPDATE sobre la lista de
-- columnas de la 045, y esta no está; `profiles` no tiene políticas de INSERT ni
-- DELETE. Se escribe únicamente con `set_dev_role`, que pide la marca.
--
-- Probando un rol, los roles reales dejan de sumar: si no, como Agente seguiría
-- viendo todo lo de creativo y no probaría nada. `profile_roles` no se toca, así que
-- `assert_role_manager_remains` y `profiles_with_permission`, que recorren personas
-- por sus roles reales, no notan nada.
--
-- `recibir_asignaciones` queda fuera en los dos caminos de la marca, también
-- probando el rol Diseñador: la ruta de reasignar pregunta por otra persona con
-- `has_permission`, y la cuenta valdría de destino. La cara de diseñador la da la
-- app (`deriveAccess`), y ninguna política pide ese permiso.
--
-- `main` no lee esta columna y no llama a estas funciones. Pero sí pasa por las
-- políticas: si la cuenta se deja puesto un rol de otro departamento, en la app de
-- producción verá vacío lo que ese rol no vea, hasta que vuelva a Acceso total desde
-- staging. Solo le pasa a esa cuenta, y deja de pasar cuando este código llegue a
-- `main`, porque allí también tendrá el aviso y la salida.
--
-- Para revertirlo: volver a crear `has_permission` e `in_department` como en la 053,
-- `drop function public.set_dev_role(uuid)` y
-- `alter table public.profiles drop column dev_role_id` (con `main` y `preview` sin
-- pedirla en su select).

alter table public.profiles
  add column dev_role_id uuid references public.roles (id) on delete set null;

comment on column public.profiles.dev_role_id is
  'Rol con el que trabaja una cuenta con is_dev. Nulo: acceso total. Sin la marca no cuenta. Solo se escribe con set_dev_role.';

create function public.set_dev_role(p_role_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_dev
      and kind = 'AGENCIA'
  ) then
    raise exception 'Solo una cuenta de desarrollador elige rol de prueba'
      using errcode = 'insufficient_privilege';
  end if;

  update public.profiles
  set dev_role_id = p_role_id
  where id = auth.uid();
end;
$$;

revoke execute on function public.set_dev_role(uuid) from public, anon;
grant execute on function public.set_dev_role(uuid) to authenticated;

create or replace function public.has_permission(uid uuid, perm text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- Los roles reales, salvo que la cuenta esté probando otro.
  select exists (
    select 1
    from public.profile_roles pr
    join public.role_permissions rp on rp.role_id = pr.role_id
    join public.profiles p on p.id = pr.profile_id
    where pr.profile_id = uid
      and rp.permission = perm
      and p.kind = 'AGENCIA'
      and not (p.is_dev and p.dev_role_id is not null)
  )
  -- Acceso total: los permisos que tenga algún rol (la 053 explica por qué esos).
  or exists (
    select 1
    from public.profiles p
    where p.id = uid
      and p.kind = 'AGENCIA'
      and p.is_dev
      and p.dev_role_id is null
      and perm <> 'recibir_asignaciones'
      and exists (select 1 from public.role_permissions rp where rp.permission = perm)
  )
  -- Probando un rol: los de ese rol y nada más.
  or exists (
    select 1
    from public.profiles p
    join public.role_permissions rp on rp.role_id = p.dev_role_id
    where p.id = uid
      and p.kind = 'AGENCIA'
      and p.is_dev
      and rp.permission = perm
      and perm <> 'recibir_asignaciones'
  );
$$;

create or replace function public.in_department(uid uuid, dept text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- Los roles reales, salvo que la cuenta esté probando otro.
  select exists (
    select 1
    from public.profile_roles pr
    join public.roles r on r.id = pr.role_id
    join public.profiles p on p.id = pr.profile_id
    where pr.profile_id = uid
      and r.department = dept
      and p.kind = 'AGENCIA'
      and not (p.is_dev and p.dev_role_id is not null)
  )
  -- Acceso total: todos los departamentos que existan.
  or exists (
    select 1
    from public.profiles p
    where p.id = uid
      and p.kind = 'AGENCIA'
      and p.is_dev
      and p.dev_role_id is null
      and exists (select 1 from public.roles r where r.department = dept)
  )
  -- Probando un rol: su departamento y ninguno más.
  or exists (
    select 1
    from public.profiles p
    join public.roles r on r.id = p.dev_role_id
    where p.id = uid
      and p.kind = 'AGENCIA'
      and p.is_dev
      and r.department = dept
  );
$$;
