'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { clubLabel, POSITION_LABEL, type PortfolioPlayer } from '@/lib/utils/campograma';
import { peopleOf, type MarketClub, type MarketNeed, type MarketOffer } from '@/lib/utils/mercado';
import { playerLinkPath } from '@/lib/utils/navigation';
import { useMarketWrite } from './editing';
import { PlayerClubs } from './player-clubs';
import { Field } from './player-panel';

interface PhPlayerPanelProps {
  player: PortfolioPlayer;
  clubs: MarketClub[];
  needs: MarketNeed[];
  offers: MarketOffer[];
  onOpenClub: (id: string) => void;
  /** Tiene `editar_mercado`. Sin él, el panel solo lee. */
  canEdit: boolean;
}

/**
 * El cuerpo del panel de un jugador de PH; la cabecera y la hoja las pone la página. Su
 * ficha entera vive en el campograma: aquí solo lo que hace falta para ofrecerlo, y un
 * enlace a ella.
 */
export function PhPlayerPanel({ player, clubs, needs, offers, onOpenClub, canEdit }: PhPlayerPanelProps) {
  const write = useMarketWrite();
  const [person] = peopleOf([player], []);
  const missing = <span className="italic text-muted-foreground">{clubLabel(null)}</span>;

  return (
    <>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2.5">
        <Field label="Posición">{POSITION_LABEL[player.position]}</Field>
        <Field label="Año">{player.birthYear ? <span className="tabular-nums">{player.birthYear}</span> : missing}</Field>
        <Field label="Club">{player.ownerClub ?? missing}</Field>
      </dl>
      {/* El mismo enlace que «Copiar enlace» en su ficha: abre su categoría con la ficha encima. */}
      <Link
        href={playerLinkPath(player.id)}
        className="-ml-2 mt-3 inline-flex items-center gap-0.5 rounded-md px-2 py-2 text-sm font-medium underline-offset-2 transition-colors hover:bg-accent hover:underline"
      >
        Ver su ficha en el campograma
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Link>
      <PlayerClubs
        person={person}
        clubs={clubs}
        needs={needs}
        offers={offers}
        canEdit={canEdit}
        write={write}
        onOpenClub={onOpenClub}
      />
    </>
  );
}
