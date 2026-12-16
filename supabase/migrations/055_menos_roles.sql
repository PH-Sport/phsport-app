-- 055 · Menos roles: dos por departamento, y la cuenta de desarrollador sin rol
--
-- Decisión de Mario del 2026-11-16 (§7 de noviembre de docs/estado-y-traspaso.md).
-- Había cinco roles y sobraba uno: «Diseñador senior» solo se diferenciaba de
-- «Diseñador» en que podía invitar, y no lo tenía nadie. Invitar se queda en los
-- gestores. Quedan cuatro: Gestor y Diseñador en creativo, Responsable (hasta la
-- 058, «Director») y Agente en Agentes.
--
-- Escrita el 2026-11-16 y aplicada el 2026-12-15, después de la 059: el número dice
-- cuándo se pensó, no cuándo entró.
--
-- Cuatro cambios:
--
-- 0. `use_invitation` deja de buscar el rol por su nombre (hallado el 2026-12-03).
--    `main` crea las invitaciones solo con la columna antigua `role`, sin `role_id`, y
--    para esas la función buscaba «Gestor creativo». Con el cambio de nombre de abajo
--    no encontraría nada y el alta de un mánager fallaría. Ahora lo busca por lo que
--    puede hacer. Es la función de la 050 tal cual, salvo esa búsqueda y el error claro
--    si no hay rol. Va primero, para que no haya un momento en que falle.
--
-- 1. Fuera «Diseñador senior». Comprobado antes de escribir esto: ninguna persona
--    lo tiene y ninguna invitación lo usa. Sus permisos se borran solos (cascada) y,
--    si la cuenta de desarrollador lo tuviera puesto como rol de prueba, vuelve a
--    Acceso total (`on delete set null`). Si alguien lo tuviera, `profile_roles` lo
--    impide (`restrict`) y la migración falla entera, que es lo que debe pasar.
--
-- 2. «Gestor creativo» pasa a llamarse «Gestor». Nada compara nombres de rol (la
--    regla de `.claude/rules/permisos.md`): es solo lo que se lee en pantalla.
--
-- 3. La cuenta de desarrollador deja de tener rol real. Su acceso ya no salía de
--    él sino de la marca `is_dev` (053), y ese rol la metía en las listas de
--    personas (Miembros) como si fuera un gestor más. Quedan tres gestores; la
--    guardia `assert_role_manager_remains` sigue impidiendo quedarse sin ninguno.
--    `main` no lo nota: todavía lee `profiles.role`, que no se toca.
--
-- No cambia ningún permiso de nadie que no sea la cuenta de desarrollador.
--
-- Para revertirlo: volver a crear el rol «Diseñador senior» (creativo) con
-- `invitar_personal` y `recibir_asignaciones`, renombrar «Gestor» a «Gestor
-- creativo» y devolver a la cuenta de desarrollador su fila en `profile_roles`. La
-- función no hace falta tocarla: sirve con cualquier nombre.

create or replace function public.use_invitation(p_invitation_id uuid, p_user_id uuid, p_email text, p_full_name text)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_invitation record;
  v_current_uses int;
  v_role_id uuid;
begin
  select * into v_invitation
  from public.invitations
  where id = p_invitation_id
  for update;

  if not found then
    raise exception 'Invitación no encontrada';
  end if;

  if v_invitation.expires_at is not null and v_invitation.expires_at < now() then
    raise exception 'Esta invitación ha expirado';
  end if;

  select count(*) into v_current_uses
  from public.invitation_uses
  where invitation_id = p_invitation_id;

  if v_current_uses >= v_invitation.max_uses then
    raise exception 'Esta invitación ya ha alcanzado el límite de usos';
  end if;

  -- La cuenta que se engancha tiene que ser la de quien llama. Si el alta no
  -- devuelve sesión (confirmación de correo activada), quien llama es anon:
  -- entonces solo vale un perfil recién nacido, sin roles y sin ficha. Sin
  -- esto, un enlace válido servía para degradar a JUGADOR a cualquier cuenta
  -- de la agencia cuyo uuid se conociera (revisión del 2026-09-17).
  if auth.uid() is not null then
    if auth.uid() <> p_user_id then
      raise exception 'La invitación solo puede usarla la cuenta que acaba de crearse';
    end if;
  elsif not exists (
    select 1 from public.profiles p
    where p.id = p_user_id
      and p.created_at > now() - interval '15 minutes'
      and not exists (select 1 from public.profile_roles pr where pr.profile_id = p.id)
      and not exists (select 1 from public.players pl where pl.profile_id = p.id)
  ) then
    raise exception 'La invitación solo puede usarla una cuenta recién creada';
  end if;

  insert into public.invitation_uses (invitation_id, user_id, email, full_name)
  values (p_invitation_id, p_user_id, p_email, p_full_name);

  -- Rama del jugador (spec §8): la cuenta queda marcada como JUGADOR y
  -- enganchada a esa ficha sola; sin roles. La casilla antigua `role` dice
  -- también JUGADOR, para que `main` no lo tome por diseñador.
  if v_invitation.player_id is not null then
    update public.players
    set profile_id = p_user_id
    where id = v_invitation.player_id
      and profile_id is null;

    if not found then
      raise exception 'Esta ficha ya tiene cuenta';
    end if;

    update public.profiles
    set kind = 'JUGADOR',
        role = 'JUGADOR'::public.role_enum
    where id = p_user_id;

    return true;
  end if;

  -- Rama del personal. Las invitaciones de `main` no traen `role_id`: ADMIN es el rol
  -- de creativo que gestiona roles; lo demás, el que no los gestiona. Por permiso y
  -- nunca por nombre: un rol se puede renombrar.
  v_role_id := v_invitation.role_id;
  if v_role_id is null then
    select r.id into v_role_id
    from public.roles r
    left join public.role_permissions g
      on g.role_id = r.id and g.permission = 'gestionar_roles'
    where r.department = 'creativo'
      and (g.role_id is not null) = (v_invitation.role = 'ADMIN')
    order by r.created_at, r.name
    limit 1;

    if v_role_id is null then
      raise exception 'No hay ningún rol para esta invitación';
    end if;
  end if;

  insert into public.profile_roles (profile_id, role_id, granted_by)
  values (p_user_id, v_role_id, v_invitation.created_by)
  on conflict do nothing;

  -- Casilla antigua: ADMIN si gestiona roles; AGENTE si su rol es de
  -- Agentes, para que `main` no lo tome por diseñador ni le reparta trabajo;
  -- DESIGNER en el resto, como siempre.
  update public.profiles
  set role = case
        when exists (
          select 1 from public.role_permissions rp
          where rp.role_id = v_role_id and rp.permission = 'gestionar_roles'
        ) then 'ADMIN'::public.role_enum
        when public.role_department(v_role_id) = 'agentes' then 'AGENTE'::public.role_enum
        else 'DESIGNER'::public.role_enum
      end,
      kind = 'AGENCIA'
  where id = p_user_id;

  return true;
end;
$function$;

delete from public.roles
where name = 'Diseñador senior' and department = 'creativo';

update public.roles
set name = 'Gestor'
where name = 'Gestor creativo' and department = 'creativo';

delete from public.profile_roles
where profile_id in (select id from public.profiles where is_dev);
