'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { Button, Menu } from 'mochi-ui';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { deleteClub, deleteNeed, removeOffer, setNeedStatus } from '@/lib/services/market';
import { POSITION_LABEL, type PortfolioPlayer, type Position } from '@/lib/utils/campograma';
import {
  marketClubLabel,
  resolveOffer,
  type MarketClub,
  type MarketNeed,
  type MarketOffer,
  type MarketPlayer,
  type OfferTarget,
} from '@/lib/utils/mercado';
import { useFocusAfterRemoval, useMarketWrite } from './editing';

export const positionsText = (positions: Position[]) =>
  positions.length === 0 ? 'Cualquier posición' : positions.map((p) => POSITION_LABEL[p]).join(' · ');

const removeKey = (offerId: string) => `remove:${offerId}`;
const statusKey = (needId: string) => `status:${needId}`;

/** Lo que se puede hacer con una necesidad. Sin `editar_mercado` no llega y no se pinta nada. */
interface NeedEditing {
  /** Una escritura a la vez por panel (`useMarketWrite`). */
  busy: string | null;
  onOffer: () => void;
  onRemoveOffer: (offer: MarketOffer) => void;
  onEdit: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
}

/** A quién se ofreció ya para una necesidad: el nombre, que abre su panel, y quitarlo. */
function Offered({
  offers,
  ph,
  market,
  phUnavailable,
  onOpenPerson,
  editing,
}: {
  offers: MarketOffer[];
  ph: PortfolioPlayer[];
  market: MarketPlayer[];
  phUnavailable: boolean;
  onOpenPerson: (target: OfferTarget) => void;
  editing: NeedEditing | null;
}) {
  return (
    <ul className="mt-2" aria-label="Ya ofrecidos">
      {offers.map((o) => {
        // Sin la cartera no se sabe si sigue en ella: no se dice que se fue.
        const shown =
          phUnavailable && o.target.kind === 'ph'
            ? { name: 'Jugador de PH', missing: true }
            : resolveOffer(o, ph, market);
        return (
          <li key={o.id} data-offer={o.target.kind} className="flex min-h-11 items-center gap-2">
            <Check aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
            {shown.missing ? (
              <span className="min-w-0 flex-1 text-sm italic text-muted-foreground">{shown.name}</span>
            ) : (
              <button
                type="button"
                onClick={() => onOpenPerson(o.target)}
                className="-ml-1 min-w-0 flex-1 truncate rounded-lg px-1 py-2 text-left text-sm font-medium transition-colors hover:bg-accent"
              >
                {shown.name}
              </button>
            )}
            {editing && (
              <Button
                variant="surface"
                size="sm"
                iconOnly
                aria-label={`Quitar a ${shown.name} de los ofrecidos`}
                title={`Quitar a ${shown.name} de los ofrecidos`}
                disabled={editing.busy !== null && editing.busy !== removeKey(o.id)}
                status={editing.busy === removeKey(o.id) ? 'loading' : 'idle'}
                loadingLabel="Guardando"
                onClick={() => editing.onRemoveOffer(o)}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Una necesidad: qué busca, a quién se le ofreció y un botón para ofrecer. Quién encaja no
 * se enseña hasta que se pide (Mario, 2026-12-16): con la cartera entera, un club con cuatro
 * necesidades abría con casi cien nombres. Editarla, cubrirla y borrarla van en «…».
 */
function Need({
  need,
  offers,
  returning,
  editing,
  ...people
}: {
  need: MarketNeed;
  offers: MarketOffer[];
  ph: PortfolioPlayer[];
  market: MarketPlayer[];
  phUnavailable: boolean;
  onOpenPerson: (target: OfferTarget) => void;
  /** Se vuelve de ofrecer para esta: se deja a la vista, o el panel abriría por arriba. */
  returning: boolean;
  editing: NeedEditing | null;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const offerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!returning) return;
    // Un fotograma después: el panel, al cambiar de contenido, sube arriba del todo.
    const frame = requestAnimationFrame(() => {
      sectionRef.current?.scrollIntoView({ block: 'center' });
      offerRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [returning]);

  const covered = need.status === 'covered';
  const busy = editing?.busy ?? null;
  const mine = offers.filter((o) => o.needId === need.id);
  // Cubierta no tiene botón de ofrecer: el foco va a la necesidad misma.
  useFocusAfterRemoval(mine.length, covered ? sectionRef : offerRef);
  // Los botones de cada necesidad dicen de cuál son: en la lista de botones del lector se
  // oían cuatro iguales. Empiezan por lo que se ve, para el control por voz.
  const which = `la necesidad de ${positionsText(need.positions)}`;
  const offerLabel = mine.length > 0 ? 'Ofrecer a otro' : 'Ofrecer jugador';
  return (
    <section ref={sectionRef} tabIndex={-1} data-need className="mt-5 border-t border-border pt-4 outline-none">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h3 className="min-w-0 text-sm font-semibold">{positionsText(need.positions)}</h3>
        <div className="flex shrink-0 items-center gap-2">
          {covered && (
            <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">Cubierta</span>
          )}
          {editing && (
            <Menu
              label={`Opciones de ${which}`}
              placement="bottom-end"
              items={[
                { id: 'edit', label: 'Editar', icon: <Pencil className="h-4 w-4" />, onSelect: editing.onEdit },
                {
                  id: 'status',
                  label: covered ? 'Reabrir' : 'Marcar cubierta',
                  icon: covered ? <RotateCcw className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />,
                  onSelect: editing.onToggleStatus,
                },
                {
                  id: 'delete',
                  label: 'Borrar',
                  icon: <Trash2 className="h-4 w-4" />,
                  destructive: true,
                  onSelect: editing.onDelete,
                },
              ]}
            >
              <Button
                variant="surface"
                size="sm"
                iconOnly
                aria-label={`Opciones de ${which}`}
                disabled={busy !== null && busy !== statusKey(need.id)}
                status={busy === statusKey(need.id) ? 'loading' : 'idle'}
                loadingLabel="Guardando"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </Menu>
          )}
        </div>
      </div>
      {need.notes && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{need.notes}</p>}
      {need.conditions && (
        <p className="mt-1 whitespace-pre-line text-sm">
          <span className="text-muted-foreground">Condiciones: </span>
          {need.conditions}
        </p>
      )}
      {/* Si ya está cubierta, lo ofrecido queda como historial. */}
      {mine.length > 0 && <Offered offers={mine} {...people} editing={editing} />}
      {editing && !covered && (
        <div className="mt-3">
          <Button
            ref={offerRef}
            variant="surface"
            aria-label={`${offerLabel} para ${which}`}
            disabled={busy !== null}
            onClick={editing.onOffer}
          >
            {offerLabel}
          </Button>
        </div>
      )}
    </section>
  );
}

interface ClubPanelProps {
  club: MarketClub;
  /** Todas las del mercado: el panel se queda con las del club. */
  needs: MarketNeed[];
  offers: MarketOffer[];
  /** La cartera activa de PH: con ella se nombra a los ofrecidos. */
  ph: PortfolioPlayer[];
  market: MarketPlayer[];
  /** La cartera no cargó: de los ofrecidos de PH no se sabe el nombre. */
  phUnavailable: boolean;
  onOpenPerson: (target: OfferTarget) => void;
  /** Tiene `editar_mercado`. Sin él, el panel solo lee y no pinta ningún botón de cambiar. */
  canEdit: boolean;
  onEdit: () => void;
  onNewNeed: () => void;
  onEditNeed: (needId: string) => void;
  /** Elegir a quién se ofrece para una necesidad (`OfferPicker`). */
  onOffer: (needId: string) => void;
  /** La necesidad de la que se vuelve, si se viene de ofrecer. */
  returningTo?: string;
  /** Tras borrar el club: el panel ya no tiene qué enseñar. */
  onDeleted: () => void;
}

type PendingDelete = { kind: 'club' } | { kind: 'need'; need: MarketNeed };

/** El cuerpo del panel de un club; la cabecera y la hoja las pone la página. */
export function ClubPanel({
  club,
  needs,
  offers,
  ph,
  market,
  phUnavailable,
  onOpenPerson,
  canEdit,
  onEdit,
  onNewNeed,
  onEditNeed,
  onOffer,
  returningTo,
  onDeleted,
}: ClubPanelProps) {
  const { run, busy } = useMarketWrite();
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const clubNeeds = needs.filter((n) => n.clubId === club.id).sort((a, b) => a.sortOrder - b.sortOrder);

  const editingFor = (need: MarketNeed): NeedEditing | null =>
    canEdit
      ? {
          busy,
          onOffer: () => onOffer(need.id),
          onRemoveOffer: (o) => void run(removeKey(o.id), () => removeOffer(o.id), { success: 'Quitado de los ofrecidos' }),
          onEdit: () => onEditNeed(need.id),
          onToggleStatus: () => {
            const next = need.status === 'open' ? 'covered' : 'open';
            void run(statusKey(need.id), () => setNeedStatus(need.id, next), {
              success: next === 'covered' ? 'Necesidad cubierta' : 'Necesidad reabierta',
            });
          },
          onDelete: () => setPendingDelete({ kind: 'need', need }),
        }
      : null;

  const confirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind === 'club') {
      void run('delete', () => deleteClub(club.id), {
        success: 'Club borrado',
        onDone: () => {
          setPendingDelete(null);
          onDeleted();
        },
      });
    } else {
      const id = pendingDelete.need.id;
      void run('delete', () => deleteNeed(id), { success: 'Necesidad borrada', onDone: () => setPendingDelete(null) });
    }
  };

  return (
    <>
      {club.notes && <p className="mt-3 whitespace-pre-line text-sm">{club.notes}</p>}
      {canEdit && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="surface"
            size="sm"
            icon={<Pencil className="h-3.5 w-3.5" />}
            onClick={onEdit}
            aria-label="Editar club"
            disabled={busy !== null}
          >
            Editar
          </Button>
          <Button
            variant="surface"
            size="sm"
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={onNewNeed}
            disabled={busy !== null}
          >
            Nueva necesidad
          </Button>
          {/* Solo el icono: con texto, la fila no cabe en los 370 px del panel y «Borrar»
              caía a otra línea. El nombre lo lleva para el lector y al pasar el ratón. */}
          <Button
            variant="surface"
            size="sm"
            iconOnly
            onClick={() => setPendingDelete({ kind: 'club' })}
            aria-label="Borrar club"
            title="Borrar club"
            disabled={busy !== null}
          >
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </div>
      )}
      {clubNeeds.length === 0 ? (
        // Con una nota, que ya se lee arriba, algo se sabe: puede decir que no busca a nadie.
        !club.notes && (
          <p className="mt-5 border-t border-border pt-4 text-sm italic text-muted-foreground">
            Sin datos aún: no se sabe qué busca.
          </p>
        )
      ) : (
        clubNeeds.map((n) => (
          <Need
            key={n.id}
            need={n}
            ph={ph}
            market={market}
            offers={offers}
            phUnavailable={phUnavailable}
            onOpenPerson={onOpenPerson}
            returning={n.id === returningTo}
            editing={editingFor(n)}
          />
        ))
      )}
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && busy === null && setPendingDelete(null)}
        onConfirm={confirmDelete}
        title={pendingDelete?.kind === 'need' ? '¿Borrar esta necesidad?' : `¿Borrar ${marketClubLabel(club)}?`}
        description={
          pendingDelete?.kind === 'need'
            ? 'Se borra también a quién se ofreció para ella. No se puede deshacer.'
            : 'Se borran también sus necesidades y a quién se ofreció. No se puede deshacer.'
        }
        confirmLabel="Borrar"
        loading={busy === 'delete'}
      />
    </>
  );
}
