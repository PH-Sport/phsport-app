'use client';

import useSWR from 'swr';
import { createClient } from '@/lib/supabase/client';
import {
  isActiveRow,
  toInactivePlayer,
  toPortfolioPlayer,
  type InactivePlayer,
  type PortfolioCategory,
  type PortfolioPlayer,
  type PortfolioPlayerRow,
} from '@/lib/utils/campograma';

const PLAYER_COLUMNS =
  'id, name, birth_year, owner_club, situation, loaned_to, position, category_id, photo_url, division, deactivated_at';

interface Portfolio {
  players: PortfolioPlayer[];
  categories: PortfolioCategory[];
}

async function fetchPortfolio(): Promise<Portfolio> {
  const supabase = createClient();
  const [players, categories] = await Promise.all([
    supabase.from('portfolio_players').select(PLAYER_COLUMNS).is('deactivated_at', null).order('name'),
    supabase.from('portfolio_categories').select('id, name, short_name, coach').order('sort_order'),
  ]);
  if (players.error) throw players.error;
  if (categories.error) throw categories.error;
  return {
    // La consulta ya deja fuera a los de baja; esto es lo que garantiza que nunca
    // lleguen a la pantalla aunque alguien la cambie al traer la lista de bajas.
    players: ((players.data ?? []) as PortfolioPlayerRow[]).filter(isActiveRow).map(toPortfolioPlayer),
    categories: (categories.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      shortName: c.short_name,
      coach: c.coach,
    })),
  };
}

/** La cartera del campograma. La base solo se la da a quien es de Agentes (RLS, 051 y 053). */
export function usePortfolio() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<Portfolio>('portfolio', fetchPortfolio);
  return {
    players: data?.players ?? [],
    categories: data?.categories ?? [],
    isLoading,
    /** Cargada y sin recarga en marcha: quien no esté es que ya no está. */
    settled: data !== undefined && !isValidating,
    error,
    retry: () => void mutate(),
  };
}

async function fetchInactive(): Promise<InactivePlayer[]> {
  const { data, error } = await createClient()
    .from('portfolio_players')
    .select(`${PLAYER_COLUMNS}, deactivation_reason`)
    .not('deactivated_at', 'is', null)
    .order('deactivated_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as (PortfolioPlayerRow & { deactivated_at: string; deactivation_reason: string })[]).map(
    toInactivePlayer
  );
}

/** Los de baja, solo para quien puede recuperarlos: a nadie más le sirve la lista. */
export function useInactivePlayers(enabled: boolean) {
  const { data, error, isValidating, mutate } = useSWR<InactivePlayer[]>(
    enabled ? 'portfolio-inactive' : null,
    fetchInactive
  );
  // El enlace de un jugador de baja espera a que lleguen antes de decir que no existe.
  return {
    inactive: data ?? [],
    /** No han cargado. Si lo que falla es una recarga, se siguen enseñando los que había. */
    failed: data === undefined && Boolean(error),
    isLoading: enabled && data === undefined && !error,
    settled: !isValidating,
    retry: () => void mutate(),
  };
}

