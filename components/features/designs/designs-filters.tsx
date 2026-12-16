'use client';

import { useState } from 'react';
import { SearchField } from '@/components/ui/search-field';
import { Surface } from '@/components/ui/surface';
import { Collapse } from '@/components/ui/collapse';
import { Button, SegmentedControl, Select } from 'mochi-ui';
import { WeekNav } from '@/components/ui/week-nav';
import { SlidersHorizontal, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import type { DesignStatus } from '@/lib/types/filters';

interface Designer {
  id: string;
  name: string;
  displayName: string;
}

interface DesignsFiltersProps {
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  /** Hay texto bastante para buscar: se busca en todas las fechas y la semana no pinta. */
  searching: boolean;
  statusFilter: DesignStatus | 'all';
  onStatusFilterChange: (v: DesignStatus | 'all') => void;
  designerFilter: string | 'all';
  onDesignerFilterChange: (v: string | 'all') => void;
  weekLabel: string;
  isCurrentWeek: boolean;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onCurrentWeek: () => void;
  designers: Designer[];
  formerDesigners: { id: string; name: string }[];
  hasActiveFilters: boolean;
  onReset: () => void;
}

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todos' },
  { value: 'BACKLOG', label: 'Pendientes' },
  { value: 'DELIVERED', label: 'Entregados' },
];

/**
 * Filtros de Diseños (fase D del plan de Mochi, 2026-12-01): el buscador, la
 * semana con ◀ ▶ (como en Semana; antes eran «Desde» y «Hasta»), el estado como
 * control segmentado y el diseñador.
 *
 * El buscador mira en todas las fechas; mientras busca, la semana se aparta y lo
 * dice. Móvil: búsqueda, semana y estado a la vista; el diseñador, tras el botón
 * de filtros (con punto si hay uno puesto).
 */
export function DesignsFilters({
  searchQuery,
  onSearchQueryChange,
  searching,
  statusFilter,
  onStatusFilterChange,
  designerFilter,
  onDesignerFilterChange,
  weekLabel,
  isCurrentWeek,
  onPrevWeek,
  onNextWeek,
  onCurrentWeek,
  designers,
  formerDesigners,
  hasActiveFilters,
  onReset,
}: DesignsFiltersProps) {
  const isMobile = useIsMobile();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const selectorsVisible = !isMobile || mobileFiltersOpen;
  const designerActive = designerFilter !== 'all';

  return (
    <Surface variant="plain" padded={false} className="md:p-md">
      <div className="flex flex-col gap-3">
        {/* Búsqueda + toggle del diseñador (el toggle solo existe en móvil) */}
        <div className="flex items-center gap-2">
          {/* Sin aspa: ya está «Limpiar». */}
          <SearchField
            className="flex-1"
            label="Buscar en todas las fechas"
            placeholder="Jugador, competición o equipo"
            value={searchQuery}
            onValueChange={onSearchQueryChange}
          />
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            aria-expanded={mobileFiltersOpen}
            aria-label={mobileFiltersOpen ? 'Ocultar filtro de diseñador' : 'Filtrar por diseñador'}
            className={cn(
              'relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border outline-none transition-colors md:hidden',
              'focus-visible:ring-2 focus-visible:ring-ring',
              mobileFiltersOpen
                ? 'border-foreground/20 bg-muted text-foreground'
                : 'border-border text-muted-foreground hover:text-foreground'
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {designerActive && (
              <span
                className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-primary-deep"
                aria-hidden
              />
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {searching ? (
            // Mientras se busca, la semana no cuenta: se dice en vez de dejar el
            // navegador a la vista como si filtrara.
            <p className="flex h-11 items-center text-sm text-muted-foreground md:h-9">
              Buscando en todas las fechas
            </p>
          ) : (
            <WeekNav
              label={weekLabel}
              isCurrent={isCurrentWeek}
              onPrev={onPrevWeek}
              onNext={onNextWeek}
              onCurrent={onCurrentWeek}
            />
          )}

          <SegmentedControl
            aria-label="Estado"
            size="sm"
            options={STATUS_OPTIONS}
            value={statusFilter}
            onValueChange={(v) => onStatusFilterChange(v as DesignStatus | 'all')}
          />

          {/* Diseñador — siempre visible en escritorio; plegado en móvil */}
          {/* El margen negativo con su relleno: `Collapse` recorta, y la sombra de la
              píldora saldría cortada. */}
          <Collapse open={selectorsVisible} className="-m-3 p-3">
            <Select
              size="sm"
              label="Filtrar por diseñador"
              value={designerFilter}
              onValueChange={onDesignerFilterChange}
              options={[
                { value: 'all', label: 'Todos los diseñadores' },
                ...designers.map((d) => ({ value: d.id, label: d.displayName })),
                ...formerDesigners.map((f) => ({ value: `former:${f.id}`, label: `${f.name} (exmiembro)` })),
              ]}
            />
          </Collapse>

          {hasActiveFilters && (
            <Button variant="surface" size="sm" icon={<X className="h-3.5 w-3.5" />} onClick={onReset}>
              Limpiar
            </Button>
          )}
        </div>
      </div>
    </Surface>
  );
}
