'use client';

import { useCallback, useMemo } from 'react';
import { addWeeks, endOfWeek, isSameWeek, startOfWeek, subWeeks } from 'date-fns';
import { useAuth } from '@/lib/auth/auth-context';
import { useDesigns } from '@/lib/hooks/use-designs';
import type { Design, DesignStatus } from '@/lib/types/design';
import { buildDesignerWeek, mergeDesigns, type DesignerWeek } from '@/lib/utils/designer-week';
import { HORIZON_WEEKS, summarizeUpcoming, upcomingLabel } from '@/lib/utils/upcoming-work';

/** Antes del primer diseño de la app: lo pendiente se pide entero, por viejo que sea. */
const SINCE_ALWAYS = new Date(2020, 0, 1);

interface UseDesignerWeekReturn {
  view: DesignerWeek<Design>;
  /** Todos los que han llegado, sin repartir por secciones. */
  designs: Design[];
  /** «3 más a partir del lun 21 dic», o null si no hay nada después de esta semana. */
  upcoming: string | null;
  isLoading: boolean;
  /** No ha llegado nada: ni de ahora ni guardado de antes. */
  failed: boolean;
  /** La semana que se mira, que se pide aparte al cambiar con ◀ ▶. */
  weekLoading: boolean;
  weekFailed: boolean;
  refresh: () => void;
  /** Cambia el estado de un diseño ya guardado en todas las listas, y las vuelve a pedir. */
  applyStatus: (id: string, status: DesignStatus) => void;
}

/**
 * Los datos de «Semana», la pantalla del diseñador. Son dos peticiones a `/api/designs`:
 * sus pendientes de todas las fechas (de ahí lo atrasado, lo próximo y lo que viene
 * después) y la semana que se mira, con sus entregados. Quien ve Revisión pide además lo
 * entregado de las últimas semanas, porque lo devuelto con cambios consta como entregado.
 *
 * Qué va en cada sitio lo decide `buildDesignerWeek`, que es donde están las pruebas.
 */
export function useDesignerWeek(week: Date, now: Date): UseDesignerWeekReturn {
  const { user, access } = useAuth();
  const { review } = access;
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

  // Sin saber quién es no se pide nada: saldrían los de todo el equipo.
  const range = (from: Date, to: Date, wanted = true) =>
    user && wanted
      ? { weekStart: from, weekEnd: to, designerFilter: user.id }
      : { weekStart: undefined, weekEnd: undefined };

  const open = useDesigns({ ...range(SINCE_ALWAYS, addWeeks(weekEnd, HORIZON_WEEKS)), statusFilter: 'BACKLOG' });
  const selected = useDesigns(
    range(startOfWeek(week, { weekStartsOn: 1 }), endOfWeek(week, { weekStartsOn: 1 }))
  );
  const recent = useDesigns({ ...range(subWeeks(weekEnd, HORIZON_WEEKS), weekEnd, review), statusFilter: 'DELIVERED' });

  const designs = useMemo(
    () => mergeDesigns(open.items, selected.items, recent.items),
    [open.items, selected.items, recent.items]
  );
  const view = useMemo(() => buildDesignerWeek({ designs, week, now, review }), [designs, week, now, review]);

  const { mutate: mutateOpen } = open;
  const { mutate: mutateSelected } = selected;
  const { mutate: mutateRecent } = recent;
  const refresh = useCallback(() => {
    for (const mutate of [mutateOpen, mutateSelected, mutateRecent]) void mutate();
  }, [mutateOpen, mutateSelected, mutateRecent]);
  const applyStatus = useCallback(
    (id: string, status: DesignStatus) => {
      for (const mutate of [mutateOpen, mutateSelected, mutateRecent])
        void mutate((items) => items?.map((d) => (d.id === id ? { ...d, status } : d)));
    },
    [mutateOpen, mutateSelected, mutateRecent]
  );

  const empty = (list: { items: Design[] }) => list.items.length === 0;
  // El esqueleto de la página es solo para la primera carga. Al cambiar de semana espera
  // su lista (`weekLoading`) y lo de arriba no se mueve.
  const firstWeek = isSameWeek(week, now, { weekStartsOn: 1 });
  return {
    view,
    designs,
    upcoming: upcomingLabel(summarizeUpcoming(view.later, now)),
    isLoading: [open, recent, ...(firstWeek ? [selected] : [])].some((list) => list.isLoading && empty(list)),
    failed: !!open.error && !open.isLoading && empty(open),
    weekLoading: selected.isLoading,
    weekFailed: !!selected.error && !selected.isLoading,
    refresh,
    applyStatus,
  };
}
