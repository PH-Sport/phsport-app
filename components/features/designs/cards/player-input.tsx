'use client';

import { useMemo } from 'react';

import { usePortfolioNames } from '@/lib/hooks/use-portfolio-names';
import { applySuggestion, suggestPlayers } from '@/lib/utils/player-suggestions';
import { SuggestionInput, type SuggestionOption } from './suggestion-input';

interface PlayerInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
}

/**
 * El campo «Jugador» de la tarjeta, con sugerencias de la cartera de Agentes.
 * Sigue admitiendo cualquier texto: quien no está en la cartera se escribe a
 * mano, como siempre.
 */
export function PlayerInput({ id, value, onChange }: PlayerInputProps) {
  const names = usePortfolioNames();
  const options = useMemo<SuggestionOption[]>(
    () =>
      suggestPlayers(names, value).map((player) => ({
        key: `${player.name}|${player.team ?? ''}`,
        label: player.name,
        hint: player.team ?? 'Club sin confirmar',
      })),
    [names, value]
  );

  return (
    <SuggestionInput
      id={id}
      value={value}
      placeholder="Nombre del jugador"
      listLabel="Jugadores de la cartera"
      options={options}
      onChange={onChange}
      // En un diseño de conjunto solo se sustituye el nombre a medias.
      onPick={(option) => onChange(applySuggestion(value, option.label))}
    />
  );
}
