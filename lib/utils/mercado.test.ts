import { describe, it, expect } from 'vitest';
import {
  canonicalCountry,
  categoryOptions,
  clubCategories,
  changedFields,
  clubSummary,
  EMPTY_PH_ADD_FORM,
  EMPTY_PH_NOTE_FORM,
  filterListedPhPlayers,
  fromMarketPhPlayer,
  listedPhPlayers,
  marketCountries,
  phCandidates,
  toMarketPhPlayer,
  toPhAddWrite,
  toPhNoteWrite,
  validatePhAddForm,
  validatePhNoteForm,
  countryTabOf,
  countryTabs,
  defaultCountryTab,
  filterClubs,
  fromClub,
  fromMarketPlayer,
  fromNeed,
  filterMarketPlayers,
  FOOT_LABEL,
  groupByCountry,
  isOwnClub,
  marketClubLabel,
  marketErrorMessage,
  namedFirst,
  needAccepts,
  needsSeeking,
  nextNeedSortOrder,
  openNeedsFor,
  phPlayerMarket,
  playerFacts,
  positionMatch,
  resolveOffer,
  suggestionsFor,
  toClubWrite,
  toMarketClub,
  toMarketNeed,
  toMarketOffer,
  toMarketPlayer,
  toMarketPlayerWrite,
  toNeedWrite,
  validateClubForm,
  validateMarketPlayerForm,
  validateNeedForm,
  type MarketClub,
  type MarketPlayerForm,
  type MarketNeed,
  type MarketOffer,
  type MarketPhPlayer,
  type MarketPlayer,
} from './mercado';
import type { PortfolioPlayer } from './campograma';

// Datos inventados: el repo es público y aquí no entra ningún club ni jugador real.
const club = (over: Partial<MarketClub> = {}): MarketClub => ({
  id: over.name ?? 'c',
  name: 'Club Uno',
  team: null,
  country: null,
  category: null,
  notes: null,
  ...over,
});

const need = (over: Partial<MarketNeed> = {}): MarketNeed => ({
  id: 'n',
  clubId: 'c',
  positions: ['MC'],
  notes: null,
  conditions: null,
  status: 'open',
  sortOrder: 0,
  ...over,
});

const ph = (over: Partial<PortfolioPlayer> = {}): PortfolioPlayer => ({
  id: over.name ?? 'p',
  name: 'Jugador Prueba',
  birthYear: 2003,
  ownerClub: 'Club Alfa',
  situation: null,
  loanedTo: null,
  position: 'MC',
  categoryId: 'cat_a',
  photoUrl: null,
  division: null,
  ...over,
});

const outside = (over: Partial<MarketPlayer> = {}): MarketPlayer => ({
  id: over.name ?? 'm',
  name: 'Fuera Prueba',
  positions: ['MC'],
  currentClub: null,
  birthYear: null,
  foot: null,
  heightCm: null,
  agent: null,
  notes: null,
  ...over,
});

const listing = (over: Partial<MarketPhPlayer> = {}): MarketPhPlayer => ({
  id: `l_${over.portfolioPlayerId ?? 'p'}`,
  portfolioPlayerId: 'p',
  notes: null,
  ...over,
});

/** Un jugador de PH ya puesto en el mercado, como lo da `listedPhPlayers`. */
const listed = (player: PortfolioPlayer, notes: string | null = null) => ({
  player,
  listing: listing({ portfolioPlayerId: player.id, notes }),
});

const offer = (over: Partial<MarketOffer> = {}): MarketOffer => ({
  id: 'o',
  needId: 'n',
  target: { kind: 'ph', playerId: 'p' },
  ...over,
});

describe('conversiones de filas', () => {
  it('toMarketClub pasa a camelCase', () => {
    expect(
      toMarketClub({ id: 'c1', name: 'Club Uno', team: 'Sub-20', country: 'Ruritania', category: 'Primera', notes: 'x' }),
    ).toEqual({ id: 'c1', name: 'Club Uno', team: 'Sub-20', country: 'Ruritania', category: 'Primera', notes: 'x' });
  });
  it('toMarketNeed descarta posiciones desconocidas y ordena como el campo', () => {
    const n = toMarketNeed({
      id: 'n1',
      club_id: 'c1',
      positions: ['POR', 'XX', 'DEL', 'MC'],
      notes: null,
      conditions: 'cesión',
      status: 'open',
      sort_order: 3,
    });
    expect(n.positions).toEqual(['DEL', 'MC', 'POR']);
    expect(n.clubId).toBe('c1');
    expect(n.sortOrder).toBe(3);
    expect(n.conditions).toBe('cesión');
  });
  it('toMarketPlayer filtra y ordena posiciones y conserva el resto', () => {
    const p = toMarketPlayer({
      id: 'm1',
      name: 'Fuera Prueba',
      positions: ['MC', 'ZZ', 'DEL'],
      current_club: 'Club Beta',
      birth_year: 2001,
      foot: 'left',
      height_cm: 180,
      agent: 'Agente Prueba',
      notes: null,
    });
    expect(p.positions).toEqual(['DEL', 'MC']);
    expect(p).toMatchObject({ currentClub: 'Club Beta', birthYear: 2001, foot: 'left', heightCm: 180, agent: 'Agente Prueba' });
  });
  it('toMarketPhPlayer pasa a camelCase', () => {
    expect(toMarketPhPlayer({ id: 'l1', portfolio_player_id: 'p1', notes: 'Busca cesión' })).toEqual({
      id: 'l1',
      portfolioPlayerId: 'p1',
      notes: 'Busca cesión',
    });
  });
  it('toMarketOffer distingue jugador de PH y de fuera', () => {
    expect(toMarketOffer({ id: 'o1', need_id: 'n1', portfolio_player_id: 'p1', market_player_id: null })).toEqual({
      id: 'o1',
      needId: 'n1',
      target: { kind: 'ph', playerId: 'p1' },
    });
    expect(toMarketOffer({ id: 'o2', need_id: 'n1', portfolio_player_id: null, market_player_id: 'm1' }).target).toEqual({
      kind: 'market',
      playerId: 'm1',
    });
  });
});

