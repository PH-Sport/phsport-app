/**
 * El Mercado — lógica pura, sin React.
 *
 * Clubes con lo que necesitan, jugadores de fuera de la agencia (PH), los de PH que
 * un responsable ha puesto en el mercado y el cruce por posición entre unos y otros.
 * Las posiciones son las once del campograma.
 */

import { POSITION_ORDER, POSITIONS, type PortfolioPlayer, type Position } from './campograma';
import { normalizeName } from './normalize-name';

export type Foot = 'right' | 'left' | 'both';
export type NeedStatus = 'open' | 'covered';

export interface MarketClub {
  id: string;
  name: string;
  /** Separa filial, juvenil o sub-20 del mismo club. */
  team: string | null;
  country: string | null;
  category: string | null;
  notes: string | null;
}

export interface MarketNeed {
  id: string;
  clubId: string;
  /** Vacío = cualquier posición. */
  positions: Position[];
  notes: string | null;
  conditions: string | null;
  status: NeedStatus;
  sortOrder: number;
}

export interface MarketPlayer {
  id: string;
  name: string;
  positions: Position[];
  currentClub: string | null;
  birthYear: number | null;
  foot: Foot | null;
  heightCm: number | null;
  agent: string | null;
  notes: string | null;
}

/**
 * Un jugador de PH puesto en el mercado (059): los que se van a mover pronto, con una
 * nota corta de por qué («acaba contrato en junio»). Solo estos se sugieren a los
 * clubes: con la cartera entera, la lista no ayudaba (Mario, 2026-12-14).
 */
export interface MarketPhPlayer {
  id: string;
  portfolioPlayerId: string;
  notes: string | null;
}

/** Un ofrecimiento apunta a un jugador de PH o a uno de fuera, nunca a ambos. */
export type OfferTarget = { kind: 'ph' | 'market'; playerId: string };

export interface MarketOffer {
  id: string;
  needId: string;
  target: OfferTarget;
}

// --- Filas de la base ---------------------------------------------------------

export interface MarketClubRow {
  id: string;
  name: string;
  team: string | null;
  country: string | null;
  category: string | null;
  notes: string | null;
}

export interface MarketNeedRow {
  id: string;
  club_id: string;
  positions: string[];
  notes: string | null;
  conditions: string | null;
  status: NeedStatus;
  sort_order: number;
}

export interface MarketPlayerRow {
  id: string;
  name: string;
  positions: string[];
  current_club: string | null;
  birth_year: number | null;
  foot: Foot | null;
  height_cm: number | null;
  agent: string | null;
  notes: string | null;
}

export interface MarketPhPlayerRow {
  id: string;
  portfolio_player_id: string;
  notes: string | null;
}

export interface MarketOfferRow {
  id: string;
  need_id: string;
  portfolio_player_id: string | null;
  market_player_id: string | null;
}

/** Lo desconocido se descarta (la base es text[]) y el resto va en el orden del campo. */
function cleanPositions(raw: readonly string[]): Position[] {
  const known = new Set(raw.filter((p): p is Position => (POSITIONS as readonly string[]).includes(p)));
  return POSITION_ORDER.filter((p) => known.has(p));
}

export function toMarketClub(row: MarketClubRow): MarketClub {
  return {
    id: row.id,
    name: row.name,
    team: row.team,
    country: row.country,
    category: row.category,
    notes: row.notes,
  };
}

export function toMarketNeed(row: MarketNeedRow): MarketNeed {
  return {
    id: row.id,
    clubId: row.club_id,
    positions: cleanPositions(row.positions),
    notes: row.notes,
    conditions: row.conditions,
    status: row.status,
    sortOrder: row.sort_order,
  };
}

export function toMarketPlayer(row: MarketPlayerRow): MarketPlayer {
  return {
    id: row.id,
    name: row.name,
    positions: cleanPositions(row.positions),
    currentClub: row.current_club,
    birthYear: row.birth_year,
    foot: row.foot,
    heightCm: row.height_cm,
    agent: row.agent,
    notes: row.notes,
  };
}

