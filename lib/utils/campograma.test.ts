import { describe, it, expect } from 'vitest';
import {
  availableFilters,
  clubLabel,
  countByCategory,
  countByFilter,
  describeChange,
  EMPTY_PLAYER_FORM,
  emptyFilterText,
  filterCountLabel,
  filterPlayers,
  findDuplicates,
  formFromPlayer,
  hasPlayerChanges,
  isPlayerFormDirty,
  isActiveRow,
  matchesSearch,
  playerPresence,
  portfolioErrorMessage,
  positionCountLabel,
  toInactivePlayer,
  otherCategoriesWithHits,
  PITCH_XY,
  POSITION_LABEL,
  POSITION_LINE,
  POSITION_ORDER,
  POSITION_SHORT,
  POSITIONS,
  rotate,
  sortPlayers,
  splitCoach,
  toPlayerWrite,
  toPortfolioPlayer,
  validatePlayerForm,
  yearLabel,
  type InactivePlayer,
  type PortfolioPlayer,
  type PlayerForm,
  type PortfolioChange,
  type PortfolioPlayerRow,
} from './campograma';

// Jugadores inventados: el repo es público y aquí no entra ningún dato real.
const player = (over: Partial<PortfolioPlayer> = {}): PortfolioPlayer => ({
  id: over.name ?? 'p',
  name: 'Prueba Uno',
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

describe('matchesSearch', () => {
  it('encuentra sin acentos en el nombre', () => {
    expect(matchesSearch(player({ name: 'Prueba Muñoz' }), 'munoz')).toBe(true);
  });
  it('encuentra con acentos aunque el dato no los lleve', () => {
    expect(matchesSearch(player({ name: 'Prueba Munoz' }), 'Muñoz')).toBe(true);
  });
  it('encuentra en el club y en el destino de la cesión', () => {
    expect(matchesSearch(player({ ownerClub: 'Atlético Beta' }), 'atletico')).toBe(true);
    expect(matchesSearch(player({ situation: 'loaned', loanedTo: 'Cádiz Gamma' }), 'cadiz')).toBe(true);
  });
  it('una búsqueda vacía encuentra a todos, y lo que no está no se encuentra', () => {
    expect(matchesSearch(player(), '')).toBe(true);
    expect(matchesSearch(player(), '   ')).toBe(true);
    expect(matchesSearch(player(), 'zzz')).toBe(false);
  });
  it('un jugador sin club no rompe la búsqueda', () => {
    expect(matchesSearch(player({ ownerClub: null }), 'alfa')).toBe(false);
  });
});

describe('countByCategory', () => {
  const players = [
    player({ name: 'Prueba Uno', categoryId: 'cat_a' }),
    player({ name: 'Prueba Dos', categoryId: 'cat_a' }),
    player({ name: 'Otro Tres', categoryId: 'cat_b' }),
  ];
  it('cuenta por categoría sin búsqueda', () => {
    expect(countByCategory(players, '')).toEqual({ cat_a: 2, cat_b: 1 });
  });
  it('con búsqueda cuenta solo las coincidencias, y una categoría sin ninguna da 0', () => {
    expect(countByCategory(players, 'otro')).toEqual({ cat_a: 0, cat_b: 1 });
  });
});

describe('el campo', () => {
  it('las once demarcaciones tienen etiqueta, abreviatura, línea y sitio', () => {
    expect(POSITIONS).toHaveLength(11);
    expect(POSITION_ORDER).toHaveLength(11);
    for (const p of POSITIONS) {
      expect(POSITION_LABEL[p]).toBeTruthy();
      expect(POSITION_SHORT[p]).toBeTruthy();
      expect(POSITION_LINE[p]).toBeTruthy();
      expect(PITCH_XY[p]).toHaveLength(2);
      expect(POSITION_ORDER).toContain(p);
    }
  });
  it('de pie se ataca hacia arriba y el lateral izquierdo va a la izquierda', () => {
    expect(PITCH_XY.DEL[1]).toBeLessThan(PITCH_XY.POR[1]);
    expect(PITCH_XY.LI[0]).toBeLessThan(PITCH_XY.LD[0]);
  });
  it('al tumbarlo se ataca a la derecha, con el lateral izquierdo arriba y el derecho abajo', () => {
    expect(rotate(PITCH_XY.DEL)[0]).toBeGreaterThan(rotate(PITCH_XY.POR)[0]);
    expect(rotate(PITCH_XY.LI)[1]).toBeLessThan(rotate(PITCH_XY.LD)[1]);
  });
});

describe('positionCountLabel', () => {
  it('uno va en singular; ninguno y varios, en plural', () => {
    expect(positionCountLabel('POR', 1)).toBe('Portero, 1 jugador');
    expect(positionCountLabel('MC', 3)).toBe('Mediocentro, 3 jugadores');
    expect(positionCountLabel('DEL', 0)).toBe('Delantero, 0 jugadores');
  });
});

describe('playerPresence', () => {
  const inactive = { ...player({ id: 'baja' }), deactivatedAt: '2026-12-16T10:00:00Z', deactivationReason: 'x' };
  it('en la cartera, de baja o en ninguna de las dos', () => {
    expect(playerPresence('a', [player({ id: 'a' })], [inactive])).toBe('active');
    expect(playerPresence('baja', [player({ id: 'a' })], [inactive])).toBe('inactive');
    expect(playerPresence('otro', [player({ id: 'a' })], [inactive])).toBe('gone');
  });
  it('a quien no recibe la lista de bajas, uno de baja le ha desaparecido', () => {
    expect(playerPresence('baja', [player({ id: 'a' })], [])).toBe('gone');
  });
});

describe('lo que falta se ve como «sin confirmar»', () => {
  it('el año', () => {
    expect(yearLabel(null)).toBe('sin confirmar');
    expect(yearLabel(2003)).toBe("'03");
    expect(yearLabel(1994)).toBe("'94");
  });
  it('el club', () => {
    expect(clubLabel(null)).toBe('sin confirmar');
    expect(clubLabel('Club Alfa')).toBe('Club Alfa');
  });
});

describe('sortPlayers', () => {
  const a = player({ name: 'Ana', birthYear: 2001, ownerClub: 'Zeta', position: 'POR' });
  const b = player({ name: 'Ñaki', birthYear: null, ownerClub: null, position: 'DEL' });
  const c = player({ name: 'Óscar', birthYear: 2005, ownerClub: 'Ávila', position: 'MC' });
  const names = (list: PortfolioPlayer[]) => list.map((p) => p.name);

  it('por nombre, sin que el acento lo mande al final', () => {
    expect(names(sortPlayers([b, c, a], 'name', 1))).toEqual(['Ana', 'Ñaki', 'Óscar']);
    expect(names(sortPlayers([b, c, a], 'name', -1))).toEqual(['Óscar', 'Ñaki', 'Ana']);
  });
  it('por demarcación, en el orden del campo y no por orden alfabético', () => {
    expect(names(sortPlayers([a, b, c], 'position', 1))).toEqual(['Ñaki', 'Óscar', 'Ana']);
  });
  it('el año y el club vacíos van al final en los dos sentidos', () => {
    expect(names(sortPlayers([b, c, a], 'year', 1))).toEqual(['Ana', 'Óscar', 'Ñaki']);
    expect(names(sortPlayers([b, c, a], 'year', -1))).toEqual(['Óscar', 'Ana', 'Ñaki']);
    expect(names(sortPlayers([b, a, c], 'club', 1))).toEqual(['Óscar', 'Ana', 'Ñaki']);
    expect(names(sortPlayers([b, a, c], 'club', -1))).toEqual(['Ana', 'Óscar', 'Ñaki']);
  });
  it('no toca la lista que recibe', () => {
    const list = [c, a];
    sortPlayers(list, 'name', 1);
    expect(list).toEqual([c, a]);
  });
});

describe('los filtros de Lista', () => {
  const cedido = player({ name: 'Cedido', situation: 'loaned', loanedTo: 'Club Beta' });
  const pendiente = player({ name: 'Pendiente', situation: 'pending' });
  const sinClub = player({ name: 'Sin Club', ownerClub: null });
  const normal = player({ name: 'Normal' });
  const cedidoB = player({ name: 'Cedido Otro', situation: 'loaned', loanedTo: 'Club Beta', categoryId: 'cat_b' });
  const todos = [cedido, pendiente, sinClub, normal, cedidoB];
  const deBaja: InactivePlayer = {
    ...player({ name: 'De Baja', situation: 'loaned', loanedTo: 'Club Beta', ownerClub: null }),
    deactivatedAt: '2026-12-16T10:00:00Z',
    deactivationReason: 'x',
  };
  const names = (list: PortfolioPlayer[]) => list.map((p) => p.name);

  it('«De baja» es solo para quien puede recuperar', () => {
    expect(availableFilters(true)).toEqual(['loaned', 'pending', 'noClub', 'inactive']);
    expect(availableFilters(false)).toEqual(['loaned', 'pending', 'noClub']);
  });

  it('cada uno se queda con los suyos, y sin filtro están todos los activos', () => {
    expect(names(filterPlayers(todos, [deBaja], 'loaned'))).toEqual(['Cedido', 'Cedido Otro']);
    expect(names(filterPlayers(todos, [deBaja], 'pending'))).toEqual(['Pendiente']);
    expect(names(filterPlayers(todos, [deBaja], 'noClub'))).toEqual(['Sin Club']);
    expect(filterPlayers(todos, [deBaja], null)).toEqual(todos);
  });

  it('«De baja» enseña a los de baja, y ningún otro filtro los cuenta', () => {
    expect(filterPlayers(todos, [deBaja], 'inactive')).toEqual([deBaja]);
    expect(filterPlayers([], [deBaja], 'loaned')).toEqual([]);
    expect(filterPlayers([], [deBaja], 'noClub')).toEqual([]);
  });

  it('las cuentas son las de la categoría elegida', () => {
    expect(countByFilter(todos, [deBaja], 'cat_a', '')).toEqual({ loaned: 1, pending: 1, noClub: 1, inactive: 1 });
    expect(countByFilter(todos, [deBaja], 'cat_b', '')).toEqual({ loaned: 1, pending: 0, noClub: 0, inactive: 0 });
  });

  it('el filtro y la búsqueda se suman: cada cuenta es lo que se vería al elegirlo', () => {
    expect(countByFilter(todos, [deBaja], 'cat_a', 'beta')).toEqual({ loaned: 1, pending: 0, noClub: 0, inactive: 1 });
    expect(countByFilter(todos, [deBaja], 'cat_a', 'pendiente')).toEqual({
      loaned: 0,
      pending: 1,
      noClub: 0,
      inactive: 0,
    });
  });

  it('cada opción se lee con su cuenta', () => {
    expect(filterCountLabel('noClub', 1)).toBe('Sin club, 1 jugador');
    expect(filterCountLabel('inactive', 0)).toBe('De baja, 0 jugadores');
  });

  it('si los de baja no han cargado, no dice que sean cero (V16)', () => {
    expect(countByFilter(todos, null, 'cat_a', '')).toEqual({ loaned: 1, pending: 1, noClub: 1, inactive: null });
    expect(filterCountLabel('inactive', null)).toBe('De baja, sin cargar');
  });

  it('si se queda sin nadie, lo dice con su nombre', () => {
    expect(emptyFilterText('loaned')).toBe('Nadie en cesión en esta categoría');
    expect(emptyFilterText('pending')).toBe('Nadie pendiente de movimiento en esta categoría');
    expect(emptyFilterText('noClub')).toBe('Nadie sin club en esta categoría');
    expect(emptyFilterText('inactive')).toBe('Nadie de baja en esta categoría');
  });
});

describe('splitCoach', () => {
  it('parte nombre y equipo por la raya', () => {
    expect(splitCoach('Técnico Inventado — Equipo Alfa')).toEqual({
      name: 'Técnico Inventado',
      team: 'Equipo Alfa',
    });
  });
  it('sin raya no hay equipo', () => {
    expect(splitCoach('Técnico Inventado')).toEqual({ name: 'Técnico Inventado', team: null });
  });
});

describe('las filas de la base', () => {
  const row: PortfolioPlayerRow = {
    id: 'id-1',
    name: 'Prueba Uno',
    birth_year: 2003,
    owner_club: 'Club Alfa',
    situation: 'loaned',
    loaned_to: 'Club Beta',
    position: 'MC',
    category_id: 'cat_a',
    photo_url: null,
    division: null,
    deactivated_at: null,
  };

  it('toPortfolioPlayer traduce la fila', () => {
    expect(toPortfolioPlayer(row)).toEqual({
      id: 'id-1',
      name: 'Prueba Uno',
      birthYear: 2003,
      ownerClub: 'Club Alfa',
      situation: 'loaned',
      loanedTo: 'Club Beta',
      position: 'MC',
      categoryId: 'cat_a',
      photoUrl: null,
      division: null,
    });
  });

  it('un jugador de baja no está activo, y uno recuperado sí', () => {
    expect(isActiveRow(row)).toBe(true);
    expect(isActiveRow({ ...row, deactivated_at: '2026-11-04T10:00:00Z' })).toBe(false);
  });
});

describe('otherCategoriesWithHits', () => {
  const categories = ['cat_a', 'cat_b', 'cat_c'].map((id) => ({ id, name: id, shortName: id, coach: null }));

  it('se queda con las demás categorías que tienen coincidencias, sin la elegida', () => {
    const others = otherCategoriesWithHits(categories, { cat_a: 1, cat_b: 3, cat_c: 0 }, 'cat_a');
    expect(others.map((c) => c.id)).toEqual(['cat_b']);
  });
  it('sin coincidencias fuera no hay nada que ofrecer', () => {
    expect(otherCategoriesWithHits(categories, { cat_a: 2 }, 'cat_a')).toEqual([]);
  });
});

describe('el formulario de un jugador', () => {
  const lleno: PlayerForm = {
    ...EMPTY_PLAYER_FORM,
    name: '  Prueba Uno ',
    position: 'MC',
    categoryId: 'cat_a',
  };

  it('pide nombre, demarcación y categoría', () => {
    const errores = validatePlayerForm(EMPTY_PLAYER_FORM);
    expect(Object.keys(errores).sort()).toEqual(['categoryId', 'name', 'position']);
    expect(validatePlayerForm(lleno)).toEqual({});
  });

  it('el año, vacío o de cuatro cifras entre 1930 y 2030', () => {
    for (const malo of ['03', '2003a', '1929', '2031', ' 20 03']) {
      expect(validatePlayerForm({ ...lleno, birthYear: malo }).birthYear).toBeTruthy();
    }
    for (const bueno of ['', '  ', '2003', ' 1994 ']) {
      expect(validatePlayerForm({ ...lleno, birthYear: bueno }).birthYear).toBeUndefined();
    }
  });

  it('cedido pide a dónde', () => {
    expect(validatePlayerForm({ ...lleno, situation: 'loaned' }).loanedTo).toBeTruthy();
    expect(validatePlayerForm({ ...lleno, situation: 'loaned', loanedTo: 'Club Beta' }).loanedTo).toBeUndefined();
  });

  it('lo que se guarda: recortado, lo vacío a nulo, y sin destino si no está cedido', () => {
    expect(toPlayerWrite({ ...lleno, birthYear: ' 2003 ', ownerClub: '  ', loanedTo: 'Club Beta' })).toEqual({
      name: 'Prueba Uno',
      position: 'MC',
      category_id: 'cat_a',
      birth_year: 2003,
      owner_club: null,
      situation: null,
      loaned_to: null,
      division: null,
    });
    expect(toPlayerWrite({ ...lleno, situation: 'loaned', loanedTo: ' Club Beta ' })).toMatchObject({
      situation: 'loaned',
      loaned_to: 'Club Beta',
    });
  });

  it('la foto no la escribe el formulario: editar no borra una puesta aparte', () => {
    const p = player({ photoUrl: 'https://ejemplo.test/a.jpg' });
    const form = formFromPlayer(p);
    expect(toPlayerWrite(form)).not.toHaveProperty('photo_url');
    expect(hasPlayerChanges(p, form)).toBe(false);
  });

  it('una ficha se puede volver a escribir tal cual', () => {
    const p = player({ name: 'Prueba Uno', birthYear: null, ownerClub: null, situation: 'loaned', loanedTo: 'Club Beta' });
    const form = formFromPlayer(p);
    expect(form).toMatchObject({ birthYear: '', ownerClub: '', situation: 'loaned', loanedTo: 'Club Beta' });
    expect(toPlayerWrite(form)).toMatchObject({ birth_year: null, owner_club: null, loaned_to: 'Club Beta' });
  });
});

describe('findDuplicates', () => {
  const filas = [
    { id: 'a', name: 'Prueba Muñoz', birth_year: 2003 },
    { id: 'b', name: 'Prueba Munoz', birth_year: 2004 },
    { id: 'c', name: 'Otra Persona', birth_year: null },
  ];
  const form = (name: string, birthYear: string): PlayerForm => ({ ...EMPTY_PLAYER_FORM, name, birthYear });

  it('mismo nombre sin tildes, mayúsculas ni espacios de más, y mismo año', () => {
    expect(findDuplicates(filas, form('  prueba   MUNOZ ', '2003')).map((f) => f.id)).toEqual(['a']);
  });
  it('mismo nombre con otro año no es duplicado', () => {
    expect(findDuplicates(filas, form('Prueba Muñoz', '2010'))).toEqual([]);
  });
  it('sin año, coincide con quien tampoco lo tiene', () => {
    expect(findDuplicates(filas, form('otra persona', '')).map((f) => f.id)).toEqual(['c']);
  });
  it('al editar, el propio jugador no cuenta', () => {
    expect(findDuplicates(filas, form('Prueba Muñoz', '2003'), 'a')).toEqual([]);
  });
});

describe('describeChange', () => {
  const categorias = [
    { id: 'cat_a', name: 'Categoría A', shortName: 'Cat A', coach: null },
    { id: 'cat_b', name: 'Categoría B', shortName: 'Cat B', coach: null },
  ];
  const cambio = (action: PortfolioChange['action'], changes: PortfolioChange['changes']): PortfolioChange => ({
    id: 1,
    action,
    changes,
    actorName: 'Alguien',
    createdAt: '2026-11-10T10:00:00Z',
  });

  it('un cambio cuenta cada dato, de qué a qué, con sus etiquetas', () => {
    const d = describeChange(
      cambio('update', {
        owner_club: { old: null, new: 'Club Beta' },
        position: { old: 'MC', new: 'DEL' },
        category_id: { old: 'cat_a', new: 'cat_b' },
        situation: { old: null, new: 'pending' },
      }),
      categorias
    );
    expect(d.title).toBe('Cambios');
    expect(d.lines).toEqual([
      'Club: sin confirmar → Club Beta',
      'Demarcación: Mediocentro → Delantero',
      'Categoría: Categoría A → Categoría B',
      'Situación: Ninguna → Movimiento pendiente',
    ]);
  });

  it('el alta, la baja con su motivo y la recuperación tienen su nombre', () => {
    expect(describeChange(cambio('create', { name: { old: null, new: 'Prueba' } }), categorias)).toEqual({
      title: 'Alta',
      lines: [],
    });
    expect(
      describeChange(cambio('deactivate', { deactivation_reason: { old: null, new: 'Se va' } }), categorias)
    ).toEqual({ title: 'Baja', lines: ['Motivo: Se va'] });
    expect(describeChange(cambio('reactivate', {}), categorias).title).toBe('Recuperado');
  });

  it('al acabar una cesión, el destino no queda «sin confirmar»: ya no hay', () => {
    const d = describeChange(
      cambio('update', { situation: { old: 'loaned', new: null }, loaned_to: { old: 'Club Beta', new: null } }),
      categorias
    );
    expect(d.lines).toEqual(['Situación: Cedido → Ninguna', 'Cedido a: Club Beta → —']);
  });

  it('la foto no se enseña como enlace', () => {
    const d = describeChange(cambio('update', { photo_url: { old: null, new: 'https://ejemplo.test/a.jpg' } }), categorias);
    expect(d.lines).toEqual(['Foto: sin foto → con foto']);
  });
});

describe('portfolioErrorMessage', () => {
  it('la baja sin permiso se dice como la dice la base', () => {
    expect(
      portfolioErrorMessage({
        code: '42501',
        message: 'Solo un responsable puede dar de baja o recuperar a un jugador',
      })
    ).toBe('Solo un responsable puede dar de baja o recuperar a un jugador.');
  });
  it('y con el nombre de antes de la 058, también', () => {
    expect(
      portfolioErrorMessage({
        code: '42501',
        message: 'Solo un director puede dar de baja o recuperar a un jugador',
      })
    ).toBe('Solo un director puede dar de baja o recuperar a un jugador.');
  });
  it('la RLS, en llano', () => {
    expect(portfolioErrorMessage({ code: '42501', message: 'new row violates row-level security policy' })).toBe(
      'No tienes permiso para cambiar la cartera.'
    );
  });
  it('un dato que la base no acepta, y lo demás', () => {
    expect(portfolioErrorMessage({ code: '23514', message: 'x' })).toBe('Algún dato no es válido. Revisa el formulario.');
    expect(portfolioErrorMessage({ code: 'XX000', message: 'x' })).toBe('No se ha podido guardar. Inténtalo de nuevo.');
  });
});

describe('toInactivePlayer', () => {
  it('añade cuándo y por qué salió', () => {
    const p = toInactivePlayer({
      id: 'z1',
      name: 'Prueba Baja',
      birth_year: null,
      owner_club: null,
      situation: null,
      loaned_to: null,
      position: 'POR',
      category_id: 'cat_a',
      photo_url: null,
      division: null,
      deactivated_at: '2026-11-10T10:00:00Z',
      deactivation_reason: 'Se va',
    });
    expect(p.deactivatedAt).toBe('2026-11-10T10:00:00Z');
    expect(p.deactivationReason).toBe('Se va');
    expect(p.name).toBe('Prueba Baja');
  });
});

describe('hasPlayerChanges', () => {
  const p = player({ name: 'Prueba Uno', birthYear: 2003, ownerClub: 'Club Alfa' });
  it('el formulario tal cual, o con espacios de más, no cambia nada', () => {
    expect(hasPlayerChanges(p, formFromPlayer(p))).toBe(false);
    expect(hasPlayerChanges(p, { ...formFromPlayer(p), name: ' Prueba Uno  ', ownerClub: 'Club Alfa ' })).toBe(false);
  });
  it('un dato distinto, sí', () => {
    expect(hasPlayerChanges(p, { ...formFromPlayer(p), ownerClub: 'Club Beta' })).toBe(true);
  });
});

describe('isPlayerFormDirty', () => {
  const initial = { ...EMPTY_PLAYER_FORM, categoryId: 'cat-1' };
  it('un alta sin tocar, o con solo espacios, no tiene nada que perder', () => {
    expect(isPlayerFormDirty(null, initial, initial)).toBe(false);
    expect(isPlayerFormDirty(null, initial, { ...initial, name: '   ' })).toBe(false);
  });
  it('un alta con algo escrito, o con otra categoría, sí', () => {
    expect(isPlayerFormDirty(null, initial, { ...initial, name: 'Prueba' })).toBe(true);
    expect(isPlayerFormDirty(null, initial, { ...initial, categoryId: 'cat-2' })).toBe(true);
  });
  it('una edición, solo si cambiaría lo guardado', () => {
    const p = player({ name: 'Prueba Uno', ownerClub: 'Club Alfa' });
    expect(isPlayerFormDirty(p, formFromPlayer(p), formFromPlayer(p))).toBe(false);
    expect(isPlayerFormDirty(p, formFromPlayer(p), { ...formFromPlayer(p), ownerClub: 'Club Beta' })).toBe(true);
  });
});