describe('needAccepts', () => {
  it('acepta una posición que pide y rechaza otra', () => {
    expect(needAccepts({ positions: ['MC'] }, ['MC'])).toBe(true);
    expect(needAccepts({ positions: ['MC'] }, ['DEL'])).toBe(false);
  });
  it('sin posiciones acepta cualquier cosa', () => {
    expect(needAccepts({ positions: [] }, ['DEL'])).toBe(true);
  });
});

describe('listedPhPlayers', () => {
  it('junta cada jugador de la cartera con su entrada en el mercado y ordena por nombre', () => {
    const zeta = ph({ id: 'z', name: 'Zeta' });
    const alvaro = ph({ id: 'a', name: 'Álvaro' });
    const r = listedPhPlayers(
      [zeta, alvaro, ph({ id: 'fuera', name: 'Sin Mercado' })],
      [listing({ portfolioPlayerId: 'z', notes: 'Busca cesión' }), listing({ portfolioPlayerId: 'a' })],
    );
    expect(r.map((x) => x.player.name)).toEqual(['Álvaro', 'Zeta']);
    expect(r[1].listing.notes).toBe('Busca cesión');
  });
  it('deja fuera las entradas de un jugador que no está en la cartera activa (de baja o borrado)', () => {
    const r = listedPhPlayers([ph({ id: 'a' })], [listing({ portfolioPlayerId: 'a' }), listing({ portfolioPlayerId: 'de_baja' })]);
    expect(r.map((x) => x.player.id)).toEqual(['a']);
  });
  it('sin nadie en el mercado no hay nadie', () => {
    expect(listedPhPlayers([ph()], [])).toEqual([]);
  });
});

describe('suggestionsFor', () => {
  it('separa los de PH de los de fuera', () => {
    const r = suggestionsFor(club(), need(), [listed(ph({ name: 'A' }))], [outside({ name: 'B' })], []);
    expect(r.ph.map((x) => x.player.name)).toEqual(['A']);
    expect(r.market.map((p) => p.name)).toEqual(['B']);
  });
  it('de PH solo sugiere a los que están en el mercado, con su nota', () => {
    const enElMercado = ph({ id: 'si', name: 'En Mercado' });
    const fuera = ph({ id: 'no', name: 'Fuera Del Mercado' });
    const lista = listedPhPlayers([enElMercado, fuera], [listing({ portfolioPlayerId: 'si', notes: 'Acaba contrato' })]);
    const r = suggestionsFor(club(), need(), lista, [], []);
    expect(r.ph.map((x) => x.player.id)).toEqual(['si']);
    expect(r.ph[0].listing.notes).toBe('Acaba contrato');
  });
  it('un jugador de fuera con varias posiciones entra si una encaja', () => {
    const r = suggestionsFor(club(), need({ positions: ['MCOI', 'MCOD'] }), [], [outside({ positions: ['DEL', 'MCOI'] })], []);
    expect(r.market).toHaveLength(1);
  });
  it('no sugiere a quien no encaja', () => {
    const r = suggestionsFor(
      club(),
      need({ positions: ['POR'] }),
      [listed(ph({ position: 'MC' }))],
      [outside({ positions: ['DEL'] })],
      [],
    );
    expect(r).toEqual({ ph: [], market: [] });
  });
  it('deja fuera a los ya ofrecidos a esa necesidad, pero no a los ofrecidos a otra', () => {
    const offers = [
      offer({ needId: 'n', target: { kind: 'ph', playerId: 'A' } }),
      offer({ id: 'o2', needId: 'otra', target: { kind: 'market', playerId: 'B' } }),
    ];
    const r = suggestionsFor(club(), need(), [listed(ph({ name: 'A' }))], [outside({ name: 'B' })], offers);
    expect(r.ph).toEqual([]);
    expect(r.market.map((p) => p.name)).toEqual(['B']);
  });
  it('no sugiere a un club a quien ya es suyo, sea de PH o de fuera', () => {
    const r = suggestionsFor(
      club({ name: 'Club Águila' }),
      need(),
      [listed(ph({ name: 'Suyo', ownerClub: 'Club Águila' })), listed(ph({ name: 'De Otro', ownerClub: 'Club Alfa' }))],
      [outside({ name: 'Suyo De Fuera', currentClub: 'club aguila' }), outside({ name: 'Sin Club', currentClub: null })],
      [],
    );
    expect(r.ph.map((x) => x.player.name)).toEqual(['De Otro']);
    expect(r.market.map((p) => p.name)).toEqual(['Sin Club']);
  });
  it('ordena por nombre en castellano', () => {
    const r = suggestionsFor(
      club(),
      need(),
      [listed(ph({ name: 'Zeta' })), listed(ph({ name: 'Álvaro' })), listed(ph({ name: 'Beto' }))],
      [],
      [],
    );
    expect(r.ph.map((x) => x.player.name)).toEqual(['Álvaro', 'Beto', 'Zeta']);
  });
});

describe('filterListedPhPlayers', () => {
  const none = { query: '', positions: [] };
  const lista = [
    listed(ph({ id: 'a', name: 'Ñandú Prueba', position: 'MC' }), 'Acaba contrato en junio'),
    listed(ph({ id: 'b', name: 'Beto Prueba', position: 'DEL', ownerClub: 'Club Junio' }), null),
  ];
  it('busca en nombre, nota y club de la cartera, sin tildes ni mayúsculas', () => {
    expect(filterListedPhPlayers(lista, { ...none, query: 'nandu' }).map((x) => x.player.id)).toEqual(['a']);
    expect(filterListedPhPlayers(lista, { ...none, query: 'CONTRATO' }).map((x) => x.player.id)).toEqual(['a']);
    // La fila enseña el club: lo que se ve tiene que poder buscarse.
    expect(filterListedPhPlayers(lista, { ...none, query: 'club jun' }).map((x) => x.player.id)).toEqual(['b']);
    expect(filterListedPhPlayers(lista, { ...none, query: 'junio' }).map((x) => x.player.id)).toEqual(['a', 'b']);
  });
  it('sin club, «sin confirmar» no cuenta como club', () => {
    const sinClub = [listed(ph({ id: 'c', name: 'Ceci Prueba', ownerClub: null }), null)];
    expect(filterListedPhPlayers(sinClub, { ...none, query: 'sin confirmar' })).toEqual([]);
  });
  it('por posición pasa quien juega en ella', () => {
    expect(filterListedPhPlayers(lista, { ...none, positions: ['DEL'] }).map((x) => x.player.id)).toEqual(['b']);
  });
  it('sin filtro, todos', () => {
    expect(filterListedPhPlayers(lista, none)).toHaveLength(2);
  });
});

