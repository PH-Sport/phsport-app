-- Invitación de grupo: un enlace para PEDIR entrar, y un Responsable que acepta.
-- Diseño: docs/superpowers/specs/2026-12-17-invitacion-de-grupo-design.md
--
-- Es una migración de «añadir»: la producción de hoy sigue dando de alta como siempre
-- (inserta la invitación, llama a `use_invitation`).

-- Se cambia una clave que apunta a las cuentas: si algo las tiene ocupadas, mejor fallar y
-- repetir que dejar los inicios de sesión esperando detrás.
set local lock_timeout = '5s';

-- 1. La invitación ---------------------------------------------------------------------

alter table public.invitations
  add column requires_approval boolean not null default false,
  add column revoked_at timestamptz,
  add column revoked_by uuid references public.profiles(id) on delete set null;

-- En la tabla y no solo en las funciones: así no hay camino que se las salte.
alter table public.invitations
  add constraint invitations_seats check (max_uses between 1 and 50),
  add constraint invitations_group_needs_approval check (max_uses = 1 or requires_approval),
  add constraint invitations_approval_rules check (
    not requires_approval
    or (
      role_id is not null and player_id is null
      and created_at is not null and expires_at is not null
      and expires_at <= created_at + interval '30 days'
    )
  );

-- 2. Quién entró con cada una ----------------------------------------------------------

-- `accepted` de partida: es lo que significaba una fila hasta hoy.
alter table public.invitation_uses
  add column status text not null default 'accepted'
    check (status in ('reserved', 'pending', 'accepted', 'rejected', 'removed')),
  add column role_id uuid references public.roles(id) on delete set null,
  add column resolved_at timestamptz,
  add column resolved_by uuid references public.profiles(id) on delete set null,
  alter column user_id drop not null,
  alter column email drop not null;

update public.invitation_uses u
set role_id = i.role_id, resolved_at = u.used_at, resolved_by = i.created_by
from public.invitations i
where i.id = u.invitation_id;

-- El registro sobrevive a la cuenta, y una invitación usada no se puede borrar.
alter table public.invitation_uses
  drop constraint invitation_uses_user_id_fkey,
  add constraint invitation_uses_user_id_fkey
    foreign key (user_id) references auth.users(id) on delete set null,
  drop constraint invitation_uses_invitation_id_fkey,
  add constraint invitation_uses_invitation_id_fkey
    foreign key (invitation_id) references public.invitations(id) on delete restrict;

-- Al borrarse la cuenta queda el nombre y lo que pasó, no el correo.
create function public.forget_deleted_account()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  new.email := null;
  if new.status in ('pending', 'accepted') then
    new.status := 'removed';
    new.resolved_at := now();
  end if;
  return new;
end;
$function$;

create trigger trg_invitation_uses_account_deleted
  before update of user_id on public.invitation_uses
  for each row when (old.user_id is not null and new.user_id is null)
  execute function public.forget_deleted_account();

-- 3. Las preguntas ---------------------------------------------------------------------

-- Quién puede dejar entrar a alguien con ese rol. No sirve `can_manage_invitation`: esa
-- también deja a quien tiene `gestionar_roles`, y a Agentes no lo acepta un Gestor.
create function public.can_admit(uid uuid, p_role_id uuid)
returns boolean
language sql
stable security definer
set search_path to ''
as $function$
  select case coalesce(public.role_department(p_role_id), 'creativo')
    when 'creativo' then public.has_permission(uid, 'invitar_personal')
    when 'agentes' then public.has_permission(uid, 'invitar_agentes')
    else false
  end;
$function$;

-- Lo único que puede dar un enlace de grupo: un rol de Agentes sin ningún permiso. Por lo
-- que el rol tiene, nunca por su nombre.
create function public.is_group_role(p_role_id uuid)
returns boolean
language sql
stable security definer
set search_path to ''
as $function$
  select exists (
    select 1 from public.roles r
    where r.id = p_role_id
      and r.department = 'agentes'
      and not exists (select 1 from public.role_permissions rp where rp.role_id = r.id)
  );
