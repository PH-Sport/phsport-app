-- 063 · Los avisos del feed de revisión, que suenen lo justo
--
-- Decisión de Mario del 2026-12-01. Con la 056, cada subida hacía sonar el móvil de
-- todos los que aprueban: de 50 a 70 avisos por semana y persona. Desde aquí:
--
--   · Al que revisa le suena cuando pasa de no tener nada a tener algo. Lo demás se
--     acumula en la campana y en el número de la pestaña, sin sonar.
--   · A las 12:00 y a las 18:00, un recordatorio de lo que lleve más de dos horas
--     esperando, si no ha abierto el feed desde que llegó.
--   · Al diseñador le suena «Te piden cambios». «Aprobado», solo en la campana.
--   · De 22:00 a 8:00 (hora de Madrid) no suena nada: lo que llegue suena a las 8:00, en
--     un solo aviso por persona.
--
-- Lo que decide si suena va en `meta.push` de cada aviso: sin la marca, suena; `off`, no
-- suena; `held`, espera a las 8:00. No hace falta columna nueva, y los avisos que no son
-- del feed no la llevan: siguen como estaban.
--
-- Quién los recibe lo sigue diciendo `review_notices_live()` (057): hoy, solo la cuenta de
-- desarrollador. Esta migración no enciende nada para el equipo.
--
-- Va después de la 061: cambia el envío al móvil que aquella dejó.
--
-- Para revertir, en una sola transacción, en este orden y antes que la 061: quitar las dos
-- tareas de `cron`; volver a `notify_user_push` (061), `notify_on_review_result` y
-- `notify_on_design_version` con su disparador (057 y 056); y borrar lo que aquí se crea.
-- Con `send_push` borrada antes de tiempo fallaría cada aviso, y con él asignar diseños.

-- Sin la 061 esto entraría sin quejarse y ningún móvil volvería a sonar. Mejor que falle.
select 1 from public.push_receipts limit 0;

-- ─── 1. Hasta dónde ha visto cada uno el feed ─────────────────────────────────

create table public.review_feed_visits (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  seen_at timestamptz not null
);
comment on table public.review_feed_visits is
  'Hasta dónde ha visto cada persona el feed de revisión: de lo que ya ha visto no se le recuerda.';

alter table public.review_feed_visits enable row level security;
revoke all on public.review_feed_visits from anon;

create policy review_feed_visits_select_own on public.review_feed_visits
  for select to authenticated using ((select auth.uid()) = user_id);
create policy review_feed_visits_insert_own on public.review_feed_visits
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy review_feed_visits_update_own on public.review_feed_visits
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- `p_until` es la hora de subida de lo último que el feed ha enseñado. Con la de ahora se
-- daría por visto lo que llegara mientras se carga. Nunca va hacia atrás ni al futuro.
create function public.mark_review_feed_seen(p_until timestamptz)
returns void language sql set search_path to ''
as $$
  insert into public.review_feed_visits as v (user_id, seen_at)
  values ((select auth.uid()), least(p_until, now()))
  on conflict (user_id) do update set seen_at = greatest(v.seen_at, excluded.seen_at);
$$;
revoke execute on function public.mark_review_feed_seen(timestamptz) from public, anon;

-- ─── 2. Qué tiene cada uno por revisar ────────────────────────────────────────

-- La misma regla que `isInFeedOf` (lib/utils/review.ts): si cambia una, cambia la otra.
create function public.review_queue(p_user uuid)
returns table (design_id uuid, title text, waiting_since timestamptz)
language sql stable security definer set search_path to ''
as $$
  select d.id, coalesce(nullif(btrim(d.title), ''), 'Sin título'), v.created_at
  from public.designs d
  join lateral (
    select dv.id, dv.uploaded_by, dv.created_at
    from public.design_versions dv
    where dv.design_id = d.id
    order by dv.version desc
    limit 1
  ) v on true
  where d.review_status = 'pending'
    and d.designer_id is distinct from p_user
    and v.uploaded_by is distinct from p_user
    and not exists (
      select 1 from public.design_reviews r
      where r.version_id = v.id and r.reviewer_id = p_user
    );
$$;
revoke execute on function public.review_queue(uuid) from public, anon, authenticated;

-- El número de la pestaña: el de quien llama y de nadie más.
create function public.my_review_count()
returns integer language sql stable security definer set search_path to ''
as $$
  select case
    when public.in_department(auth.uid(), 'creativo')
      then (select count(*)::integer from public.review_queue(auth.uid()))
    else 0
  end;
$$;
revoke execute on function public.my_review_count() from public, anon;