describe('phCandidates', () => {
  const cartera = [
    ph({ id: 'z', name: 'Zoe Muñoz' }),
    ph({ id: 'a', name: 'Álvaro Muñoz' }),
    ph({ id: 'ya', name: 'Ya Apuntado Muñoz' }),
    ph({ id: 'otro', name: 'Otro Nombre', ownerClub: 'Club Muñoz' }),
  ];
  const yaEstan = [listing({ portfolioPlayerId: 'ya' })];
  it('busca por nombre sin tildes ni mayúsculas, sin los que ya están, por orden de nombre', () => {
    expect(phCandidates(cartera, yaEstan, 'MUNOZ').map((p) => p.id)).toEqual(['a', 'z']);
    expect(phCandidates(cartera, yaEstan, 'alvaro').map((p) => p.id)).toEqual(['a']);
  });
  it('sin texto, todos los que no están todavía', () => {
    expect(phCandidates(cartera, yaEstan, '  ').map((p) => p.id)).toEqual(['a', 'otro', 'z']);
  });
});

describe('openNeedsFor', () => {
  it('no devuelve las cubiertas', () => {
    const needs = [need({ id: 'a' }), need({ id: 'b', status: 'covered' })];
    expect(openNeedsFor(['MC'], needs).map((n) => n.id)).toEqual(['a']);
  });
  it('devuelve las que aceptan alguna de las posiciones, también las de cualquier posición', () => {
    const needs = [
      need({ id: 'mc', positions: ['MC'] }),
      need({ id: 'del', positions: ['DEL'] }),
      need({ id: 'any', positions: [] }),
    ];
    expect(openNeedsFor(['MC', 'POR'], needs).map((n) => n.id)).toEqual(['mc', 'any']);
  });
});

describe('isOwnClub', () => {
  it('compara sin tildes, mayúsculas ni espacios de más', () => {
    expect(isOwnClub(club({ name: 'Club Águila' }), '  CLUB  aguila ')).toBe(true);
    expect(isOwnClub(club({ name: 'Club Águila' }), null)).toBe(false);
  });
  it('el filial es del mismo club', () => {
    expect(isOwnClub(club({ name: 'Club Águila', team: 'Filial' }), 'Club Águila')).toBe(true);
  });
  it('parecerse no basta', () => {
    expect(isOwnClub(club({ name: 'Club Águila' }), 'Club Águila del Sur')).toBe(false);
    expect(isOwnClub(club({ name: 'Club Águila del Sur' }), 'Club Águila')).toBe(false);
  });
});

describe('needsSeeking', () => {
  const clubs = [club({ id: 'suyo', name: 'Club Alfa' }), club({ id: 'otro', name: 'Club Beta' })];
  const needs = [need({ id: 'a', clubId: 'suyo' }), need({ id: 'b', clubId: 'otro' }), need({ id: 'c', clubId: 'otro', status: 'covered' })];
  it('las abiertas que le encajan, sin las de su propio club', () => {
    expect(needsSeeking(['MC'], 'Club Alfa', needs, clubs).map((n) => n.id)).toEqual(['b']);
  });
  it('sin club conocido, todas las que le encajan', () => {
    expect(needsSeeking(['MC'], null, needs, clubs).map((n) => n.id)).toEqual(['a', 'b']);
  });
});

describe('clubSummary', () => {
  it('sin necesidades ni nota es empty', () => {
    expect(clubSummary([], null)).toEqual({ kind: 'empty' });
  });
  it('sin necesidades pero con nota, la nota: algo se sabe', () => {
    expect(clubSummary([], 'No buscan a nadie')).toEqual({ kind: 'note', note: 'No buscan a nadie' });
  });
  it('con necesidades manda lo que busca, aunque haya nota', () => {
    expect(clubSummary([need({ status: 'covered' })], 'Una nota')).toEqual({ kind: 'covered' });
  });
  it('con todas cubiertas es covered', () => {
    expect(clubSummary([need({ status: 'covered' }), need({ status: 'covered' })], null)).toEqual({ kind: 'covered' });
  });
  it('junta las posiciones abiertas sin repetir y en orden del campo', () => {
    const s = clubSummary([need({ positions: ['DEL'] }), need({ positions: ['MC', 'DEL'] }), need({ positions: ['POR'], status: 'covered' })], null);
    expect(s).toEqual({ kind: 'open', positions: ['DEL', 'MC'], any: false });
  });
  it('una abierta sin posiciones marca any', () => {
    const s = clubSummary([need({ positions: [] }), need({ positions: ['MC'] })], null);
    expect(s).toEqual({ kind: 'open', positions: ['MC'], any: true });
  });
});

describe('groupByCountry', () => {
  it('ordena países, deja null al final como «Sin país» y ordena clubes por nombre y equipo', () => {
    const groups = groupByCountry([
      club({ id: '1', name: 'Zeta', country: 'Ruritania' }),
      club({ id: '2', name: 'Alfa', country: null }),
      club({ id: '3', name: 'Beta', team: 'B', country: 'Ruritania' }),
      club({ id: '4', name: 'Beta', team: 'A', country: 'Ruritania' }),
      club({ id: '5', name: 'Gamma', country: 'Atlantis' }),
    ]);
    expect(groups.map((g) => g.country)).toEqual(['Atlantis', 'Ruritania', 'Sin país']);
    expect(groups[1].clubs.map((c) => c.id)).toEqual(['4', '3', '1']);
    expect(groups[2].clubs.map((c) => c.id)).toEqual(['2']);
  });
  it('sin clubes no hay grupos', () => {
    expect(groupByCountry([])).toEqual([]);
  });
});

