'use client';

import { useMemo, useState } from 'react';
import { Accordion, AccordionItem, Checkbox } from 'mochi-ui';
import { SearchField } from '@/components/ui/search-field';
import type { PortfolioCategory } from '@/lib/utils/campograma';
import {
  blockedFor,
  filterPeople,
  offerGroups,
  sameTarget,
  type MarketClub,
  type MarketNeed,
  type MarketOffer,
  type OfferTarget,
  type Person,
} from '@/lib/utils/mercado';
import { CappedList } from './capped-list';
import { PositionChip } from './clubs-view';
import { HighlightedText } from './highlighted-text';

/** Los que se ven de entrada en cada grupo: de su nivel suelen ser seis. */
const GROUP_PREVIEW = 10;

/** Con una o dos letras sale media cartera: lo que hace falta es escribir más. */
const RESULTS_SHOWN = 20;

const LEVEL = 'nivel';

const BLOCKED_LABEL = { offered: 'Ya ofrecido', own: 'Ya es de este club' };

function PersonText({ person, query }: { person: Person; query: string }) {
  return (
    <>
      <span className="block truncate text-[15px] font-medium leading-5">
        <HighlightedText text={person.name} query={query} />
      </span>
      <span className="block truncate text-xs font-normal leading-4 text-muted-foreground">
        {person.facts}
        {person.facts && person.club && ' · '}
        {person.club && <HighlightedText text={person.club} query={query} />}
      </span>
    </>
  );
}

function Positions({ person }: { person: Person }) {
  return (
    <span className="flex shrink-0 flex-wrap justify-end gap-1">
      {person.positions.map((p) => (
        <PositionChip key={p} position={p} />
      ))}
    </span>
  );
}

interface OfferPickerProps {
  club: MarketClub;
  need: MarketNeed;
  /** Todos, de PH y de fuera (`peopleOf`). */
  people: Person[];
  offers: MarketOffer[];
  categories: PortfolioCategory[];
  /** Los marcados. Viven en la página: el botón de ofrecer va en el pie de la hoja. */
  picked: OfferTarget[];
  onPickedChange: (picked: OfferTarget[]) => void;
  /** Mientras se guarda no se marca ni se desmarca. */
  disabled: boolean;
  /** La cartera no cargó: solo se puede ofrecer a los de fuera. */
  phUnavailable: boolean;
}

/**
 * Elegir a quién se ofrece a un club (boceto aprobado por Mario, 2026-12-16). Se abre por
 * los de la posición y el nivel del club, y los demás quedan plegados con su número. El
 * buscador encuentra a cualquiera, juegue donde juegue.
 */
