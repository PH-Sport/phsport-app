'use client';

import useSWR from 'swr';
import { createClient } from '@/lib/supabase/client';
import {
  toMarketClub,
  toMarketNeed,
  toMarketOffer,
  toMarketPhPlayer,
  toMarketPlayer,
  type MarketClub,
  type MarketClubRow,
  type MarketNeed,
  type MarketNeedRow,
  type MarketOffer,
  type MarketOfferRow,
  type MarketPhPlayer,
  type MarketPhPlayerRow,
  type MarketPlayer,
  type MarketPlayerRow,
} from '@/lib/utils/mercado';

/**
 * La clave con la que se revalida tras escribir (lib/services/market.ts). Empieza por
 * `market` a propósito: así no se guarda en el equipo (lib/swr/persistent-cache.ts).
 */
export const MARKET_KEY = 'market';

interface Market {
  clubs: MarketClub[];
  needs: MarketNeed[];
  players: MarketPlayer[];
  offers: MarketOffer[];
  /** Los de PH puestos en el mercado (059), también los que ya no están en la cartera activa. */
  phPlayers: MarketPhPlayer[];
}

async function fetchMarket(): Promise<Market> {
  const supabase = createClient();
  const [clubs, needs, players, offers, phPlayers] = await Promise.all([
    supabase.from('market_clubs').select('id, name, team, country, category, notes').order('name'),
    supabase
      .from('market_needs')
      .select('id, club_id, positions, notes, conditions, status, sort_order')
      .order('sort_order'),
    supabase
      .from('market_players')
      .select('id, name, positions, current_club, birth_year, foot, height_cm, agent, notes')
      .order('name'),
    supabase.from('market_offers').select('id, need_id, portfolio_player_id, market_player_id'),
    supabase.from('market_ph_players').select('id, portfolio_player_id, notes'),
  ]);
  for (const r of [clubs, needs, players, offers, phPlayers]) if (r.error) throw r.error;
  return {
    clubs: ((clubs.data ?? []) as MarketClubRow[]).map(toMarketClub),
    needs: ((needs.data ?? []) as MarketNeedRow[]).map(toMarketNeed),
    players: ((players.data ?? []) as MarketPlayerRow[]).map(toMarketPlayer),
    offers: ((offers.data ?? []) as MarketOfferRow[]).map(toMarketOffer),
    phPlayers: ((phPlayers.data ?? []) as MarketPhPlayerRow[]).map(toMarketPhPlayer),
  };
}

/** El Mercado entero. La base solo se lo da a quien es de Agentes (RLS, 058 y 059). */
export function useMarket() {
  const { data, error, isLoading, mutate } = useSWR<Market>(MARKET_KEY, fetchMarket);
  return {
    clubs: data?.clubs ?? [],
    needs: data?.needs ?? [],
    players: data?.players ?? [],
    offers: data?.offers ?? [],
    phPlayers: data?.phPlayers ?? [],
    /**
     * Si hay algo cargado, aunque la última recarga haya fallado: SWR conserva los datos y
     * rellena `error` igual (al volver a la pestaña sin cobertura, por ejemplo). Quien
     * esconde algo por un error tiene que mirar esto, o tapará lo que se estaba viendo bien.
     */
    loaded: data !== undefined,
    isLoading,
    error,
    retry: () => void mutate(),
  };
}
