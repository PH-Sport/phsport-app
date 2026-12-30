'use client';

import useSWR from 'swr';
import type { Design } from '@/lib/types/design';

/**
 * Detalle de un diseño vía SWR (fetcher global `apiFetcher`).
 * - `designId` null o `enabled` false → no fetchea (key condicional).
 * - Cache compartida: reabrir el mismo diseño pinta al instante y revalida detrás.
 * - Sustituye al fetch manual del detail-sheet (race condition sin AbortController).
 * - Sin `keepPreviousData`: con él, al abrir otro diseño salía un momento el anterior, y
 *   lo que se tocara iba contra ese.
 */
export function useDesign(designId: string | null, enabled = true) {
  const { data, error, isLoading, isValidating, mutate } = useSWR<Design>(
    enabled && designId ? `/api/designs/${designId}` : null,
    { keepPreviousData: false }
  );

  return {
    design: data ?? null,
    error,
    isLoading,
    /** Hay una petición en camino: lo que se tiene puede no ser lo último. */
    isValidating,
    mutate,
  };
}