describe('filterClubs', () => {
  const none = { query: '', positions: [], categories: [], country: null };
  it('busca sin tildes ni mayúsculas', () => {
    const clubs = [club({ id: '1', name: 'CLUB ÁGUILA' }), club({ id: '2', name: 'Otro' })];
    expect(filterClubs(clubs, [], { ...none, query: 'aguila' }).map((c) => c.id)).toEqual(['1']);
  });
  it('busca en equipo, país, categoría y anotaciones', () => {
    const clubs = [
      club({ id: 't', team: 'Juvenil' }),
      club({ id: 'p', country: 'Ruritania' }),
      club({ id: 'c', category: 'Segunda' }),
      club({ id: 'n', notes: 'Pide refuerzos' }),
    ];
    expect(filterClubs(clubs, [], { ...none, query: 'juvenil' }).map((c) => c.id)).toEqual(['t']);
    expect(filterClubs(clubs, [], { ...none, query: 'rurit' }).map((c) => c.id)).toEqual(['p']);
    expect(filterClubs(clubs, [], { ...none, query: 'segunda' }).map((c) => c.id)).toEqual(['c']);
    expect(filterClubs(clubs, [], { ...none, query: 'refuerzos' }).map((c) => c.id)).toEqual(['n']);
  });
  it('por posición pasa quien tiene una necesidad abierta que la acepta, también la de cualquier posición', () => {
    const clubs = [club({ id: 'any' }), club({ id: 'cub' }), club({ id: 'del' })];
    const needs = [
      need({ id: '1', clubId: 'any', positions: [] }),
      need({ id: '2', clubId: 'cub', positions: ['MC'], status: 'covered' }),
      need({ id: '3', clubId: 'del', positions: ['DEL'] }),
    ];
    expect(filterClubs(clubs, needs, { ...none, positions: ['MC'] }).map((c) => c.id)).toEqual(['any']);
  });
  it('con varias posiciones pasa quien busca cualquiera de ellas', () => {
    const clubs = [club({ id: 'ld' }), club({ id: 'del' }), club({ id: 'por' })];
    const needs = [
      need({ id: '1', clubId: 'ld', positions: ['LD', 'LI'] }),
      need({ id: '2', clubId: 'del', positions: ['DEL'] }),
      need({ id: '3', clubId: 'por', positions: ['POR'] }),
    ];
    expect(filterClubs(clubs, needs, { ...none, positions: ['LD', 'DEL'] }).map((c) => c.id)).toEqual(['ld', 'del']);
  });
  it('por categoría pasa la de cualquiera de las marcadas, y «Sin categoría» es no tenerla', () => {
    const clubs = [
      club({ id: 'a', category: 'Liga Uno' }),
      club({ id: 'b', category: 'Liga Dos' }),
      club({ id: 'c', category: null }),
    ];
    const ids = (categories: string[]) => filterClubs(clubs, [], { ...none, categories }).map((c) => c.id);
    expect(ids(['Liga Uno'])).toEqual(['a']);
    expect(ids(['Liga Uno', 'Sin categoría'])).toEqual(['a', 'c']);
  });
  it('posición y categoría a la vez: tienen que cumplirse las dos', () => {
    const clubs = [club({ id: 'a', category: 'Liga Uno' }), club({ id: 'b', category: 'Liga Dos' })];
    const needs = [need({ id: '1', clubId: 'a', positions: ['MC'] }), need({ id: '2', clubId: 'b', positions: ['MC'] })];
    expect(
      filterClubs(clubs, needs, { ...none, positions: ['MC'], categories: ['Liga Dos'] }).map((c) => c.id)
    ).toEqual(['b']);
  });
  it('por país es igualdad exacta', () => {
    const clubs = [club({ id: '1', country: 'Ruritania' }), club({ id: '2', country: 'Ruritania Norte' })];
    expect(filterClubs(clubs, [], { ...none, country: 'Ruritania' }).map((c) => c.id)).toEqual(['1']);
  });
});

describe('categoryOptions', () => {
  it('son las del país, de la más alta a la más baja, y las que no conoce detrás, por nombre', () => {
    const clubs = ['Cantera', 'Segunda RFEF', 'Liga Zeta', 'Primera División', 'Primera RFEF', 'Liga Alfa', 'Segunda División'].map(
      (category, i) => club({ id: String(i), country: 'Ruritania', category })
    );
    const otro = club({ id: 'x', country: 'Atlantis', category: 'Serie A' });
    expect(categoryOptions([...clubs, otro, { ...clubs[0], id: 'rep' }], 'Ruritania')).toEqual([
      'Primera División',
      'Segunda División',
      'Primera RFEF',
      'Segunda RFEF',
      'Cantera',
      'Liga Alfa',
      'Liga Zeta',
    ]);
  });
  it('la primera de cada país va antes que la segunda, aunque el alfabeto diga otra cosa', () => {
    const de = (country: string, ...cats: string[]) => cats.map((category) => club({ id: category, country, category }));
    expect(categoryOptions(de('A', '2. Bundesliga', 'Bundesliga'), 'A')).toEqual(['Bundesliga', '2. Bundesliga']);
    expect(categoryOptions(de('I', 'Serie B', 'Serie A'), 'I')).toEqual(['Serie A', 'Serie B']);
  });
  it('si hay clubes sin ella, «Sin categoría» al final', () => {
    const clubs = [club({ id: '1', country: 'R', category: null }), club({ id: '2', country: 'R', category: 'Liga Uno' })];
    expect(categoryOptions(clubs, 'R')).toEqual(['Liga Uno', 'Sin categoría']);
  });
  it('con una sola no hay nada que elegir', () => {
    expect(categoryOptions([club({ country: 'R', category: 'Liga Uno' })], 'R')).toEqual([]);
    expect(categoryOptions([club({ country: 'R', category: null })], 'R')).toEqual([]);
    expect(categoryOptions([], 'R')).toEqual([]);
  });
  it('los clubes sin país tienen las suyas', () => {
    const clubs = [club({ id: '1', country: null, category: 'Liga Uno' }), club({ id: '2', country: null, category: 'Liga Dos' })];
    expect(categoryOptions(clubs, 'Sin país')).toEqual(['Liga Dos', 'Liga Uno']);
  });
});