export function toMarketPhPlayer(row: MarketPhPlayerRow): MarketPhPlayer {
  return { id: row.id, portfolioPlayerId: row.portfolio_player_id, notes: row.notes };
}

export function toMarketOffer(row: MarketOfferRow): MarketOffer {
  // La base garantiza que viene uno solo de los dos (num_nonnulls = 1).
  const target: OfferTarget = row.portfolio_player_id
    ? { kind: 'ph', playerId: row.portfolio_player_id }
    : { kind: 'market', playerId: row.market_player_id ?? '' };
  return { id: row.id, needId: row.need_id, target };
}

// --- Cruce por posición -------------------------------------------------------

/** Una necesidad sin posiciones acepta a cualquiera: «refuerzos en general». */
export function needAccepts(need: Pick<MarketNeed, 'positions'>, positions: readonly Position[]): boolean {
  return need.positions.length === 0 || positions.some((p) => need.positions.includes(p));
}

const clubKey = (name: string) => normalizeName(name.trim().replace(/\s+/g, ' '));

/**
 * Si un jugador ya es de ese club: a su club no se le ofrece. El del jugador es texto
 * escrito a mano, así que se compara sin tildes, mayúsculas ni espacios de más, y ya:
 * parecerse juntaría clubes distintos (ver `team-suggestions.ts`). El filial y el juvenil
 * son del mismo club. Dónde está cedido no cuenta: quedárselo sí es un movimiento.
 */
export function isOwnClub(club: Pick<MarketClub, 'name'>, playerClub: string | null): boolean {
  return playerClub !== null && clubKey(playerClub) === clubKey(club.name);
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'es');

/** Un jugador de PH que está en el mercado, con su entrada (la nota va en ella). */
export interface ListedPhPlayer {
  player: PortfolioPlayer;
  listing: MarketPhPlayer;
}

/**
 * Los de PH que están en el mercado, por nombre. Una entrada puede apuntar a alguien
 * que se dio de baja: la cartera de la app solo trae activos, y entonces no sale.
 */
export function listedPhPlayers(portfolio: PortfolioPlayer[], listed: MarketPhPlayer[]): ListedPhPlayer[] {
  const byId = new Map(portfolio.map((p) => [p.id, p]));
  return listed
    .flatMap((listing) => {
      const player = byId.get(listing.portfolioPlayerId);
      return player ? [{ player, listing }] : [];
    })
    .sort((a, b) => byName(a.player, b.player));
}

/** «De PH» solo trae a los que están en el mercado (`listedPhPlayers`), no la cartera entera. */
export function suggestionsFor(
  club: Pick<MarketClub, 'name'>,
  need: MarketNeed,
  ph: ListedPhPlayer[],
  market: MarketPlayer[],
  offers: MarketOffer[],
): { ph: ListedPhPlayer[]; market: MarketPlayer[] } {
  // Solo cuentan los ofrecimientos a ESTA necesidad: a otra no le quita la sugerencia.
  const offered = (kind: OfferTarget['kind']) =>
    new Set(offers.filter((o) => o.needId === need.id && o.target.kind === kind).map((o) => o.target.playerId));
  const offeredPh = offered('ph');
  const offeredMarket = offered('market');
  return {
    ph: ph
      .filter(
        ({ player }) =>
          !offeredPh.has(player.id) && needAccepts(need, [player.position]) && !isOwnClub(club, player.ownerClub),
      )
      .sort((a, b) => byName(a.player, b.player)),
    market: market
      .filter((p) => !offeredMarket.has(p.id) && needAccepts(need, p.positions) && !isOwnClub(club, p.currentClub))
      .sort(byName),
  };
}

export function openNeedsFor(positions: readonly Position[], needs: MarketNeed[]): MarketNeed[] {
  return needs.filter((n) => n.status === 'open' && needAccepts(n, positions));
}

