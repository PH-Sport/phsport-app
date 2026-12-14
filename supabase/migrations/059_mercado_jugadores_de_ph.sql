-- 059 · El Mercado: qué jugadores de PH están en el mercado
--
-- Decisión de Mario del 2026-12-14: en «Encajan» no deben salir todos los jugadores
-- de la cartera que juegan en la posición. Muchos no se van a mover a corto plazo, y
-- la lista entera no ayuda. Salen solo los que los responsables ponen en el mercado,
-- desde el propio Mercado, con una nota corta de por qué se mueven («acaba contrato
-- en junio», «busca cesión»).
--
-- Es una lista aparte y no una columna de `portfolio_players`, por la misma razón
-- que la 058: el Mercado va separado de la cartera y tiene su propio permiso. Una
-- columna en la cartera la podría cambiar todo Agentes (051).
--
-- Quién: igual que el resto del Mercado. Lo lee todo Agentes; poner, cambiar la nota
-- y quitar es de `editar_mercado`.
--
-- Datos: ninguno escrito aquí. El único alta es la de los jugadores que ya estaban
-- ofrecidos en `market_offers` (los venía ofreciendo el Excel, así que se mueven), y
-- sale de la propia base, sin nombres.
-- Sin avisos: nada de aquí escribe en `notifications`.
--
-- Deshacer: `drop table public.market_ph_players;` (los ofrecimientos no dependen de
-- ella).

create table public.market_ph_players (
  id uuid primary key default gen_random_uuid(),
  -- Uno por jugador. Si el jugador se borra de la cartera, se va del mercado.
  -- Si solo se da de baja, la fila queda y la app no lo enseña, porque la cartera
  -- de la app solo trae activos.
  portfolio_player_id uuid not null unique references public.portfolio_players(id) on delete cascade,
  notes text check (notes is null or (btrim(notes) <> '' and char_length(notes) <= 500)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

create trigger trg_market_ph_players_updated_at
  before update on public.market_ph_players
  for each row execute function public.set_updated_at();
-- La misma función que el resto del Mercado (058): pone el autor y, con sesión, las
-- fechas, para que el cliente no las pueda inventar.
create trigger trg_market_ph_players_author
  before insert or update on public.market_ph_players
  for each row execute function public.market_stamp_author();

alter table public.market_ph_players enable row level security;
revoke all on public.market_ph_players from anon, authenticated;
grant select, insert, update, delete on public.market_ph_players to authenticated;

-- Sin permiso, un UPDATE o un DELETE no falla. Se queda en cero filas, y el cliente
-- lo trata como error (058).
create policy market_ph_players_select on public.market_ph_players
  for select to authenticated using (public.in_department(auth.uid(), 'agentes'));
create policy market_ph_players_insert on public.market_ph_players
  for insert to authenticated with check (public.has_permission(auth.uid(), 'editar_mercado'));
create policy market_ph_players_update on public.market_ph_players
  for update to authenticated
  using (public.has_permission(auth.uid(), 'editar_mercado'))
  with check (public.has_permission(auth.uid(), 'editar_mercado'));
create policy market_ph_players_delete on public.market_ph_players
  for delete to authenticated using (public.has_permission(auth.uid(), 'editar_mercado'));

-- Los que ya estaban ofrecidos entran en el mercado, si siguen activos en la cartera.
insert into public.market_ph_players (portfolio_player_id)
select distinct o.portfolio_player_id
from public.market_offers o
join public.portfolio_players p on p.id = o.portfolio_player_id
where p.deactivated_at is null
on conflict (portfolio_player_id) do nothing;