$function$;

-- Una reserva dura diez minutos: lo que tarda en crearse la cuenta, con margen. Rechazar o
-- quitar el acceso libera la plaza de un grupo; la invitación de una persona no revive.
create function public.invitation_seats_taken(p_invitation_id uuid)
returns integer
language sql
stable security definer
set search_path to ''
as $function$
  select count(*)::integer
  from public.invitation_uses u
  join public.invitations i on i.id = u.invitation_id
  where i.id = p_invitation_id
    and (
      u.status in ('pending', 'accepted')
      or (u.status = 'reserved' and u.used_at > now() - interval '10 minutes')
      or (u.status in ('removed', 'rejected') and not i.requires_approval)
    );
$function$;

-- `open`, `full` o `gone`. Es la única definición de si un enlace sirve: la app la pide como
-- una columna más de `invitations`.
create function public.invitation_state(p_invitation public.invitations)
returns text
language sql
stable security definer
set search_path to ''
as $function$
  select case
    when p_invitation.id is null
      or p_invitation.revoked_at is not null
      or p_invitation.role_id is null
      or p_invitation.expires_at <= now()
      or (p_invitation.requires_approval and not public.is_group_role(p_invitation.role_id))
      then 'gone'
    when public.invitation_seats_taken(p_invitation.id) >= p_invitation.max_uses then 'full'
    -- Tope de solicitudes en total: pedir y que te rechacen libera la plaza, y sin tope
    -- quien tuviera el enlace podría estar pidiendo sin parar.
    when p_invitation.requires_approval and (
      select count(*) from public.invitation_uses u
      where u.invitation_id = p_invitation.id and u.status <> 'reserved'
    ) >= p_invitation.max_uses * 3 then 'full'
    else 'open'
  end;
$function$;

-- Lo que ve quien abre el enlace, aún sin cuenta. No devuelve el id ni quién la creó.
create function public.invitation_info(p_token text)
returns table (state text, role_name text, needs_approval boolean)
language sql
stable security definer
set search_path to ''
as $function$
  select public.invitation_state(i), r.name, i.requires_approval
  from public.invitations i
  left join public.roles r on r.id = i.role_id
  where i.token = p_token;
$function$;

-- 4. Crear y anular --------------------------------------------------------------------

