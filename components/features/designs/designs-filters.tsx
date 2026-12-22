'use client';

import { Check, SlidersHorizontal, X } from 'lucide-react';
import { Button, Popover, SegmentedControl, Select, Tooltip } from 'mochi-ui';
import { Eyebrow } from '@/components/ui/eyebrow';
import { SearchField } from '@/components/ui/search-field';
import { SearchToggleButton, useSearchToggle } from '@/components/ui/search-toggle';
import { WeekNav } from '@/components/ui/week-nav';
import { cn } from '@/lib/utils';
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
  /** «12 diseños», para el móvil. */
  count: string;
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
 * Los mandos de Diseños, en una fila sin recuadro (Mario, 2026-12-22): la semana con ◀ ▶,
 * el estado, quién diseña y el buscador, que mira en todas las fechas. En el móvil el
 * buscador es una lupa y el diseñador, un botón; el estado va debajo, con cuántos hay.
 */
export function DesignsFilters({
  searchQuery,
  onSearchQueryChange,
  searching,
  count,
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
  const search = useSearchToggle(searchQuery, onSearchQueryChange);
  const options = [
    { value: 'all', label: 'Todos los diseñadores' },
    ...designers.map((d) => ({ value: d.id, label: d.displayName })),
    ...formerDesigners.map((f) => ({ value: `former:${f.id}`, label: `${f.name} (exmiembro)` })),
  ];

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
      <div className={cn('min-w-0 flex-1 md:flex-none', search.open && 'hidden md:block')}>
        {searching ? (
          // Mientras se busca, la semana no cuenta: se dice en vez de dejar el navegador a
          // la vista como si filtrara.
          <p className="flex h-[var(--mochi-button-height-md)] items-center px-1 text-sm text-muted-foreground">
            Buscando en todas las fechas
          </p>
        ) : (
          <WeekNav
            fluid
            className="md:w-[250px]"
            label={weekLabel}
            isCurrent={isCurrentWeek}
            onPrev={onPrevWeek}
            onNext={onNextWeek}
            onCurrent={onCurrentWeek}
          />
        )}
      </div>

      <div className={cn('md:hidden', search.open && 'hidden')}>
        <SearchToggleButton onClick={search.show} />
      </div>

      <SearchField
        {...search.fieldProps}
        collapsesBelow="md"
        className={cn('flex-1 md:order-1 md:block md:min-w-40', search.open ? 'block' : 'hidden')}
        label="Buscar en todas las fechas"
        placeholder="Buscar"
      />

      <div className="md:hidden">
        <DesignerFilterButton
          options={options}
          value={designerFilter}
          onChange={onDesignerFilterChange}
          onReset={hasActiveFilters ? onReset : undefined}
        />
      </div>

      <div className="flex w-full items-center justify-between gap-2 md:w-auto">
        <SegmentedControl
          aria-label="Estado"
          size="sm"
          options={STATUS_OPTIONS}
          value={statusFilter}
          onValueChange={(v) => onStatusFilterChange(v as DesignStatus | 'all')}
        />
        {/* En el ordenador lo dice la propia lista. */}
        <Eyebrow className="truncate md:hidden">{count}</Eyebrow>
      </div>

      <div className="hidden md:block">
        <Select
          size="sm"
          label="Filtrar por diseñador"
          value={designerFilter}
          onValueChange={onDesignerFilterChange}
          options={options}
        />
      </div>

      {hasActiveFilters && (
        <div className="order-2 hidden md:block">
          <Tooltip content="Quitar filtros">
            <Button variant="surface" iconOnly aria-label="Quitar filtros" onClick={onReset}>
              <X className="h-4 w-4" />
            </Button>
          </Tooltip>
        </div>
      )}
    </div>
  );
}

/** El diseñador en el móvil: elegir uno lo aplica y cierra, como «Filtros» en la cartera. */
function DesignerFilterButton({
  options,
  value,
  onChange,
  onReset,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  /** Con algo puesto, también la semana o el estado: deja la lista como al entrar. */
  onReset?: () => void;
}) {
  const active = value !== 'all';
  return (
    <Popover
      label="Diseñador"
      placement="bottom-end"
      width={280}
      content={({ close }) => (
        <div className="-mx-2 space-y-3">
          <ul>
            {options.map((option) => (
              <li key={option.value}>
                <button
                  type="button"
                  aria-pressed={option.value === value}
                  data-autofocus={option.value === value ? '' : undefined}
                  onClick={() => {
                    close();
                    onChange(option.value);
                  }}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className={cn('flex-1', option.value === value && 'font-semibold')}>{option.label}</span>
                  {option.value === value && <Check aria-hidden className="h-4 w-4 shrink-0" />}
                </button>
              </li>
            ))}
          </ul>
          {onReset && (
            <div className="px-2">
              <Button
                variant="surface"
                fullWidth
                onClick={() => {
                  close();
                  onReset();
                }}
              >
                Quitar filtros
              </Button>
            </div>
          )}
        </div>
      )}
    >
      <Button
        variant="surface"
        iconOnly
        aria-label={active ? `Diseñador: ${options.find((o) => o.value === value)?.label ?? ''}` : 'Filtrar por diseñador'}
      >
        <SlidersHorizontal className={cn('h-[18px] w-[18px]', active && 'text-primary-text')} />
      </Button>
    </Popover>
  );
}
