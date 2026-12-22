'use client';

import type { Ref } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { Button, Checkbox, Popover } from 'mochi-ui';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import { cn } from '@/lib/utils';
import { POSITION_LABEL, POSITIONS, type Position } from '@/lib/utils/campograma';

export interface MarketFilters {
  positions: Position[];
  onPositionsChange: (positions: Position[]) => void;
  /**
   * Solo en Clubes, y solo si en el país que se mira hay más de una: cada país tiene las
   * suyas (`categoryOptions`).
   */
  category?: {
    country: string;
    options: string[];
    value: string[];
    onChange: (categories: string[]) => void;
  };
  /** Cuántos quedan a la vista, en palabras: «8 clubes». */
  result: string;
}

const toggled = <T,>(list: T[], item: T, on: boolean) => (on ? [...list, item] : list.filter((x) => x !== item));

/** Las que no tienen pareja (izq. y der.) van a lo ancho: así cada pareja cae en su fila. */
const ALONE: readonly Position[] = ['POR', 'MC', 'DEL'];

function Option({
  label,
  checked,
  onChange,
  wide = false,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        // Solo con ratón: en táctil, la última tocada se quedaba sombreada y parecía elegida.
        'relative flex min-h-10 items-center rounded-lg px-2 transition-colors [@media(hover:hover)]:hover:bg-accent',
        wide && 'col-span-2'
      )}
    >
      <Checkbox
        size="sm"
        checked={checked}
        onCheckedChange={onChange}
        label={
          <>
            {label}
            {/* La etiqueta mide una línea: esto hace que se pueda pulsar la fila entera. */}
            <span aria-hidden className="absolute inset-0" />
          </>
        }
      />
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1 px-2 text-eyebrow text-muted-foreground">{title}</legend>
      <div className="grid grid-cols-2">{children}</div>
    </fieldset>
  );
}

/**
 * «Filtros», junto al buscador (Mario, 2026-12-16: un solo botón donde marcar lo que se
 * quiere ver, y no la pantalla llena de controles). Se marcan varias y se aplica al
 * momento, sin cerrar el panel; con varias posiciones sale quien busca cualquiera de ellas.
 */
export function FilterButton({ filters, buttonRef }: { filters: MarketFilters; buttonRef: Ref<HTMLButtonElement> }) {
  const { positions, onPositionsChange, category, result } = filters;
  const count = positions.length + (category?.value.length ?? 0);
  // En el móvil, solo el icono; lo marcado ya sale debajo. En JS porque Mochi pide saberlo.
  const iconOnly = useIsMobile();
  return (
    <Popover
      label="Filtros"
      placement="bottom-end"
      width={320}
      content={({ close }) => (
        <div className="-mx-2 space-y-4">
          <Group title="Posición">
            {POSITIONS.map((p) => (
              <Option
                key={p}
                label={POSITION_LABEL[p]}
                wide={ALONE.includes(p)}
                checked={positions.includes(p)}
                onChange={(on) => onPositionsChange(toggled(positions, p, on))}
              />
            ))}
          </Group>
          {category && (
            <Group title={`Categoría · ${category.country}`}>
              {category.options.map((c) => (
                <Option
                  key={c}
                  label={c}
                  checked={category.value.includes(c)}
                  onChange={(on) => category.onChange(toggled(category.value, c, on))}
                />
              ))}
            </Group>
          )}
          {/* En el móvil el panel es una hoja que tapa la lista: aquí se ve cuántos quedan. */}
          <div className="px-2 sm:hidden">
            <Button variant="accent" fullWidth onClick={close}>
              {`Ver ${result}`}
            </Button>
          </div>
        </div>
      )}
    >
      <Button
        // Al girar la tableta pasa de palabra a icono: ver `campograma/filters.tsx`.
        key={iconOnly ? 'icon' : 'label'}
        ref={buttonRef}
        variant="surface"
        iconOnly={iconOnly}
        icon={iconOnly ? undefined : <SlidersHorizontal className="h-[18px] w-[18px]" />}
        aria-label={count > 0 ? `Filtros, ${count} ${count === 1 ? 'puesto' : 'puestos'}` : 'Filtros'}
      >
        {iconOnly ? (
          <SlidersHorizontal className={cn('h-[18px] w-[18px]', count > 0 && 'text-primary-text')} />
        ) : count > 0 ? (
          `Filtros · ${count}`
        ) : (
          'Filtros'
        )}
      </Button>
    </Popover>
  );
}

/** Lo marcado, cada cosa con su ✕, y cuántos quedan. El aviso va siempre montado, o no se leería al aparecer. */
export function ActiveFilters({ filters, onRemoved }: { filters: MarketFilters; onRemoved: () => void }) {
  const { positions, onPositionsChange, category, result } = filters;
  const chips = [
    ...POSITIONS.filter((p) => positions.includes(p)).map((p) => ({
      id: p as string,
      label: POSITION_LABEL[p],
      remove: () => onPositionsChange(toggled(positions, p, false)),
    })),
    ...(category
      ? category.options
          .filter((c) => category.value.includes(c))
          .map((c) => ({ id: c, label: c, remove: () => category.onChange(toggled(category.value, c, false)) }))
      : []),
  ];
  const any = chips.length > 0;
  return (
    <div className={cn('flex flex-wrap items-center gap-2', !any && 'sr-only')}>
      {chips.map((chip) => (
        <div key={chip.id} data-active-filter={chip.id}>
          <Button
            variant="surface"
            size="sm"
            icon={<X className="h-4 w-4" />}
            aria-label={`Quitar el filtro ${chip.label}`}
            onClick={() => {
              chip.remove();
              onRemoved();
            }}
          >
            {chip.label}
          </Button>
        </div>
      ))}
      <p role="status" className="px-1 text-sm tabular-nums text-muted-foreground">
        {any && result}
      </p>
    </div>
  );
}