-- A quién se avisa: a quien puede aprobar o, mientras se prueba, solo a la cuenta de
-- desarrollador (057). Recorre roles reales, como las demás que recorren personas.
create function public.review_approvers()
returns setof uuid language sql stable security definer set search_path to ''
as $$
  select p.id
  from public.profiles p
  where p.kind = 'AGENCIA'
    and case
      when public.review_notices_live() then exists (
        select 1
        from public.profile_roles pr
        join public.role_permissions rp on rp.role_id = pr.role_id
        where pr.profile_id = p.id and rp.permission = 'aprobar_disenos'
      )
      else coalesce(p.is_dev, false)
    end;
$$;
revoke execute on function public.review_approvers() from public, anon, authenticated;

-- Todo lo que una persona tiene delante, en un solo aviso. Sin fila si no hay nada que
-- llevara ya esperando en `p_before` y que no haya visto.
create function public.review_digest(p_user uuid, p_before timestamptz)
returns table (title text, message text, link text)
language sql stable security definer set search_path to ''
as $$
  select
    case when count(*) = 1
      then 'Tienes un diseño por revisar'
      else 'Tienes ' || count(*) || ' diseños por revisar'
    end,
    case when count(*) = 1 then '«' || min(q.title) || '»' end,
    -- `main` no tiene /revision hasta el merge, y el equipo no recibe nada antes.
    case when count(*) = 1 then '/disenos?open=' || min(q.design_id::text) else '/revision' end
  from public.review_queue(p_user) q
  having bool_or(
    q.waiting_since <= p_before
    and q.waiting_since > coalesce(
      (select s.seen_at from public.review_feed_visits s where s.user_id = p_user),
      '-infinity'::timestamptz
    )
  );
$$;
revoke execute on function public.review_digest(uuid, timestamptz) from public, anon, authenticated;

-- ─── 3. El envío al móvil ─────────────────────────────────────────────────────

-- De 8:00 a 22:00, todos los días: hay entregas de partido en sábado y domingo.
create function public.in_notice_hours(p_at timestamptz)
returns boolean language sql stable set search_path to ''
as $$ select extract(hour from p_at at time zone 'Europe/Madrid') between 8 and 21 $$;

-- El envío de la 061, sacado del disparador para poder llamarlo también a las 8:00.
create function public.send_push(p_notification public.notifications)
returns void language plpgsql security definer set search_path to ''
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
    return;
  end if;

  insert into public.push_receipts (notification_id) values (p_notification.id) returning code into v_code;

  perform net.http_post(
    url := project_url || '/functions/v1/send-push-notification',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || auth_key
    ),
    body := to_jsonb(p_notification) || jsonb_build_object('receipt_code', v_code),
    timeout_milliseconds := 10000
  );
exception
  when others then
    -- Un fallo del móvil nunca rompe el aviso ni el correo.
    raise warning 'send_push %: %', p_notification.id, sqlerrm;
end;
$function$;
revoke execute on function public.send_push(public.notifications) from public, anon, authenticated;

create or replace function public.notify_user_push()
returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
  if NEW.meta ->> 'push' is null then
    perform public.send_push(NEW);
  end if;
  return NEW;
end;
$function$;

-- ─── 4. Al subir una versión ──────────────────────────────────────────────────

-- El disparador pasa de `design_versions` a `designs`: la app apunta primero la versión y
-- después pone el diseño a esperar. En medio, dos subidas a la vez no se verían la una a
-- la otra y sonarían las dos.
drop trigger trg_notify_on_design_version on public.design_versions;
drop function public.notify_on_design_version();

-- Con la espera limitada: si el turno se atasca, salta antes de que la base corte la subida.
create function public.notify_on_review_request()
returns trigger language plpgsql security definer set search_path to '' set lock_timeout to '2s'
as $function$
declare
  v_title text := coalesce(nullif(btrim(NEW.title), ''), 'Sin título');
  v_version integer;
  v_previous uuid;
  v_previous_author uuid;
