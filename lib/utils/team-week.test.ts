import { describe, expect, it } from 'vitest';
import type { Design } from '@/lib/types/design';
import { groupTeamWeek, idsOutsideTeam, type TeamProfileRow } from './team-week';

const persona = (id: string, extra: Partial<TeamProfileRow> = {}): TeamProfileRow => ({
  id,
  full_name: `${id} Inventado`,
  display_name: id,
  avatar_url: null,
  weekly_capacity: 8,
  ...extra,
});
const diseno = (id: string, designer_id: string | null) => ({ id, designer_id }) as Design;

describe('idsOutsideTeam', () => {
  it('quien tiene diseños y no está en el reparto, una vez cada uno', () => {
    const disenos = [diseno('d1', 'ana'), diseno('d2', 'pau'), diseno('d3', 'pau'), diseno('d4', null)];
    expect(idsOutsideTeam([persona('ana')], disenos)).toEqual(['pau']);
  });

  it('nadie, si todo es de quien reparte o está sin asignar', () => {
    expect(idsOutsideTeam([persona('ana')], [diseno('d1', 'ana'), diseno('d2', null)])).toEqual([]);
  });
});

describe('groupTeamWeek', () => {
  it('quien reparte sale siempre, con sus diseños o sin ninguno', () => {
    const { designers } = groupTeamWeek([persona('ana'), persona('bea')], [], [diseno('d1', 'ana')]);
    expect(designers.map((d) => [d.id, d.designs.map((x) => x.id)])).toEqual([
      ['ana', ['d1']],
      ['bea', []],
    ]);
  });

  it('quien ya no reparte sale con sus diseños, detrás y por nombre (V6)', () => {
    const { designers } = groupTeamWeek(
      [persona('zoe')],
      [persona('pau'), persona('óscar')],
      [diseno('d1', 'pau'), diseno('d2', 'óscar'), diseno('d3', 'zoe')]
    );
    expect(designers.map((d) => [d.id, d.designs.length])).toEqual([
      ['zoe', 1],
      ['óscar', 1],
      ['pau', 1],
    ]);
  });

  it('lo que no es de nadie va aparte', () => {
    const { designers, unassigned } = groupTeamWeek([persona('ana')], [], [diseno('d1', null)]);
    expect(unassigned.map((d) => d.id)).toEqual(['d1']);
    expect(designers[0].designs).toEqual([]);
  });

  it('sin nombre corto ni capacidad apuntada, los de siempre', () => {
    const { designers } = groupTeamWeek([persona('ana', { display_name: null, weekly_capacity: null })], [], []);
    expect(designers[0]).toMatchObject({ display_name: 'ana Inventado', weekly_capacity: 10 });
  });
});
