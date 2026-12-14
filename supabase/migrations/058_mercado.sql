-- 058 · El Mercado de Agentes: necesidades de clubes y jugadores de fuera de PH
--
-- Spec: docs/superpowers/specs/2026-12-14-mercado-design.md. Es el Excel «Mercado
-- invierno» dentro de la app: qué busca cada club, jugadores de fuera que los
-- agentes tienen controlados, y a quién se ha ofrecido para cada necesidad.
--
-- Va APARTE de la cartera (portfolio_*, 051) a propósito: Mario quiere a los
-- jugadores de PH separados de los movimientos posibles. Lo único que cruza es
-- `market_offers`, que puede apuntar a un jugador de la cartera.
--
-- Quién: lo lee todo Agentes; crear, cambiar y borrar es de `editar_mercado`, que
-- tiene el rol de Agentes con `gestionar_agentes` (hasta hoy «Director», que pasa a
-- llamarse «Responsable»: decisión de Mario del 2026-12-14). El rol se localiza por
-- su permiso, nunca por su nombre.
--
-- Orden: se aplica ANTES que la 055 (aún sin aplicar). No se pisan: la 055 solo
-- toca roles de creativo.
--
-- Sin datos: la carga del Excel va aparte, desde fuera del repo (es público).
-- Sin avisos: nada de aquí escribe en `notifications`.
--
-- Deshacer: drop de las cuatro tablas (offers, needs, players, clubs) y de
-- `market_stamp_author`, `delete from role_permissions where permission =
-- 'editar_mercado'`, devolver el nombre «Director» al rol con `gestionar_agentes` y
-- el mensaje «Solo un director…» a `guard_portfolio_deactivation`.

-- ─── 1. Tablas ───────────────────────────────────────────────────────────

