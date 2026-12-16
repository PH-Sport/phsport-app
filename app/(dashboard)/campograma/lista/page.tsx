'use client';

import { useCampograma } from '@/components/features/campograma/campograma-context';
import { PlayerList } from '@/components/features/campograma/player-list';
import { EmptyState } from '@/components/ui/empty-state';
import { emptyFilterText } from '@/lib/utils/campograma';

/** Lista: los de la categoría elegida que encajan con la búsqueda y el filtro. Lo común está en el layout. */
export default function ListaPage() {
  const { matching, query, filter, clearFilter, sort, setSort, openDetail } = useCampograma();
  // Buscando, que no hay nadie ya lo dice el layout («Sin resultados en…»).
  if (matching.length === 0) {
    if (query.trim()) return null;
    if (filter) {
      return <EmptyState title={emptyFilterText(filter)} actionLabel="Quitar filtro" onAction={clearFilter} />;
    }
    return <EmptyState title="No hay jugadores en esta categoría" />;
  }
  return (
    <PlayerList
      players={matching}
      sort={sort}
      onSort={setSort}
      onOpenPlayer={(playerId) => openDetail({ kind: 'player', playerId, back: null })}
    />
  );
}
