'use client';

import { useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Button } from 'mochi-ui';
import { addOffers, removeOffer } from '@/lib/services/market';
import {
  marketClubLabel,
  offersOf,
  seekingClubs,
  type MarketClub,
  type MarketNeed,
  type MarketOffer,
  type Person,
} from '@/lib/utils/mercado';
import { CappedList } from './capped-list';
import { positionsText } from './club-panel';
import { useFocusAfterRemoval, type useMarketWrite } from './editing';

/** Un mediocentro puede tener casi sesenta clubes: los primeros son los de su nivel. */
const CLUBS_PREVIEW = 6;

const offerKey = (clubId: string) => `offer:${clubId}`;
const removeKey = (offerId: string) => `remove:${offerId}`;

function ClubRow({
  club,
  detail,
  onOpen,
  children,
}: {
  club: MarketClub;
  detail?: string;
  onOpen: () => void;
  children?: React.ReactNode;
}) {
  const where = [club.country, club.category, detail].filter(Boolean).join(' · ');
  return (
    <div className="flex min-h-12 items-center gap-2 pr-2">
      <button
        type="button"
        data-panel-club
        onClick={onOpen}
        className="min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent"
      >
        <span className="block truncate text-sm font-medium">{marketClubLabel(club)}</span>
        {where && <span className="block truncate text-xs text-muted-foreground">{where}</span>}
      </button>
      {children}
    </div>
  );
}

interface PlayerClubsProps {
  person: Person;
  clubs: MarketClub[];
  needs: MarketNeed[];
  offers: MarketOffer[];
  /** Tiene `editar_mercado`. Sin él solo se lee. */
  canEdit: boolean;
  /** Las escrituras del panel que lo enseña: una a la vez entre todo lo que tiene. */
  write: ReturnType<typeof useMarketWrite>;
  onOpenClub: (id: string) => void;
}

/**
 * Los clubes de un jugador, de PH o de fuera: a cuáles se le ofreció y cuáles buscan su
 * posición, con el botón de ofrecérselo a cada uno.
 */
export function PlayerClubs({ person, clubs, needs, offers, canEdit, write, onOpenClub }: PlayerClubsProps) {
  const { run, busy } = write;
  // Los que se ofrecen aquí se quedan en su sitio, marcados: si pasaran a la otra lista, la
  // de debajo subiría y el siguiente toque caería en otro club. Al volver a abrir el panel
  // ya salen en «Ofrecido a».
  const [offeredHere, setOfferedHere] = useState<string[]>([]);
  const seeking = seekingClubs(person, needs, clubs, offers).filter(
    (s) => s.offer === null || offeredHere.includes(s.club.id)
  );
  const inPlace = new Set(seeking.flatMap((s) => (s.offer ? [s.offer.id] : [])));
  const offered = offersOf(person.target, needs, clubs, offers).filter((o) => !inPlace.has(o.offer.id));

  const seekingRef = useRef<HTMLElement>(null);
  useFocusAfterRemoval(offered.length, seekingRef);

  // Se le puede haber ofrecido a un club para dos necesidades: entonces cada fila dice cuál.
  const repeated = (club: MarketClub) => offered.filter((o) => o.club.id === club.id).length > 1;

  const offer = (club: MarketClub, need: MarketNeed) => {
    setOfferedHere((ids) => [...ids, club.id]);
    void run(offerKey(club.id), () => addOffers(need.id, [person.target]), {
      success: `Ofrecido a ${marketClubLabel(club)}`,
    });
  };
  const remove = (o: MarketOffer, key: string) =>
    void run(key, () => removeOffer(o.id), { success: 'Quitado de los ofrecidos' });

  return (
    <>
      {offered.length > 0 && (
        <section data-offered-to className="mt-6 border-t border-border pt-4">
          <h3 className="text-eyebrow text-muted-foreground">Ofrecido a</h3>
          <ul className="-mx-2 mt-1">
            {offered.map(({ offer: o, need, club }) => {
              const which = repeated(club) ? positionsText(need.positions) : null;
              const quitar = `Quitar a ${[marketClubLabel(club), which].filter(Boolean).join(', ')} de los ofrecidos`;
              return (
                <li key={o.id}>
                  <ClubRow
                    club={club}
                    detail={[which, need.status === 'covered' && 'ya cubierta'].filter(Boolean).join(' · ')}
                    onOpen={() => onOpenClub(club.id)}
                  >
                    {canEdit && (
                      <Button
                        variant="surface"
                        size="sm"
                        iconOnly
                        aria-label={quitar}
                        title={quitar}
                        disabled={busy !== null && busy !== removeKey(o.id)}
                        status={busy === removeKey(o.id) ? 'loading' : 'idle'}
                        loadingLabel="Guardando"
                        onClick={() => remove(o, removeKey(o.id))}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </ClubRow>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section ref={seekingRef} tabIndex={-1} data-seeking className="mt-6 border-t border-border pt-4 outline-none">
        <h3 className="text-eyebrow text-muted-foreground">Clubes que buscan su posición</h3>
        {seeking.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {offered.length > 0 ? 'Ninguno más ahora.' : 'Ninguno ahora.'}
          </p>
        ) : (
          <CappedList items={seeking} preview={CLUBS_PREVIEW} className="-mx-2 mt-1">
            {({ club, need, offer: done }) => (
              <li key={club.id}>
                <ClubRow club={club} onOpen={() => onOpenClub(club.id)}>
                  {canEdit && (
                    <Button
                      variant={done ? 'solid' : 'surface'}
                      size="sm"
                      icon={done ? <Check className="h-3.5 w-3.5" /> : undefined}
                      // Empieza por lo que se ve, para el control por voz.
                      aria-label={
                        done ? `Ofrecido a ${marketClubLabel(club)}. Quitar` : `Ofrecer a ${marketClubLabel(club)}`
                      }
                      disabled={busy !== null && busy !== offerKey(club.id)}
                      status={busy === offerKey(club.id) ? 'loading' : 'idle'}
                      loadingLabel="Guardando"
                      onClick={() => (done ? remove(done, offerKey(club.id)) : offer(club, need))}
                    >
                      {done ? 'Ofrecido' : 'Ofrecer'}
                    </Button>
                  )}
                </ClubRow>
              </li>
            )}
          </CappedList>
        )}
      </section>
    </>
  );
}
