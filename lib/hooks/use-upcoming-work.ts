'use client';

import { useMemo } from 'react';
import useSWR from 'swr';
import { format, endOfWeek, addDays, addWeeks } from 'date-fns';
import { useAuth } from '@/lib/auth/auth-context';
import { designsFetcher } from '@/lib/utils/api-fetcher';
import { summarizeUpcoming, HORIZON_WEEKS, type UpcomingWork } from '@/lib/utils/upcoming-work';
import type { Design } from '@/lib/types/design';

const VACIO: UpcomingWork = { count: 0, firstDeadline: null };

/**
 * Trabajo pendiente del equipo que queda al otro lado de la semana visible, para el
 * Inicio de quien reparte. Quien diseña lo tiene ya entre sus pendientes
 * (`useDesignerWeek`) y no lo pide aparte.
 *
 * Vive aparte de `useDashboard` a propósito: aquel alimenta los KPIs de la
 * semana en curso y no conviene ensanchar su rango (cambiaría sus cuentas y su
 * caché). Este pide su propio tramo — del lunes siguiente al techo del
 * horizonte — y solo sirve para la coletilla del rótulo.
 */
export function useUpcomingWork(): UpcomingWork & { loading: boolean } {
  const { profile, status } = useAuth();

  const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 });
  const from = addDays(weekEnd, 1);
  const to = addWeeks(weekEnd, HORIZON_WEEKS);

  const ready = status === 'AUTHENTICATED' && profile !== null;

  const url = ready
    ? `/api/designs?${new URLSearchParams({
        weekStart: format(from, 'yyyy-MM-dd'),
        weekEnd: format(to, 'yyyy-MM-dd'),
      }).toString()}`
    : null;

  const { data, isLoading } = useSWR<Design[]>(url, designsFetcher);

  return useMemo(() => ({ ...(data ? summarizeUpcoming(data) : VACIO), loading: isLoading }), [data, isLoading]);
}
