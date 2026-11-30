'use client';

import { useMemo } from 'react';

import { useTeamNames } from '@/lib/hooks/use-team-names';
import { suggestTeams } from '@/lib/utils/team-suggestions';
import { SuggestionInput, type SuggestionOption } from './suggestion-input';

interface TeamInputProps {
  id: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}

/**
 * Los campos «Local» y «Visitante» de un matchday, con los equipos que ya se
 * han escrito antes. Sigue admitiendo cualquier texto: un rival nuevo se
 * escribe a mano y la próxima vez ya sale.
 */
export function TeamInput({ id, value, placeholder, onChange }: TeamInputProps) {
  const teams = useTeamNames();
  const options = useMemo<SuggestionOption[]>(
    () => suggestTeams(teams, value).map((team) => ({ key: team.name, label: team.name })),
    [teams, value]
  );

  return (
    <SuggestionInput
      id={id}
      value={value}
      placeholder={placeholder}
      listLabel="Equipos ya usados"
      options={options}
      onChange={onChange}
      onPick={(option) => onChange(option.label)}
    />
  );
}
