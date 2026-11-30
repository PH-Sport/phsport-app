-- 056 · Feed de revisión: versiones de cada diseño, opiniones y cubo privado
--
-- Primera versión del feed de revisión (Mario, 2026-11-30): las revisiones dejan de
-- hacerse por WhatsApp. El diseñador sube la imagen a la ficha del diseño; el equipo
-- la ve en /revision y desliza a la derecha (vale) o a la izquierda (pedir cambios,
-- con motivo opcional). Lo da por aprobado quien tenga `aprobar_disenos`; el visto
-- bueno de los demás queda apuntado, pero no lo cierra. Un «pedir cambios» de
-- cualquiera lo devuelve al diseñador.
--
-- Solo añade: `main` no lee nada de esto (las columnas nuevas de `designs` le llegan
-- en su `select *` y no las usa), así que se puede aplicar en cuanto se escribe.
--
-- Avisos, a propósito pocos y sin correo: al subir una versión, a quien puede
-- aprobar; al aprobarse o pedirse cambios, al diseñador. Campanita y móvil, nunca
-- correo (con cuatro gestores, un correo por subida inundaría el buzón).
--
-- Para revertirlo: `drop table public.design_reviews, public.design_versions`,
-- quitar las dos columnas de `designs`, los tres disparadores y sus funciones, la
-- política y el cubo `revision` (vaciándolo antes), devolver la restricción de tipos
-- de `notifications` y `notify_user_email` a como estaban (al final de esta
-- migración están las dos versiones), y borrar las filas `aprobar_disenos` de
-- `role_permissions`.

-- ─── 1. El permiso de aprobar ──────────────────────────────────────────────────
-- Lo tiene el gestor de creativo. El nombre del rol cambia con la 055 («Gestor
-- creativo» → «Gestor»), y esta puede aplicarse antes o después: valen los dos.
insert into public.role_permissions (role_id, permission)
select id, 'aprobar_disenos'
from public.roles
where department = 'creativo' and name in ('Gestor creativo', 'Gestor')
on conflict do nothing;

-- ─── 2. El estado de la revisión, en el propio diseño ─────────────────────────
-- Nulo: aún no se ha subido nada. `reviewed_by` ya existía sin uso: ahora es quien
-- lo aprobó.
alter table public.designs
  add column review_status text
    check (review_status in ('pending', 'changes', 'approved')),
  add column approved_at timestamptz;

comment on column public.designs.review_status is
  'Revisión de la última versión subida: pending (esperando), changes (se pidieron cambios), approved. Nulo si no hay ninguna.';

-- La RLS de `designs` deja a todo creativo escribir cualquier columna, así que el
-- permiso de aprobar no lo puede guardar ella: sin esto, un diseñador se aprobaría
-- lo suyo desde la consola del navegador, firmado con el nombre de un gestor. Es
-- el mismo patrón que la cartera (la RLS no distingue columnas). Sin sesión
-- (`auth.uid()` nulo: el panel de Supabase, una función del servidor) no se mira.
create or replace function public.guard_design_approval()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null or NEW.review_status is distinct from 'approved' then
    return NEW;
  end if;
  if OLD.review_status is not distinct from 'approved'
     and NEW.reviewed_by is not distinct from OLD.reviewed_by
     and NEW.approved_at is not distinct from OLD.approved_at then
    return NEW;
  end if;
  if not public.has_permission(auth.uid(), 'aprobar_disenos') then
    raise exception 'Solo un responsable puede dar un diseño por aprobado'
      using errcode = 'check_violation';
  end if;
  if NEW.designer_id = auth.uid() then
    raise exception 'No puedes aprobar tu propio diseño' using errcode = 'check_violation';
  end if;
  if NEW.reviewed_by is distinct from auth.uid() then
    raise exception 'La aprobación tiene que ir a nombre de quien aprueba'
      using errcode = 'check_violation';
  end if;
  return NEW;
end;
$function$;

create trigger trg_guard_design_approval
  before update on public.designs
  for each row execute function public.guard_design_approval();

-- ─── 3. Las versiones ─────────────────────────────────────────────────────────
-- Cada subida es una versión nueva; las anteriores se guardan para poder comparar.
-- El original va tal cual (es lo que se publica) y la vista previa, reducida, es la
-- que se ve en el feed para que cargue rápido.
create table public.design_versions (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.designs (id) on delete cascade,
  version integer not null check (version > 0),
  storage_path text not null,
  preview_path text not null,
  mime_type text not null,
  size_bytes bigint,
  width integer,
  height integer,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (design_id, version)
);

create index design_versions_design_idx on public.design_versions (design_id, version desc);

alter table public.design_versions enable row level security;

-- Igual que `designs`: todo creativo lo ve y lo escribe.
create policy design_versions_creativo_all on public.design_versions
  for all
  using (public.in_department(auth.uid(), 'creativo'))
  with check (public.in_department(auth.uid(), 'creativo'));

