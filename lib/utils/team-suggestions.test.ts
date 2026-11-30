import { describe, it, expect } from 'vitest';
import { buildTeamNames, suggestTeams } from './team-suggestions';

/** Repite una forma `n` veces, como si se hubiera escrito en `n` diseños. */
function times(text: string, n: number): string[] {
  return Array.from({ length: n }, () => text);
}

function names(spellings: string[]): string[] {
  return buildTeamNames(spellings).map((t) => t.name);
}

describe('buildTeamNames', () => {
  it('ordena de más a menos usado y suma todas las formas', () => {
    const teams = buildTeamNames([...times('GETAFE B', 3), ...times('LUGO', 2), 'CD LUGO', 'CD LUGO']);
    expect(teams.map((t) => [t.name, t.count])).toEqual([
      ['CD LUGO', 4],
      ['GETAFE B', 3],
    ]);
  });

  it('mayúsculas, tildes, signos y espacios no hacen otro equipo', () => {
    expect(names(['MIRANDÉS', 'MIRANDÉS', 'MIRANDES', 'Mirandés', 'ESPANYOL.  B', 'ESPANYOL B'])).toEqual([
      'MIRANDÉS',
      'ESPANYOL B',
    ]);
  });

  it('la categoría se escribe de varias formas', () => {
    expect(names(['VILLARREAL SUB 19', 'VILLARREAL U19', 'VILLARREAL SUB19', 'GRANADA U 19'])).toEqual([
      'VILLARREAL SUB 19',
      'GRANADA U 19',
    ]);
  });

  it('las abreviaturas cuentan como la palabra entera', () => {
    expect(
      names(['ATLETICO MADRILEÑO', 'ATLETICO MADRILEÑO', 'ATL. MADRILEÑO', 'AT. MALAGUEÑO', 'ATLETICO MALAGUEÑO', 'D. FABRIL', 'DEPORTIVO FABRIL', 'BENFICA II', 'BENFICA B'])
    ).toEqual(['ATLETICO MADRILEÑO', 'ATLETICO MALAGUEÑO', 'BENFICA II', 'DEPORTIVO FABRIL']);
  });

  it('las siglas del club no hacen otro equipo', () => {
    expect(names(['CD LUGO', 'LUGO', 'CÓRDOBA CF', 'CORDOBA', 'CORDOBA', 'AD CEUTA FC', 'CEUTA'])).toEqual([
      'CORDOBA',
      'AD CEUTA FC',
      'CD LUGO',
    ]);
  });

  it('pero si el mismo nombre lleva siglas que no encajan, son clubes distintos', () => {
    const teams = names(['UD LOGROÑES', 'SD LOGROÑES', 'LOGROÑES', 'XEREZ DFC', 'XEREZ CD']);
    expect(teams).toHaveLength(5);
  });

  it('el filial y las categorías siguen siendo otros equipos', () => {
    expect(names(['GETAFE', 'GETAFE B', 'ESPAÑA U17', 'ESPAÑA U19'])).toHaveLength(4);
  });

  it('junta los alias y enseña la forma del equipo, no la del alias', () => {
    const teams = buildTeamNames([...times('MADRID C', 5), 'REAL MADRID C', ...times('CULTU', 3), 'CULTURAL LEONESA']);
    expect(teams.map((t) => [t.name, t.count])).toEqual([
      ['REAL MADRID C', 6],
      ['CULTURAL LEONESA', 4],
    ]);
  });

  it('las erratas conocidas se juntan con la forma buena', () => {
    expect(names([...times('MIRANDÉS', 5), 'MIRNADÉS', ...times('PONTEVEDRA', 3), 'PONT4EVEDRA'])).toEqual([
      'MIRANDÉS',
      'PONTEVEDRA',
    ]);
  });

  it('nada se junta solo por parecerse', () => {
    expect(names([...times('MARBELLA', 4), 'Marsella', ...times('ARSENAL', 2), 'UD ARENAL'])).toHaveLength(4);
  });

  it('en un empate se enseña la forma en mayúsculas y completa', () => {
    expect(names(['BILBAO ATH.', 'BILBAO ATHLETIC', 'Struga', 'STRUGA'])).toEqual(['BILBAO ATHLETIC', 'STRUGA']);
  });

  it('el relleno sin letras no es un equipo', () => {
    expect(names(['.', ' ', 'CD', 'IBIZA'])).toEqual(['IBIZA']);
  });
});

describe('suggestTeams', () => {
  const TEAMS = buildTeamNames([
    ...times('GETAFE B', 9),
    ...times('VILLARREAL B', 8),
    ...times('REAL MADRID C', 7),
    ...times('MADRID C', 3),
    ...times('ATLETICO C', 6),
    'ATLETICO MADRID C',
    ...times('CD LUGO', 5),
    ...times('ATL. MADRILEÑO', 4),
    ...times('GETAFE', 2),
  ]);
  const suggest = (value: string) => suggestTeams(TEAMS, value).map((t) => t.name);

  it('con menos de dos letras no sugiere nada', () => {
    expect(suggest('')).toEqual([]);
    expect(suggest('g')).toEqual([]);
  });

  it('busca por principio de palabra, sin tildes ni mayúsculas', () => {
    expect(suggest('ge')).toEqual(['GETAFE B', 'GETAFE']);
    expect(suggest('lugo')).toEqual(['CD LUGO']);
    expect(suggest('ugo')).toEqual([]);
  });

  it('cada equipo sale una sola vez aunque se haya escrito de varias formas', () => {
    expect(suggest('real madrid c')).toEqual(['REAL MADRID C']);
  });

  it('encuentra por cualquiera de sus formas, pero antes lo que encaja con el nombre que se ve', () => {
    expect(suggest('madrid c')).toEqual(['REAL MADRID C', 'ATLETICO C']);
    expect(suggest('atletico mad')).toEqual(['ATL. MADRILEÑO', 'ATLETICO C']);
    expect(suggest('atl madr')).toEqual(['ATL. MADRILEÑO', 'ATLETICO C']);
  });

  it('primero los que empiezan por lo escrito, luego el resto', () => {
    expect(suggest('c')).toEqual([]);
    expect(suggest('re')).toEqual(['REAL MADRID C']);
    expect(suggest('b')).toEqual([]);
    expect(suggest('villarreal b')).toEqual(['VILLARREAL B']);
  });

  it('como mucho seis', () => {
    const many = buildTeamNames(Array.from({ length: 10 }, (_, i) => `EQUIPO ${String.fromCharCode(65 + i)}${String.fromCharCode(65 + i)}`));
    expect(suggestTeams(many, 'equipo')).toHaveLength(6);
  });
});
