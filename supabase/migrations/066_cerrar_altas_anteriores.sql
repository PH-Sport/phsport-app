-- Las altas solo nacen de `register-with-invitation`, la función de servidor que estrenó la
-- 065. Se aplica cuando producción ya la usa: esto es el «quitar» de aquella.

-- Crear una cuenta desde el panel de Supabase tampoco funciona ya: hace falta una invitación.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_reservation text := new.raw_user_meta_data->>'reservation';
  v_invitation public.invitations;
begin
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

  insert into public.profiles (id, given_name, family_name, alias, kind, role)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data->>'given_name'), ''), 'Usuario'),
    nullif(btrim(new.raw_user_meta_data->>'family_name'), ''),
    nullif(btrim(new.raw_user_meta_data->>'alias'), ''),
    'AGENCIA',
    'DESIGNER'
  );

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

drop function public.use_invitation(uuid, uuid, text, text);
drop function public.validate_invitation(uuid);
drop function public.get_invitation_by_token(text);

-- Crear y anular pasa por `create_invitation` y `revoke_invitation`.
drop policy invitations_insert_one_person on public.invitations;
drop policy invitations_delete_inviters on public.invitations;
revoke insert, delete on public.invitations from authenticated;
