import useSWR from 'swr';
import { format } from 'date-fns';
import { createClient } from '@/lib/supabase/client';
import { assignableProfiles } from '@/lib/services/profiles/assignable';
import { useAuth } from '@/lib/auth/auth-context';
import { viewModeFor } from '@/lib/utils/access';
import type { Design } from '@/lib/types/design';
import {
  groupTeamWeek,
  idsOutsideTeam,
  toTeamDesigner,
  type DesignerWithDesigns,
  type TeamProfileRow,
} from '@/lib/utils/team-week';
import { endOfDayInTeamZone, startOfDayInTeamZone } from '@/lib/utils/week';

export type { DesignerWithDesigns };

const PROFILE_COLUMNS = 'id, full_name, display_name, avatar_url, weekly_capacity';

interface TeamWeek {
  /** Quien recibe diseños y, además, quien ya no los recibe pero tiene alguno esa semana. */
  designers: DesignerWithDesigns[];
  /** Los de la semana sin diseñador (nunca lo tuvieron o se fue). */
  unassigned: Design[];
}

interface UseTeamDataReturn {
  designers: DesignerWithDesigns[];
  unassigned: Design[];
  isLoading: boolean;
  error: Error | null;
  mutate: () => void;
}

const fetchTeamData = async ([, weekStart, weekEnd]: [string, Date, Date]): Promise<TeamWeek> => {
  const supabase = createClient();

  // 1. Quien recibe diseños en el reparto
  const { data: designersData, error: designersError } = await assignableProfiles<TeamProfileRow>(
    supabase,
    PROFILE_COLUMNS
  );

  if (designersError) throw designersError;

  // 2. Get designs for the week
  const { data: designsData, error: designsError } = await supabase
    .from('designs')
    .select('*')
    // Una fecha sin hora la lee la base en hora universal: se le pasan los instantes
    // en que empieza y acaba la semana en España (F2.5).
    .gte('deadline_at', startOfDayInTeamZone(format(weekStart, 'yyyy-MM-dd')).toISOString())
    .lte('deadline_at', endOfDayInTeamZone(format(weekEnd, 'yyyy-MM-dd')).toISOString());

  if (designsError) throw designsError;

  // 3. Quien ya no reparte pero tiene diseños esta semana (V6). Casi nunca hay nadie, y
  // entonces no se pide nada más.
  const team = designersData ?? [];
  const designs = (designsData ?? []) as Design[];
  const outsideIds = idsOutsideTeam(team, designs);
  let outside: TeamProfileRow[] = [];
  if (outsideIds.length > 0) {
    const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).in('id', outsideIds);
    if (error) throw error;
    outside = data ?? [];
  }

  return groupTeamWeek(team, outside, designs);
};

export function useTeamData(weekStart: Date, weekEnd: Date): UseTeamDataReturn {
  const { profile, status } = useAuth();
  const isManager = status === 'AUTHENTICATED' && viewModeFor(profile) === 'manager';

  const { data, error, isLoading, mutate } = useSWR<TeamWeek>(
    // Solo la cara de gestión pide la semana del equipo.
    isManager ? ['team-data', weekStart, weekEnd] : null,
    fetchTeamData
  );

  return {
    designers: data?.designers ?? [],
    unassigned: data?.unassigned ?? [],
    isLoading,
    error: error ?? null,
    mutate,
  };
}

/**
 * Una persona suelta, para su página en una semana en la que ni reparte ni tiene diseños:
 * ahí `useTeamData` no la trae, y sin esto, al pasar de semana, su página decía que no
 * está en el equipo. Con `id` nulo no pide nada.
 */
export function useTeamMember(id: string | null) {
  const { profile, status } = useAuth();
  const isManager = status === 'AUTHENTICATED' && viewModeFor(profile) === 'manager';

  const { data, isLoading } = useSWR<DesignerWithDesigns | null>(
    isManager && id ? ['team-member', id] : null,
    async ([, memberId]: [string, string]) => {
      const { data: row, error } = await createClient()
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', memberId)
        .maybeSingle();
      if (error) throw error;
      return row && toTeamDesigner(row);
    }
  );
  return { member: data ?? null, isLoading };
}