export function OfferPicker({
  club,
  need,
  people,
  offers,
  categories,
  picked,
  onPickedChange,
  disabled,
  phUnavailable,
}: OfferPickerProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string[]>([LEVEL]);
  const searching = query.trim() !== '';
  const { level, rest } = useMemo(
    () => offerGroups(club, need, people, offers, categories),
    [club, need, people, offers, categories]
  );
  const found = useMemo(() => (searching ? filterPeople(people, { query, positions: [] }) : []), [people, query, searching]);

  const isPicked = (p: Person) => picked.some((t) => sameTarget(t, p.target));
  const toggle = (p: Person, on: boolean) =>
    onPickedChange(on ? [...picked, p.target] : picked.filter((t) => !sameTarget(t, p.target)));

  // A quien se marcó buscándolo y juega en otro sitio no está en ningún grupo: sin
  // enseñarlo aparte, al borrar la búsqueda el botón contaría a alguien que no se ve.
  const listed = new Set([level, ...rest.map((g) => g.people)].flat());
  const elsewhere = people.filter((p) => isPicked(p) && !listed.has(p));

  const row = (person: Person, showPositions: boolean) => {
    const blocked = blockedFor(club, need, person, offers);
    const key = `${person.target.kind}:${person.target.playerId}`;
    if (blocked) {
      return (
        <li key={key} data-blocked={blocked} className="flex min-h-12 items-center gap-3 py-1 pl-[42px] pr-2">
          <span className="min-w-0 flex-1 opacity-70">
            <PersonText person={person} query={query} />
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">{BLOCKED_LABEL[blocked]}</span>
        </li>
      );
    }
    return (
      <li
        key={key}
        data-candidate={person.target.kind}
        // Solo con ratón: en táctil, la última tocada se quedaba sombreada y parecía elegida.
        className="relative flex min-h-12 items-center gap-3 rounded-lg px-2 py-1 transition-colors [@media(hover:hover)]:hover:bg-accent"
      >
        <Checkbox
          className="min-w-0 flex-1"
          checked={isPicked(person)}
          onCheckedChange={(on) => toggle(person, on)}
          disabled={disabled}
          label={
            <>
              <PersonText person={person} query={query} />
              {/* Se pulsa la fila entera, no solo el nombre. */}
              <span aria-hidden className="absolute inset-0" />
            </>
          }
        />
        {showPositions && <Positions person={person} />}
      </li>
    );
  };

  // Si solo se busca una posición, decirla en cada fila sería ruido.
  const mixed = need.positions.length !== 1;
  // Plegado, dice cuántos marcados tiene dentro: buscando se puede marcar a alguien de un
  // grupo cerrado, y el botón contaría a quien no se ve.
  const groupTitle = (id: string, label: string, members: Person[]) => {
    const marked = open.includes(id) ? 0 : members.filter(isPicked).length;
    return (
      <span className="flex items-baseline gap-2">
        {label}
        <span className="text-xs font-normal tabular-nums text-muted-foreground">{members.length}</span>
        {marked > 0 && (
          <span className="text-xs font-medium text-primary-text">
            {marked} {marked === 1 ? 'marcado' : 'marcados'}
          </span>
        )}
      </span>
    );
  };
  const groups = [...(level.length > 0 ? [{ id: LEVEL, label: 'De su nivel', people: level }] : []), ...rest];
  const anyOffered = offers.some((o) => o.needId === need.id);

  return (
    <div data-offer-picker className="space-y-3">
      <SearchField
        label="Buscar a cualquier jugador"
        value={query}
        onValueChange={setQuery}
        onClear={() => setQuery('')}
      />
      {phUnavailable && <p className="text-sm text-muted-foreground">No se ha podido cargar la cartera.</p>}
      {searching ? (
        found.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nadie con ese nombre.</p>
        ) : (
          <>
            <ul className="-mx-2">{found.slice(0, RESULTS_SHOWN).map((p) => row(p, true))}</ul>
            {found.length > RESULTS_SHOWN && (
              <p className="text-xs text-muted-foreground">Y {found.length - RESULTS_SHOWN} más. Sigue escribiendo.</p>
            )}
          </>
        )
      ) : (
        <>
          {elsewhere.length > 0 && (
            <section>
              <h3 className="text-eyebrow text-muted-foreground">De otra posición</h3>
              <ul className="-mx-2 mt-1">{elsewhere.map((p) => row(p, true))}</ul>
            </section>
          )}
          {!phUnavailable && level.length === 0 && (
            <p className="text-sm text-muted-foreground">{anyOffered ? 'Nadie más de su nivel.' : 'Nadie de su nivel.'}</p>
          )}
          {groups.length > 0 && (
            // Varias abiertas a la vez: si abrir una cerrara la de encima, la que se acaba
            // de tocar se iría de debajo del dedo.
            <Accordion multiple variant="plain" value={open} onValueChange={setOpen}>
              {groups.map((g) => (
                <AccordionItem key={g.id} value={g.id} title={groupTitle(g.id, g.label, g.people)}>
                  <CappedList items={g.people} preview={GROUP_PREVIEW} keep={isPicked} className="-mx-2">
                    {(p) => row(p, mixed)}
                  </CappedList>
                </AccordionItem>
              ))}
            </Accordion>
          )}
        </>
      )}
    </div>
  );
}
