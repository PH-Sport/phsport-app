-- 061 · El móvil confirma los avisos y, si no, sale el correo
--
-- Decisión de Mario del 2026-12-15: con los avisos activados en el móvil, el correo se
-- apaga; si ese móvil deja de recibir (cambio de teléfono, app desinstalada, permiso
-- quitado), el correo vuelve solo.
--
-- Por qué una confirmación y no la respuesta de Apple: tras desinstalar o quitar el
-- permiso puede seguir contestando «entregado», sin plazo conocido (WebKit 249766).
--
-- El respaldo exige la marca `email_backup` de las preferencias, que solo pone la versión
-- nueva al activar un móvil. Sin ella, quien apagara el correo desde `main`, que no la
-- conoce, empezaría a recibir correos que no quiere.
--
-- Cómo queda cada aviso, para quien tiene la marca y el aviso encendido en el móvil:
--   · correo encendido a mano        → sale ya, como hasta ahora;
--   · correo apagado, móvil vivo     → el correo espera 15 minutos en la cola de siempre
--                                      y la confirmación del móvil lo anula;
--   · correo apagado, sin móvil vivo → sale ya.
-- «Vivo»: ha abierto la app en los últimos 30 días (LIVE_DEVICE_DAYS en
-- lib/utils/push-rules.ts; si cambia, cambia en los dos sitios). Así no cuenta el
-- teléfono viejo en un cajón, que seguiría confirmando.
--
-- Los de revisión siguen sin correo. Solo añade: `main` no lee nada de esto, y hasta que
-- alguien active un móvil con la versión nueva no cambia lo que recibe nadie.
--
-- Orden: primero esta migración y después las dos funciones, que leen la columna `backup`.
--
-- Para revertir: `notify_user_email` (056), `notify_user_push` (040) y
-- `dispatch_notification_email` (018) como estaban, y quitar la tabla, la función y las
-- dos columnas.

create table public.push_receipts (
  notification_id uuid primary key references public.notifications(id) on delete cascade,
  code uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);
comment on table public.push_receipts is
  'Código con el que el móvil confirma cada aviso. Nadie la lee desde la app: solo las funciones de la base.';
alter table public.push_receipts enable row level security;
revoke all on public.push_receipts from anon, authenticated;

alter table public.push_subscriptions add column last_receipt_at timestamptz;
comment on column public.push_subscriptions.last_receipt_at is 'Último aviso que este aparato confirmó.';

alter table public.notification_email_deliveries add column backup boolean not null default false;
comment on column public.notification_email_deliveries.backup is
  'Correo de respaldo: sale aunque el correo esté apagado, porque el móvil no ha confirmado.';

create or replace function public.has_live_push_device(p_user uuid)
returns boolean language sql stable security definer set search_path to ''
as $$
  select exists (
    select 1 from public.push_subscriptions s
    where s.user_id = p_user and s.last_seen_at > now() - interval '30 days'
  );
$$;
revoke execute on function public.has_live_push_device(uuid) from public, anon, authenticated;

-- Al nacer un aviso: correo ahora, de respaldo o ninguno.
create or replace function public.notify_user_email()
returns trigger language plpgsql security definer set search_path to ''
as $function$
declare
  v_prefs jsonb;
  v_backup boolean;
  v_wait boolean;
  v_delivery_id uuid;
begin
  if NEW.type in ('review_request', 'review_result') then
    return NEW;
  end if;

  select p.notification_preferences into v_prefs from public.profiles p where p.id = NEW.user_id;

  -- Lo que falta cuenta como encendido en el móvil y apagado en el correo, igual que en la
  -- app: un aviso nuevo no llega por los dos sitios a quien ya tiene el móvil. Se compara
  -- el texto: convertirlo fallaría con un valor raro, y un fallo aquí impediría
  -- asignar el diseño.
  v_backup := coalesce(v_prefs ->> 'email_backup', 'false') = 'true'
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

-- Al mandarlo al móvil, va con su código.
create or replace function public.notify_user_push()
returns trigger language plpgsql security definer set search_path to ''
as $function$
declare
  project_url text;
  auth_key text;
  v_code uuid;
begin
  select decrypted_secret into project_url
    from vault.decrypted_secrets where name = 'notify_email_project_url' limit 1;
  select decrypted_secret into auth_key
    from vault.decrypted_secrets where name = 'notify_email_service_role_key' limit 1;
  if auth_key is null then
    select decrypted_secret into auth_key
      from vault.decrypted_secrets where name = 'notify_email_anon_key' limit 1;
  end if;
  if project_url is null or auth_key is null then
    return NEW;
  end if;

  insert into public.push_receipts (notification_id) values (NEW.id) returning code into v_code;

  perform net.http_post(
    url := project_url || '/functions/v1/send-push-notification',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || auth_key
    ),
    body := row_to_json(NEW)::jsonb || jsonb_build_object('receipt_code', v_code),
    timeout_milliseconds := 10000
  );
  return NEW;
