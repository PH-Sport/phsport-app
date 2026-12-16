'use client';

import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Search } from 'lucide-react';
import { Button, Select } from 'mochi-ui';
import { SearchField } from '@/components/ui/search-field';
import { Tabs, TabsList, TabsTriggerSliding } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { SIGNALS, type PortfolioCategory, type Signal } from '@/lib/utils/campograma';

/**
 * Las señales de la categoría (en cesión, pendientes de movimiento, sin club y, para
 * quien puede recuperar, las bajas) como botones que abren su lista. Solo las que
 * tienen alguien: un cero no lleva a ninguna parte (fase E del plan de Mochi,
 * 2026-12-01). Antes había además un «Jugadores» que repetía el número de la
 * categoría, y las cifras sueltas no parecían botones.
 */
function Signals({
  bySignal,
  onOpenSignal,
  inactive,
}: {
  bySignal: Record<Signal, number>;
  onOpenSignal: (signal: Signal) => void;
  inactive?: { count: number; onOpen: () => void };
}) {
  const LABEL: Record<Signal, string> = { loaned: 'En cesión', pending: 'Pendiente de movimiento', noClub: 'Sin club' };
  const chip =
    'inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm shadow-raised outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring';
  const shown = (Object.keys(SIGNALS) as Signal[]).filter((signal) => bySignal[signal] > 0);
  if (shown.length === 0 && !(inactive && inactive.count > 0)) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {shown.map((signal) => (
        <button
          key={signal}
          type="button"
          data-signal={signal}
          onClick={() => onOpenSignal(signal)}
          className={chip}
        >
          <b className="font-semibold tabular-nums">{bySignal[signal]}</b>
          <span className="text-muted-foreground">{LABEL[signal]}</span>
        </button>
      ))}
      {inactive && inactive.count > 0 && (
        <button type="button" data-signal="inactive" onClick={inactive.onOpen} className={chip}>
          <b className="font-semibold tabular-nums">{inactive.count}</b>
          <span className="text-muted-foreground">De baja</span>
        </button>
      )}
    </div>
  );
}

interface ToolbarProps {
  categories: PortfolioCategory[];
  categoryId: string | undefined;
  onCategoryChange: (id: string) => void;
  /** Coincidencias por categoría; sin búsqueda, sus jugadores. */
  counts: Record<string, number>;
  query: string;
  onQueryChange: (query: string) => void;
  bySignal: Record<Signal, number>;
  onOpenSignal: (signal: Signal) => void;
  /** La lista de bajas: solo para quien puede recuperar. */
  inactive?: { count: number; onOpen: () => void };
}

export function Toolbar({
  categories,
  categoryId,
  onCategoryChange,
  counts,
  query,
  onQueryChange,
  bySignal,
  onOpenSignal,
  inactive,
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
        <Tabs value={categoryId} onValueChange={onCategoryChange} className="hidden lg:block">
          <TabsList>
            {categories.map((c) => (
              <TabsTriggerSliding
                key={c.id}
                value={c.id}
                active={c.id === categoryId}
                indicatorId="campograma-categoria"
              >
                {c.shortName}
                <span
                  className={cn(
                    'ml-1.5 text-xs tabular-nums text-muted-foreground',
                    filtering && (counts[c.id] ?? 0) > 0 && 'font-semibold text-foreground'
                  )}
                >
                  {counts[c.id] ?? 0}
                </span>
              </TabsTriggerSliding>
            ))}
          </TabsList>
        </Tabs>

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
      </div>

      {/* Debajo de categoría y buscador, que son lo primero que se toca. */}
      <Signals bySignal={bySignal} onOpenSignal={onOpenSignal} inactive={inactive} />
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
  onJump,
}: {
  category: PortfolioCategory | undefined;
  activeHits: number;
  others: PortfolioCategory[];
  counts: Record<string, number>;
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
      {others.length === 0 && <span className="text-muted-foreground">Prueba con otro nombre o club.</span>}
    </div>
  );
}
