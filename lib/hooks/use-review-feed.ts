'use client';

import useSWR from 'swr';
import type { ReviewFeedResponse } from '@/lib/types/review';

/**
 * El feed de revisión de quien llama. Revalida al volver a la pestaña (por defecto
 * en SWR), que de paso renueva los enlaces firmados, que caducan a la hora.
 */
export function useReviewFeed() {
  const { data, error, isLoading, mutate } = useSWR<ReviewFeedResponse>('/api/review');
  return {
    feed: data?.feed ?? [],
    waitingOnOthers: data?.waiting_on_others ?? 0,
    error,
    isLoading,
    mutate,
  };
}