/** Las necesidades abiertas que le encajan a un jugador, sin las de su propio club. */
export function needsSeeking(
  positions: readonly Position[],
  playerClub: string | null,
  needs: MarketNeed[],
  clubs: MarketClub[],
): MarketNeed[] {
  const own = new Set(clubs.filter((c) => isOwnClub(c, playerClub)).map((c) => c.id));
  return openNeedsFor(positions, needs).filter((n) => !own.has(n.clubId));
}

/**
 * Lo que busca un club, de un vistazo. Sin necesidades pero con nota, la nota: que no
 * busca a nadie solo está escrito ahí, a mano («No buscan nada», «solo si venden»), y no
 * se interpreta.
 */
export function clubSummary(
  needs: MarketNeed[],
  note: string | null,
):
  | { kind: 'empty' }
  | { kind: 'note'; note: string }
  | { kind: 'covered' }
  | { kind: 'open'; positions: Position[]; any: boolean } {
  if (needs.length === 0) return note ? { kind: 'note', note } : { kind: 'empty' };
  const open = needs.filter((n) => n.status === 'open');
  if (open.length === 0) return { kind: 'covered' };
  const set = new Set(open.flatMap((n) => n.positions));
  return {
    kind: 'open',
    positions: POSITION_ORDER.filter((p) => set.has(p)),
    any: open.some((n) => n.positions.length === 0),
  };
}

/**
 * Con posiciones marcadas en el filtro, qué enseña la fila de un club: cuáles de ellas
 * busca, si acepta a cualquiera y cuántas más tiene abiertas (Mario, 2026-12-16: que salga
 * solo lo que se marcó, aunque el club busque otras cosas).
 */
export function positionMatch(
  needs: MarketNeed[],
  positions: readonly Position[],
): { matched: Position[]; any: boolean; others: number } {
  const open = needs.filter((n) => n.status === 'open');
  const sought = new Set(open.flatMap((n) => n.positions));
  const matched = POSITION_ORDER.filter((p) => positions.includes(p) && sought.has(p));
  return { matched, any: open.some((n) => n.positions.length === 0), others: sought.size - matched.length };
}

// --- Listas -------------------------------------------------------------------

const NO_COUNTRY = 'Sin país';

/** La pestaña de país en la que sale un club («Sin país» si no lo tiene). */
export const countryTabOf = (club: Pick<MarketClub, 'country'>): string => club.country ?? NO_COUNTRY;

export function groupByCountry(clubs: MarketClub[]): { country: string; clubs: MarketClub[] }[] {
  const map = new Map<string, MarketClub[]>();
  for (const c of clubs) {
    const key = c.country ?? NO_COUNTRY;
    map.set(key, [...(map.get(key) ?? []), c]);
  }
  const byClub = (a: MarketClub, b: MarketClub) =>
    a.name.localeCompare(b.name, 'es') || (a.team ?? '').localeCompare(b.team ?? '', 'es');
  return [...map.entries()]
    // «Sin país» va siempre al final, aunque alfabéticamente le tocara antes.
    .sort(([a], [b]) => (a === NO_COUNTRY ? 1 : b === NO_COUNTRY ? -1 : a.localeCompare(b, 'es')))
    .map(([country, list]) => ({ country, clubs: [...list].sort(byClub) }));
}

/**
 * Con posiciones marcadas, los clubes que piden alguna por su nombre van antes que los de
 * «cualquier posición»: esos encajan con todo, y mezclados tapaban a los que la buscan.
 */
export function namedFirst(clubs: MarketClub[], needs: MarketNeed[], positions: readonly Position[]): MarketClub[] {
  if (positions.length === 0) return clubs;
  const named = new Set(
    needs.filter((n) => n.status === 'open' && n.positions.some((p) => positions.includes(p))).map((n) => n.clubId),
  );
  return [...clubs.filter((c) => named.has(c.id)), ...clubs.filter((c) => !named.has(c.id))];
}

