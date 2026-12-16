/**
 * La semana del equipo: quién sale y con qué diseños. Aparte del hook para poder probar
 * quién entra, que es lo que fallaba: los diseños de quien ya no reparte se descartaban
 * al agrupar y no estaban en ninguna parte de Semana (V6 de `fallos-fichados.md`).
 */

import type { Design } from '@/lib/types/design';
import { DEFAULT_WEEKLY_CAPACITY } from './workload';

/** Lo que se lee de `profiles` para una placa. */
export interface TeamProfileRow {
  id: string;
  full_name: string | null;
  display_name: string | null;
  avatar_url: string | null;
  weekly_capacity: number | null;
}

export interface DesignerWithDesigns {
  id: string;
  full_name: string;
  display_name: string;
  avatar_url?: string | null;
  weekly_capacity: number;
  designs: Design[];
}

export function toTeamDesigner(row: TeamProfileRow, designs: Design[] = []): DesignerWithDesigns {
  return {
    id: row.id,
    full_name: row.full_name || 'Sin nombre',
    display_name: row.display_name || row.full_name || 'Sin nombre',
    avatar_url: row.avatar_url ?? undefined,
    weekly_capacity: row.weekly_capacity ?? DEFAULT_WEEKLY_CAPACITY,
    designs,
  };
}

/** Quien tiene diseños y no está en el reparto: hay que pedir sus datos aparte. */
export function idsOutsideTeam(
  team: Pick<TeamProfileRow, 'id'>[],
  designs: Pick<Design, 'designer_id'>[]
): string[] {
  const inTeam = new Set(team.map((p) => p.id));
  return [...new Set(designs.flatMap((d) => (d.designer_id && !inTeam.has(d.designer_id) ? [d.designer_id] : [])))];
}

/**
 * Primero quien reparte, tenga o no diseños; detrás, por nombre, los de fuera del reparto
 * (`outside`, solo los que tienen alguno). Lo que no es de nadie va en `unassigned`.
 */
export function groupTeamWeek(
  team: TeamProfileRow[],
  outside: TeamProfileRow[],
  designs: Design[]
): { designers: DesignerWithDesigns[]; unassigned: Design[] } {
  const plate = (row: TeamProfileRow) => toTeamDesigner(row, designs.filter((d) => d.designer_id === row.id));
  return {
    designers: [
      ...team.map(plate),
      ...outside.map(plate).sort((a, b) => a.display_name.localeCompare(b.display_name, 'es')),
    ],
    unassigned: designs.filter((d) => !d.designer_id),
  };
}
