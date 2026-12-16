'use client';

import useSWR from 'swr';
import { createClient } from '@/lib/supabase/client';
import { assignableProfiles } from '@/lib/services/profiles/assignable';
import type { Design } from '@/lib/types/design';
import { normalizeProfile, PROFILE_ROLES_EMBED, type ProfileRole, type RawProfileRoles } from '@/lib/utils/access';
import type { DesignerLike } from '@/lib/utils/designer-display';
import { idsOutsideTeam } from '@/lib/utils/team-week';
import { DEFAULT_WEEKLY_CAPACITY } from '@/lib/utils/workload';

type DesignerRow = {
  id: string;
  full_name: string | null;
  display_name: string | null;
  avatar_url: string | null;
  weekly_capacity: number | null;
} & RawProfileRoles;

export interface Designer {
  id: string;
  /** Nombre completo (Nombre + Primer apellido). Gestión / compat. */
  name: string;
  /** Nombre corto para el día a día (alias || given_name). */
  displayName: string;
  avatar_url?: string;
  /** Sus roles: «Ver como» los copia para simular su cara de la app. */
  roles: ProfileRole[];
  /** Cuánto peso puede llevar en una semana; con él se decide la sobrecarga. */
  weekly_capacity: number;
}

async function fetchDesigners(): Promise<Designer[]> {
  const supabase = createClient();
  // Quien tiene el permiso de recibir asignaciones, bajo la RLS del llamante.
  const { data, error } = await assignableProfiles<DesignerRow>(
    supabase,
    `id, full_name, display_name, avatar_url, weekly_capacity, ${PROFILE_ROLES_EMBED}`
  );

  if (error) throw error;

  return (data || []).map((raw) => {
    const p = normalizeProfile(raw);
    return {
      id: p.id,
      name: p.full_name || 'Sin nombre',
      displayName: p.display_name || p.full_name || 'Sin nombre',
      avatar_url: p.avatar_url ?? undefined,
      roles: p.roles,
      weekly_capacity: raw.weekly_capacity ?? DEFAULT_WEEKLY_CAPACITY,
    };
  });
}

/**
 * Lista de quien recibe diseños. Key SWR compartida ('designers') → una sola
 * query por sesión aunque el hook se monte varias veces en la misma página
 * (toolbar, detail sheet, diálogo de crear). Antes era useEffect+fetch sin caché → N queries.
 */
export function useDesigners() {
  const { data, error, isLoading } = useSWR<Designer[]>('designers', fetchDesigners);

  return {
    designers: data ?? [],
    loading: isLoading,
    error: error ? 'No se han podido cargar los diseñadores' : null,
  };
}

async function fetchOutside([, ids]: [string, string]): Promise<DesignerLike[]> {
  const { data, error } = await createClient()
    .from('profiles')
    .select('id, full_name, display_name, avatar_url')
    .in('id', ids.split(','));
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.full_name || 'Sin nombre',
    displayName: p.display_name || p.full_name || 'Sin nombre',
    avatar_url: p.avatar_url,
  }));
}

/**
 * Quien tiene alguno de estos diseños y ya no recibe: `useDesigners` no lo trae, y sus
 * diseños salían «Sin asignar» (F1.14). Va aparte, y no dentro de esa lista, porque es
 * para decir su nombre: de la otra salen las opciones del reparto. Casi nunca hay nadie, y
 * entonces no se pide nada.
 */
export function useOutsideDesigners(designs: Pick<Design, 'designer_id'>[]) {
  const { designers, loading } = useDesigners();
  const ids = loading ? [] : idsOutsideTeam(designers, designs).sort();
  const { data, isLoading } = useSWR<DesignerLike[]>(
    ids.length > 0 ? ['designers-outside', ids.join(',')] : null,
    fetchOutside
  );
  return {
    // SWR sigue dando los de antes al cambiar de diseño (`keepPreviousData`): sin filtrar,
    // el de la ficha anterior saldría como opción en la siguiente.
    outside: (data ?? []).filter((d) => ids.includes(d.id)),
    loading: loading || isLoading,
  };
}
