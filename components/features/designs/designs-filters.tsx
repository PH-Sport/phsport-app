'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/surface';
import { Collapse } from '@/components/ui/collapse';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SegmentedControl } from 'mochi-ui';
import { WeekNav } from '@/components/ui/week-nav';
import { Search, SlidersHorizontal, X } from 'lucide-react';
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
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              // `text` y no `search`: el aspa nativa del navegador sale en azul y
              // ya está «Limpiar».
              type="text"
              placeholder="Buscar en todas las fechas…"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              className="pl-9"
              aria-label="Buscar diseños por jugador, competición o equipo"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            aria-expanded={mobileFiltersOpen}
            aria-label={mobileFiltersOpen ? 'Ocultar filtro de diseñador' : 'Filtrar por diseñador'}
            className={cn(
              'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border outline-none transition-colors md:hidden',
              'focus-visible:ring-2 focus-visible:ring-ring',
              mobileFiltersOpen
                ? 'border-foreground/20 bg-muted text-foreground'
                : 'border-border text-muted-foreground hover:text-foreground'
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {designerActive && (
              <span
                className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary-deep"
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
          <Collapse open={selectorsVisible} className="w-full md:w-auto">
            <Select value={designerFilter} onValueChange={(v) => onDesignerFilterChange(v)}>
              <SelectTrigger className="w-full shrink-0 md:w-[200px]" aria-label="Filtrar por diseñador">
                <span>
                  <span className="text-muted-foreground">Diseñador:</span> <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {designers.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.displayName}
                  </SelectItem>
                ))}
                {formerDesigners.length > 0 && (
                  <>
                    <SelectSeparator />
                    <SelectGroup>
                      <SelectLabel className="text-xs uppercase tracking-wide text-muted-foreground">
                        Exmiembros
                      </SelectLabel>
                      {formerDesigners.map((f) => (
                        <SelectItem key={`former:${f.id}`} value={`former:${f.id}`}>
                          {f.name} (exmiembro)
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </>
                )}
              </SelectContent>
            </Select>
          </Collapse>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={onReset} className="shrink-0 text-muted-foreground">
              <X className="mr-1.5 h-4 w-4" />
              Limpiar
            </Button>
          )}
        </div>
      </div>
    </Surface>
  );
}
