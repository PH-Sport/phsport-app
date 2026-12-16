'use client';

import { useState } from 'react';
import { addWeeks, endOfWeek, format, isSameDay, startOfWeek } from 'date-fns';
import { es } from 'date-fns/locale';
import type { DesignStatus } from '@/lib/types/filters';
import { useDebounce } from '@/lib/hooks/use-debounce';

/**
 * Filtros de Diseños. Desde la fase D del plan de Mochi (2026-12-01) la lista se
 * mueve por semanas con ◀ ▶, como Semana, en vez de con «Desde» y «Hasta», que
 * era la confusión número uno (consejo `rango-de-fechas`). El buscador no depende
 * de la semana: mira en todas las fechas.
 */
export interface DesignsFiltersState {
  statusFilter: DesignStatus | 'all';
  designerFilter: string | 'all';
  /** Lunes y domingo de la semana elegida. */
  weekStartFilter: Date;
  weekEndFilter: Date;
  /** «30 de nov - 6 de dic», para el navegador de semanas. */
  weekLabel: string;
  isCurrentWeek: boolean;
  searchQuery: string;
  debouncedSearchQuery: string;
  /** True si algún filtro difiere del estado por defecto (semana actual, todos). */
  hasActiveFilters: boolean;
  setStatusFilter: (v: DesignStatus | 'all') => void;
  setDesignerFilter: (v: string | 'all') => void;
  prevWeek: () => void;
  nextWeek: () => void;
  currentWeek: () => void;
  setSearchQuery: (q: string) => void;
  /** Vuelve a los defaults: semana actual, sin estado/diseñador/búsqueda. */
  resetFilters: () => void;
}

const monday = (d: Date) => startOfWeek(d, { weekStartsOn: 1 });

export function useDesignsFilters(): DesignsFiltersState {
  const [statusFilter, setStatusFilter] = useState<DesignStatus | 'all'>('all');
  const [designerFilter, setDesignerFilter] = useState<string | 'all'>('all');
  const [weekStart, setWeekStart] = useState<Date>(() => monday(new Date()));
  const [searchQuery, setSearchQuery] = useState<string>('');

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
  const isCurrentWeek = isSameDay(weekStart, monday(new Date()));
  const weekLabel = `${format(weekStart, "d 'de' MMM", { locale: es })} - ${format(weekEnd, "d 'de' MMM", { locale: es })}`;

  const hasActiveFilters =
    statusFilter !== 'all' || designerFilter !== 'all' || searchQuery !== '' || !isCurrentWeek;

  const resetFilters = () => {
    setStatusFilter('all');
    setDesignerFilter('all');
    setWeekStart(monday(new Date()));
    setSearchQuery('');
  };

  return {
    statusFilter,
    designerFilter,
    weekStartFilter: weekStart,
    weekEndFilter: weekEnd,
    weekLabel,
    isCurrentWeek,
    searchQuery,
    debouncedSearchQuery,
    hasActiveFilters,
    setStatusFilter,
    setDesignerFilter,
    prevWeek: () => setWeekStart((w) => addWeeks(w, -1)),
    nextWeek: () => setWeekStart((w) => addWeeks(w, 1)),
    currentWeek: () => setWeekStart(monday(new Date())),
    setSearchQuery,
    resetFilters,
  };
}