-- ─── 4. Las opiniones ─────────────────────────────────────────────────────────
-- Una por persona y versión; si cambia de idea, se sobrescribe. Los motivos son
-- opcionales (decisión de Mario): no hay lista de criterios, solo los tres que
-- tumban un diseño casi siempre.
create table public.design_reviews (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.designs (id) on delete cascade,
  version_id uuid not null references public.design_versions (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete cascade,
  verdict text not null check (verdict in ('approve', 'changes')),
  reasons text[] not null default '{}'
    check (reasons <@ array['dato', 'cara', 'colores']::text[]),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (version_id, reviewer_id)
);

create index design_reviews_design_idx on public.design_reviews (design_id);

alter table public.design_reviews enable row level security;

create policy design_reviews_select_creativo on public.design_reviews
  for select
  using (public.in_department(auth.uid(), 'creativo'));

-- Cada cual escribe solo su propia opinión.
create policy design_reviews_insert_own on public.design_reviews
  for insert
  with check (reviewer_id = auth.uid() and public.in_department(auth.uid(), 'creativo'));

create policy design_reviews_update_own on public.design_reviews
  for update
  using (reviewer_id = auth.uid())
  with check (reviewer_id = auth.uid() and public.in_department(auth.uid(), 'creativo'));

create policy design_reviews_delete_own on public.design_reviews
  for delete
  using (reviewer_id = auth.uid());

-- ─── 5. El cubo de las imágenes ───────────────────────────────────────────────
-- Privado: se ve con enlaces firmados. Rutas {design_id}/{version_id}.{ext} y
-- {design_id}/{version_id}-preview.jpg. El navegador sube directo al cubo, sin pasar
-- por el servidor, porque Vercel corta los cuerpos de más de 4,5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('revision', 'revision', false, 52428800, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy revision_creativo_all on storage.objects
  for all
  using (bucket_id = 'revision' and public.in_department(auth.uid(), 'creativo'))
  with check (bucket_id = 'revision' and public.in_department(auth.uid(), 'creativo'));

-- ─── 6. Los avisos ────────────────────────────────────────────────────────────
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('comment', 'assignment', 'deadline', 'system', 'review_request', 'review_result'));

-- Al subir una versión: a quien puede aprobar, salvo a quien la sube. Recorre roles
-- reales (no `has_permission`), como las demás funciones que recorren personas: la
-- cuenta de desarrollador sin rol no recibe avisos.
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
    pr.profile_id,
    'review_request',
    case when NEW.version > 1 then 'Nueva versión para revisar' else 'Diseño para revisar' end,
    '«' || v_title || '» espera tu revisión',
    -- A la ficha y no a /revision: hasta el merge, `main` no tiene esa página, y
    -- quien abra el aviso en la app de producción se encontraría un 404. La ficha
    -- existe en las dos ramas, y en `preview` lleva al feed con un botón.
    '/disenos?open=' || NEW.design_id,
    NEW.design_id,
    jsonb_build_object('design_title', v_title, 'version', NEW.version)
  from public.profile_roles pr
  join public.role_permissions rp on rp.role_id = pr.role_id
  join public.profiles p on p.id = pr.profile_id
  where rp.permission = 'aprobar_disenos'
    and p.kind = 'AGENCIA'
    and pr.profile_id is distinct from NEW.uploaded_by;

  return NEW;
end;
$function$;

create trigger trg_notify_on_design_version
  after insert on public.design_versions
  for each row execute function public.notify_on_design_version();

-- Al aprobarse o pedirse cambios: al diseñador, salvo que lo haya hecho él mismo.
-- El mensaje lleva quién y por qué, sacado de la opinión más reciente.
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

create trigger trg_notify_on_review_result
  after update of review_status on public.designs
  for each row execute function public.notify_on_review_result();

-- Los avisos de revisión no mandan correo: campanita y móvil bastan. Es la función
-- de siempre con una salida al principio.
create or replace function public.notify_user_email()
returns trigger
language plpgsql
security definer
set search_path to 'public, pg_temp'
as $function$
declare
  v_delivery_id uuid;
  v_idempotency_key text;
begin
  if NEW.type in ('review_request', 'review_result') then
    return NEW;
  end if;

  v_idempotency_key := 'notification:' || NEW.id::text || ':email';

  insert into public.notification_email_deliveries (
    notification_id,
    user_id,
    status,
    attempt_count,
    idempotency_key,
    next_retry_at
  )
  values (
    NEW.id,
    NEW.user_id,
    'queued',
    0,
    v_idempotency_key,
    now()
  )
  on conflict (idempotency_key)
  do update set
    user_id = excluded.user_id,
    updated_at = now()
  returning id into v_delivery_id;

  perform public.dispatch_notification_email(v_delivery_id, 20000);
  return NEW;
end;
$function$;

-- Para revertir la sección 6, lo que había antes:
--   check (type in ('comment', 'assignment', 'deadline', 'system'))
--   y `notify_user_email` sin el `if NEW.type in (…)` del principio.
