'use client';

import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from 'mochi-ui';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { deleteMarketPlayer } from '@/lib/services/market';
import {
  FOOT_LABEL,
  peopleOf,
  type MarketClub,
  type MarketNeed,
  type MarketOffer,
  type MarketPlayer,
} from '@/lib/utils/mercado';
import { positionsText } from './club-panel';
import { useMarketWrite } from './editing';
import { PlayerClubs } from './player-clubs';

const Missing = () => <span className="italic text-muted-foreground">Sin datos aún</span>;

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-eyebrow text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </>
  );
}

interface PlayerPanelProps {
  player: MarketPlayer;
  clubs: MarketClub[];
  needs: MarketNeed[];
  offers: MarketOffer[];
  onOpenClub: (id: string) => void;
  /** Tiene `editar_mercado`. Sin él, el panel solo lee y no pinta ningún botón de cambiar. */
  canEdit: boolean;
  onEdit: () => void;
  /** Tras borrarlo: el panel ya no tiene qué enseñar. */
  onDeleted: () => void;
}

/** El cuerpo del panel de un jugador de fuera; la cabecera y la hoja las pone la página. */
export function PlayerPanel({ player, clubs, needs, offers, onOpenClub, canEdit, onEdit, onDeleted }: PlayerPanelProps) {
  const write = useMarketWrite();
  const { run, busy } = write;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [person] = peopleOf([], [player]);

  return (
    <>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2.5">
        <Field label="Posiciones">
          {player.positions.length > 0 ? positionsText(player.positions) : <Missing />}
        </Field>
        <Field label="Año">
          {player.birthYear === null ? <Missing /> : <span className="tabular-nums">{player.birthYear}</span>}
        </Field>
        <Field label="Pie">{player.foot ? FOOT_LABEL[player.foot] : <Missing />}</Field>
        <Field label="Altura">
          {player.heightCm ? <span className="tabular-nums">{player.heightCm} cm</span> : <Missing />}
        </Field>
        <Field label="Club actual">{player.currentClub ?? <Missing />}</Field>
        <Field label="Quién lo lleva">{player.agent ?? <Missing />}</Field>
      </dl>
      {canEdit && (
        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            variant="surface"
            size="sm"
            icon={<Pencil className="h-3.5 w-3.5" />}
            onClick={onEdit}
            aria-label="Editar jugador"
            disabled={busy !== null}
          >
            Editar
          </Button>
          <Button
            variant="surface"
            size="sm"
            icon={<Trash2 className="h-3.5 w-3.5 text-destructive" />}
            onClick={() => setConfirmDelete(true)}
            aria-label="Borrar jugador"
            disabled={busy !== null}
          >
            <span className="text-destructive">Borrar</span>
          </Button>
        </div>
      )}
      {player.notes && (
        <section className="mt-6 border-t border-border pt-4">
          <h3 className="text-eyebrow text-muted-foreground">Anotaciones</h3>
          <p className="mt-2 whitespace-pre-line text-sm">{player.notes}</p>
        </section>
      )}
      <PlayerClubs
        person={person}
        clubs={clubs}
        needs={needs}
        offers={offers}
        canEdit={canEdit}
        write={write}
        onOpenClub={onOpenClub}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={(open) => !open && busy === null && setConfirmDelete(false)}
        onConfirm={() =>
          void run('delete', () => deleteMarketPlayer(player.id), {
            success: 'Jugador borrado',
            onDone: () => {
              setConfirmDelete(false);
              onDeleted();
            },
          })
        }
        title={`¿Borrar a ${player.name}?`}
        description="Se borra también a qué clubes se ofreció. No se puede deshacer."
        confirmLabel="Borrar"
        loading={busy === 'delete'}
      />
    </>
  );
}
