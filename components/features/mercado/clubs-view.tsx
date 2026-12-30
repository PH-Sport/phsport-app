'use client';

import { useMemo } from 'react';
import { RowSeparator } from '@/components/ui/row';
import { Surface } from '@/components/ui/surface';
import { LINE_TEXT } from '@/components/features/campograma/pitch';
import { cn } from '@/lib/utils';
import { HighlightedText } from './highlighted-text';
import { POSITION_LABEL, POSITION_LINE, POSITION_SHORT, type Position } from '@/lib/utils/campograma';
import {
  clubSummary,
  marketClubLabel,
  positionMatch,
  type MarketClub,
  type MarketNeed,
  type MarketOffer,
} from '@/lib/utils/mercado';

/** La demarcación con el color de su línea, como en la lista del campograma. */
export function PositionChip({ position }: { position: Position }) {
  return (
    <span
      className={cn(
        'rounded-full border border-current px-1.5 py-0.5 text-[10px] font-medium',
        LINE_TEXT[POSITION_LINE[position]]
      )}
    >
      {POSITION_SHORT[position]}
    </span>
  );
}

function AnyPosition() {
  return (
    <span className="rounded-full border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
      Cualquier posición
    </span>
  );
}

/**
 * Con posiciones marcadas en «Filtros», solo esas, con su nombre entero, y cuántas más
 * busca (Mario, 2026-12-16). Si ninguna está por su nombre, es que acepta cualquiera.
 */
function SoughtPositions({ needs, positions }: { needs: MarketNeed[]; positions: readonly Position[] }) {
  const { matched, others } = positionMatch(needs, positions);
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1">
      {matched.map((p) => (
        <span
          key={p}
          className={cn(
            'rounded-full border border-current px-2 py-0.5 text-xs font-medium',
            LINE_TEXT[POSITION_LINE[p]]
          )}
        >
          {POSITION_LABEL[p]}
        </span>
      ))}
      {matched.length === 0 && <AnyPosition />}
      {others > 0 && <span className="px-0.5 text-xs text-muted-foreground">y {others} más</span>}
    </span>
  );
}

const offeredLabel = (n: number) => `${n} ofrecido${n === 1 ? '' : 's'}`;

/**
 * Lo que busca el club de un vistazo. «Sin datos aún» no es un error: del club solo
 * se sabe que existe. «Nada abierto» es otra cosa: buscaba y ya lo tiene. Y si solo hay
 * una nota, la nota, en una línea; entera, en su panel.
 */
function Summary({ needs, note, query }: { needs: MarketNeed[]; note: string | null; query: string }) {
  const summary = clubSummary(needs, note);
  if (summary.kind === 'empty') return <span className="text-xs italic text-muted-foreground">Sin datos aún</span>;
  if (summary.kind === 'note') {
    return (
      // En dos líneas, en la de la categoría si caben 8rem: una nota larga se corta ahí.
      <span className="min-w-0 flex-1 basis-32 truncate text-xs text-muted-foreground">
        <HighlightedText text={summary.note} query={query} />
      </span>
    );
  }
  if (summary.kind === 'covered') return <span className="text-xs text-muted-foreground">Nada abierto</span>;
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1">
      {summary.positions.map((p) => (
        <PositionChip key={p} position={p} />
      ))}
      {summary.any && <AnyPosition />}
    </span>
  );
}

function ClubRow({
  club,
  needs,
  offered,
  query,
  positions,
  onOpen,
}: {
  club: MarketClub;
  needs: MarketNeed[];
  offered: number;
  query: string;
  positions: readonly Position[];
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      data-market-club
      onClick={onOpen}
      // Móvil y iPad: el nombre y los ofrecidos arriba, la categoría y lo que busca debajo.
      // Desde lg, una sola línea: el envoltorio de abajo se deshace (`lg:contents`) y
      // sus dos piezas pasan a ser columnas de la rejilla. En md, con la barra lateral
      // abierta, a las posiciones no les quedaba ancho y se cortaban (F4.14).
      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 text-left transition-colors hover:bg-accent lg:grid-cols-[minmax(0,16rem)_minmax(0,11rem)_minmax(0,1fr)_auto] lg:gap-x-4"
    >
      <span className="truncate text-sm font-medium">
        <HighlightedText text={marketClubLabel(club)} query={query} />
      </span>
      <span className="col-start-2 row-start-1 justify-self-end text-xs tabular-nums text-muted-foreground lg:col-start-4">
        {offered > 0 && offeredLabel(offered)}
      </span>
      <span className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 lg:contents">
        {/* Sin categoría no ocupa sitio en dos líneas (dejaría un hueco delante), pero
            desde lg guarda su columna para que lo que busca siga alineado. */}
        <span className={cn('max-w-full truncate text-xs text-muted-foreground', !club.category && 'hidden lg:block')}>
          {club.category && <HighlightedText text={club.category} query={query} />}
        </span>
        {positions.length > 0 ? (
          <SoughtPositions needs={needs} positions={positions} />
        ) : (
          <Summary needs={needs} note={club.notes} query={query} />
        )}
      </span>
    </button>
  );
}

interface ClubsViewProps {
  groups: { country: string; clubs: MarketClub[] }[];
  /** Lo escrito en el buscador: sus letras salen coloreadas en cada fila. */
  query: string;
  /**
   * Con el país a la vista. Sin él, la lista es la de una pestaña de país y el país
   * ya lo dice la pestaña: repetirlo encima sería ruido.
   */
  showCountry: boolean;
  /** Las marcadas en «Filtros»: cada fila enseña solo esas. */
  positions: readonly Position[];
  needs: MarketNeed[];
  offers: MarketOffer[];
  /** Lo que se dice cuando no queda ningún club que enseñar. */
  emptyText: string;
  onOpenClub: (id: string) => void;
}

export function ClubsView({
  groups,
  query,
  showCountry,
  positions,
  needs,
  offers,
  emptyText,
  onOpenClub,
}: ClubsViewProps) {
  const needsByClub = useMemo(() => {
    const map = new Map<string, MarketNeed[]>();
    for (const n of needs) map.set(n.clubId, [...(map.get(n.clubId) ?? []), n]);
    return map;
  }, [needs]);

  // Los ofrecimientos cuelgan de la necesidad, no del club: se cuentan a través de ella.
  const offeredByClub = useMemo(() => {
    const clubOfNeed = new Map(needs.map((n) => [n.id, n.clubId]));
    const map = new Map<string, number>();
    for (const o of offers) {
      const clubId = clubOfNeed.get(o.needId);
      if (clubId) map.set(clubId, (map.get(clubId) ?? 0) + 1);
    }
    return map;
  }, [needs, offers]);

  if (groups.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{emptyText}</p>;
  }

  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <section key={g.country} data-country-group={g.country}>
          {showCountry && <h2 className="mb-2 px-1 text-eyebrow text-muted-foreground">{g.country}</h2>}
          {/* En el móvil, sobre el fondo y de borde a borde, como en Diseños. */}
          <Surface variant="plain" padded={false} className="-mx-4 sm:-mx-6 md:mx-0 md:overflow-hidden">
            <ul>
              {g.clubs.map((c, i) => (
                <li key={c.id}>
                  {i > 0 && <RowSeparator />}
                  <ClubRow
                    club={c}
                    needs={needsByClub.get(c.id) ?? []}
                    offered={offeredByClub.get(c.id) ?? 0}
                    query={query}
                    positions={positions}
                    onOpen={() => onOpenClub(c.id)}
                  />
                </li>
              ))}
            </ul>
          </Surface>
        </section>
      ))}
    </div>
  );
}
