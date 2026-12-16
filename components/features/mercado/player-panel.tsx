'use client';

import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from 'mochi-ui';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { deleteMarketPlayer } from '@/lib/services/market';
import {
  FOOT_LABEL,
  marketClubLabel,
  needsSeeking,
  type MarketClub,
  type MarketNeed,
  type MarketOffer,
  type MarketPlayer,
} from '@/lib/utils/mercado';
import { positionsText } from './club-panel';
import { useMarketWrite } from './editing';

const Missing = () => <span className="italic text-muted-foreground">Sin datos aún</span>;

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-eyebrow text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </>
  );
}

/** Los clubes de unas necesidades, una vez cada uno: un club puede buscar dos veces lo mismo. */
export function clubsOf(needs: MarketNeed[], clubs: MarketClub[]): MarketClub[] {
  const ids = new Set(needs.map((n) => n.clubId));
  return clubs
    .filter((c) => ids.has(c.id))
    .sort((a, b) => marketClubLabel(a).localeCompare(marketClubLabel(b), 'es'));
}

export function ClubList({
  title,
  clubs,
  emptyText,
  onOpenClub,
}: {
  title: string;
  clubs: MarketClub[];
  emptyText: string;
  onOpenClub: (id: string) => void;
}) {
  return (
    <section className="mt-6 border-t border-border pt-4">
      <h3 className="text-eyebrow text-muted-foreground">{title}</h3>
      {clubs.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="-mx-2 mt-1">
          {clubs.map((c) => {
            const where = [c.country, c.category].filter(Boolean).join(' · ');
            return (
              <li key={c.id}>
                <button
                  type="button"
                  data-panel-club
                  onClick={() => onOpenClub(c.id)}
                  className="w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent"
                >
                  <span className="block truncate text-sm font-medium">{marketClubLabel(c)}</span>
                  {where && <span className="block truncate text-xs text-muted-foreground">{where}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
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
  const { run, busy } = useMarketWrite();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const offeredNeedIds = new Set(
    offers.filter((o) => o.target.kind === 'market' && o.target.playerId === player.id).map((o) => o.needId)
  );
  // Como en la ficha de PH: ni su club, ni a quien ya se le ofreció.
  const seeking = clubsOf(
    needsSeeking(player.positions, player.currentClub, needs, clubs).filter((n) => !offeredNeedIds.has(n.id)),
    clubs
  );
  // También las cubiertas: es el historial de a quién se le ofreció.
  const offeredTo = clubsOf(
    needs.filter((n) => offeredNeedIds.has(n.id)),
    clubs
  );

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
      <ClubList
        title="Clubes que buscan su posición"
        clubs={seeking}
        emptyText="Ningún club busca su posición ahora."
        onOpenClub={onOpenClub}
      />
      <ClubList title="Ofrecido a" clubs={offeredTo} emptyText="Todavía a ningún club." onOpenClub={onOpenClub} />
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