begin
  -- De una en una: la segunda espera a que la primera termine y ya la cuenta.
  perform pg_advisory_xact_lock(hashtext('review_notices'));

  select max(v.version) into v_version from public.design_versions v where v.design_id = NEW.id;

  -- La versión a la que sustituye, si seguía esperando: quien la tenía sin mirar ya tenía
  -- algo, y no le suena otra vez.
  if OLD.review_status = 'pending' then
    select v.id, v.uploaded_by into v_previous, v_previous_author
    from public.design_versions v
    where v.design_id = NEW.id and v.version < v_version
    order by v.version desc
    limit 1;
  end if;

  insert into public.notifications (user_id, type, title, message, link, reference_id, meta)
  select
    a.id,
    'review_request',
    case when v_version > 1 then 'Nueva versión para revisar' else 'Diseño para revisar' end,
    '«' || v_title || '» espera tu revisión',
    -- A la ficha y no a /revision: hasta el merge, `main` no tiene esa página.
    '/disenos?open=' || NEW.id,
    NEW.id,
    jsonb_build_object('design_title', v_title, 'version', v_version)
      || case
        when a.had_something then '{"push": "off"}'::jsonb
        when not public.in_notice_hours(clock_timestamp()) then '{"push": "held"}'::jsonb
        else '{}'::jsonb
      end
  from (
    select
      r.id,
      exists (select 1 from public.review_queue(r.id) q where q.design_id <> NEW.id)
      or (
        v_previous is not null
        and OLD.designer_id is distinct from r.id
        and v_previous_author is distinct from r.id
        and not exists (
          select 1 from public.design_reviews dr
          where dr.version_id = v_previous and dr.reviewer_id = r.id
        )
      ) as had_something
    from public.review_approvers() as r(id)
    -- Solo si le sale en el feed: lo suyo no lo revisa.
    where exists (select 1 from public.review_queue(r.id) q where q.design_id = NEW.id)
  ) a;

  return NEW;
exception
  when others then
    -- Quedarse sin aviso es malo; no poder subir el diseño, peor.
    raise warning 'notify_on_review_request %: %', NEW.id, sqlerrm;
    return NEW;
end;
$function$;

create trigger trg_notify_on_review_request
  after update of review_status on public.designs
  for each row when (NEW.review_status = 'pending')
  execute function public.notify_on_review_request();

-- ─── 5. Al aprobarse o pedirse cambios ────────────────────────────────────────

-- Igual que en la 057, menos que «Aprobado» no suena y «Te piden cambios» espera a las 8:00
-- si llega de noche.
create or replace function public.notify_on_review_result()
returns trigger
language plpgsql
security definer
set search_path to ''
set lock_timeout to '2s'
as $function$
declare
  v_title text := coalesce(NEW.title, 'Sin título');
  v_name text;
  v_reasons text[];
  v_note text;
  v_why text;
begin
  -- El `coalesce` no sobra: con un nulo, `not in` da nulo, el `if` no salta y se
  -- avisaría de unos cambios que nadie ha pedido.
  if NEW.review_status is not distinct from OLD.review_status
     or coalesce(NEW.review_status, '') not in ('approved', 'changes')
     or NEW.designer_id is null
     or NEW.designer_id = auth.uid() then
    return NEW;
  end if;

  if not public.review_notices_live()
     and not exists (select 1 from public.profiles p where p.id = NEW.designer_id and p.is_dev) then
    return NEW;
  end if;

  select coalesce(p.display_name, p.given_name), r.reasons, r.note
    into v_name, v_reasons, v_note
  from public.design_reviews r
  join public.profiles p on p.id = r.reviewer_id
  where r.design_id = NEW.id
  order by r.updated_at desc
  limit 1;

  if NEW.review_status = 'approved' then
    insert into public.notifications (user_id, type, title, message, link, reference_id, meta)
    values (
      NEW.designer_id,
      'review_result',
      'Diseño aprobado',
      '«' || v_title || '» está aprobado' || coalesce(' por ' || v_name, ''),
      '/disenos?open=' || NEW.id,
      NEW.id,
      jsonb_build_object('design_title', v_title, 'result', 'approved', 'push', 'off')
    );
  else
    v_why := nullif(concat_ws(' · ',
      nullif(array_to_string(array(
        select case m when 'dato' then 'dato erróneo' when 'cara' then 'caras' else m end
        from unnest(coalesce(v_reasons, '{}')) as m
      ), ', '), ''),
      v_note
    ), '');
    -- El mismo turno que las subidas: lo que llegue justo a las 8:00 no se queda entre
    -- «guardado» y «ya repartido». Si el turno se atasca, se avisa sin él.
    begin
      perform pg_advisory_xact_lock(hashtext('review_notices'));
    exception
      when lock_not_available then null;
    end;
    insert into public.notifications (user_id, type, title, message, link, reference_id, meta)
    values (
      NEW.designer_id,
      'review_result',
      'Te piden cambios',
      coalesce(v_name, 'Alguien') || ' pide cambios en «' || v_title || '»' || coalesce(': ' || v_why, ''),
      '/disenos?open=' || NEW.id,
      NEW.id,
      jsonb_build_object('design_title', v_title, 'result', 'changes')
        || case when public.in_notice_hours(clock_timestamp()) then '{}'::jsonb else '{"push": "held"}'::jsonb end
    );
  end if;

  return NEW;