const matches = (query: string, fields: (string | null)[]): boolean => {
  const q = normalizeName(query.trim());
  return q === '' || fields.some((f) => f !== null && normalizeName(f).includes(q));
};

/**
 * Las pestañas de país de la vista Clubes, con cuántos clubes tiene cada uno. España
 * va primero porque es donde más se mira; luego, el país con más clubes. Los clubes
 * sin país van al final en «Sin país», y solo si los hay.
 */
export interface CountryTab {
  country: string;
  count: number;
}

export function countryTabs(clubs: MarketClub[]): CountryTab[] {
  const counts = new Map<string, number>();
  for (const c of clubs) {
    const key = c.country ?? NO_COUNTRY;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const rank = (country: string) => (country === 'España' ? 0 : country === NO_COUNTRY ? 2 : 1);
  return [...counts.entries()]
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => rank(a.country) - rank(b.country) || b.count - a.count || a.country.localeCompare(b.country, 'es'));
}

/**
 * Los países que ya tiene algún club, para sugerirlos al escribir uno. En el orden de
 * las pestañas: los de más clubes, antes.
 */
export function marketCountries(clubs: MarketClub[]): string[] {
  return countryTabs(clubs.filter((c) => c.country !== null)).map((t) => t.country);
}

/** Lo escrito, tal como ya está en `known` si es lo mismo sin contar tildes, mayúsculas ni espacios. */
function asAlreadyWritten(text: string, known: readonly string[]): string {
  const typed = text.trim();
  const key = normalizeName(typed);
  return known.find((k) => k === typed) ?? known.find((k) => normalizeName(k.trim()) === key) ?? typed;
}

/**
 * El país tal como ya está escrito en otro club. Las pestañas agrupan por igualdad exacta:
 * «españa» abriría una aparte, y además no iría primera. Si no hay ninguno igual, el
 * escrito, recortado.
 */
export function canonicalCountry(country: string, known: readonly string[]): string {
  return asAlreadyWritten(country, known);
}

const NO_CATEGORY = 'Sin categoría';

/**
 * De la más alta a la más baja. La categoría es texto libre y cada país tiene las suyas:
 * aquí solo se ordenan las que vienen del Excel, que por alfabeto saldrían «2. Bundesliga»
 * antes que «Bundesliga» y «Cantera» la primera. Una que no esté aquí va detrás.
 */
const CATEGORY_RANK = [
  'Primera División',
  'Bundesliga',
  'Serie A',
  'Segunda División',
  '2. Bundesliga',
  'Serie B',
  'Primera RFEF',
  'Segunda RFEF',
  'Tercera RFEF',
  'Cantera',
];
const categoryRank = (category: string) => {
  const i = CATEGORY_RANK.indexOf(category);
  return i === -1 ? CATEGORY_RANK.length : i;
};

/** Las categorías de los clubes de un país (`country`, el de su pestaña), de la más alta a la más baja. */
export function clubCategories(clubs: MarketClub[], country: string): string[] {
  const set = new Set(clubs.flatMap((c) => (countryTabOf(c) === country && c.category !== null ? [c.category] : [])));
  return [...set].sort((a, b) => categoryRank(a) - categoryRank(b) || a.localeCompare(b, 'es'));
}

/**
 * Las que se pueden marcar en «Filtros» mirando un país. Salen de sus clubes y no de una
 * lista fija: en España hay cinco, en Italia «Serie A» y «Serie B», y en Suiza ninguna.
 * Con una sola no hay nada que elegir, y no se ofrece.
 */
export function categoryOptions(clubs: MarketClub[], country: string): string[] {
  const named = clubCategories(clubs, country);
  const without = clubs.some((c) => countryTabOf(c) === country && c.category === null);
  const options = without ? [...named, NO_CATEGORY] : named;
  return options.length > 1 ? options : [];
}

