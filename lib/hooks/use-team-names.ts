'use client';

import useSWR from 'swr';
import { createClient } from '@/lib/supabase/client';
import { buildTeamNames, type TeamName } from '@/lib/utils/team-suggestions';

/** La API devuelve como mucho mil filas por petición: se piden por páginas. */
const PAGE_SIZE = 1000;
/** Tope por si algo fallara: diez páginas son años de matchdays. */
const MAX_PAGES = 10;

async function fetchTeamNames(): Promise<TeamName[]> {
  const supabase = createClient();
  const spellings: string[] = [];
  let from = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase
      .from('designs')
      .select('match_home, match_away')
      .eq('type', 'matchday')
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = (data ?? []) as { match_home: string | null; match_away: string | null }[];
    // Se para con una página vacía y no con una corta: si el servidor tuviera
    // un tope menor que PAGE_SIZE, cortar ahí dejaría equipos fuera sin avisar.
    if (rows.length === 0) break;
    for (const row of rows) {
      if (row.match_home) spellings.push(row.match_home);
      if (row.match_away) spellings.push(row.match_away);
    }
    from += rows.length;
  }
  return buildTeamNames(spellings);
}

/**
 * Equipos ya escritos en los matchdays, para sugerir al crear diseños. Una sola
 * carga por sesión aunque haya varias tarjetas abiertas. Si falla, los campos
 * siguen siendo texto libre y no se avisa: crear el diseño no depende de esto.
 */
export function useTeamNames(): TeamName[] {
  const { data } = useSWR<TeamName[]>('team-names', fetchTeamNames, {
    revalidateOnFocus: false,
  });
  return data ?? [];
}
