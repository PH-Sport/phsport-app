'use client';

import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Search } from 'lucide-react';
import { Button, SegmentedControl, Select } from 'mochi-ui';
import { SearchField } from '@/components/ui/search-field';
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
  const inputRef = useRef<HTMLInputElement>(null);
  // Por debajo de lg el buscador es una lupa; al abrirse ocupa el sitio del
  // desplegable en la misma fila.
  const [searchOpen, setSearchOpen] = useState(false);

  const closeSearchIfEmpty = () => {
    if (!query) setSearchOpen(false);
  };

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
        <div className={cn('min-w-0 flex-1 lg:hidden', searchOpen && 'hidden')}>
          <Select
            label="Categoría"
            value={categoryId ?? ''}
            onValueChange={onCategoryChange}
            options={categories.map((c) => ({ value: c.id, label: `${c.shortName} · ${counts[c.id] ?? 0}` }))}
          />
        </div>

        {/* En un envoltorio: las clases de ocultar no mandan sobre el botón de Mochi. */}
        <div className={cn('shrink-0 lg:hidden', searchOpen && 'hidden')}>
          <Button
            variant="surface"
            size="lg"
            iconOnly
            aria-label="Buscar"
            aria-expanded={searchOpen}
            onClick={() => {
              // Safari de iOS solo saca el teclado si el foco llega dentro del propio
              // toque: flushSync deja el campo ya visible en esta misma línea.
              flushSync(() => setSearchOpen(true));
              inputRef.current?.focus();
            }}
          >
            <Search className="h-[18px] w-[18px]" />
          </Button>
        </div>

        <SearchField
          ref={inputRef}
          className={cn('flex-1 lg:block', searchOpen ? 'block' : 'hidden')}
          label="Buscar jugador o club"
          value={query}
          onValueChange={onQueryChange}
          onClear={() => {
            onQueryChange('');
            setSearchOpen(false);
          }}
          onBlur={closeSearchIfEmpty}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            onQueryChange('');
            setSearchOpen(false);
            e.currentTarget.blur();
          }}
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
    <div
      data-no-results={empty ? '' : undefined}
      className={cn(
        'flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm',
        !empty && 'lg:hidden'
      )}
    >
      <b className="font-semibold">{empty ? `Sin resultados en ${category?.shortName}` : 'También en'}</b>
      {others.map((c) => (
        <button
          key={c.id}
          type="button"
          data-jump={c.id}
          onClick={() => onJump(c.id)}
          className="rounded-full border border-border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent"
        >
          {c.shortName} <span className="font-semibold tabular-nums">{counts[c.id]}</span>
        </button>
      ))}
      {others.length === 0 && (
        <span className="text-muted-foreground">
          {filtered ? 'Prueba con otro nombre o club, o quita el filtro.' : 'Prueba con otro nombre o club.'}
        </span>
      )}
    </div>
  );
}
