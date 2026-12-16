/**
 * El Mercado — lógica pura, sin React.
 *
 * Clubes con lo que necesitan, la cartera entera de PH, jugadores de fuera de la agencia
 * y el cruce por posición entre unos y otros. Las posiciones son las once del campograma.
 */

import { POSITION_ORDER, POSITIONS, type PortfolioCategory, type PortfolioPlayer, type Position } from './campograma';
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

// --- A quién se puede ofrecer ---------------------------------------------------
//
// La cartera entera (Mario e Isma, 2026-12-16): antes había que poner a cada uno en el
// mercado para poder ofrecerlo. Son más de 160, así que nunca salen todos de golpe: van
// por grupos, y primero el del nivel del club.

/** El grupo de los que no son de PH, junto a las categorías de la cartera. */
export const OUTSIDE = 'fuera';

/** Alguien de PH o de fuera, con lo que se lee y se busca en su fila. */
export interface Person {
  target: OfferTarget;
  name: string;
  positions: Position[];
  /** Año, y de los de fuera también pie y altura. */
  facts: string;
  club: string | null;
  /** Su categoría en la cartera, o `OUTSIDE`. */
  group: string;
  /** Lo que mira la búsqueda. */
  search: (string | null)[];
}

export function peopleOf(portfolio: PortfolioPlayer[], market: MarketPlayer[]): Person[] {
  return [
    ...portfolio.map((p): Person => ({
      target: { kind: 'ph', playerId: p.id },
      name: p.name,
      positions: [p.position],
      facts: playerFacts({ birthYear: p.birthYear }),
      club: p.ownerClub,
      group: p.categoryId,
      search: [p.name, p.ownerClub],
    })),
    ...market.map((p): Person => ({
      target: { kind: 'market', playerId: p.id },
      name: p.name,
      positions: p.positions,
      facts: playerFacts(p),
      club: p.currentClub,
      group: OUTSIDE,
      search: [p.name, p.currentClub, p.agent, p.notes],
    })),
  ].sort(byName);
}

export const sameTarget = (a: OfferTarget, b: OfferTarget) => a.kind === b.kind && a.playerId === b.playerId;

type CategoryName = Pick<PortfolioCategory, 'id' | 'shortName'>;

/**
 * Los grupos, en el orden en que se enseñan: los niveles conocidos, los de fuera y detrás
 * lo que quede («Sin confirmar», o una categoría nueva). `label` es su pestaña y `from`,
 * cómo se dice al ofrecer a un club. Los códigos son los de la cartera (051).
 */
const LEVELS: Record<string, { label: string; from: string }> = {
  elite: { label: '1ª y 2ª', from: 'De 1ª y 2ª División' },
  rfef: { label: 'RFEF', from: 'De RFEF' },
  cantera: { label: 'Cantera', from: 'De cantera' },
};

function groupNames(categories: CategoryName[]): { id: string; label: string; from: string }[] {
  const named = categories.map((c) => ({ id: c.id, ...(LEVELS[c.id] ?? { label: c.shortName, from: c.shortName }) }));
  return [
    ...named.filter((g) => g.id in LEVELS),
    { id: OUTSIDE, label: 'De fuera', from: 'De fuera de PH' },
    ...named.filter((g) => !(g.id in LEVELS)),
  ];
}

/**
 * El nivel de un club, dicho con las categorías de la cartera. La cartera junta 1ª, 2ª y
 * extranjero, así que ahí va todo lo que no sea RFEF ni cantera, también un club sin
 * categoría: hoy los que no la tienen son todos de otros países.
 */
export function clubLevel(club: Pick<MarketClub, 'category'>): string {
  const category = normalizeName(club.category ?? '');
  if (category.includes('rfef')) return 'rfef';
  return category === 'cantera' ? 'cantera' : 'elite';
}

/** Por qué no se puede ofrecer a alguien para una necesidad, o nulo si se puede. */
export function blockedFor(
  club: Pick<MarketClub, 'name'>,
  need: Pick<MarketNeed, 'id'>,
  person: Person,
  offers: MarketOffer[],
): 'offered' | 'own' | null {
  // Solo cuenta lo ofrecido a ESTA necesidad: para otra del mismo club se le puede ofrecer.
  if (offers.some((o) => o.needId === need.id && sameTarget(o.target, person.target))) return 'offered';
  return isOwnClub(club, person.club) ? 'own' : null;
}

/**
 * De los marcados para ofrecer, los que todavía se pueden: mientras se elige, otra persona
 * puede ofrecerlos, borrarlos, darlos de baja o cubrir la necesidad.
 */
export function stillOfferable(
  picked: OfferTarget[],
  need: Pick<MarketNeed, 'id' | 'status'> | undefined,
  people: Person[],
  offers: MarketOffer[],
): OfferTarget[] {
  if (need?.status !== 'open') return [];
  return picked.filter(
    (t) =>
      people.some((p) => sameTarget(p.target, t)) &&
      !offers.some((o) => o.needId === need.id && sameTarget(o.target, t)),
  );
}

export interface PeopleGroup {
  id: string;
  label: string;
  people: Person[];
}