/** Con qué pestaña se abre: España si la hay; si no, la primera. */
export function defaultCountryTab(tabs: CountryTab[]): string | null {
  return tabs.find((t) => t.country === 'España')?.country ?? tabs[0]?.country ?? null;
}

/**
 * `country` es el de la pestaña: «Sin país» deja los clubes que no lo tienen, y en
 * `categories`, «Sin categoría» es lo mismo. Vacías, posiciones y categorías no filtran;
 * con varias, vale cualquiera de ellas.
 */
export function filterClubs(
  clubs: MarketClub[],
  needs: MarketNeed[],
  f: { query: string; positions: readonly Position[]; categories: readonly string[]; country: string | null },
): MarketClub[] {
  const seeking = new Set(openNeedsFor(f.positions, needs).map((n) => n.clubId));
  return clubs.filter(
    (c) =>
      (f.country === null || countryTabOf(c) === f.country) &&
      (f.categories.length === 0 || f.categories.includes(c.category ?? NO_CATEGORY)) &&
      (f.positions.length === 0 || seeking.has(c.id)) &&
      matches(f.query, [c.name, c.team, c.country, c.category, c.notes]),
  );
}

export function filterMarketPlayers(
  players: MarketPlayer[],
  f: { query: string; positions: readonly Position[] },
): MarketPlayer[] {
  return players.filter(
    (p) =>
      (f.positions.length === 0 || p.positions.some((x) => f.positions.includes(x))) &&
      matches(f.query, [p.name, p.currentClub, p.agent, p.notes]),
  );
}

/**
 * Busca en lo que enseña la fila: el nombre, la nota (que dice por qué se mueve) y su
 * club en la cartera. Sin club, la fila dice «sin confirmar», pero eso no es un club:
 * buscar «sin» no tiene que sacar a todos los que no lo tienen.
 */
export function filterListedPhPlayers(
  listed: ListedPhPlayer[],
  f: { query: string; positions: readonly Position[] },
): ListedPhPlayer[] {
  return listed.filter(
    ({ player, listing }) =>
      (f.positions.length === 0 || f.positions.includes(player.position)) &&
      matches(f.query, [player.name, listing.notes, player.ownerClub]),
  );
}

/**
 * A quién se puede poner en el mercado: los de la cartera activa que aún no están,
 * buscados por el nombre, por orden de nombre. Sin texto, todos.
 */
export function phCandidates(portfolio: PortfolioPlayer[], listed: MarketPhPlayer[], query: string): PortfolioPlayer[] {
  const already = new Set(listed.map((l) => l.portfolioPlayerId));
  return portfolio.filter((p) => !already.has(p.id) && matches(query, [p.name])).sort(byName);
}

// --- Presentación -------------------------------------------------------------

export function resolveOffer(
  offer: MarketOffer,
  ph: PortfolioPlayer[],
  market: MarketPlayer[],
): { name: string; kind: 'ph' | 'market'; missing: boolean } {
  const { kind, playerId } = offer.target;
  const found = (kind === 'ph' ? ph : market).find((p) => p.id === playerId);
  if (found) return { name: found.name, kind, missing: false };
  // Un jugador de PH puede darse de baja de la cartera con ofrecimientos vivos.
  return { name: 'Jugador que ya no está en la cartera', kind, missing: true };
}

export const FOOT_LABEL: Record<Foot, string> = { right: 'Diestro', left: 'Zurdo', both: 'Ambidiestro' };

export function playerFacts(p: { birthYear: number | null; foot?: Foot | null; heightCm?: number | null }): string {
  return [
    p.birthYear !== null ? String(p.birthYear) : null,
    p.foot ? FOOT_LABEL[p.foot] : null,
    p.heightCm ? `${p.heightCm} cm` : null,
  ]
    .filter((x): x is string => x !== null)
    .join(' · ');
}

