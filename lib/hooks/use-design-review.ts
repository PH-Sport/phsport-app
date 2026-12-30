'use client';

import useSWR from 'swr';
import type { DesignReviewResponse } from '@/lib/types/review';

/** La revisión de un diseño para su ficha: versiones, opiniones y quién lo aprobó. */
export function useDesignReview(designId: string | null, enabled = true) {
  const { data, error, isLoading, mutate } = useSWR<DesignReviewResponse>(
    enabled && designId ? `/api/designs/${designId}/reviews` : null,
    // La imagen y los votos de un diseño no pueden salir en la ficha de otro.
    { keepPreviousData: false }
  );
  return { review: data ?? null, error, isLoading, mutate };
}
