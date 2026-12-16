'use client';

import useSWR from 'swr';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/lib/auth/auth-context';

export const REVIEW_COUNT_KEY = 'review-count';

async function fetchReviewCount(): Promise<number> {
  const { data, error } = await createClient().rpc('my_review_count');
  if (error) throw error;
  return (data as number | null) ?? 0;
}

/**
 * Cuánto tienes por revisar, para el número de la pestaña. Solo para quien aprueba, que
 * es a quien se avisa: a un diseñador le contaría trabajo que no le toca cerrar.
 */
export function useReviewCount(): number | undefined {
  const { access } = useAuth();
  const enabled = access.review && access.can('aprobar_disenos');
  const { data } = useSWR<number>(enabled ? REVIEW_COUNT_KEY : null, fetchReviewCount);
  return enabled ? data : undefined;
}