end;
$function$;

-- ─── 6. A las 8:00, lo de la noche ────────────────────────────────────────────

create function public.release_held_review_notices()
returns void language plpgsql security definer set search_path to ''
as $function$
declare
  v_notice public.notifications;
  v_digest record;
  v_changes record;
begin
  perform pg_advisory_xact_lock(hashtext('review_notices'));

  -- Por revisar: uno por persona, con lo que tenga ahora. Si ya lo ha visto o lo ha
  -- cerrado otro, no suena.
  for v_notice in
    select distinct on (n.user_id) n.*
    from public.notifications n
    where n.type = 'review_request'
      and n.meta ->> 'push' = 'held'
      and not coalesce(n.read, false)
      and n.user_id in (select public.review_approvers())
    order by n.user_id, n.created_at desc
  loop
    select * into v_digest from public.review_digest(v_notice.user_id, now());
    if found then
      v_notice.title := v_digest.title;
      v_notice.message := v_digest.message;
      v_notice.link := v_digest.link;
      perform public.send_push(v_notice);
    end if;
  end loop;

  -- Cambios pedidos: uno por persona, con lo que siga pendiente de cambiar.
  for v_changes in
    select distinct on (n.user_id)
      n as notice,
      (
        select count(distinct o.reference_id)
        from public.notifications o
        join public.designs od on od.id = o.reference_id
        where o.user_id = n.user_id and o.type = 'review_result' and o.meta ->> 'push' = 'held'
          and not coalesce(o.read, false)
          and od.review_status = 'changes' and od.designer_id = o.user_id
      ) as designs
    from public.notifications n
    join public.designs d on d.id = n.reference_id
    where n.type = 'review_result'
      and n.meta ->> 'push' = 'held'
      and not coalesce(n.read, false)
      and d.review_status = 'changes'
      and d.designer_id = n.user_id
      -- Si se apagaron los avisos de noche, lo guardado no suena.
      and (
        public.review_notices_live()
        or exists (select 1 from public.profiles p where p.id = n.user_id and p.is_dev)
      )
    order by n.user_id, n.created_at desc
  loop
    v_notice := v_changes.notice;
    if v_changes.designs > 1 then
      v_notice.title := 'Te piden cambios en ' || v_changes.designs || ' diseños';
      v_notice.message := null;
      v_notice.link := '/mi-semana';
    end if;
    perform public.send_push(v_notice);
  end loop;

  update public.notifications
  set meta = meta - 'push'
  where type in ('review_request', 'review_result') and meta ->> 'push' = 'held';
end;
$function$;
revoke execute on function public.release_held_review_notices() from public, anon, authenticated;

-- ─── 7. A las 12:00 y a las 18:00, lo que sigue esperando ─────────────────────

create function public.remind_pending_reviews()
returns void language plpgsql security definer set search_path to ''
as $function$
declare
  v_user uuid;
  v_digest record;
begin
  for v_user in select public.review_approvers() loop
    select * into v_digest from public.review_digest(v_user, now() - interval '2 hours');
    continue when not found;

    -- El recordatorio anterior sin leer sobra: este ya lo cuenta todo.
    delete from public.notifications
    where user_id = v_user
      and type = 'review_request'
      and meta ->> 'reminder' = 'true'
      and not coalesce(read, false);

    insert into public.notifications (user_id, type, title, message, link, meta)
    values (
      v_user, 'review_request', v_digest.title, v_digest.message, v_digest.link,
      '{"reminder": true}'::jsonb
    );
  end loop;
end;
$function$;
revoke execute on function public.remind_pending_reviews() from public, anon, authenticated;

-- ─── 8. El reloj ──────────────────────────────────────────────────────────────

-- El programador va en hora universal: se llama a las dos horas posibles y solo trabaja
-- cuando en Madrid es la que toca, igual que en la 060.
select cron.schedule(
  'review-notices-morning',
  '0 6,7 * * *',
  $cmd$select public.release_held_review_notices() where extract(hour from now() at time zone 'Europe/Madrid') = 8$cmd$
);
select cron.schedule(
  'review-notices-reminder',
  '0 10,11,16,17 * * *',
  $cmd$select public.remind_pending_reviews() where extract(hour from now() at time zone 'Europe/Madrid') in (12, 18)$cmd$
);