describe('positionMatch', () => {
  const needs = [
    need({ id: '1', positions: ['LD', 'LI'] }),
    need({ id: '2', positions: ['DEL'] }),
    need({ id: '3', positions: ['POR'], status: 'covered' }),
  ];
  it('separa las marcadas, en el orden del campo, de cuántas más busca', () => {
    expect(positionMatch(needs, ['LD', 'DEL'])).toEqual({ matched: ['DEL', 'LD'], any: false, others: 1 });
  });
  it('lo cubierto no cuenta', () => {
    expect(positionMatch(needs, ['POR'])).toEqual({ matched: [], any: false, others: 3 });
  });
  it('dice si acepta cualquier posición', () => {
    expect(positionMatch([need({ positions: [] }), need({ positions: ['MC'] })], ['LD'])).toEqual({
      matched: [],
      any: true,
      others: 1,
    });
  });
});

describe('namedFirst', () => {
  const clubs = [club({ id: 'any' }), club({ id: 'b' }), club({ id: 'c' })];
  const needs = [
    need({ id: '1', clubId: 'any', positions: [] }),
    need({ id: '2', clubId: 'b', positions: ['LD'] }),
    need({ id: '3', clubId: 'c', positions: [] }),
    need({ id: '4', clubId: 'c', positions: ['LD'] }),
  ];
  it('los de «cualquier posición» van al final y los demás no se mueven', () => {
    expect(namedFirst(clubs, needs, ['LD']).map((c) => c.id)).toEqual(['b', 'c', 'any']);
  });
  it('sin posiciones marcadas, el orden es el que traía', () => {
    expect(namedFirst(clubs, needs, []).map((c) => c.id)).toEqual(['any', 'b', 'c']);
  });
});

describe('filterMarketPlayers', () => {
  const none = { query: '', positions: [] };
  it('busca en nombre, club actual, agente y anotaciones', () => {
    const ps = [
      outside({ id: 'a', name: 'Ñandú Prueba' }),
      outside({ id: 'b', currentClub: 'Club Beta' }),
      outside({ id: 'c', agent: 'Agente Prueba' }),
      outside({ id: 'd', notes: 'Libre en verano' }),
    ];
    expect(filterMarketPlayers(ps, { ...none, query: 'nandu' }).map((p) => p.id)).toEqual(['a']);
    expect(filterMarketPlayers(ps, { ...none, query: 'beta' }).map((p) => p.id)).toEqual(['b']);
    expect(filterMarketPlayers(ps, { ...none, query: 'agente' }).map((p) => p.id)).toEqual(['c']);
    expect(filterMarketPlayers(ps, { ...none, query: 'libre' }).map((p) => p.id)).toEqual(['d']);
  });
  it('por posición pasa quien juega en ella', () => {
    const ps = [outside({ id: 'a', positions: ['DEL', 'MC'] }), outside({ id: 'b', positions: ['POR'] })];
    expect(filterMarketPlayers(ps, { ...none, positions: ['MC'] }).map((p) => p.id)).toEqual(['a']);
    expect(filterMarketPlayers(ps, { ...none, positions: ['MC', 'POR'] }).map((p) => p.id)).toEqual(['a', 'b']);
  });
});

describe('resolveOffer', () => {
  it('resuelve un jugador de PH', () => {
    expect(resolveOffer(offer(), [ph({ id: 'p', name: 'Ana' })], [])).toEqual({ name: 'Ana', kind: 'ph', missing: false });
  });
  it('resuelve un jugador de fuera', () => {
    const o = offer({ target: { kind: 'market', playerId: 'm' } });
    expect(resolveOffer(o, [], [outside({ id: 'm', name: 'Beto' })])).toEqual({ name: 'Beto', kind: 'market', missing: false });
  });
  it('el de PH que ya no está en la lista se marca como ausente', () => {
    expect(resolveOffer(offer(), [], [])).toEqual({ name: 'Jugador que ya no está en la cartera', kind: 'ph', missing: true });
  });
});

describe('playerFacts y FOOT_LABEL', () => {
  it('junta año, pie y altura', () => {
    expect(playerFacts({ birthYear: 2003, foot: 'left', heightCm: 187 })).toBe('2003 · Zurdo · 187 cm');
  });
  it('sin datos es vacío y se saltan los que faltan', () => {
    expect(playerFacts({ birthYear: null })).toBe('');
    expect(playerFacts({ birthYear: 2003, heightCm: 180 })).toBe('2003 · 180 cm');
  });
  it('etiquetas de pie', () => {
    expect(FOOT_LABEL).toEqual({ right: 'Diestro', left: 'Zurdo', both: 'Ambidiestro' });
  });
});

describe('marketClubLabel', () => {
  it('solo el nombre, o nombre y equipo', () => {
    expect(marketClubLabel(club())).toBe('Club Uno');
    expect(marketClubLabel(club({ team: 'Sub-20' }))).toBe('Club Uno · Sub-20');
  });
});

describe('phPlayerMarket', () => {
  const p = ph({ id: 'p', position: 'MC' });
  const needs = [
    need({ id: 'libre' }),
    need({ id: 'ya', positions: ['MC'] }),
    need({ id: 'otra', positions: ['DEL'] }),
    need({ id: 'cubierta', status: 'covered' }),
  ];
  const offers = [
    offer({ id: 'o1', needId: 'ya', target: { kind: 'ph', playerId: 'p' } }),
    offer({ id: 'o2', needId: 'cubierta', target: { kind: 'ph', playerId: 'p' } }),
    offer({ id: 'o3', needId: 'libre', target: { kind: 'market', playerId: 'p' } }),
  ];
  it('en el mercado: su entrada; seeking, las abiertas de su posición sin ofrecer; offeredTo, también las cubiertas', () => {
    const entrada = listing({ portfolioPlayerId: 'p', notes: 'Busca cesión' });
    const r = phPlayerMarket(p, [listing({ portfolioPlayerId: 'otro' }), entrada], needs, offers, []);
    expect(r.listing).toEqual(entrada);
    expect(r.seeking.map((n) => n.id)).toEqual(['libre']);
    expect(r.offeredTo.map((n) => n.id)).toEqual(['ya', 'cubierta']);
  });
  it('su propio club no cuenta entre los que buscan su posición', () => {
    const clubs = [club({ id: 'suyo', name: 'Club Alfa' })];
    const r = phPlayerMarket(p, [listing({ portfolioPlayerId: 'p' })], [need({ id: 'x', clubId: 'suyo' }), need({ id: 'y' })], [], clubs);
    expect(r.seeking.map((n) => n.id)).toEqual(['y']);
  });
  it('fuera del mercado: nadie lo busca, pero lo ofrecido sigue como historial', () => {
    const r = phPlayerMarket(p, [listing({ portfolioPlayerId: 'otro' })], needs, offers, []);
    expect(r.listing).toBeNull();
    expect(r.seeking).toEqual([]);
    expect(r.offeredTo.map((n) => n.id)).toEqual(['ya', 'cubierta']);
  });
});