create table public.market_clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  -- El mismo club puede tener varias entradas: filial, juvenil, sub-20…
  team text check (team is null or btrim(team) <> ''),
  country text check (country is null or btrim(country) <> ''),
  category text check (category is null or btrim(category) <> ''),
  notes text check (notes is null or (btrim(notes) <> '' and char_length(notes) <= 2000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

create table public.market_needs (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.market_clubs(id) on delete cascade,
  -- Las once del campograma (051). Vacío = «cualquier posición», no «sin datos».
  positions text[] not null default '{}'
    check (positions <@ array['POR','DFCI','DFCD','LI','LD','MC','MCOI','MCOD','EI','ED','DEL']::text[]),
  notes text check (notes is null or (btrim(notes) <> '' and char_length(notes) <= 2000)),
  -- Texto y no cifras: el Excel mezcla «traspaso / sueldo», «free transfer» y
  -- erratas, y la etiqueta «Traspaso · Sueldo» es provisional (Mario).
  conditions text check (conditions is null or (btrim(conditions) <> '' and char_length(conditions) <= 1000)),
  status text not null default 'open' check (status in ('open', 'covered')),
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

create index market_needs_club_id_idx on public.market_needs (club_id);

create table public.market_players (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  positions text[] not null
    check (
      cardinality(positions) >= 1
      and positions <@ array['POR','DFCI','DFCD','LI','LD','MC','MCOI','MCOD','EI','ED','DEL']::text[]
    ),
  current_club text check (current_club is null or btrim(current_club) <> ''),
  birth_year smallint check (birth_year is null or birth_year between 1950 and 2030),
  foot text check (foot is null or foot in ('right', 'left', 'both')),
  height_cm smallint check (height_cm is null or height_cm between 140 and 220),
  agent text check (agent is null or btrim(agent) <> ''),
  -- Lo que cambia a menudo (contrato, disponibilidad) va aquí y no en un campo.
  notes text check (notes is null or (btrim(notes) <> '' and char_length(notes) <= 2000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

-- A quién se ha ofrecido para una necesidad: un jugador de PH O uno de fuera.
create table public.market_offers (
  id uuid primary key default gen_random_uuid(),
  need_id uuid not null references public.market_needs(id) on delete cascade,
  portfolio_player_id uuid references public.portfolio_players(id) on delete cascade,
  market_player_id uuid references public.market_players(id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  check (num_nonnulls(portfolio_player_id, market_player_id) = 1),
  unique (need_id, portfolio_player_id),
  unique (need_id, market_player_id)
);

create index market_offers_need_id_idx on public.market_offers (need_id);
create index market_offers_portfolio_player_id_idx on public.market_offers (portfolio_player_id);
create index market_offers_market_player_id_idx on public.market_offers (market_player_id);

-- ─── 2. Fechas y autor ───────────────────────────────────────────────────

create trigger trg_market_clubs_updated_at
  before update on public.market_clubs
  for each row execute function public.set_updated_at();
create trigger trg_market_needs_updated_at
  before update on public.market_needs
  for each row execute function public.set_updated_at();
create trigger trg_market_players_updated_at
  before update on public.market_players
  for each row execute function public.set_updated_at();

-- El autor y las fechas los pone la base, no el cliente: así nadie firma con el
-- nombre de otro ni antedata un alta (como la cartera en la 051). Sin sesión (la
-- carga del Excel) el autor queda nulo y las fechas se respetan.
create or replace function public.market_stamp_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'market_offers' then
    -- Solo se dan de alta y se borran (no hay UPDATE): basta con el alta.
    new.created_by := auth.uid();
    if auth.uid() is not null then
      new.created_at := now();
    end if;
    return new;
  end if;

  new.updated_by := auth.uid();
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.created_at := now();
      new.updated_at := now();
    else
      new.created_at := old.created_at;
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_market_clubs_author
  before insert or update on public.market_clubs
  for each row execute function public.market_stamp_author();
create trigger trg_market_needs_author
  before insert or update on public.market_needs
  for each row execute function public.market_stamp_author();
create trigger trg_market_players_author
  before insert or update on public.market_players
  for each row execute function public.market_stamp_author();
create trigger trg_market_offers_author
  before insert on public.market_offers
  for each row execute function public.market_stamp_author();

-- ─── 3. Acceso ───────────────────────────────────────────────────────────

alter table public.market_clubs enable row level security;
alter table public.market_needs enable row level security;
alter table public.market_players enable row level security;
alter table public.market_offers enable row level security;

revoke all on public.market_clubs, public.market_needs, public.market_players, public.market_offers
  from anon, authenticated;
grant select, insert, update, delete
  on public.market_clubs, public.market_needs, public.market_players
  to authenticated;
-- Un ofrecimiento se apunta o se quita, nunca se edita: sin UPDATE, nadie cambia
-- después quién lo apuntó ni cuándo.
grant select, insert, delete on public.market_offers to authenticated;

-- Leer: todo Agentes. Escribir: solo `editar_mercado`. Sin permiso, un UPDATE o un
-- DELETE no falla: se queda en cero filas (el cliente lo trata como error).
create policy market_clubs_select on public.market_clubs
  for select to authenticated using (public.in_department(auth.uid(), 'agentes'));
create policy market_clubs_insert on public.market_clubs
  for insert to authenticated with check (public.has_permission(auth.uid(), 'editar_mercado'));
create policy market_clubs_update on public.market_clubs
  for update to authenticated
  using (public.has_permission(auth.uid(), 'editar_mercado'))
  with check (public.has_permission(auth.uid(), 'editar_mercado'));
create policy market_clubs_delete on public.market_clubs
  for delete to authenticated using (public.has_permission(auth.uid(), 'editar_mercado'));

create policy market_needs_select on public.market_needs
  for select to authenticated using (public.in_department(auth.uid(), 'agentes'));
create policy market_needs_insert on public.market_needs
  for insert to authenticated with check (public.has_permission(auth.uid(), 'editar_mercado'));
create policy market_needs_update on public.market_needs
  for update to authenticated
  using (public.has_permission(auth.uid(), 'editar_mercado'))
  with check (public.has_permission(auth.uid(), 'editar_mercado'));
create policy market_needs_delete on public.market_needs
  for delete to authenticated using (public.has_permission(auth.uid(), 'editar_mercado'));

create policy market_players_select on public.market_players
  for select to authenticated using (public.in_department(auth.uid(), 'agentes'));
create policy market_players_insert on public.market_players
  for insert to authenticated with check (public.has_permission(auth.uid(), 'editar_mercado'));
create policy market_players_update on public.market_players
  for update to authenticated
  using (public.has_permission(auth.uid(), 'editar_mercado'))
  with check (public.has_permission(auth.uid(), 'editar_mercado'));
create policy market_players_delete on public.market_players
  for delete to authenticated using (public.has_permission(auth.uid(), 'editar_mercado'));

create policy market_offers_select on public.market_offers
  for select to authenticated using (public.in_department(auth.uid(), 'agentes'));
create policy market_offers_insert on public.market_offers
  for insert to authenticated with check (public.has_permission(auth.uid(), 'editar_mercado'));
create policy market_offers_delete on public.market_offers
  for delete to authenticated using (public.has_permission(auth.uid(), 'editar_mercado'));

-- ─── 4. El permiso y el nombre del rol ───────────────────────────────────
--
-- El rol se encuentra por lo que puede hacer (`gestionar_agentes`), no por cómo se
-- llama: un nombre se puede cambiar, y este mismo bloque lo cambia.

insert into public.role_permissions (role_id, permission)
select r.id, 'editar_mercado'
from public.roles r
where r.department = 'agentes'
  and exists (
    select 1 from public.role_permissions p
    where p.role_id = r.id and p.permission = 'gestionar_agentes'
  )
on conflict do nothing;

update public.roles r
set name = 'Responsable'
where r.department = 'agentes'
  and exists (
    select 1 from public.role_permissions p
    where p.role_id = r.id and p.permission = 'gestionar_agentes'
  );

-- ─── 5. El mensaje de la baja, con el nombre nuevo ───────────────────────
--
-- `guard_portfolio_deactivation` (051) es la de la base viva, copiada entera; solo
-- cambia «director» por «responsable» en el error, que la app enseña tal cual
-- (`portfolioErrorMessage` acepta los dos, para que el orden de subida no importe).

create or replace function public.guard_portfolio_deactivation()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
begin
  if tg_op = 'INSERT' then
    if new.deactivated_at is not null or new.deactivated_by is not null or new.deactivation_reason is not null then
      raise exception 'Un jugador entra en la cartera activo' using errcode = 'check_violation';
    end if;
    if auth.uid() is not null then
      new.created_at := now();
      new.updated_at := now();
    end if;
    return new;
  end if;

  if auth.uid() is not null then
    -- Lo que no decide quien edita: cuándo nació la fila, y cuándo y quién dio
    -- la baja. Así un responsable no reasigna la baja de otro sin rastro, y el
    -- formulario puede reenviar la fecha de baja con otra precisión (el
    -- navegador va en milisegundos, Postgres en microsegundos) sin que parezca
    -- que la toca: editar el nombre de un jugador de baja no pide permiso.
    new.created_at := old.created_at;
    new.deactivated_at := case when new.deactivated_at is not null then coalesce(old.deactivated_at, now()) end;
    new.deactivated_by := old.deactivated_by;
  end if;

  if (new.deactivated_at, new.deactivated_by, new.deactivation_reason)
       is not distinct from (old.deactivated_at, old.deactivated_by, old.deactivation_reason) then
    return new;
  end if;

  if auth.uid() is not null and not public.has_permission(auth.uid(), 'dar_de_baja_jugadores') then
    raise exception 'Solo un responsable puede dar de baja o recuperar a un jugador'
      using errcode = 'insufficient_privilege';
  end if;

  if new.deactivated_at is not null then
    -- Baja, o cambio de motivo de una baja: la fecha es la primera, el autor
    -- es quien lo hace.
    new.deactivated_at := coalesce(old.deactivated_at, now());
    new.deactivated_by := coalesce(auth.uid(), new.deactivated_by);
  else
    -- Recuperación: no queda rastro en la fila; el rastro está en el historial.
    new.deactivated_by := null;
    new.deactivation_reason := null;
  end if;
  return new;
end;
$function$;
