'use client';

import { RowSeparator } from '@/components/ui/row';
import { Surface } from '@/components/ui/surface';
import { cn } from '@/lib/utils';
import { clubLabel } from '@/lib/utils/campograma';
import type { OfferTarget, PeopleGroup, Person } from '@/lib/utils/mercado';
import { PositionChip } from './clubs-view';
import { HighlightedText } from './highlighted-text';

/** De PH y de fuera, la misma fila: nombre, posiciones, sus datos y su club. */
function PlayerRow({ person, query, onOpen }: { person: Person; query: string; onOpen: () => void }) {
  const { facts, positions, target } = person;
  // «sin confirmar» no es un club y la búsqueda no lo mira: no se colorea. De uno de fuera
  // no se espera el club: si falta, no se dice.
  const club = person.club ? (
    <HighlightedText text={person.club} query={query} />
  ) : target.kind === 'ph' ? (
    <span className="italic">{clubLabel(null)}</span>
  ) : null;
  const empty = !facts && !club;
  return (
    <button
      type="button"
      data-person={target.kind}
      onClick={onOpen}
      // Móvil y iPad: nombre y posiciones arriba, sus datos y su club debajo. Desde lg, una
      // sola línea: el envoltorio de abajo se deshace y sus piezas son columnas. La última
      // lleva un mínimo: con la barra lateral abierta, las otras se lo comían todo (F4.19).
      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 text-left transition-colors hover:bg-accent lg:grid-cols-[minmax(0,16rem)_minmax(0,9rem)_minmax(0,12rem)_minmax(7rem,1fr)] lg:gap-x-4"
    >
      <span className="truncate text-sm font-medium">
        <HighlightedText text={person.name} query={query} />
      </span>
      <span className="flex flex-wrap justify-end gap-1 lg:justify-start">
        {positions.map((p) => (
          <PositionChip key={p} position={p} />
        ))}
      </span>
      <span className="col-span-2 min-w-0 lg:contents">
        {/* En dos líneas: datos y club en la de abajo; si no hay ninguno, se dice. Solo se colorea
            el club: la búsqueda no mira año, pie ni altura, y colorear «Zurdo» o el «20»
            de «2004» señalaría algo que no hizo salir la fila. */}
        <span className={cn('block truncate text-xs text-muted-foreground lg:hidden', empty && 'italic')}>
          {empty ? (
            'Sin datos aún'
          ) : (
            <>
              {facts}
              {facts && club && ' · '}
              {club}
            </>
          )}
        </span>
        <span className={cn('hidden truncate text-xs tabular-nums text-muted-foreground lg:block', empty && 'italic')}>
          {empty ? 'Sin datos aún' : facts}
        </span>
        <span className="hidden truncate text-xs text-muted-foreground lg:block">{club}</span>
      </span>
    </button>
  );
}

interface PlayersViewProps {
  /** El de la pestaña elegida, o al buscar, todos los que tengan a alguien. */
  groups: PeopleGroup[];
  /** Con el nombre de cada grupo encima. Sin él ya lo dice la pestaña. */
  showGroup: boolean;
  /** Lo escrito en el buscador: sus letras salen coloreadas en cada fila. */
  query: string;
  /** Lo que se dice cuando no queda nadie que enseñar. */
  emptyText: string;
  onOpen: (target: OfferTarget) => void;
}

export function PlayersView({ groups, showGroup, query, emptyText, onOpen }: PlayersViewProps) {
  const shown = groups.filter((g) => g.people.length > 0);
  if (shown.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{emptyText}</p>;
  }
  return (
    <div className="space-y-6">
      {shown.map((g) => (
        <section key={g.id} data-players-group={g.id}>
          {showGroup && <h2 className="mb-2 px-1 text-eyebrow text-muted-foreground">{g.label}</h2>}
          {/* En el móvil, sobre el fondo y de borde a borde, como en Diseños. */}
          <Surface variant="plain" padded={false} className="-mx-4 sm:-mx-6 md:mx-0 md:overflow-hidden">
            <ul>
              {g.people.map((p, i) => (
                <li key={`${p.target.kind}:${p.target.playerId}`}>
                  {i > 0 && <RowSeparator />}
                  <PlayerRow person={p} query={query} onOpen={() => onOpen(p.target)} />
                </li>
              ))}
            </ul>
          </Surface>
        </section>
      ))}
    </div>
  );
}
