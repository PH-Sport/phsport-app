'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { Button } from 'mochi-ui';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { removePhPlayer } from '@/lib/services/market';
import { POSITION_LABEL, type PortfolioPlayer } from '@/lib/utils/campograma';
import {
  phPlayerMarket,
  type MarketClub,
  type MarketNeed,
  type MarketOffer,
  type MarketPhPlayer,
} from '@/lib/utils/mercado';
import { playerLinkPath } from '@/lib/utils/navigation';
import { useMarketWrite } from './editing';
import { ClubList, clubsOf, Field } from './player-panel';

interface PhPlayerPanelProps {
  player: PortfolioPlayer;
  /** Su entrada en el mercado: la nota va en ella. */
  listing: MarketPhPlayer;
  clubs: MarketClub[];
  needs: MarketNeed[];
  offers: MarketOffer[];
  onOpenClub: (id: string) => void;
  /** Tiene `editar_mercado`. Sin él, el panel solo lee y no pinta ningún botón de cambiar. */
  canEdit: boolean;
  onEditNote: () => void;
  /** Tras quitarlo: ya no está en el mercado y el panel no tiene qué enseñar. */
  onRemoved: () => void;
}

/**
 * El cuerpo del panel de un jugador de PH que está en el mercado; la cabecera y la
 * hoja las pone la página. Su ficha entera vive en el campograma: aquí solo lo que
 * importa para moverlo, y un enlace a ella.
 */
export function PhPlayerPanel({
  player,
  listing,
  clubs,
  needs,
  offers,
  onOpenClub,
  canEdit,
  onEditNote,
  onRemoved,
}: PhPlayerPanelProps) {
  const { run, busy } = useMarketWrite();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const { seeking, offeredTo } = phPlayerMarket(player, [listing], needs, offers);

  return (
    <>
      <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2.5">
        <Field label="Posición">{POSITION_LABEL[player.position]}</Field>
        <Field label="Nota">
          {listing.notes ? (
            <span className="whitespace-pre-line">{listing.notes}</span>
          ) : (
            <span className="italic text-muted-foreground">Sin nota</span>
          )}
        </Field>
      </dl>
      {/* El mismo enlace que «Copiar enlace» en su ficha: abre su categoría con la ficha encima. */}
      <Link
        href={playerLinkPath(player.id)}
        className="-ml-2 mt-3 inline-flex items-center gap-0.5 rounded-md px-2 py-2 text-sm font-medium underline-offset-2 transition-colors hover:bg-accent hover:underline"
      >
        Ver su ficha en el campograma
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Link>
      {canEdit && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="surface"
            size="sm"
            icon={<Pencil className="h-3.5 w-3.5" />}
            onClick={onEditNote}
            disabled={busy !== null}
          >
            Editar nota
          </Button>
          <Button
            variant="surface"
            size="sm"
            icon={<Trash2 className="h-3.5 w-3.5 text-destructive" />}
            onClick={() => setConfirmRemove(true)}
            disabled={busy !== null}
          >
            <span className="text-destructive">Quitar del mercado</span>
          </Button>
        </div>
      )}
      <ClubList
        title="Clubes que buscan su posición"
        clubs={clubsOf(seeking, clubs)}
        emptyText="Ningún club busca su posición ahora."
        onOpenClub={onOpenClub}
      />
      <ClubList
        title="Ofrecido a"
        clubs={clubsOf(offeredTo, clubs)}
        emptyText="Todavía a ningún club."
        onOpenClub={onOpenClub}
      />
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={(open) => !open && busy === null && setConfirmRemove(false)}
        onConfirm={() =>
          void run('remove', () => removePhPlayer(listing.id), {
            success: 'Quitado del mercado',
            onDone: () => {
              setConfirmRemove(false);
              onRemoved();
            },
          })
        }
        title={`¿Quitar a ${player.name} del mercado?`}
        description="Se pierde su nota. Lo que ya se le ofreció se queda en cada club. Sigue en la cartera."
        confirmLabel="Quitar"
        loading={busy === 'remove'}
      />
    </>
  );
}
