'use client';

import { useCampograma } from '@/components/features/campograma/campograma-context';
import { PlayerList } from '@/components/features/campograma/player-list';

/** Lista: los de la categoría elegida que encajan con la búsqueda. Lo común está en el layout. */
export default function ListaPage() {
  const { matching, sort, setSort, openDetail } = useCampograma();
  if (matching.length === 0) return null;
  return (
    <PlayerList
      players={matching}
      sort={sort}
      onSort={setSort}
      onOpenPlayer={(playerId) => openDetail({ kind: 'player', playerId, back: null })}
    />
  );
}