-- Sin plazas, la de una persona: entra directa y dura un día. Con plazas, la de un grupo:
-- hay que aceptar a cada uno y dura una semana.
create function public.create_invitation(p_role_id uuid, p_seats integer default null)
returns table (id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path to ''
as $function$
#variable_conflict use_column
declare
  v_group boolean := p_seats is not null;
begin
  if not exists (select 1 from public.roles r where r.id = p_role_id) then
    raise exception 'Ese rol no existe';
  end if;
  if v_group then
    if not public.can_admit(auth.uid(), p_role_id) then
      raise exception 'No puedes invitar con ese rol' using errcode = 'insufficient_privilege';
    end if;
    if not public.is_group_role(p_role_id) then
      raise exception 'Un enlace de grupo solo puede dar un rol de solo lectura';
    end if;
    if p_seats not between 1 and 50 then
      raise exception 'Un grupo tiene entre 1 y 50 plazas';
    end if;
  elsif not coalesce(public.can_manage_invitation(auth.uid(), p_role_id, null), false) then
    raise exception 'No puedes invitar con ese rol' using errcode = 'insufficient_privilege';
  end if;

  return query
  insert into public.invitations (token, role_id, max_uses, requires_approval, created_by, created_at, expires_at)
  values (
    replace(gen_random_uuid()::text, '-', ''),
    p_role_id,
    coalesce(p_seats, 1),
    v_group,
    auth.uid(),
    now(),
    now() + case when v_group then interval '7 days' else interval '24 hours' end
  )
  returning invitations.id, invitations.token, invitations.expires_at;
end;
$function$;

-- Anular corta las altas nuevas, también la que esté a medias. Lo que ya estaba pendiente se
-- sigue pudiendo resolver. Devuelve falso si ya no había nada que anular.
create function public.revoke_invitation(p_invitation_id uuid)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_invitation public.invitations;
begin
  select * into v_invitation from public.invitations where id = p_invitation_id for update;
  if not found
    or not coalesce(
      public.can_manage_invitation(auth.uid(), v_invitation.role_id, v_invitation.player_id), false
    )
  then
    raise exception 'No puedes anular esta invitación' using errcode = 'insufficient_privilege';
  end if;

  if v_invitation.revoked_at is not null
    or v_invitation.expires_at <= now()
    -- Una reserva no cuenta como usada: si esa alta fallase, el enlace volvería a servir.
    or (not v_invitation.requires_approval and exists (
      select 1 from public.invitation_uses u
      where u.invitation_id = p_invitation_id and u.status <> 'reserved'
    ))
  then
    return false;
  end if;

  update public.invitations set revoked_at = now(), revoked_by = auth.uid() where id = p_invitation_id;
  return true;
end;
$function$;

-- 5. El alta ---------------------------------------------------------------------------

-- Da el rol de una invitación. La casilla antigua `role`: ADMIN si gestiona roles, AGENTE
-- si es de Agentes, DESIGNER en el resto.
create function public.grant_invited_role(p_user_id uuid, p_role_id uuid, p_granted_by uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  insert into public.profile_roles (profile_id, role_id, granted_by)
  values (p_user_id, p_role_id, p_granted_by)
  on conflict do nothing;

  update public.profiles
  set role = case
        when exists (
          select 1 from public.role_permissions rp
          where rp.role_id = p_role_id and rp.permission = 'gestionar_roles'
        ) then 'ADMIN'::public.role_enum
        when public.role_department(p_role_id) = 'agentes' then 'AGENTE'::public.role_enum
        else 'DESIGNER'::public.role_enum
      end,
      kind = 'AGENCIA'
  where id = p_user_id;
end;
$function$;

-- Aparta una plaza antes de crear la cuenta. Bloquea la invitación: con dos personas a la
-- vez por la última, una la reserva y la otra lee que está completo.
create function public.reserve_invitation_seat(p_token text, p_email text, p_full_name text)
returns table (state text, reservation uuid, needs_approval boolean)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_invitation public.invitations;
  v_state text;
  v_reservation uuid;
begin
  select * into v_invitation from public.invitations i where i.token = p_token for update;

  delete from public.invitation_uses u
  where u.invitation_id = v_invitation.id
    and u.status = 'reserved'
    and u.used_at <= now() - interval '10 minutes';

  v_state := public.invitation_state(v_invitation);
  if v_state = 'open' then
    insert into public.invitation_uses (invitation_id, email, full_name, role_id, status)
    values (v_invitation.id, lower(btrim(p_email)), btrim(p_full_name), v_invitation.role_id, 'reserved')
    returning id into v_reservation;
  end if;
  return query select v_state, v_reservation, v_invitation.requires_approval;
end;
$function$;

-- Si la cuenta no llega a crearse, la plaza vuelve al momento.
create function public.release_invitation_seat(p_reservation uuid)
returns void
language sql
security definer
set search_path to ''
as $function$
  delete from public.invitation_uses
  where id = p_reservation and status = 'reserved' and user_id is null;
$function$;

-- 6. Los avisos a quien acepta ---------------------------------------------------------

-- El interruptor, como el de Revisión (057): mientras sea falso, pedir entrar solo avisa a
-- la cuenta de desarrollador y aceptar no manda correo. Así se ensaya sin molestar a nadie.
create function public.access_notices_live()
returns boolean
language sql
stable
set search_path to ''
as $function$ select false $function$;

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'comment', 'assignment', 'deadline', 'system', 'review_request', 'review_result',
  'access_request', 'access_granted'
));