/** No se llama `clubLabel`: ese nombre ya es del campograma. */
export function marketClubLabel(c: MarketClub): string {
  return c.team ? `${c.name} · ${c.team}` : c.name;
}

/**
 * Lo que el Mercado dice de un jugador de PH. Si no está en el mercado, nadie lo busca
 * (`seeking` vacío): no se va a mover. Lo ofrecido queda igual, como historial.
 */
export function phPlayerMarket(
  player: PortfolioPlayer,
  listed: MarketPhPlayer[],
  needs: MarketNeed[],
  offers: MarketOffer[],
  clubs: MarketClub[],
): { listing: MarketPhPlayer | null; seeking: MarketNeed[]; offeredTo: MarketNeed[] } {
  const listing = listed.find((l) => l.portfolioPlayerId === player.id) ?? null;
  const offeredIds = new Set(
    offers.filter((o) => o.target.kind === 'ph' && o.target.playerId === player.id).map((o) => o.needId),
  );
  return {
    listing,
    seeking: listing
      ? needsSeeking([player.position], player.ownerClub, needs, clubs).filter((n) => !offeredIds.has(n.id))
      : [],
    // También las cubiertas: es el historial de a quién se le ofreció.
    offeredTo: needs.filter((n) => offeredIds.has(n.id)),
  };
}

// --- Formularios --------------------------------------------------------------
//
// Lo que se escribe en cada formulario es texto, como llega de los campos. Los
// `to…Write` dan la fila que se manda: recortada y con null en lo vacío, porque la
// base no admite textos en blanco. El autor y las fechas no van nunca: los pone la
// base (058). Solo con un formulario que haya pasado su `validate…`. Al dar de alta se
// manda la fila entera; al editar, solo lo que cambia (`changedFields`).

const orNull = (s: string) => s.trim() || null;

/** En el orden del campo: así guardar sin tocar nada no cambia la fila. */
const inFieldOrder = (positions: readonly Position[]): Position[] =>
  POSITION_ORDER.filter((p) => positions.includes(p));

export interface ClubForm {
  name: string;
  team: string;
  country: string;
  category: string;
  notes: string;
}

export const EMPTY_CLUB_FORM: ClubForm = { name: '', team: '', country: '', category: '', notes: '' };

export function fromClub(c: MarketClub): ClubForm {
  return {
    name: c.name,
    team: c.team ?? '',
    country: c.country ?? '',
    category: c.category ?? '',
    notes: c.notes ?? '',
  };
}

export function validateClubForm(f: ClubForm): { name?: string } {
  return f.name.trim() ? {} : { name: 'Pon el nombre del club.' };
}

export interface ClubWrite {
  name: string;
  team: string | null;
  country: string | null;
  category: string | null;
  notes: string | null;
}

/**
 * `knownCountries`: los que ya hay (`marketCountries`), para no escribir dos veces el mismo.
 * `categoriesOf`, lo mismo con la categoría, en el país del club (`clubCategories`): escrita
 * distinta («primera rfef») saldría como otra en «Filtros».
 */
export function toClubWrite(
  f: ClubForm,
  knownCountries: readonly string[] = [],
  categoriesOf: (country: string) => readonly string[] = () => [],
): ClubWrite {
  const country = orNull(canonicalCountry(f.country, knownCountries));
  return {
    name: f.name.trim(),
    team: orNull(f.team),
    country,
    category: orNull(asAlreadyWritten(f.category, categoriesOf(countryTabOf({ country })))),
    notes: orNull(f.notes),
  };
}

/**
 * El estado no va en el formulario ni en lo que manda: lo cambian «Marcar cubierta» y
 * «Reabrir», que mandan solo `{ status }`. Así guardar una nota no reabre una necesidad
 * que otro cubrió mientras tanto, ni cubrirla pisa una nota que otro acaba de cambiar.
 */
export interface NeedForm {
  positions: Position[];
  /** Marcado, la necesidad se guarda sin posiciones: «cualquier posición». */
  anyPosition: boolean;
  notes: string;
  conditions: string;
}

