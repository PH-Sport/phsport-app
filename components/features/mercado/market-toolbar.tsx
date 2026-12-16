'use client';

import { useEffect, useRef } from 'react';
import { SegmentedControl } from 'mochi-ui';
import { SearchField } from '@/components/ui/search-field';
import { ActiveFilters, FilterButton, type MarketFilters } from './filters';

interface MarketToolbarProps {
  /** «Buscar club» o «Buscar jugador»: es también el nombre del campo. */
  searchLabel: string;
  query: string;
  onQueryChange: (query: string) => void;
  filters: MarketFilters;
}

export function MarketToolbar({ searchLabel, query, onQueryChange, filters }: MarketToolbarProps) {
  const filterRef = useRef<HTMLButtonElement>(null);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <SearchField
          className="flex-1"
          label={searchLabel}
          value={query}
          onValueChange={onQueryChange}
          onClear={() => onQueryChange('')}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            onQueryChange('');
            e.currentTarget.blur();
          }}
        />
        <FilterButton filters={filters} buttonRef={filterRef} />
      </div>
      {/* Lo pulsado desaparece al quitarlo: el foco vuelve a «Filtros». */}
      <ActiveFilters filters={filters} onRemoved={() => filterRef.current?.focus()} />
    </div>
  );
}

/**
 * Un país a la vez en Clubes (Mario, 2026-12-14) y un nivel a la vez en Jugadores
 * (2026-12-16): con todos juntos la lista era un desplazamiento sin fin. Son pestañas de
 * verdad: dicen cuál está elegida, se recorren con las flechas y siempre hay una elegida;
 * no hay «Todos», porque para encontrar a alguien sin saber su pestaña está la búsqueda.
 *
 * En el móvil la fila se desplaza de lado y no salta de línea: el envoltorio corta lo
 * que sobra (`overflow-x-auto`) y la lista mide lo que miden sus pestañas (`w-max`, y
 * `seg-fit` para que cada una mida lo suyo). Los márgenes negativos con su relleno dejan
 * sitio a la sombra, que si no saldría cortada; abajo no más, o la barra de desplazamiento
 * se monta sobre la lista.
 */
export function CountTabs({
  label,
  tabs,
  value,
  onChange,
}: {
  /** Qué se elige, para el lector de pantalla. */
  label: string;
  tabs: { value: string; label: string; count: number }[];
  value: string;
  /** También al tocar la que ya está elegida: con una búsqueda escrita, la deja. */
  onChange: (value: string) => void;
}) {
  // La elegida, siempre a la vista: un enlace `?club=` puede llevar a la novena pestaña,
  // que en el móvil queda fuera por la derecha. Se desplaza solo la fila, lo justo, y no
  // con `scrollIntoView`: ese movería también la página si la fila no se viera.
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = rowRef.current;
    const tab = row?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!row || !tab) return;
    const box = row.getBoundingClientRect();
    const at = tab.getBoundingClientRect();
    if (at.left < box.left) row.scrollLeft -= box.left - at.left;
    else if (at.right > box.right) row.scrollLeft += at.right - box.right;
  }, [value]);

  return (
    <div ref={rowRef} className="-mb-4 -ml-3 -mt-2 min-w-0 overflow-x-auto pb-4 pl-3 pt-2">
      <div className="w-max">
        <SegmentedControl
          aria-label={label}
          className="seg-fit"
          value={value}
          onValueChange={onChange}
          options={tabs.map((t) => ({
            value: t.value,
            label: (
              <>
                {t.label} <span className="ml-1 tabular-nums">{t.count}</span>
              </>
            ),
          }))}
        />
      </div>
    </div>
  );
}