-- Un solo aviso sin leer por persona, siempre con lo que hay ahora. Suena al pedir alguien
-- y no haber ya uno sin leer; al resolverse el último, se da por leído.
create function public.sync_access_notices(p_new_request boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_person record;
  v_count integer;
  v_title text;
begin
  for v_person in
    select p.id from public.profiles p
    where p.kind = 'AGENCIA' and (p.is_dev or public.access_notices_live())
  loop
    select count(*), case when count(*) = 1 then min(u.full_name) || ' quiere entrar'
                          else count(*) || ' personas quieren entrar' end
    into v_count, v_title
    from public.invitation_uses u
    where u.status = 'pending' and u.user_id is not null and public.can_admit(v_person.id, u.role_id);

    if v_count = 0 then
      update public.notifications set read = true
      where user_id = v_person.id and type = 'access_request' and not coalesce(read, false);
      continue;
    end if;

    update public.notifications
    set title = v_title, created_at = case when p_new_request then now() else created_at end
    where user_id = v_person.id and type = 'access_request' and not coalesce(read, false);

    if not found and p_new_request then
      insert into public.notifications (user_id, type, title, link)
      values (v_person.id, 'access_request', v_title, '/ajustes?tab=miembros');
    end if;
  end loop;
exception when others then
  -- Quedarse sin aviso es malo; que no se pueda pedir entrar o aceptar, peor.
  raise warning 'sync_access_notices: %', sqlerrm;
end;
$function$;

-- Deja de haber una solicitud por muchos sitios: se resuelve aquí, se da el rol desde
-- Miembros o se borra la cuenta.
create function public.request_settled()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  perform public.sync_access_notices(false);
  return null;
end;
$function$;

create trigger trg_invitation_uses_settled
  after update on public.invitation_uses
  for each row when (old.status = 'pending' and new.status <> 'pending')
  execute function public.request_settled();

-- Igual que antes, más dos cosas: a una cuenta sin rol no se le escribe, y `access_request`
-- no va por correo.
create or replace function public.notify_user_email()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_prefs jsonb;
  v_backup boolean;
  v_wait boolean;
  v_delivery_id uuid;
begin
  if NEW.type in ('review_request', 'review_result', 'access_request')
    or not public.is_staff(NEW.user_id)
  then
    return NEW;
  end if;

  select p.notification_preferences into v_prefs from public.profiles p where p.id = NEW.user_id;

  -- Lo que falta cuenta como encendido en el móvil y apagado en el correo, igual que en la
  -- app: un aviso nuevo no llega por los dos sitios a quien ya tiene el móvil. Se compara
  -- el texto: convertirlo fallaría con un valor raro, y un fallo aquí impediría
  -- asignar el diseño. «Ya tienes acceso» va siempre: esa persona aún no está en la app.
  v_backup := NEW.type <> 'access_granted'
          and coalesce(v_prefs ->> 'email_backup', 'false') = 'true'
          and coalesce(v_prefs -> 'email' ->> NEW.type, 'false') <> 'true'
          and coalesce(v_prefs -> 'push' ->> NEW.type, 'true') <> 'false';
  v_wait := v_backup and public.has_live_push_device(NEW.user_id);

  insert into public.notification_email_deliveries
    (notification_id, user_id, status, attempt_count, idempotency_key, next_retry_at, backup)
  values (
    NEW.id, NEW.user_id, 'queued', 0, 'notification:' || NEW.id::text || ':email',
    case when v_wait then now() + interval '15 minutes' else now() end,
    v_backup
  )
  on conflict (idempotency_key) do update set user_id = excluded.user_id, updated_at = now()
  returning id into v_delivery_id;

  if not v_wait then
    perform public.dispatch_notification_email(v_delivery_id, 20000);
  end if;
  return NEW;
end;
$function$;

create or replace function public.notify_user_push()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if NEW.meta ->> 'push' is null and public.is_staff(NEW.user_id) then
    perform public.send_push(NEW);
  end if;
  return NEW;
end;
$function$;

-- 7. Nace la cuenta --------------------------------------------------------------------

-- El perfil, como siempre. Si la cuenta trae una reserva, la reserva pasa a ser solicitud
-- (o acceso, si la invitación era de una persona) en la misma operación: no puede quedar
-- una cuenta creada y sin apuntar. El orden de bloqueo es siempre invitación y luego uso.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_player boolean := coalesce(new.raw_user_meta_data->>'kind', '') = 'JUGADOR';
  v_reservation text := new.raw_user_meta_data->>'reservation';
  v_invitation public.invitations;
begin
  if v_reservation is not null then
    v_player := false;

    select i.* into v_invitation
    from public.invitations i
    join public.invitation_uses u on u.invitation_id = i.id
    where u.id::text = v_reservation
    for update of i;

    perform 1 from public.invitation_uses u
    where u.id::text = v_reservation
      and u.status = 'reserved'
      and u.user_id is null
      and u.used_at > now() - interval '10 minutes'
      and u.email = lower(new.email)
    for update;

    if not found or v_invitation.revoked_at is not null then
      raise exception 'La reserva ya no vale';
    end if;
  end if;

  insert into public.profiles (id, given_name, family_name, alias, kind, role)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data->>'given_name'), ''),
      nullif(btrim(split_part(new.raw_user_meta_data->>'full_name', ' ', 1)), ''),
      'Usuario'
    ),
    coalesce(
      nullif(btrim(new.raw_user_meta_data->>'family_name'), ''),
      nullif(btrim(split_part(new.raw_user_meta_data->>'full_name', ' ', 2)), '')
    ),
    nullif(btrim(new.raw_user_meta_data->>'alias'), ''),
    case when v_player then 'JUGADOR'::public.account_kind else 'AGENCIA'::public.account_kind end,
    case when v_player then 'JUGADOR'::public.role_enum else 'DESIGNER'::public.role_enum end
  );

  if v_reservation is null then
    return new;
  end if;

  if v_invitation.requires_approval then
    update public.invitation_uses
    set user_id = new.id, status = 'pending', used_at = now()
    where id::text = v_reservation;
    perform public.sync_access_notices(true);
  else
    update public.invitation_uses
    set user_id = new.id, status = 'accepted', used_at = now(),
        resolved_at = now(), resolved_by = v_invitation.created_by
    where id::text = v_reservation;
    perform public.grant_invited_role(new.id, v_invitation.role_id, v_invitation.created_by);
  end if;
  return new;
