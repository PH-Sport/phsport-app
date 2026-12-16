'use client';

import { createContext, useContext } from 'react';
import type { InactivePlayer, PlayerFilter, PortfolioPlayer } from '@/lib/utils/campograma';
import type { DetailView } from './detail-panel';
import type { PlayerSort } from './player-list';

/**
 * Lo que comparten Campo y Lista. Vive en el layout de /campograma, que Next
 * conserva al pasar de una ruta a la otra: así la categoría, la búsqueda, el filtro,
 * el orden y el panel se mantienen al cambiar de vista desde la navegación.
 */
export interface CampogramaState {
  /** Los jugadores de la categoría elegida. */
  inCategory: PortfolioPlayer[];
  /** Los de la categoría elegida que encajan con la búsqueda y, en Lista, con el filtro. */
  matching: (PortfolioPlayer | InactivePlayer)[];
  query: string;
  /** El filtro puesto en Lista. */
  filter: PlayerFilter | null;
  clearFilter: () => void;
  /** Con el filtro «De baja» puesto y sin que hayan cargado: cómo volver a pedirlos. */
  retryInactive: (() => void) | null;
  sort: PlayerSort;
  setSort: (sort: PlayerSort) => void;
  openDetail: (view: DetailView) => void;
  /** Llegar por el enlace de un jugador: elige su categoría y abre su ficha. */
  openPlayerLink: (playerId: string) => void;
}

/**
 * El «+» de la barra de abajo abre el alta de un jugador estando en el campograma.
 * La barra vive fuera de este layout, así que se lo dice con un evento.
 */
export const NEW_PLAYER_EVENT = 'phsport:nuevo-jugador';

const CampogramaContext = createContext<CampogramaState | null>(null);

export const CampogramaProvider = CampogramaContext.Provider;

export function useCampograma(): CampogramaState {
  const state = useContext(CampogramaContext);
  if (!state) throw new Error('useCampograma solo funciona dentro del layout de /campograma');
  return state;
}
