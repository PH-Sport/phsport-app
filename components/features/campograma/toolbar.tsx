'use client';

import { Button, SegmentedControl, Select } from 'mochi-ui';
import { SearchField } from '@/components/ui/search-field';
import { SearchToggleButton, useSearchToggle } from '@/components/ui/search-toggle';
import { Surface } from '@/components/ui/surface';
import { cn } from '@/lib/utils';
import type { PortfolioCategory } from '@/lib/utils/campograma';
import { ActiveFilter, FilterButton, type ListFilters } from './filters';

interface ToolbarProps {
  categories: PortfolioCategory[];
  categoryId: string | undefined;
  onCategoryChange: (id: string) => void;
  /** Lo que se vería en cada categoría, con la búsqueda y el filtro puestos. */
  counts: Record<string, number>;
  query: string;
  onQueryChange: (query: string) => void;
  /** Solo en Lista: el campo no se filtra. */
  filters?: ListFilters;
}

export function Toolbar({
  categories,
  categoryId,
  onCategoryChange,
  counts,
  query,
  onQueryChange,
  filters,
}: ToolbarProps) {
  const filtering = query.trim() !== '';
  // Por debajo de lg el buscador es una lupa; al abrirse ocupa el sitio del desplegable.
  const search = useSearchToggle(query, onQueryChange);

  return (
    <div className="space-y-3">
      {/* flex-nowrap, y no es un detalle: mientras la fila podía envolver, a mitad de
          transición la suma de anchos se pasaba y los controles bajaban de línea y
          volvían a subir. */}
      <div className="flex flex-nowrap items-center gap-2">
        <div className="hidden shrink-0 lg:block">
          <SegmentedControl
            aria-label="Categoría"
            className="seg-fit"
            value={categoryId}
            onValueChange={onCategoryChange}
            options={categories.map((c) => ({
              value: c.id,
              label: (
                <>
                  {c.shortName}
                  <span
                    className={cn('ml-1.5 text-xs tabular-nums', filtering && (counts[c.id] ?? 0) > 0 && 'font-bold')}
                  >
                    {counts[c.id] ?? 0}
                  </span>
                </>
              ),
            }))}
          />
        </div>

        {/* En táctil, el de Mochi abre la rueda del sistema. */}
        <div className={cn('min-w-0 flex-1 lg:hidden', search.open && 'hidden')}>
          <Select
            size="sm"
            label="Categoría"
            value={categoryId ?? ''}
            onValueChange={onCategoryChange}
            options={categories.map((c) => ({ value: c.id, label: `${c.shortName} · ${counts[c.id] ?? 0}` }))}
          />
        </div>

        <div className={cn('shrink-0 lg:hidden', search.open && 'hidden')}>
          <SearchToggleButton onClick={search.show} />
        </div>

        <SearchField
          {...search.fieldProps}
          collapsesBelow="lg"
          className={cn('flex-1 lg:block', search.open ? 'block' : 'hidden')}
          label="Buscar jugador o club"
        />

        {filters && <FilterButton {...filters} />}
      </div>

      {filters && <ActiveFilter active={filters.active} onClear={filters.onClear} />}
    </div>
  );
}

/**
 * Buscando, qué hay en las demás categorías, con un botón para saltar a cada una.
 * Sin coincidencias en la elegida sale siempre. Con ellas, solo por debajo de `lg`:
 * ahí el desplegable se oculta al buscar y nada más diría que hay otras; desde `lg`
 * ya lo dicen las pestañas.
 */
export function SearchElsewhere({
  category,
  activeHits,
  others,
  counts,
  filtered,
  onJump,
}: {
  category: PortfolioCategory | undefined;
  activeHits: number;
  others: PortfolioCategory[];
  counts: Record<string, number>;
  /** Con un filtro puesto, el nombre puede estar bien y ser el filtro lo que no encaja. */
  filtered: boolean;
  onJump: (id: string) => void;
}) {
  const empty = activeHits === 0;
  if (!empty && others.length === 0) return null;

  return (
    <Surface
      data-no-results={empty ? '' : undefined}
      // Es una línea: 16 px también en el ordenador.
      className={cn('flex flex-wrap items-center gap-2 text-sm sm:p-md', !empty && 'lg:hidden')}
    >
      <b className="font-semibold">{empty ? `Sin resultados en ${category?.shortName}` : 'También en'}</b>
      {others.map((c) => (
        <Button key={c.id} variant="surface" size="sm" data-jump={c.id} onClick={() => onJump(c.id)}>
          {c.shortName} <span className="tabular-nums">{counts[c.id]}</span>
        </Button>
      ))}
      {others.length === 0 && (
        <span className="text-muted-foreground">
          {filtered ? 'Prueba con otro nombre o club, o quita el filtro.' : 'Prueba con otro nombre o club.'}
        </span>
      )}
    </Surface>
  );
}