end;
$function$;

-- 8. Resolver, quitar y devolver -------------------------------------------------------

-- Acepta, rechaza o devuelve el acceso. `p_seen` es el estado que tenía delante quien
-- pulsa: si otro se ha adelantado, no se toca nada y devuelve `stale`.
create function public.resolve_access_request(p_use_id uuid, p_accept boolean, p_seen text)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_use public.invitation_uses;
  v_invitation public.invitations;
begin
  select * into v_use from public.invitation_uses where id = p_use_id;
  if not found or not coalesce(public.can_admit(auth.uid(), v_use.role_id), false) then
    raise exception 'No puedes resolver esta solicitud' using errcode = 'insufficient_privilege';
  end if;

  select * into v_invitation from public.invitations where id = v_use.invitation_id for update;
  select * into v_use from public.invitation_uses where id = p_use_id for update;

  if not found
    or v_use.user_id is null
    or v_use.status is distinct from p_seen
    or v_use.status not in ('pending', 'removed')
    or (v_use.status = 'removed' and not p_accept)
  then
    return 'stale';
  end if;

  if p_accept then
    -- Otra vez aquí, no solo al crear el enlace: al rol le pueden haber dado permisos después.
    if v_invitation.requires_approval and not public.is_group_role(v_use.role_id) then
      raise exception 'Ese rol ya no se puede dar con un enlace de grupo';
    end if;
    -- Las plazas no se miran: quien espera ya ocupa la suya.

    perform public.grant_invited_role(v_use.user_id, v_use.role_id, auth.uid());
    update public.invitation_uses
    set status = 'accepted', resolved_at = now(), resolved_by = auth.uid()
    where id = p_use_id;

    if public.access_notices_live() then
      -- Nace leído: es para el correo, en la app ya se ve que ha entrado.
      insert into public.notifications (user_id, type, title, link, read, meta)
      values (v_use.user_id, 'access_granted', 'Ya tienes acceso', '/', true, '{"push": "off"}');
    end if;
  else
    update public.invitation_uses
    set status = 'rejected', resolved_at = now(), resolved_by = auth.uid()
    where id = p_use_id;

    -- Borrar la cuenta deja libre esa dirección, por si era un error o alguien haciéndose
    -- pasar por otro. Nunca una que tenga algo más que esta solicitud.
    delete from auth.users a
    where a.id = v_use.user_id
      and not exists (select 1 from public.profile_roles pr where pr.profile_id = a.id)
      and not exists (select 1 from public.profiles p where p.id = a.id and (p.is_dev or p.kind <> 'AGENCIA'));
  end if;

  insert into public.audit_log (actor_id, entity, entity_id, action, payload)
  values (
    auth.uid(), 'access_request', p_use_id,
    case when not p_accept then 'REJECT' when p_seen = 'removed' then 'RESTORE' else 'ACCEPT' end,
    jsonb_build_object('invitation_id', v_invitation.id, 'role_id', v_use.role_id)
  );
  return case when p_accept then 'accepted' else 'rejected' end;
