'use client';

import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ChevronDown, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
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
                    filtering && (counts[c.id] ?? 0) > 0 && 'font-semibold text-primary-text'
                  )}
                >
                  {counts[c.id] ?? 0}
                </span>
              </TabsTriggerSliding>
            ))}
          </TabsList>
        </Tabs>

        {/* Un <select> nativo abre la rueda del sistema y no hay que inventarse la
            accesibilidad. text-base: con menos, Safari de iOS hace zoom al tocarlo. */}
        <div className={cn('relative min-w-0 flex-1 lg:hidden', searchOpen && 'hidden')}>
          <select
            aria-label="Categoría"
            value={categoryId}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="h-10 w-full appearance-none truncate rounded-lg border border-input bg-card pl-3 pr-8 text-base text-foreground"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.shortName} · {counts[c.id] ?? 0}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        </div>

        <button
          type="button"
          aria-label="Buscar"
          aria-expanded={searchOpen}
          onClick={() => {
            // Safari de iOS solo saca el teclado si el foco llega dentro del propio
            // toque: flushSync deja el campo ya visible en esta misma línea.
            flushSync(() => setSearchOpen(true));
            inputRef.current?.focus();
          }}
          className={cn(
            'grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-input bg-card text-muted-foreground lg:hidden',
            searchOpen && 'hidden'
          )}
        >
          <Search className="h-4 w-4" />
        </button>

        <div className={cn('relative min-w-0 flex-1 lg:block', searchOpen ? 'block' : 'hidden')}>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onBlur={closeSearchIfEmpty}
            onKeyDown={(e) => {
              if (e.key !== 'Escape') return;
              onQueryChange('');
              setSearchOpen(false);
              e.currentTarget.blur();
            }}
            placeholder="Buscar jugador o club…"
            aria-label="Buscar jugador o club"
            autoComplete="off"
            className="h-10 pl-9 pr-9 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {query && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => {
                onQueryChange('');
                setSearchOpen(false);
              }}
              className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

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
          {c.shortName} <span className="tabular-nums text-primary-text">{counts[c.id]}</span>
        </button>
      ))}
      {others.length === 0 && <span className="text-muted-foreground">Prueba con otro nombre o club.</span>}
    </div>
  );
}
