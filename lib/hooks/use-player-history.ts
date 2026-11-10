'use client';

import useSWR from 'swr';
import { createClient } from '@/lib/supabase/client';
import type { PortfolioChange } from '@/lib/utils/campograma';

/** Basta para saber qué ha pasado últimamente; el historial entero sigue en la base. */
const HISTORY_LIMIT = 10;

interface RawChange {
  id: number;
  action: PortfolioChange['action'];
  changes: PortfolioChange['changes'];
  created_at: string;
  actor: { display_name: string | null } | null;
}

async function fetchHistory(playerId: string): Promise<PortfolioChange[]> {
  const { data, error } = await createClient()
    .from('portfolio_changes')
    .select('id, action, changes, created_at, actor:profiles!portfolio_changes_actor_id_fkey(display_name)')
    .eq('player_id', playerId)
    .order('created_at', { ascending: false })
    .limit(HISTORY_LIMIT);
  if (error) throw error;
  return ((data ?? []) as unknown as RawChange[]).map((c) => ({
    id: c.id,
    action: c.action,
    changes: c.changes,
    actorName: c.actor?.display_name ?? null,
    createdAt: c.created_at,
  }));
}

/** La clave empieza por `portfolio`: no se guarda en el equipo (persistent-cache). */
export const playerHistoryKey = (playerId: string) => `portfolio-history:${playerId}`;

export function usePlayerHistory(playerId: string | null) {
  const { data, error, isLoading } = useSWR<PortfolioChange[]>(
    playerId ? playerHistoryKey(playerId) : null,
    () => fetchHistory(playerId!)
  );
  return { changes: data ?? [], error, isLoading };
}
