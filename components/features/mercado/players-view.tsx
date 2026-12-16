'use client';

import { RowSeparator } from '@/components/ui/row';
import { Surface } from '@/components/ui/surface';
import { cn } from '@/lib/utils';
import { clubLabel } from '@/lib/utils/campograma';
import { playerFacts, type ListedPhPlayer, type MarketPlayer } from '@/lib/utils/mercado';
import { PositionChip } from './clubs-view';
import { HighlightedText } from './highlighted-text';

function PlayerRow({ player, query, onOpen }: { player: MarketPlayer; query: string; onOpen: () => void }) {
  const facts = playerFacts(player);
  const club = player.currentClub;
  const summary = [facts, club].filter(Boolean).join(' · ');
  return (
    <button
      type="button"
      data-market-player
      onClick={onOpen}
      // Móvil y iPad: nombre y posiciones arriba, sus datos y su club debajo. Desde lg, una
      // sola línea: el envoltorio de abajo se deshace y sus piezas son columnas. La última
      // lleva un mínimo: con la barra lateral abierta, las otras se lo comían todo (F4.19).
      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 text-left transition-colors hover:bg-accent lg:grid-cols-[minmax(0,16rem)_minmax(0,9rem)_minmax(0,12rem)_minmax(7rem,1fr)] lg:gap-x-4"
    >
      <span className="truncate text-sm font-medium">
        <HighlightedText text={player.name} query={query} />
      </span>
      <span className="flex flex-wrap justify-end gap-1 lg:justify-start">
        {player.positions.map((p) => (
          <PositionChip key={p} position={p} />
        ))}
      </span>
      <span className="col-span-2 min-w-0 lg:contents">
        {/* En dos líneas: datos y club en la de abajo; si no hay ninguno, se dice. Solo se colorea
            el club: la búsqueda no mira año, pie ni altura, y colorear «Zurdo» o el «20»
            de «2004» señalaría algo que no hizo salir la fila. */}
        <span className={cn('block truncate text-xs text-muted-foreground lg:hidden', !summary && 'italic')}>
          {summary ? (
            <>
              {facts}
              {facts && club && ' · '}
              {club && <HighlightedText text={club} query={query} />}
            </>
          ) : (
            'Sin datos aún'
          )}
        </span>
        <span className={cn('hidden truncate text-xs tabular-nums text-muted-foreground lg:block', !summary && 'italic')}>
          {summary ? facts : 'Sin datos aún'}
        </span>
        <span className="hidden truncate text-xs text-muted-foreground lg:block">
          {club && <HighlightedText text={club} query={query} />}
        </span>
      </span>
    </button>
  );
}

/**
 * Un jugador de PH en el mercado. La misma rejilla que la de fuera, para que las
 * columnas casen entre los dos grupos: nombre, posición, su club en la cartera y la
 * nota. En dos líneas, la nota y el club van juntos debajo, la nota primero: es lo que
 * dice por qué se mueve.
 */
function PhPlayerRow({ entry, query, onOpen }: { entry: ListedPhPlayer; query: string; onOpen: () => void }) {
  const { player, listing } = entry;
  // El club también se busca, así que también se colorea. «sin confirmar» no: no es un
  // club y la búsqueda no lo mira.
  const club = player.ownerClub ? (
    <HighlightedText text={player.ownerClub} query={query} />
  ) : (
    <span className="italic">{clubLabel(null)}</span>
  );
  return (
    <button
      type="button"
      data-ph-market-player
      onClick={onOpen}
      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 text-left transition-colors hover:bg-accent lg:grid-cols-[minmax(0,16rem)_minmax(0,9rem)_minmax(0,12rem)_minmax(7rem,1fr)] lg:gap-x-4"
    >
      <span className="truncate text-sm font-medium">
        <HighlightedText text={player.name} query={query} />
      </span>
      <span className="flex justify-end lg:justify-start">
        <PositionChip position={player.position} />
      </span>
      <span className="col-span-2 min-w-0 lg:contents">
        <span className="block truncate text-xs text-muted-foreground lg:hidden">
          {listing.notes && (
            <>
              <HighlightedText text={listing.notes} query={query} />
              {' · '}
            </>
          )}
          {club}
        </span>
        <span className="hidden truncate text-xs text-muted-foreground lg:block">{club}</span>
        <span className="hidden truncate text-xs text-muted-foreground lg:block">
          {listing.notes && <HighlightedText text={listing.notes} query={query} />}
        </span>
      </span>
    </button>
  );
}

/** Un grupo de la vista, con su recuento: «De PH en el mercado» o «De fuera». */
function Group({
  id,
  title,
  count,
  emptyText,
  children,
}: {
  id: 'ph' | 'market';
  title: string;
  count: number;
  emptyText: string;
  children: React.ReactNode;
}) {
  return (
    <section data-players-group={id}>
      <h2 className="mb-2 flex items-baseline gap-2 px-1 text-eyebrow text-muted-foreground">
        {title}
        <span className="tabular-nums">{count}</span>
      </h2>
      {count === 0 ? (
        <p className="px-1 py-4 text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <Surface variant="grouped" padded={false} className="overflow-hidden">
          <ul>{children}</ul>
        </Surface>
      )}
    </section>
  );
}

interface PlayersViewProps {
  /** Los de PH en el mercado, ya filtrados. */
  phPlayers: ListedPhPlayer[];
  /** La cartera no cargó: sin ella no se sabe quién de PH es quién. */
  phUnavailable: boolean;
  players: MarketPlayer[];
  /** Lo escrito en el buscador: sus letras salen coloreadas en cada fila. */
  query: string;
  /** Hay búsqueda o filtro de posición: un grupo vacío no es que no haya nadie. */
  filtering: boolean;
  /** Lo que se dice cuando la búsqueda deja los dos grupos vacíos. */
  emptyText: string;
  onOpenPhPlayer: (portfolioPlayerId: string) => void;
  onOpenPlayer: (id: string) => void;
}

/** Los jugadores del Mercado en dos grupos: primero los de PH que se mueven, luego los de fuera. */
export function PlayersView({
  phPlayers,
  phUnavailable,
  players,
  query,
  filtering,
  emptyText,
  onOpenPhPlayer,
  onOpenPlayer,
}: PlayersViewProps) {
  if (filtering && phPlayers.length === 0 && players.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{emptyText}</p>;
  }
  const noneFiltered = 'Ninguno encaja con la búsqueda.';
  return (
    <div className="space-y-6">
      <Group
        id="ph"
        title="De PH en el mercado"
        count={phPlayers.length}
        emptyText={
          phUnavailable
            ? 'No se ha podido cargar la cartera.'
            : filtering
              ? noneFiltered
              : 'Ningún jugador de PH en el mercado todavía.'
        }
      >
        {phPlayers.map((entry, i) => (
          <li key={entry.listing.id}>
            {i > 0 && <RowSeparator />}
            <PhPlayerRow entry={entry} query={query} onOpen={() => onOpenPhPlayer(entry.player.id)} />
          </li>
        ))}
      </Group>
      <Group
        id="market"
        title="De fuera"
        count={players.length}
        emptyText={filtering ? noneFiltered : 'Todavía no hay jugadores de fuera.'}
      >
        {players.map((p, i) => (
          <li key={p.id}>
            {i > 0 && <RowSeparator />}
            <PlayerRow player={p} query={query} onOpen={() => onOpenPlayer(p.id)} />
          </li>
        ))}
      </Group>
    </div>
  );
}
