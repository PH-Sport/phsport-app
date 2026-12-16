'use client';

import { useSyncExternalStore, type Ref } from 'react';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import { Button, Popover } from 'mochi-ui';
import { cn } from '@/lib/utils';
import { filterCountLabel, filterTitle, NOT_LOADED, type PlayerFilter } from '@/lib/utils/campograma';

export interface ListFilters {
  /** Los que puede usar quien mira: «De baja», solo si puede recuperar. */
  options: PlayerFilter[];
  /** Cuántos se verían al elegir cada uno, en esta categoría y con esta búsqueda; nulo si no han cargado. */
  counts: Record<PlayerFilter, number | null>;
  active: PlayerFilter | null;
  onSelect: (filter: PlayerFilter) => void;
  onClear: () => void;
  /** Al quitar el filtro, lo pulsado desaparece y el foco vuelve a este botón. */
  buttonRef: Ref<HTMLButtonElement>;
}

/**
 * Dónde cabe la palabra: en el móvil no dejaba sitio a la categoría, y desde 1024, con
 * la barra lateral abierta y las categorías en fila, el buscador se quedaba en 110 px.
 * Ahí va solo el icono, como la lupa. En JS porque Mochi pide saberlo (`iconOnly`), y
 * esto no se pinta en el servidor: espera a la cartera.
 *
 * 1150 y no 1280: Safari resta la barra de desplazamiento, que se va al abrir el panel.
 * En una pantalla de 1280 el botón cambiaba de forma al abrirlo y perdía el foco.
 */
const WITH_LABEL = '(min-width: 768px) and (max-width: 1023px), (min-width: 1150px)';
const subscribeLabel = (onChange: () => void) => {
  const mq = window.matchMedia(WITH_LABEL);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
};

/**
 * «Filtros», junto al buscador de Lista. Uno cada vez: elegirlo lo aplica y cierra el
 * panel, sin «Aplicar»; volver a tocar el que está puesto lo quita. En el ordenador es
 * un panel que sale del botón; en el móvil, una hoja.
 */
export function FilterButton({ options, counts, active, onSelect, onClear, buttonRef }: ListFilters) {
  const iconOnly = !useSyncExternalStore(
    subscribeLabel,
    () => window.matchMedia(WITH_LABEL).matches,
    () => true
  );
  const icon = <SlidersHorizontal className="h-[18px] w-[18px]" />;

  return (
    <Popover
      label="Filtros"
      placement="bottom-end"
      width={280}
      content={({ close }) => (
        <ul className="-mx-2 sm:-my-1.5">
          {options.map((filter) => {
            const selected = filter === active;
            const count = counts[filter];
            return (
              <li key={filter}>
                <button
                  type="button"
                  data-filter={filter}
                  data-autofocus={selected ? '' : undefined}
                  aria-label={filterCountLabel(filter, count)}
                  aria-pressed={selected}
                  // El puesto no se apaga aunque se quede sin nadie: tocarlo lo quita. Y uno sin
                  // cargar tampoco: en la lista está «Reintentar».
                  disabled={count === 0 && !selected}
                  onClick={() => {
                    close();
                    if (selected) onClear();
                    else onSelect(filter);
                  }}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                >
                  <span className={cn('flex-1', selected && 'font-semibold')}>{filterTitle(filter)}</span>
                  {selected && <Check aria-hidden className="h-4 w-4 shrink-0" />}
                  <span className="tabular-nums text-muted-foreground">{count ?? NOT_LOADED}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    >
      <Button
        // Al girar la tableta pasa de palabra a icono: sin remontarlo, Mochi le guarda el
        // ancho de antes y deja un hueco.
        key={iconOnly ? 'icon' : 'label'}
        ref={buttonRef}
        variant="surface"
        size="lg"
        iconOnly={iconOnly}
        icon={iconOnly ? undefined : icon}
        aria-label={active ? `Filtros, puesto: ${filterTitle(active)}` : 'Filtros'}
      >
        {iconOnly ? icon : 'Filtros'}
      </Button>
    </Popover>
  );
}

/** El filtro puesto, con su ✕. El aviso va aparte y siempre montado, o no se leería al aparecer. */
export function ActiveFilter({ active, onClear }: Pick<ListFilters, 'active' | 'onClear'>) {
  return (
    <>
      <p role="status" className="sr-only">
        {active && `Filtro puesto: ${filterTitle(active)}`}
      </p>
      {active && (
        <div data-active-filter={active}>
          <Button
            variant="surface"
            size="sm"
            icon={<X className="h-4 w-4" />}
            aria-label={`Quitar el filtro ${filterTitle(active)}`}
            onClick={onClear}
          >
            {filterTitle(active)}
          </Button>
        </div>
      )}
    </>
  );
}