export const EMPTY_NEED_FORM: NeedForm = { positions: [], anyPosition: false, notes: '', conditions: '' };

export function fromNeed(n: MarketNeed): NeedForm {
  return {
    positions: n.positions,
    anyPosition: n.positions.length === 0,
    notes: n.notes ?? '',
    conditions: n.conditions ?? '',
  };
}

/** Vacío no vale como «cualquier posición»: tiene que decirse. */
export function validateNeedForm(f: NeedForm): { positions?: string } {
  return f.anyPosition || f.positions.length > 0
    ? {}
    : { positions: 'Elige al menos una posición o «Cualquier posición».' };
}

export interface NeedWrite {
  club_id: string;
  positions: Position[];
  notes: string | null;
  conditions: string | null;
}

export function toNeedWrite(f: NeedForm, clubId: string): NeedWrite {
  return {
    club_id: clubId,
    positions: f.anyPosition ? [] : inFieldOrder(f.positions),
    notes: orNull(f.notes),
    conditions: orNull(f.conditions),
  };
}

/** Una necesidad nueva va detrás de las que ya tiene el club (la base ordena por `sort_order`). */
export function nextNeedSortOrder(needs: MarketNeed[], clubId: string): number {
  return Math.max(0, ...needs.filter((n) => n.clubId === clubId).map((n) => n.sortOrder)) + 1;
}

export interface MarketPlayerForm {
  name: string;
  positions: Position[];
  currentClub: string;
  birthYear: string;
  foot: Foot | '';
  heightCm: string;
  agent: string;
  notes: string;
}

export const EMPTY_MARKET_PLAYER_FORM: MarketPlayerForm = {
  name: '',
  positions: [],
  currentClub: '',
  birthYear: '',
  foot: '',
  heightCm: '',
  agent: '',
  notes: '',
};

export function fromMarketPlayer(p: MarketPlayer): MarketPlayerForm {
  return {
    name: p.name,
    positions: p.positions,
    currentClub: p.currentClub ?? '',
    birthYear: p.birthYear === null ? '' : String(p.birthYear),
    foot: p.foot ?? '',
    heightCm: p.heightCm === null ? '' : String(p.heightCm),
    agent: p.agent ?? '',
    notes: p.notes ?? '',
  };
}

export type MarketPlayerFormErrors = Partial<Record<keyof MarketPlayerForm, string>>;

/**
 * Lo que la base rechazaría, dicho antes y en llano. El año no se deja a la base:
 * «03» le valdría como año (ver `validatePlayerForm` del campograma).
 */
export function validateMarketPlayerForm(f: MarketPlayerForm): MarketPlayerFormErrors {
  const errors: MarketPlayerFormErrors = {};
  if (!f.name.trim()) errors.name = 'Pon el nombre del jugador.';
  if (f.positions.length === 0) errors.positions = 'Elige al menos una posición.';
  const year = f.birthYear.trim();
  if (year && !/^\d{4}$/.test(year)) errors.birthYear = 'El año va con cuatro cifras.';
  else if (year && (Number(year) < 1950 || Number(year) > 2030)) errors.birthYear = 'El año va entre 1950 y 2030.';
  const height = f.heightCm.trim();
  if (height && (!/^\d+$/.test(height) || Number(height) < 140 || Number(height) > 220)) {
    errors.heightCm = 'La altura va en centímetros, entre 140 y 220.';
  }
  return errors;
}

export interface MarketPlayerWrite {
  name: string;
  positions: Position[];
  current_club: string | null;
  birth_year: number | null;
  foot: Foot | null;
  height_cm: number | null;
  agent: string | null;
  notes: string | null;
}

const orNumber = (s: string) => (s.trim() ? Number(s.trim()) : null);