/** Quién le encaja a una necesidad: los del nivel del club aparte, y los demás por grupos. */
export function offerGroups(
  club: Pick<MarketClub, 'name' | 'category'>,
  need: MarketNeed,
  people: Person[],
  offers: MarketOffer[],
  categories: CategoryName[],
): { level: Person[]; rest: PeopleGroup[] } {
  const fits = people.filter((p) => needAccepts(need, p.positions) && blockedFor(club, need, p, offers) === null);
  const level = clubLevel(club);
  return {
    level: fits.filter((p) => p.group === level),
    rest: groupNames(categories)
      .filter((g) => g.id !== level)
      .map((g) => ({ id: g.id, label: g.from, people: fits.filter((p) => p.group === g.id) }))
      .filter((g) => g.people.length > 0),
  };
}

/**
 * Las pestañas de «Jugadores», con cuántos tiene cada una. «De fuera» sale aunque no haya
 * nadie: es donde se da de alta al primero.
 */
export function playerGroups(people: Person[], categories: CategoryName[]): { id: string; label: string; count: number }[] {
  return groupNames(categories)
    .map((g) => ({ id: g.id, label: g.label, count: people.filter((p) => p.group === g.id).length }))
    .filter((g) => g.count > 0 || g.id === OUTSIDE);
}

/** Al buscar se mira en todos: cada uno en su grupo, sin los vacíos. */
export function groupPeople(people: Person[], categories: CategoryName[]): PeopleGroup[] {
  return groupNames(categories)
    .map((g) => ({ id: g.id, label: g.label, people: people.filter((p) => p.group === g.id) }))
    .filter((g) => g.people.length > 0);
}

export function openNeedsFor(positions: readonly Position[], needs: MarketNeed[]): MarketNeed[] {
  return needs.filter((n) => n.status === 'open' && needAccepts(n, positions));
}

export interface SeekingClub {
  club: MarketClub;
  need: MarketNeed;
  /** Si ya se le ofreció ahí. */
  offer: MarketOffer | null;
}

/**
 * Los clubes que buscan a un jugador, una vez cada uno, sin el suyo. Primero los de su
 * nivel, y dentro los que piden su posición por su nombre antes que los de «cualquier
 * posición». Si un club busca dos veces lo mismo vale la que lo dice por su nombre, y una
 * ya ofrecida cuenta como el club entero: no se le ofrece dos veces.
 */
export function seekingClubs(
  person: Pick<Person, 'target' | 'positions' | 'club' | 'group'>,
  needs: MarketNeed[],
  clubs: MarketClub[],
  offers: MarketOffer[],
): SeekingClub[] {
  const open = openNeedsFor(person.positions, needs);
  const mine = offers.filter((o) => sameTarget(o.target, person.target));
  const rank = ({ club, need }: SeekingClub) =>
    (person.group === OUTSIDE || clubLevel(club) === person.group ? 0 : 2) + (need.positions.length === 0 ? 1 : 0);
  return clubs
    .filter((c) => !isOwnClub(c, person.club))
    .flatMap((club): SeekingClub[] => {
      const its = open.filter((n) => n.clubId === club.id).sort((a, b) => a.sortOrder - b.sortOrder);
      if (its.length === 0) return [];
      return [
        {
          club,
          need: its.find((n) => n.positions.length > 0) ?? its[0],
          offer: mine.find((o) => its.some((n) => n.id === o.needId)) ?? null,
        },
      ];
    })
    .sort((a, b) => rank(a) - rank(b) || byClubLabel(a.club, b.club));
}

/** A quién se ofreció un jugador, por club. También lo ya cubierto: es el historial. */
export function offersOf(
  target: OfferTarget,
  needs: MarketNeed[],
  clubs: MarketClub[],
  offers: MarketOffer[],
): { offer: MarketOffer; need: MarketNeed; club: MarketClub }[] {
  return offers
    .filter((o) => sameTarget(o.target, target))
    .flatMap((offer) => {
      const need = needs.find((n) => n.id === offer.needId);
      const club = need && clubs.find((c) => c.id === need.clubId);
      return need && club ? [{ offer, need, club }] : [];
    })
    .sort((a, b) => byClubLabel(a.club, b.club));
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

/**
 * Busca en el nombre y el club, y en los de fuera también en quién los lleva y en las
 * anotaciones. Sin club, la fila dice «sin confirmar», pero eso no es un club: buscar «sin»
 * no tiene que sacar a todos los que no lo tienen.
 */
export function filterPeople(people: Person[], f: { query: string; positions: readonly Position[] }): Person[] {
  return people.filter(
    (p) =>
      (f.positions.length === 0 || p.positions.some((x) => f.positions.includes(x))) && matches(f.query, p.search),
  );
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

const byClubLabel = (a: MarketClub, b: MarketClub) => marketClubLabel(a).localeCompare(marketClubLabel(b), 'es');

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
  // El mismo jugador dos veces a la misma necesidad (`market_offers`).
  if (error.code === '23505') return 'Ya estaba apuntado.';
  if (error.code === '23514' || error.code === '23502' || error.code === '23503') {
    return 'Algún dato no es válido. Revisa el formulario.';
  }
  return 'No se ha podido guardar. Inténtalo de nuevo.';
}
