'use client';

import { useCampograma } from '@/components/features/campograma/campograma-context';
import { PlayerList } from '@/components/features/campograma/player-list';
import { EmptyState } from '@/components/ui/empty-state';

/** Lista: los de la categoría elegida que encajan con la búsqueda. Lo común está en el layout. */
export default function ListaPage() {
  const { matching, query, sort, setSort, openDetail } = useCampograma();
  // Buscando, que no hay nadie ya lo dice el layout («Sin resultados en…»).
  if (matching.length === 0) return query.trim() ? null : <EmptyState title="No hay jugadores en esta categoría" />;
  return (
    <PlayerList
      players={matching}
      sort={sort}
      onSort={setSort}
      onOpenPlayer={(playerId) => openDetail({ kind: 'player', playerId, back: null })}
    />
  );
}