exception
  when others then
    return NEW; -- un fallo del móvil nunca rompe el aviso ni el correo
end;
$function$;

-- La confirmación. Sin sesión: autoriza el código, que solo conoce el móvil.
create or replace function public.confirm_push_receipt(p_notification uuid, p_device uuid, p_code uuid)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare
  v_user uuid;
  v_live boolean;
begin
  update public.push_receipts r
  set confirmed_at = coalesce(r.confirmed_at, now())
  from public.notifications n
  where r.notification_id = p_notification and r.code = p_code and n.id = r.notification_id
  returning n.user_id into v_user;
  if v_user is null then
    return false;
  end if;

  update public.push_subscriptions s
  set last_receipt_at = now()
  where s.id = p_device and s.user_id = v_user
  returning s.last_seen_at > now() - interval '30 days' into v_live;

  if coalesce(v_live, false) then
    update public.notification_email_deliveries d
    set status = 'skipped', next_retry_at = null, last_error = 'Received on phone', updated_at = now()
    where d.notification_id = p_notification and d.backup and d.status = 'queued';
  end if;
  return true;
end;
$function$;
revoke execute on function public.confirm_push_receipt(uuid, uuid, uuid) from public;
grant execute on function public.confirm_push_receipt(uuid, uuid, uuid) to anon, authenticated;

-- El envío del correo: igual que en la 018, menos que no manda lo que el móvil ya ha
-- confirmado ni lo que ya está leído.
create or replace function public.dispatch_notification_email(
  p_delivery_id uuid,
  p_timeout_milliseconds integer default 20000
)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_delivery public.notification_email_deliveries%rowtype;
  v_notification public.notifications%rowtype;
  project_url text;
  auth_key text;
  v_attempt integer := 0;
begin
  select *
    into v_delivery
    from public.notification_email_deliveries
    where id = p_delivery_id
    for update;

  if not found then
    return false;
  end if;

  -- `skipped`: el móvil ha confirmado justo cuando iba a salir.
  if v_delivery.status in ('sent', 'skipped') then
    return true;
  end if;

  if v_delivery.attempt_count >= 3 then
    update public.notification_email_deliveries
      set status = 'failed',
          last_error = coalesce(last_error, 'Max attempts reached'),
          next_retry_at = null,
          updated_at = now()
      where id = p_delivery_id;
    return false;
  end if;

  select *
    into v_notification
    from public.notifications
    where id = v_delivery.notification_id;

  if not found then
    update public.notification_email_deliveries
      set status = 'failed',
          last_error = 'Notification not found',
          next_retry_at = null,
          updated_at = now()
      where id = p_delivery_id;
    return false;
  end if;

  -- De respaldo y ya leído en la campana: lo ha visto, el correo sobra.
  if v_delivery.backup and v_notification.read then
    update public.notification_email_deliveries
      set status = 'skipped',
          last_error = 'Read in app',
          next_retry_at = null,
          updated_at = now()
      where id = p_delivery_id;
    return true;
  end if;

  v_attempt := v_delivery.attempt_count + 1;

  update public.notification_email_deliveries
    set status = 'sending',
        attempt_count = v_attempt,
        last_attempt_at = now(),
        next_retry_at = now() + public.notification_email_retry_delay(v_attempt),
        last_error = null,
        updated_at = now()
    where id = p_delivery_id;

  select decrypted_secret
    into project_url
    from vault.decrypted_secrets
    where name = 'notify_email_project_url'
    limit 1;

  select decrypted_secret
    into auth_key
    from vault.decrypted_secrets
    where name = 'notify_email_service_role_key'
    limit 1;

  if auth_key is null then
    select decrypted_secret
      into auth_key
      from vault.decrypted_secrets
      where name = 'notify_email_anon_key'
      limit 1;
  end if;

  if project_url is null or auth_key is null then
    update public.notification_email_deliveries
      set status = 'failed',
          last_error = 'Missing notify_email_project_url or auth key secret',
          next_retry_at = null,
          updated_at = now()
      where id = p_delivery_id;
    return false;
  end if;

  perform net.http_post(
    url := project_url || '/functions/v1/send-notification-email',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || auth_key
    ),
    body := row_to_json(v_notification)::jsonb || jsonb_build_object(
      'delivery_id', p_delivery_id,
      'idempotency_key', v_delivery.idempotency_key
    ),
    timeout_milliseconds := p_timeout_milliseconds
  );

  return true;
exception
  when others then
    update public.notification_email_deliveries
      set status = 'failed',
          last_error = left(sqlerrm, 1000),
          next_retry_at = case
            when v_attempt > 0 and v_attempt < 3 then now() + public.notification_email_retry_delay(v_attempt)
            else null
          end,
          updated_at = now()
      where id = p_delivery_id;
    return false;
end;
$$;