export function toMarketPlayerWrite(f: MarketPlayerForm): MarketPlayerWrite {
  return {
    name: f.name.trim(),
    positions: inFieldOrder(f.positions),
    current_club: orNull(f.currentClub),
    birth_year: orNumber(f.birthYear),
    foot: f.foot || null,
    height_cm: orNumber(f.heightCm),
    agent: orNull(f.agent),
    notes: orNull(f.notes),
  };
}

/** Lo mismo que admite la base (059). */
const PH_NOTE_MAX = 500;

export interface PhNoteForm {
  notes: string;
}

export const EMPTY_PH_NOTE_FORM: PhNoteForm = { notes: '' };

export function fromMarketPhPlayer(p: MarketPhPlayer): PhNoteForm {
  return { notes: p.notes ?? '' };
}

/** Se mide lo que se guarda, ya recortado: los espacios de los bordes no cuentan. */
export function validatePhNoteForm(f: PhNoteForm): { notes?: string } {
  return f.notes.trim().length > PH_NOTE_MAX ? { notes: `La nota va con ${PH_NOTE_MAX} caracteres como mucho.` } : {};
}

export interface PhNoteWrite {
  notes: string | null;
}

export function toPhNoteWrite(f: PhNoteForm): PhNoteWrite {
  return { notes: orNull(f.notes) };
}

/** Poner a un jugador de PH en el mercado: a quién, y la nota si la hay. */
export interface PhAddForm extends PhNoteForm {
  portfolioPlayerId: string;
}

export const EMPTY_PH_ADD_FORM: PhAddForm = { portfolioPlayerId: '', notes: '' };

export function validatePhAddForm(f: PhAddForm): { portfolioPlayerId?: string; notes?: string } {
  return {
    ...(f.portfolioPlayerId ? {} : { portfolioPlayerId: 'Elige un jugador de la cartera.' }),
    ...validatePhNoteForm(f),
  };
}

export interface PhAddWrite extends PhNoteWrite {
  portfolio_player_id: string;
}

export function toPhAddWrite(f: PhAddForm): PhAddWrite {
  return { portfolio_player_id: f.portfolioPlayerId, ...toPhNoteWrite(f) };
}

/** Las posiciones son un conjunto: el orden en que se marcan las casillas no es un cambio. */
const sameValue = (a: unknown, b: unknown): boolean => {
  if (Array.isArray(a) && Array.isArray(b)) {
    const inA = new Set(a);
    return inA.size === new Set(b).size && b.every((x) => inA.has(x));
  }
  return a === b;
};

/**
 * Lo que cambia entre dos filas listas para mandar: al editar, solo se manda eso. Con la
 * fila entera, quien guarda pisaría sin aviso lo que otra persona guardó en los campos
 * que él no ha tocado mientras tenía el formulario abierto (Minor 1 de la revisión
 * final). Se comparan las filas que dan los `to…Write` de lo que había al abrir y de lo
 * escrito, no los textos: así un espacio de más o «ruritania» frente a «Ruritania» no
 * cuentan como cambio, y lo que no cambia (el club de una necesidad) no viaja.
 */
export function changedFields<W extends object>(before: W, after: W): Partial<W> {
  const changed: Partial<W> = {};
  for (const key of Object.keys(after) as (keyof W)[]) {
    if (!sameValue(before[key], after[key])) changed[key] = after[key];
  }
  return changed;
}

/** El error de la base, en llano (como `portfolioErrorMessage` en la cartera). */
export function marketErrorMessage(error: { code?: string; message?: string }): string {
  if (error.code === '42501') return 'No tienes permiso para cambiar el mercado.';
  // El mismo jugador dos veces: a la misma necesidad (`market_offers`) o en el
  // mercado (`market_ph_players`, 059).
  if (error.code === '23505') return 'Ya estaba apuntado.';
  if (error.code === '23514' || error.code === '23502' || error.code === '23503') {
    return 'Algún dato no es válido. Revisa el formulario.';
  }
  return 'No se ha podido guardar. Inténtalo de nuevo.';
}
