import useSWR, { type KeyedMutator } from 'swr';
import { format } from 'date-fns';
import type { Design } from '@/lib/types/design';
import type { DesignStatus } from '@/lib/types/filters';
import { designsFetcher } from '@/lib/utils/api-fetcher';
import { designSearchTerm } from '@/lib/utils/design-list';

interface UseDesignsParams {
  weekStart: Date | undefined;
  weekEnd: Date | undefined;
  statusFilter?: DesignStatus | 'all';
  designerFilter?: string | 'all';
  /**
   * Texto del buscador. Si da para buscar, se busca en todas las fechas y la
   * semana no cuenta (fase D del plan de Mochi).
   */
  search?: string;
}

interface UseDesignsReturn {
  items: Design[];
  isLoading: boolean;
  error: Error | null;
  /** KeyedMutator real de SWR — permite updates optimistas con rollback. */
  mutate: KeyedMutator<Design[]>;
}

export function useDesigns({
  weekStart,
  weekEnd,
  statusFilter = 'all',
  designerFilter = 'all',
  search,
}: UseDesignsParams): UseDesignsReturn {
  const term = search ? designSearchTerm(search) : null;
  const scope = term
    ? { q: term }
    : weekStart && weekEnd
      ? { weekStart: format(weekStart, 'yyyy-MM-dd'), weekEnd: format(weekEnd, 'yyyy-MM-dd') }
      : null;
  const url = scope
    ? `/api/designs?${new URLSearchParams({
        ...scope,
        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
        ...(designerFilter !== 'all'
          ? designerFilter.startsWith('former:')
            ? { formerDesignerId: designerFilter.slice('former:'.length) }
            : { designerId: designerFilter }
          : {}),
      }).toString()}`
    : null;

  const { data, error, isLoading, mutate } = useSWR<Design[]>(url, designsFetcher);

  return {
    items: data ?? [],
    isLoading,
    error: error ?? null,
    mutate,
  };
}