describe('filterClubs y «Sin país»', () => {
  it('la pestaña «Sin país» deja los clubes sin país', () => {
    const clubs = [club({ id: '1', country: null }), club({ id: '2', country: 'Ruritania' })];
    expect(filterClubs(clubs, [], { query: '', positions: [], categories: [], country: 'Sin país' }).map((c) => c.id)).toEqual(['1']);
  });
});

describe('countryTabs', () => {
  it('España primero, luego por número de clubes y, a igualdad, por nombre', () => {
    const tabs = countryTabs([
      club({ id: '1', country: 'Ruritania' }),
      club({ id: '2', country: 'Ruritania' }),
      club({ id: '3', country: 'Atlantis' }),
      club({ id: '4', country: 'Bélgica' }),
      club({ id: '5', country: 'Bélgica' }),
      club({ id: '6', country: 'España' }),
      club({ id: '7', country: 'Andorra' }),
    ]);
    expect(tabs).toEqual([
      { country: 'España', count: 1 },
      { country: 'Bélgica', count: 2 },
      { country: 'Ruritania', count: 2 },
      { country: 'Andorra', count: 1 },
      { country: 'Atlantis', count: 1 },
    ]);
  });
  it('los clubes sin país van en una última pestaña «Sin país», aunque sean más', () => {
    const tabs = countryTabs([
      club({ id: '1', country: null }),
      club({ id: '2', country: null }),
      club({ id: '3', country: 'Ruritania' }),
    ]);
    expect(tabs).toEqual([
      { country: 'Ruritania', count: 1 },
      { country: 'Sin país', count: 2 },
    ]);
  });
  it('sin clubes no hay pestañas', () => {
    expect(countryTabs([])).toEqual([]);
  });
});

describe('countryTabOf', () => {
  it('la pestaña de un club es su país, y «Sin país» si no lo tiene', () => {
    expect(countryTabOf(club({ country: 'Ruritania' }))).toBe('Ruritania');
    expect(countryTabOf(club({ country: null }))).toBe('Sin país');
    // La misma etiqueta que la pestaña: si no, el enlace no encontraría la suya.
    expect(countryTabs([club({ country: null })])[0].country).toBe(countryTabOf(club({ country: null })));
  });
});

describe('defaultCountryTab', () => {
  it('empieza en España si la hay; si no, en la primera; sin pestañas, en ninguna', () => {
    expect(defaultCountryTab([{ country: 'Ruritania', count: 9 }, { country: 'España', count: 1 }])).toBe('España');
    expect(defaultCountryTab([{ country: 'Ruritania', count: 9 }, { country: 'Atlantis', count: 1 }])).toBe('Ruritania');
    expect(defaultCountryTab([])).toBeNull();
  });
});

// --- Formularios ---------------------------------------------------------------

describe('formulario de club', () => {
  const empty = { name: '', team: '', country: '', category: '', notes: '' };
  it('sin nombre lo pide, también si solo hay espacios', () => {
    expect(validateClubForm(empty)).toEqual({ name: 'Pon el nombre del club.' });
    expect(validateClubForm({ ...empty, name: '   ' })).toEqual({ name: 'Pon el nombre del club.' });
    expect(validateClubForm({ ...empty, name: 'Club Uno' })).toEqual({});
  });
  it('toClubWrite recorta espacios y deja null lo vacío', () => {
    expect(toClubWrite({ name: ' Club Uno ', team: '  ', country: 'Ruritania ', category: '', notes: '  Nota  ' })).toEqual({
      name: 'Club Uno',
      team: null,
      country: 'Ruritania',
      category: null,
      notes: 'Nota',
    });
  });
  it('un país escrito de otra forma se guarda como el que ya existe, para no partir su pestaña', () => {
    const known = ['España', 'Ruritania'];
    expect(canonicalCountry(' espana ', known)).toBe('España');
    expect(canonicalCountry('ESPAÑA', known)).toBe('España');
    expect(canonicalCountry('Atlantis', known)).toBe('Atlantis');
    expect(canonicalCountry('  ', known)).toBe('');
    expect(toClubWrite({ ...empty, name: 'Club Uno', country: 'españa' }, known).country).toBe('España');
    expect(toClubWrite({ ...empty, name: 'Club Uno', country: '' }, known).country).toBeNull();
  });
  it('la categoría se escribe como ya está en otro club de ese país, y solo de ese', () => {
    const known = ['España', 'Ruritania'];
    const clubs = [
      club({ id: '1', country: 'España', category: 'Primera RFEF' }),
      club({ id: '2', country: 'Atlantis', category: 'LIGA UNO' }),
      club({ id: '3', country: 'Atlantis', category: null }),
    ];
    expect(clubCategories(clubs, 'Atlantis')).toEqual(['LIGA UNO']);
    const write = (country: string, category: string) =>
      toClubWrite({ ...empty, name: 'Club Uno', country, category }, known, (c) => clubCategories(clubs, c)).category;
    expect(write('españa', ' primera rfef')).toBe('Primera RFEF');
    expect(write('España', 'Liga Uno')).toBe('Liga Uno');
    expect(write('España', '  ')).toBeNull();
  });
  it('marketCountries da los países que ya hay, una vez cada uno y los de más clubes antes', () => {
    const clubs = [
      club({ id: '1', country: 'Ruritania' }),
      club({ id: '2', country: 'Atlantis' }),
      club({ id: '3', country: 'Atlantis' }),
      club({ id: '4', country: null }),
      club({ id: '5', country: 'España' }),
    ];
    expect(marketCountries(clubs)).toEqual(['España', 'Atlantis', 'Ruritania']);
  });
  it('fromClub y vuelta a escribir sin cambios dan lo mismo', () => {
    const c = club({ team: 'Filial', country: 'Ruritania', category: null, notes: 'Nota' });
    expect(toClubWrite(fromClub(c))).toEqual({
      name: c.name,
      team: c.team,
      country: c.country,
      category: c.category,
      notes: c.notes,
    });
  });
});

