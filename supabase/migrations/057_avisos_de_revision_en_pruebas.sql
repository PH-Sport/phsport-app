-- 057 · Avisos del feed de revisión, apagados para el equipo mientras se prueba
--
-- Al probar la 056 (2026-11-30), cada imagen de prueba mandó un aviso al móvil de
-- Eva, Diego y José: seis avisos por una prueba. Mario: «eso no puede volver a
-- ocurrir». La base es la de producción, así que cualquier prueba avisa a personas
-- de verdad.
--
-- Mientras el feed esté en pruebas, los avisos de revisión solo llegan a la cuenta
-- de desarrollador (`is_dev`), que es la de Mario. Al resto del equipo, nada. Lo
-- decide una función que hoy dice que no; el día que el equipo empiece a usar el
-- feed, se encienden con una migración de una línea:
--
--   create or replace function public.review_notices_live()
--     returns boolean language sql stable as $$ select true $$;
--
-- Para revertir esta migración: lo mismo (encenderlos). Las dos funciones de aviso
-- vuelven a ser las de la 056 con solo eso.

create or replace function public.review_notices_live()
returns boolean
language sql
stable
as $$ select false $$;

comment on function public.review_notices_live() is
  'Si los avisos del feed de revisión llegan al equipo (true) o solo a la cuenta de desarrollador (false, mientras se prueba). Migración 057.';

-- Al subir una versión. Encendidos: a quien puede aprobar, como en la 056. Apagados:
-- solo a la cuenta de desarrollador. En los dos casos, nunca a quien la sube.
create or replace function public.notify_on_design_version()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_title text;
begin
  select coalesce(d.title, 'Sin título') into v_title
  from public.designs d
  where d.id = NEW.design_id;

  insert into public.notifications (user_id, type, title, message, link, reference_id, meta)
  select distinct
    r.id,
    'review_request',
    case when NEW.version > 1 then 'Nueva versión para revisar' else 'Diseño para revisar' end,
    '«' || v_title || '» espera tu revisión',
    -- A la ficha y no a /revision: hasta el merge, `main` no tiene esa página.
    '/disenos?open=' || NEW.design_id,
    NEW.design_id,
    jsonb_build_object('design_title', v_title, 'version', NEW.version)
  from (
    select pr.profile_id as id
    from public.profile_roles pr
    join public.role_permissions rp on rp.role_id = pr.role_id
    where rp.permission = 'aprobar_disenos' and public.review_notices_live()
    union
    select p.id
    from public.profiles p
    where p.is_dev and not public.review_notices_live()
  ) r
  join public.profiles p on p.id = r.id
  where p.kind = 'AGENCIA'
    and r.id is distinct from NEW.uploaded_by;

  return NEW;
end;
$function$;

-- Al aprobarse o pedirse cambios. Apagados, solo si el diseñador es la cuenta de
-- desarrollador; el resto, igual que en la 056.
create or replace function public.notify_on_review_result()
returns trigger
language plpgsql
security definer
set search_path to ''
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
      jsonb_build_object('design_title', v_title, 'result', 'approved')
    );
  else
    v_why := nullif(concat_ws(' · ',
      nullif(array_to_string(array(
        select case m when 'dato' then 'dato erróneo' when 'cara' then 'caras' else m end
        from unnest(coalesce(v_reasons, '{}')) as m
      ), ', '), ''),
      v_note
    ), '');
    insert into public.notifications (user_id, type, title, message, link, reference_id, meta)
    values (
      NEW.designer_id,
      'review_result',
      'Te piden cambios',
      coalesce(v_name, 'Alguien') || ' pide cambios en «' || v_title || '»' || coalesce(': ' || v_why, ''),
      '/disenos?open=' || NEW.id,
      NEW.id,
      jsonb_build_object('design_title', v_title, 'result', 'changes')
    );
  end if;

  return NEW;
end;
$function$;
