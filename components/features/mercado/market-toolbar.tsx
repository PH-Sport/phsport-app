'use client';

import { useEffect, useRef } from 'react';
import { SegmentedControl, Select } from 'mochi-ui';
import { SearchField } from '@/components/ui/search-field';
import { POSITION_LABEL, POSITIONS, type Position } from '@/lib/utils/campograma';
import type { CountryTab } from '@/lib/utils/mercado';

/** «Sin filtro», con valor propio: vacío sería «nada elegido» y no saldría en la lista. */
const ALL = 'todas';

interface MarketToolbarProps {
  /** «Buscar club» o «Buscar jugador»: es también el nombre del campo. */
  searchLabel: string;
  query: string;
  onQueryChange: (query: string) => void;
  position: Position | null;
  onPositionChange: (position: Position | null) => void;
}

export function MarketToolbar({
  searchLabel,
  query,
  onQueryChange,
  position,
  onPositionChange,
}: MarketToolbarProps) {
  return (
    // Columnas explícitas: la implícita crecería con el texto del desplegable y en
    // el móvil empujaría la fila fuera de la pantalla.
    <div className="grid grid-cols-1 gap-2 md:grid-cols-[minmax(0,1fr)_15rem]">
      <SearchField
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

      <Select
        label="Posición"
        value={position ?? ALL}
        onValueChange={(v) => onPositionChange(v === ALL ? null : (v as Position))}
        options={[
          { value: ALL, label: 'Todas las posiciones' },
          ...POSITIONS.map((p) => ({ value: p, label: POSITION_LABEL[p] })),
        ]}
      />
    </div>
  );
}

/**
 * Un país a la vez en Clubes (Mario, 2026-12-14): con todos juntos la lista era un
 * desplazamiento sin fin. Son pestañas de verdad: dicen cuál está elegida, se
 * recorren con las flechas y siempre hay una elegida; no hay «Todos», porque para
 * encontrar un club sin saber su país está la búsqueda.
 *
 * En el móvil la fila se desplaza de lado y no salta de línea: el envoltorio corta lo
 * que sobra (`overflow-x-auto`) y la lista mide lo que miden sus pestañas (`w-max`, y
 * `seg-fit` para que cada una mida lo suyo). Los márgenes negativos con su relleno dejan
 * sitio a la sombra, que si no saldría cortada; abajo no más, o la barra de desplazamiento
 * se monta sobre la lista.
 */
export function CountryTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: CountryTab[];
  value: string;
  /** También al tocar la que ya está elegida: con una búsqueda escrita, la deja. */
  onChange: (country: string) => void;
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
          aria-label="País"
          className="seg-fit"
          value={value}
          onValueChange={onChange}
          options={tabs.map((t) => ({
            value: t.country,
            label: (
              <>
                {t.country} <span className="ml-1 tabular-nums">{t.count}</span>
              </>
            ),
          }))}
        />
      </div>
    </div>
  );
}