describe('formulario de necesidad', () => {
  const base = { positions: [], anyPosition: false, notes: '', conditions: '' };
  it('sin posiciones y sin «Cualquier posición» lo pide', () => {
    expect(validateNeedForm(base)).toEqual({ positions: 'Elige al menos una posición o «Cualquier posición».' });
    expect(validateNeedForm({ ...base, anyPosition: true })).toEqual({});
    expect(validateNeedForm({ ...base, positions: ['MC'] })).toEqual({});
  });
  it('con «Cualquier posición» escribe positions vacío, aunque quedara alguna marcada', () => {
    expect(toNeedWrite({ ...base, anyPosition: true, positions: ['MC'] }, 'c1').positions).toEqual([]);
  });
  it('toNeedWrite lleva el club, ordena las posiciones como el campo, recorta y deja null lo vacío', () => {
    expect(toNeedWrite({ ...base, positions: ['MC', 'DEL'], notes: ' Zurdo ', conditions: '  ' }, 'c1')).toEqual({
      club_id: 'c1',
      positions: ['DEL', 'MC'],
      notes: 'Zurdo',
      conditions: null,
    });
  });
  it('editar no manda el estado: no reabre una que otro marcó cubierta mientras tanto', () => {
    const cubierta = need({ status: 'covered' });
    expect(toNeedWrite(fromNeed(cubierta), cubierta.clubId)).not.toHaveProperty('status');
    expect(fromNeed(cubierta)).not.toHaveProperty('status');
  });
  it('fromNeed y vuelta a escribir sin cambios dan lo mismo, también la de cualquier posición', () => {
    for (const n of [
      need({ positions: ['DEL', 'MC'], notes: 'Nota', conditions: 'Cesión', status: 'covered' }),
      need({ positions: [], notes: null, conditions: null }),
    ]) {
      expect(toNeedWrite(fromNeed(n), n.clubId)).toEqual({
        club_id: n.clubId,
        positions: n.positions,
        notes: n.notes,
        conditions: n.conditions,
      });
    }
    expect(fromNeed(need({ positions: [] })).anyPosition).toBe(true);
  });
  it('una necesidad nueva va detrás de las del club', () => {
    const needs = [need({ id: 'a', clubId: 'c1', sortOrder: 2 }), need({ id: 'b', clubId: 'c2', sortOrder: 9 })];
    expect(nextNeedSortOrder(needs, 'c1')).toBe(3);
    expect(nextNeedSortOrder(needs, 'c3')).toBe(1);
  });
});

describe('formulario de jugador de fuera', () => {
  const base: MarketPlayerForm = {
    name: 'Fuera Prueba',
    positions: ['MC'],
    currentClub: '',
    birthYear: '',
    foot: '',
    heightCm: '',
    agent: '',
    notes: '',
  };
  it('lo opcional vacío es válido', () => {
    expect(validateMarketPlayerForm(base)).toEqual({});
  });
  it('pide nombre y al menos una posición', () => {
    expect(validateMarketPlayerForm({ ...base, name: ' ', positions: [] })).toEqual({
      name: 'Pon el nombre del jugador.',
      positions: 'Elige al menos una posición.',
    });
  });
  it('el año va con cuatro cifras y entre 1950 y 2030', () => {
    expect(validateMarketPlayerForm({ ...base, birthYear: '89' })).toEqual({ birthYear: 'El año va con cuatro cifras.' });
    expect(validateMarketPlayerForm({ ...base, birthYear: '1930' })).toEqual({ birthYear: 'El año va entre 1950 y 2030.' });
    expect(validateMarketPlayerForm({ ...base, birthYear: ' 2004 ' })).toEqual({});
  });
  it('la altura va en centímetros, entre 140 y 220', () => {
    const msg = 'La altura va en centímetros, entre 140 y 220.';
    expect(validateMarketPlayerForm({ ...base, heightCm: '300' })).toEqual({ heightCm: msg });
    expect(validateMarketPlayerForm({ ...base, heightCm: '1,80' })).toEqual({ heightCm: msg });
    expect(validateMarketPlayerForm({ ...base, heightCm: '180' })).toEqual({});
  });
  it('toMarketPlayerWrite recorta, pasa a número y deja null lo vacío', () => {
    expect(
      toMarketPlayerWrite({
        name: ' Fuera Prueba ',
        positions: ['MC', 'DEL'],
        currentClub: ' Club Beta ',
        birthYear: ' 2004 ',
        foot: 'left',
        heightCm: ' 180 ',
        agent: '',
        notes: '   ',
      }),
    ).toEqual({
      name: 'Fuera Prueba',
      positions: ['DEL', 'MC'],
      current_club: 'Club Beta',
      birth_year: 2004,
      foot: 'left',
      height_cm: 180,
      agent: null,
      notes: null,
    });
    expect(toMarketPlayerWrite(base)).toMatchObject({ birth_year: null, foot: null, height_cm: null });
  });
  it('fromMarketPlayer y vuelta a escribir sin cambios dan lo mismo', () => {
    const p = outside({ positions: ['DEL', 'MC'], currentClub: 'Club Beta', birthYear: 2004, foot: 'both', heightCm: 181, agent: 'Agente Prueba', notes: 'Nota' });
    expect(toMarketPlayerWrite(fromMarketPlayer(p))).toEqual({
      name: p.name,
      positions: p.positions,
      current_club: p.currentClub,
      birth_year: p.birthYear,
      foot: p.foot,
      height_cm: p.heightCm,
      agent: p.agent,
      notes: p.notes,
    });
  });
});