end;
$function$;

-- Quita el acceso a un departamento, no la cuenta. Lo puede hacer quien reparte roles en él.
-- Devuelve falso si no lo tenía.
create function public.remove_department_access(p_profile_id uuid, p_department text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not coalesce(
    public.has_permission(auth.uid(), 'gestionar_roles')
    or (p_department = 'agentes' and public.has_permission(auth.uid(), 'gestionar_agentes')),
    false
  ) then
    raise exception 'No puedes quitar el acceso' using errcode = 'insufficient_privilege';
  end if;
  if p_profile_id = auth.uid() then
    raise exception 'No puedes quitarte el acceso a ti mismo';
  end if;

  delete from public.profile_roles pr
  using public.roles r
  where r.id = pr.role_id and pr.profile_id = p_profile_id and r.department = p_department;
  if not found then
    return false;
  end if;

  -- Si ya no está dentro de nada, sus móviles dejan de estar apuntados a los avisos.
  if not public.is_staff(p_profile_id) then
    delete from public.push_subscriptions where user_id = p_profile_id;
  end if;
  return true;
end;
$function$;

-- El registro sigue al rol aunque se dé o se quite por otro sitio. Por departamento y no
-- por rol: pasar de Agente a Responsable no es perder el acceso.
create function public.sync_invitation_use()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if tg_op = 'INSERT' then
    update public.invitation_uses
    -- Primero quien lo hace de verdad: `granted_by` lo escribe el navegador.
    set status = 'accepted', resolved_at = now(), resolved_by = coalesce(auth.uid(), new.granted_by)
    where id = (
      select u.id from public.invitation_uses u
      where u.user_id = new.profile_id
        and u.status in ('pending', 'removed')
        and public.role_department(u.role_id) = public.role_department(new.role_id)
      order by u.used_at desc
      limit 1
    );
    return new;
  end if;

  -- Con el último rol que tuvo, para no devolver más de lo que se quitó. Un enlace de grupo
  -- siempre devuelve el suyo, que es de solo lectura.
  update public.invitation_uses u
  set status = 'removed', resolved_at = now(), resolved_by = auth.uid(),
      role_id = case
        when (select i.requires_approval from public.invitations i where i.id = u.invitation_id) then u.role_id
        else old.role_id
      end
  where u.user_id = old.profile_id
    and u.status = 'accepted'
    and public.role_department(u.role_id) = public.role_department(old.role_id)
    and not exists (
      select 1 from public.profile_roles pr
      where pr.profile_id = old.profile_id
        and public.role_department(pr.role_id) = public.role_department(old.role_id)
    );
  return old;
end;
$function$;

create trigger trg_profile_roles_invitation_use
  after insert or delete on public.profile_roles
  for each row execute function public.sync_invitation_use();

-- Como la 050, pero da el rol nuevo antes de quitar el viejo: al revés, el registro de
-- arriba creía que se le quitaba el acceso y que otro se lo devolvía.
create or replace function public.set_department_role(p_profile_id uuid, p_department text, p_role_id uuid)
returns void
language plpgsql
set search_path to ''
as $function$
begin
  if exists (select 1 from public.profiles where id = p_profile_id and kind = 'JUGADOR') then
    raise exception 'Un futbolista no tiene roles' using errcode = 'check_violation';
  end if;

  if public.role_department(p_role_id) is distinct from p_department then
    raise exception 'Ese rol no es de ese departamento' using errcode = 'check_violation';
  end if;

  -- Al revés también lo impedía, pero de rebote: perdía el permiso antes de poder darse otro.
  if p_profile_id = auth.uid() then
    raise exception 'No puedes cambiar tu propio rol' using errcode = 'insufficient_privilege';
  end if;

  insert into public.profile_roles (profile_id, role_id, granted_by)
  values (p_profile_id, p_role_id, auth.uid())
  on conflict do nothing;

  delete from public.profile_roles pr
  using public.roles r
  where r.id = pr.role_id
    and pr.profile_id = p_profile_id
    and r.department = p_department
    and pr.role_id <> p_role_id;
end;
$function$;

-- 9. Las funciones de hoy, que sigue usando producción ---------------------------------

-- Solo conocen la invitación de una persona: una de grupo o anulada, para ellas, no vale.
create or replace function public.get_invitation_by_token(p_token text)
returns table (id uuid, role text, role_name text, player_id uuid, player_name text, valid boolean)
language sql
security definer
set search_path to ''
as $function$
  select i.id,
         i.role::text,
         r.name,
         i.player_id,
         pl.full_name,
         (not i.requires_approval
           and i.revoked_at is null
           and (i.expires_at is null or i.expires_at > now())
           and public.invitation_seats_taken(i.id) < i.max_uses
           and (i.player_id is null or pl.profile_id is null)) as valid
  from public.invitations i
  left join public.roles r on r.id = i.role_id
  left join public.players pl on pl.id = i.player_id
  where i.token = p_token;
$function$;

create or replace function public.validate_invitation(p_invitation_id uuid)
returns boolean
language sql
security definer
set search_path to ''
as $function$
  select exists (
    select 1 from public.invitations i
    where i.id = p_invitation_id
      and not i.requires_approval
      and i.revoked_at is null
      and (i.expires_at is null or i.expires_at > now())
      and public.invitation_seats_taken(i.id) < i.max_uses
  );
$function$;

create or replace function public.use_invitation(
  p_invitation_id uuid, p_user_id uuid, p_email text, p_full_name text
)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_invitation public.invitations;
  v_role_id uuid;
begin
  select * into v_invitation from public.invitations where id = p_invitation_id for update;

  if not found or v_invitation.requires_approval or v_invitation.revoked_at is not null then
    raise exception 'Invitación no encontrada';
  end if;
  if v_invitation.expires_at is not null and v_invitation.expires_at < now() then
    raise exception 'Esta invitación ha expirado';
  end if;
  if public.invitation_seats_taken(p_invitation_id) >= v_invitation.max_uses then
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

  -- Quien está pendiente de un enlace de grupo, o perdió el acceso, espera a que le acepten.
  if exists (
    select 1 from public.invitation_uses u
    where u.user_id = p_user_id and u.status in ('pending', 'removed')
  ) then
    raise exception 'Esta cuenta está pendiente de que la acepten';
  end if;

  if v_invitation.player_id is not null then
    insert into public.invitation_uses (invitation_id, user_id, email, full_name, resolved_at)
    values (p_invitation_id, p_user_id, p_email, p_full_name, now());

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

  -- Las invitaciones antiguas no traen `role_id`: ADMIN es el rol de creativo que gestiona
  -- roles; lo demás, el que no los gestiona. Por permiso y nunca por nombre: un rol se
  -- puede renombrar.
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

  insert into public.invitation_uses
    (invitation_id, user_id, email, full_name, role_id, resolved_at, resolved_by)
  values (p_invitation_id, p_user_id, p_email, p_full_name, v_role_id, now(), v_invitation.created_by);

  perform public.grant_invited_role(p_user_id, v_role_id, v_invitation.created_by);
  return true;
end;
$function$;

-- 10. Quién puede qué ------------------------------------------------------------------

-- Desde el navegador solo nace la invitación de una persona, y nada se modifica: lo demás
-- pasa por las funciones de arriba.
drop policy invitations_update_inviters on public.invitations;
drop policy invitations_insert_inviters on public.invitations;
create policy invitations_insert_one_person on public.invitations
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and public.can_manage_invitation((select auth.uid()), role_id, player_id)
    and max_uses = 1
    and not requires_approval
    and revoked_at is null
    and revoked_by is null
    -- Un día, con holgura: la fecha la pone el reloj de cada aparato.
    and expires_at <= now() + interval '48 hours'
  );

