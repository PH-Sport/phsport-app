import { describe, it, expect } from 'vitest';
import {
  blockedFor,
  canonicalCountry,
  categoryOptions,
  clubCategories,
  clubLevel,
  changedFields,
  clubSummary,
  marketCountries,
  countryTabOf,
  countryTabs,
  defaultCountryTab,
  filterClubs,
  filterPeople,
  fromClub,
  fromMarketPlayer,
  fromNeed,
  FOOT_LABEL,
  groupByCountry,
  groupPeople,
  isOwnClub,
  marketClubLabel,
  marketErrorMessage,
  namedFirst,
  needAccepts,
  nextNeedSortOrder,
  openNeedsFor,
  offerGroups,
  offersOf,
  stillOfferable,
  OUTSIDE,
  peopleOf,
  playerGroups,
  playerFacts,
  positionMatch,
  resolveOffer,
  seekingClubs,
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

// Los códigos de las categorías de la cartera son los de la 051: no son datos de nadie.
const CATEGORIES = [
  { id: 'elite', shortName: '1ª · 2ªA · Intl' },
  { id: 'rfef', shortName: 'RFEF' },
  { id: 'cantera', shortName: 'Cantera' },
  { id: 'sinconfirmar', shortName: 'Sin confirmar' },
];
const names = (people: { name: string }[]) => people.map((x) => x.name);

describe('peopleOf', () => {
  it('junta la cartera entera y los de fuera, por nombre en castellano', () => {
    const r = peopleOf([ph({ name: 'Zeta', categoryId: 'rfef' }), ph({ name: 'Álvaro' })], [outside({ name: 'Beto' })]);
    expect(names(r)).toEqual(['Álvaro', 'Beto', 'Zeta']);
    expect(r[1]).toMatchObject({ target: { kind: 'market', playerId: 'Beto' }, group: OUTSIDE });
    expect(r[2]).toMatchObject({ target: { kind: 'ph', playerId: 'Zeta' }, group: 'rfef', positions: ['MC'], club: 'Club Alfa' });
  });
  it('lleva los datos que se leen en su fila', () => {
    const [p] = peopleOf([], [outside({ birthYear: 2004, foot: 'left', heightCm: 180, currentClub: 'Club Beta' })]);
    expect(p).toMatchObject({ facts: '2004 · Zurdo · 180 cm', club: 'Club Beta' });
  });
});

describe('clubLevel', () => {
  it('RFEF y cantera son lo suyo; lo demás, también sin categoría, es fútbol profesional', () => {
    expect(clubLevel(club({ category: 'Primera RFEF' }))).toBe('rfef');
    expect(clubLevel(club({ category: 'Segunda RFEF' }))).toBe('rfef');
    expect(clubLevel(club({ category: 'Tercera RFEF' }))).toBe('rfef');
    expect(clubLevel(club({ category: 'Cantera' }))).toBe('cantera');
    expect(clubLevel(club({ category: 'Segunda División' }))).toBe('elite');
    expect(clubLevel(club({ category: null, country: 'Ruritania' }))).toBe('elite');
  });
  it('escrita de otra forma es la misma', () => {
    expect(clubLevel(club({ category: 'primera rfef' }))).toBe('rfef');
    expect(clubLevel(club({ category: 'CANTERA' }))).toBe('cantera');
  });
});

describe('offerGroups', () => {
  const uno = club({ name: 'Club Uno', category: 'Primera RFEF' });
  const gente = peopleOf(
    [
      ph({ name: 'De Rfef', categoryId: 'rfef' }),
      ph({ name: 'De Elite', categoryId: 'elite' }),
      ph({ name: 'De Cantera', categoryId: 'cantera' }),
      ph({ name: 'Otra Posición', categoryId: 'rfef', position: 'POR' }),
    ],
    [outside({ name: 'De Fuera', positions: ['DEL', 'MC'] }), outside({ name: 'Fuera Portero', positions: ['POR'] })],
  );
  it('los de su nivel aparte y los demás por grupos, solo los que juegan ahí', () => {
    const r = offerGroups(uno, need(), gente, [], CATEGORIES);
    expect(names(r.level)).toEqual(['De Rfef']);
    expect(r.rest.map((g) => [g.id, names(g.people)])).toEqual([
      ['elite', ['De Elite']],
      ['cantera', ['De Cantera']],
      [OUTSIDE, ['De Fuera']],
    ]);
  });
  it('un grupo sin nadie no sale', () => {
    const r = offerGroups(uno, need({ positions: ['POR'] }), gente, [], CATEGORIES);
    expect(names(r.level)).toEqual(['Otra Posición']);
    expect(r.rest.map((g) => g.id)).toEqual([OUTSIDE]);
  });
  it('deja fuera a los ya ofrecidos a esa necesidad, pero no a los ofrecidos a otra', () => {
    const offers = [
      offer({ needId: 'n', target: { kind: 'ph', playerId: 'De Rfef' } }),
      offer({ id: 'o2', needId: 'otra', target: { kind: 'ph', playerId: 'De Elite' } }),
    ];
    const r = offerGroups(uno, need(), gente, offers, CATEGORIES);
    expect(r.level).toEqual([]);
    expect(names(r.rest[0].people)).toEqual(['De Elite']);
  });
  it('a un club no se le ofrece quien ya es suyo, sea de PH o de fuera', () => {
    const suyos = peopleOf(
      [ph({ name: 'Suyo', categoryId: 'rfef', ownerClub: 'CLUB UNO' })],
      [outside({ name: 'Suyo De Fuera', currentClub: 'club uno' }), outside({ name: 'Sin Club' })],
    );
    const r = offerGroups(uno, need(), suyos, [], CATEGORIES);
    expect(r.level).toEqual([]);
    expect(r.rest.map((g) => names(g.people))).toEqual([['Sin Club']]);
  });
});

describe('blockedFor', () => {
  const [persona] = peopleOf([ph({ name: 'A', ownerClub: 'Club Alfa' })], []);
  it('dice por qué no se puede ofrecer a alguien que sí sale al buscarlo', () => {
    expect(blockedFor(club(), need(), persona, [])).toBeNull();
    expect(blockedFor(club(), need(), persona, [offer({ target: persona.target })])).toBe('offered');
    expect(blockedFor(club({ name: 'Club Alfa' }), need(), persona, [])).toBe('own');
  });
  it('lo ofrecido a otra necesidad no cuenta, ni el mismo id en el otro tipo', () => {
    expect(blockedFor(club(), need(), persona, [offer({ needId: 'otra', target: persona.target })])).toBeNull();
    expect(blockedFor(club(), need(), persona, [offer({ target: { kind: 'market', playerId: 'A' } })])).toBeNull();
  });
});

describe('stillOfferable', () => {
  const gente = peopleOf([ph({ name: 'A' }), ph({ name: 'B' })], [outside({ name: 'C' })]);
  const marcados = gente.map((p) => p.target);
  it('de los marcados, quita a quien otro ya ofreció, borró o dio de baja', () => {
    expect(stillOfferable(marcados, need(), gente, [])).toEqual(marcados);
    expect(stillOfferable(marcados, need(), gente, [offer({ target: marcados[0] })])).toEqual(marcados.slice(1));
    expect(stillOfferable(marcados, need(), gente.slice(0, 2), [])).toEqual(marcados.slice(0, 2));
  });
  it('si la necesidad ya no está o está cubierta, no queda nadie', () => {
    expect(stillOfferable(marcados, undefined, gente, [])).toEqual([]);
    expect(stillOfferable(marcados, need({ status: 'covered' }), gente, [])).toEqual([]);
  });
});

describe('filterPeople', () => {
  const none = { query: '', positions: [] };
  const gente = peopleOf(
    [ph({ name: 'Ñandú Prueba' }), ph({ name: 'Beto Prueba', position: 'DEL', ownerClub: null })],
    [outside({ name: 'Fuera Prueba', currentClub: 'Club Beta', agent: 'Agente Prueba', notes: 'Muy rápido', positions: ['MC', 'EI'] })],
  );
  it('busca en nombre y club, sin tildes ni mayúsculas, y en los de fuera también en agente y anotaciones', () => {
    expect(names(filterPeople(gente, { ...none, query: 'nandu' }))).toEqual(['Ñandú Prueba']);
    expect(names(filterPeople(gente, { ...none, query: 'club alfa' }))).toEqual(['Ñandú Prueba']);
    for (const query of ['beta', 'agente', 'RAPIDO']) {
      expect(names(filterPeople(gente, { ...none, query }))).toEqual(['Fuera Prueba']);
    }
  });
  it('sin club, «sin confirmar» no cuenta como club', () => {
    expect(filterPeople(gente, { ...none, query: 'sin confirmar' })).toEqual([]);
  });
  it('por posición pasa quien juega en alguna de las marcadas', () => {
    expect(names(filterPeople(gente, { ...none, positions: ['DEL'] }))).toEqual(['Beto Prueba']);
    expect(names(filterPeople(gente, { ...none, positions: ['DEL', 'EI'] }))).toEqual(['Beto Prueba', 'Fuera Prueba']);
  });
  it('sin filtro, todos', () => {
    expect(filterPeople(gente, none)).toHaveLength(3);
  });
});

describe('playerGroups y groupPeople', () => {
  const gente = peopleOf(
    [ph({ name: 'A', categoryId: 'rfef' }), ph({ name: 'B', categoryId: 'rfef' }), ph({ name: 'C', categoryId: 'sinconfirmar' })],
    [],
  );
  it('un grupo por nivel con su número; «De fuera» sale siempre, y «Sin confirmar» al final', () => {
    expect(playerGroups(gente, CATEGORIES)).toEqual([
      { id: 'rfef', label: 'RFEF', count: 2 },
      { id: OUTSIDE, label: 'De fuera', count: 0 },
      { id: 'sinconfirmar', label: 'Sin confirmar', count: 1 },
    ]);
  });
  it('una categoría nueva en la base sale con el nombre que tenga allí', () => {
    const otra = peopleOf([ph({ name: 'A', categoryId: 'femenino' })], []);
    expect(playerGroups(otra, [{ id: 'femenino', shortName: 'Femenino' }]).map((g) => g.label)).toEqual(['De fuera', 'Femenino']);
  });
  it('al buscar, cada uno en su grupo, sin los vacíos', () => {
    expect(groupPeople(gente, CATEGORIES).map((g) => [g.id, names(g.people)])).toEqual([
      ['rfef', ['A', 'B']],
      ['sinconfirmar', ['C']],
    ]);
  });
});

describe('seekingClubs', () => {
  const clubs = [
    club({ id: 'alto', name: 'Alto', category: 'Primera División' }),
    club({ id: 'bajo', name: 'Bajo', category: 'Primera RFEF' }),
    club({ id: 'general', name: 'General', category: 'Primera RFEF' }),
    club({ id: 'suyo', name: 'Club Alfa', category: 'Primera RFEF' }),
  ];
  const needs = [
    need({ id: 'a', clubId: 'alto' }),
    need({ id: 'b', clubId: 'bajo' }),
    need({ id: 'g', clubId: 'general', positions: [] }),
    need({ id: 's', clubId: 'suyo' }),
  ];
  const [deRfef] = peopleOf([ph({ name: 'A', categoryId: 'rfef' })], []);
  const ids = (r: { club: MarketClub }[]) => r.map((x) => x.club.id);

  it('los de su nivel antes, y entre ellos los que piden su posición por su nombre; su club no sale', () => {
    expect(ids(seekingClubs(deRfef, needs, clubs, []))).toEqual(['bajo', 'general', 'alto']);
  });
  it('uno de fuera no tiene nivel: por si lo piden por su nombre y por orden', () => {
    const [deFuera] = peopleOf([], [outside()]);
    expect(ids(seekingClubs(deFuera, needs, clubs, []))).toEqual(['alto', 'bajo', 'suyo', 'general']);
  });
  it('un club que busca dos veces sale una, por la necesidad que dice su posición', () => {
    const dos = [need({ id: 'cualquiera', clubId: 'bajo', positions: [], sortOrder: 1 }), need({ id: 'exacta', clubId: 'bajo', sortOrder: 2 })];
    expect(seekingClubs(deRfef, dos, clubs, []).map((x) => x.need.id)).toEqual(['exacta']);
  });
  it('si ya se le ofreció, lo lleva, aunque fuera por otra de sus necesidades abiertas', () => {
    const dos = [need({ id: 'x', clubId: 'bajo' }), need({ id: 'y', clubId: 'bajo', sortOrder: 1 })];
    const [r] = seekingClubs(deRfef, dos, clubs, [offer({ id: 'o', needId: 'y', target: deRfef.target })]);
    expect(r.offer?.id).toBe('o');
  });
  it('lo que se ofreció a una ya cubierta no quita la que está abierta', () => {
    const dos = [need({ id: 'x', clubId: 'bajo' }), need({ id: 'vieja', clubId: 'bajo', status: 'covered' })];
    const [r] = seekingClubs(deRfef, dos, clubs, [offer({ needId: 'vieja', target: deRfef.target })]);
    expect(r).toMatchObject({ need: { id: 'x' }, offer: null });
  });
});

describe('offersOf', () => {
  it('a quién se le ofreció, también lo cubierto, y sin lo de otros', () => {
    const clubs = [club({ id: 'z', name: 'Zeta' }), club({ id: 'b', name: 'Beta' })];
    const needs = [need({ id: 'nz', clubId: 'z' }), need({ id: 'nb', clubId: 'b', status: 'covered' })];
    const target = { kind: 'ph' as const, playerId: 'p' };
    const offers = [
      offer({ id: '1', needId: 'nz', target }),
      offer({ id: '2', needId: 'nb', target }),
      offer({ id: '3', needId: 'nz', target: { kind: 'market', playerId: 'p' } }),
      offer({ id: '4', needId: 'borrada', target }),
    ];
    expect(offersOf(target, needs, clubs, offers).map((x) => [x.club.name, x.offer.id])).toEqual([
      ['Beta', '2'],
      ['Zeta', '1'],
    ]);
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