describe('formulario de jugador de PH en el mercado', () => {
  const larga = 'x'.repeat(501);
  it('la nota es opcional y va con 500 caracteres como mucho, sin contar los espacios de los bordes', () => {
    expect(validatePhNoteForm(EMPTY_PH_NOTE_FORM)).toEqual({});
    expect(validatePhNoteForm({ notes: `  ${'x'.repeat(500)}  ` })).toEqual({});
    expect(validatePhNoteForm({ notes: larga })).toEqual({ notes: 'La nota va con 500 caracteres como mucho.' });
  });
  it('toPhNoteWrite recorta y deja null lo vacío', () => {
    expect(toPhNoteWrite({ notes: '  Busca cesión ' })).toEqual({ notes: 'Busca cesión' });
    expect(toPhNoteWrite({ notes: '   ' })).toEqual({ notes: null });
  });
  it('fromMarketPhPlayer y vuelta a escribir sin cambios dan lo mismo', () => {
    for (const notes of ['Acaba contrato en junio', null]) {
      expect(toPhNoteWrite(fromMarketPhPlayer(listing({ notes })))).toEqual({ notes });
    }
  });
  it('para ponerlo hay que elegir jugador; la nota se valida igual', () => {
    expect(validatePhAddForm(EMPTY_PH_ADD_FORM)).toEqual({ portfolioPlayerId: 'Elige un jugador de la cartera.' });
    expect(validatePhAddForm({ portfolioPlayerId: 'p1', notes: larga })).toEqual({
      notes: 'La nota va con 500 caracteres como mucho.',
    });
    expect(validatePhAddForm({ portfolioPlayerId: 'p1', notes: '' })).toEqual({});
  });
  it('toPhAddWrite lleva el jugador y la nota recortada, o null', () => {
    expect(toPhAddWrite({ portfolioPlayerId: 'p1', notes: ' Busca cesión ' })).toEqual({
      portfolio_player_id: 'p1',
      notes: 'Busca cesión',
    });
    expect(toPhAddWrite({ portfolioPlayerId: 'p1', notes: '' })).toEqual({ portfolio_player_id: 'p1', notes: null });
  });
});

// Dos responsables editan la misma fila: lo que cada uno manda es solo lo que tocó, así
// no pisa lo que el otro guardó mientras tanto (Minor 1 de la revisión final).
describe('changedFields: al editar se manda solo lo que cambia', () => {
  it('sin cambios no hay nada que mandar', () => {
    const c = club({ team: 'Filial', country: 'Ruritania', category: 'Liga Uno', notes: 'Nota' });
    expect(changedFields(toClubWrite(fromClub(c)), toClubWrite(fromClub(c)))).toEqual({});
  });
  it('cambiar la categoría de un club no lleva las notas que había al abrir', () => {
    const abierto = fromClub(club({ category: 'Liga Uno', notes: 'Nota vieja' }));
    const escrito = { ...abierto, category: 'Liga Dos' };
    expect(changedFields(toClubWrite(abierto), toClubWrite(escrito))).toEqual({ category: 'Liga Dos' });
  });
  it('un espacio de más o el país escrito de otra forma no cuentan como cambio', () => {
    const known = ['Ruritania'];
    const abierto = fromClub(club({ country: 'Ruritania', notes: 'Nota' }));
    const escrito = { ...abierto, country: ' ruritania ', notes: 'Nota  ' };
    expect(changedFields(toClubWrite(abierto, known), toClubWrite(escrito, known))).toEqual({});
  });
  it('vaciar un campo es un cambio, a null', () => {
    const abierto = fromClub(club({ notes: 'Nota' }));
    expect(changedFields(toClubWrite(abierto), toClubWrite({ ...abierto, notes: '  ' }))).toEqual({ notes: null });
  });
  it('en una necesidad, las posiciones se comparan sin orden y el club no se manda nunca', () => {
    const abierto = fromNeed(need({ positions: ['DEL', 'MC'], notes: 'Nota' }));
    const mismo = { ...abierto, positions: ['MC', 'DEL'] as MarketNeed['positions'] };
    expect(changedFields(toNeedWrite(abierto, 'c1'), toNeedWrite(mismo, 'c1'))).toEqual({});
    // Una posición más: van todas, en el orden del campo, pero ni la nota ni el club.
    const otra = { ...abierto, positions: ['MC', 'POR', 'DEL'] as MarketNeed['positions'] };
    expect(changedFields(toNeedWrite(abierto, 'c1'), toNeedWrite(otra, 'c1'))).toEqual({
      positions: ['DEL', 'MC', 'POR'],
    });
  });
  it('pasar una necesidad a «Cualquier posición» manda solo las posiciones, vacías', () => {
    const abierto = fromNeed(need({ positions: ['MC'], conditions: 'Cesión' }));
    const cualquiera = { ...abierto, anyPosition: true, positions: [] };
    expect(changedFields(toNeedWrite(abierto, 'c1'), toNeedWrite(cualquiera, 'c1'))).toEqual({ positions: [] });
  });
  it('en un jugador de fuera, cambiar el año manda solo el año, ya en número', () => {
    const abierto = fromMarketPlayer(outside({ positions: ['DEL', 'MC'], birthYear: 2004, agent: 'Agente Prueba' }));
    const escrito = { ...abierto, birthYear: '2005', positions: ['MC', 'DEL'] as MarketPlayer['positions'] };
    expect(changedFields(toMarketPlayerWrite(abierto), toMarketPlayerWrite(escrito))).toEqual({ birth_year: 2005 });
  });
});

describe('marketErrorMessage', () => {
  it('dice el error de la base en llano', () => {
    expect(marketErrorMessage({ code: '42501' })).toBe('No tienes permiso para cambiar el mercado.');
    expect(marketErrorMessage({ code: '23514' })).toBe('Algún dato no es válido. Revisa el formulario.');
    expect(marketErrorMessage({ code: '23505' })).toBe('Ya estaba apuntado.');
    expect(marketErrorMessage({ code: 'PGRST000' })).toBe('No se ha podido guardar. Inténtalo de nuevo.');
  });
});
