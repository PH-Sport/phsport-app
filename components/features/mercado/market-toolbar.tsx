'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Menu, SegmentedControl } from 'mochi-ui';
import { SearchField } from '@/components/ui/search-field';
import { cn } from '@/lib/utils';
import { ActiveFilters, FilterButton, type MarketFilters } from './filters';

interface MarketToolbarProps {
  /** «Buscar club» o «Buscar jugador»: es también el nombre del campo. */
  searchLabel: string;
  query: string;
  onQueryChange: (query: string) => void;
  filters: MarketFilters;
  /** Clubes o Jugadores, en el móvil; en el ordenador va en la cabecera. */
  views: ReactNode;
  /** El país o el nivel. Sin él (un mercado sin clubes), solo el buscador. */
  tabs?: CountTabsProps;
  /** Al buscar, dónde se mira: «Buscando en todos los países». */
  searchScope: string | null;
}

/**
 * Todo lo que manda en la lista, en una fila (Mario, 2026-12-22): en el ordenador, el país,
 * el buscador y los filtros; en el móvil, Clubes o Jugadores con la lupa y los filtros, y el
 * país debajo, escrito, que se cambia tocándolo.
 */
export function MarketToolbar({
  searchLabel,
  query,
  onQueryChange,
  filters,
  views,
  tabs,
  searchScope,
}: MarketToolbarProps) {
  const filterRef = useRef<HTMLButtonElement>(null);
  return (
    <div className="space-y-2 md:space-y-3">
      <div className="flex items-center gap-2 md:flex-wrap lg:flex-nowrap">
        {tabs && (
          <div className="hidden min-w-0 md:block md:w-full lg:w-auto lg:flex-1">
            <CountTabs {...tabs} />
          </div>
        )}
        <SearchField
          collapse="md"
          value={query}
          onValueChange={onQueryChange}
          label={searchLabel}
          asideClassName="md:hidden"
          className={cn('md:flex-1', tabs && 'lg:w-56 lg:flex-none')}
        >
          {views}
        </SearchField>
        <FilterButton filters={filters} buttonRef={filterRef} />
      </div>
      {/* La misma línea dice el país o, al buscar, dónde se busca: la lista no se mueve. */}
      {tabs && !searchScope && (
        <div className="md:hidden">
          <CountMenu {...tabs} />
        </div>
      )}
      {searchScope && (
        <p className="flex min-h-9 items-center text-sm text-muted-foreground md:min-h-0">{searchScope}</p>
      )}
      {/* Lo pulsado desaparece al quitarlo: el foco vuelve a «Filtros». */}
      <ActiveFilters filters={filters} onRemoved={() => filterRef.current?.focus()} />
    </div>
  );
}

interface CountTabsProps {
  /** Qué se elige, para el lector de pantalla. */
  label: string;
  tabs: { value: string; label: string; count: number }[];
  value: string;
  /** También al tocar la que ya está elegida: con una búsqueda escrita, la deja. */
  onChange: (value: string) => void;
}

/** Lo mismo que `CountTabs`, en el móvil: con doce países la fila se salía por la derecha. */
function CountMenu({ label, tabs, value, onChange }: CountTabsProps) {
  const current = tabs.find((t) => t.value === value);
  return (
    <Menu
      label={label}
      items={tabs.map((t) => ({
        id: t.value,
        label: `${t.label} · ${t.count}`,
        icon: t.value === value ? <Check className="h-4 w-4" /> : undefined,
        onSelect: () => onChange(t.value),
      }))}
    >
      <button
        type="button"
        data-count-menu
        aria-label={`${label}: ${current?.label ?? ''}, ${current?.count ?? 0}`}
        // 36 px a la vista y 44 al dedo: lo que falta lo pone el `before`, sin separar la lista.
        className="relative -ml-2 flex min-h-9 items-center before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] gap-1.5 rounded-full px-2 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {current?.label}
        <span className="font-medium tabular-nums text-muted-foreground">{current?.count}</span>
        <ChevronDown aria-hidden className="h-4 w-4 text-muted-foreground" />
      </button>
    </Menu>
  );
}

/**
 * Un país a la vez en Clubes (Mario, 2026-12-14) y un nivel a la vez en Jugadores
 * (2026-12-16): con todos juntos la lista era un desplazamiento sin fin. Son pestañas de
 * verdad: dicen cuál está elegida, se recorren con las flechas y siempre hay una elegida;
 * no hay «Todos», porque para encontrar a alguien sin saber su pestaña está la búsqueda.
 *
 * Si no caben, la fila se desplaza de lado y no salta de línea: el envoltorio corta lo
 * que sobra (`overflow-x-auto`) y la lista mide lo que miden sus pestañas (`w-max`, y
 * `seg-fit` para que cada una mida lo suyo). Los márgenes negativos con su relleno dejan
 * sitio a la sombra, que si no saldría cortada; abajo no más, o la barra de desplazamiento
 * se monta sobre la lista. A la derecha se desvanece: cortada en seco no parecía que siguiera.
 *
 * Con ratón, la barra está siempre y va dentro de ese relleno (5 + sus 11 px = los 16 de
 * `pb-4`); si cabe todo no se ve. Con `auto` aparecía en Clubes y no en Jugadores, y al
 * cambiar de una a otra la lista saltaba 11 px (Mario, 2026-12-30). En una ventana estrecha
 * el buscador va justo debajo y la tapaba: ahí la fila le deja 8 px más.
 */
function CountTabs({ label, tabs, value, onChange }: CountTabsProps) {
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
    <div ref={rowRef} className="-mb-4 -ml-3 -mt-2 min-w-0 overflow-x-auto pb-4 pl-3 pr-6 pt-2 [@media(hover:hover)_and_(pointer:fine)]:overflow-x-scroll [@media(hover:hover)_and_(pointer:fine)]:pb-[5px] [@media(hover:hover)_and_(pointer:fine)_and_(max-width:1023px)]:-mb-2 [mask-image:linear-gradient(to_right,#000_calc(100%_-_1.5rem),transparent)]">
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