drop policy invitation_uses_select_inviters on public.invitation_uses;
create policy invitation_uses_select_admitters on public.invitation_uses
  for select to authenticated
  using (status <> 'reserved' and public.can_admit((select auth.uid()), role_id));

revoke all on public.invitations, public.invitation_uses from anon;
revoke update, truncate, references, trigger on public.invitations from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.invitation_uses from authenticated;

-- Subir la foto es de quien está dentro, no de quien espera.
drop policy avatars_insert_own on storage.objects;
create policy avatars_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and storage.objects.name like (select auth.uid())::text || '-%'
    and public.is_staff((select auth.uid()))
  );
drop policy "Anyone can update their own avatar" on storage.objects;
create policy avatars_update_own on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (select auth.uid()) = owner and public.is_staff((select auth.uid())))
  with check (bucket_id = 'avatars' and (select auth.uid()) = owner and public.is_staff((select auth.uid())));

-- Los permisos por defecto dejan toda función nueva abierta a cualquiera: se cierran todas
-- y se abre solo lo que llama el navegador.
revoke all on function
  public.forget_deleted_account(),
  public.can_admit(uuid, uuid),
  public.is_group_role(uuid),
  public.invitation_seats_taken(uuid),
  public.invitation_state(public.invitations),
  public.invitation_info(text),
  public.create_invitation(uuid, integer),
  public.revoke_invitation(uuid),
  public.grant_invited_role(uuid, uuid, uuid),
  public.reserve_invitation_seat(text, text, text),
  public.release_invitation_seat(uuid),
  public.access_notices_live(),
  public.sync_access_notices(boolean),
  public.resolve_access_request(uuid, boolean, text),
  public.remove_department_access(uuid, text),
  public.sync_invitation_use(),
  public.request_settled()
from public, anon, authenticated;

grant execute on function public.invitation_info(text) to anon, authenticated;
grant execute on function
  public.can_admit(uuid, uuid),
  public.invitation_state(public.invitations),
  public.create_invitation(uuid, integer),
  public.revoke_invitation(uuid),
  public.resolve_access_request(uuid, boolean, text),
  public.remove_department_access(uuid, text)
to authenticated;
grant execute on function
  public.reserve_invitation_seat(text, text, text),
  public.release_invitation_seat(uuid)
to service_role;
