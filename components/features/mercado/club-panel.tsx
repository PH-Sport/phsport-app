'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from 'mochi-ui';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { addOffer, deleteClub, deleteNeed, removeOffer, setNeedStatus } from '@/lib/services/market';
import { cn } from '@/lib/utils';
import { POSITION_LABEL, type PortfolioPlayer, type Position } from '@/lib/utils/campograma';
import {
  marketClubLabel,
  playerFacts,
  resolveOffer,
  suggestionsFor,
  type ListedPhPlayer,
  type MarketClub,
  type MarketNeed,
  type MarketOffer,
  type MarketPlayer,
  type OfferTarget,
} from '@/lib/utils/mercado';
import { PositionChip } from './clubs-view';
import { useMarketWrite } from './editing';

export const positionsText = (positions: Position[]) =>
  positions.length === 0 ? 'Cualquier posición' : positions.map((p) => POSITION_LABEL[p]).join(' · ');

/**
 * Una persona en dos líneas: el nombre, y debajo su año, pie, altura y club. Uno de PH
 * en el mercado lleva además su nota justo bajo el nombre: es lo que dice por qué se
 * mueve, y eso es lo que se mira al ofrecerlo.
 */
function PersonLine({
  name,
  note = null,
  detail,
  positions,
  missing = false,
}: {
  name: string;
  note?: string | null;
  detail: string;
  positions: Position[];
  missing?: boolean;
}) {
  return (
    <span className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-2 py-1.5 text-left">
      <span className="min-w-0">
        <span className={cn('block truncate text-sm', missing ? 'italic text-muted-foreground' : 'font-medium')}>
          {name}
        </span>
        {note && (
          <span data-ph-note className="block truncate text-xs text-muted-foreground">
            {note}
          </span>
        )}
        {detail && <span className="block truncate text-xs text-muted-foreground">{detail}</span>}
      </span>
      <span className="flex flex-wrap justify-end gap-1">
        {positions.map((p) => (
          <PositionChip key={p} position={p} />
        ))}
      </span>
    </span>
  );
}

const detailOf = (facts: string, club: string | null) => [facts, club].filter(Boolean).join(' · ');

/** Un jugador de fuera abre su panel; uno de PH se queda en su sitio, que es el campograma. */
function MarketPersonButton({ children, onOpen }: { children: React.ReactNode; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="w-full rounded-lg transition-colors hover:bg-accent">
      {children}
    </button>
  );
}

/**
 * Lo que se puede hacer con una necesidad: una escritura a la vez por panel
 * (`useMarketWrite`). Sin `editar_mercado` no llega ninguna y no se pinta nada.
 */
interface NeedActions {
  busy: string | null;
  offer: (need: MarketNeed, target: OfferTarget) => void;
  remove: (offer: MarketOffer) => void;
}

/** Un botón pequeño al lado de una persona: «Ofrecer» o «Quitar», con su nombre para el lector. */
function RowAction({
  label,
  ariaLabel,
  busy,
  disabled,
  onClick,
}: {
  label: string;
  ariaLabel: string;
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="surface"
      size="sm"
      aria-label={ariaLabel}
      title={ariaLabel}
      disabled={disabled && !busy}
      status={busy ? 'loading' : 'idle'}
      loadingLabel="Guardando"
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

/**
 * Cuántas sugerencias se ven de entrada en cada grupo. Desde la 059, «De PH» solo trae
 * a los puestos en el mercado (hoy, unos pocos), pero «De fuera» no tiene filtro y los
 * dos crecen: una necesidad de cualquier posición encaja con todos. Sin tope, el panel
 * se alargaría con cada alta y «Ya ofrecidos» quedaría enterrado debajo. No lo quites
 * porque hoy quepan.
 */
const FITS_PREVIEW = 8;

/** Las primeras `FITS_PREVIEW`, y «Ver los N» para desplegar el resto ahí mismo, en el mismo orden. */
function CappedList<T>({ items, children }: { items: T[]; children: (item: T) => React.ReactNode }) {
  const [all, setAll] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const shown = all ? items : items.slice(0, FITS_PREVIEW);

  // «Ver los N» desaparece al pulsarlo: sin esto, con el teclado el foco caería al
  // diálogo y el siguiente Tab volvería arriba del panel. Va a la primera fila nueva:
  // a su botón si lo tiene (abrir o «Ofrecer»), y si no, a la fila misma.
  useEffect(() => {
    if (!all) return;
    const row = listRef.current?.children[FITS_PREVIEW] as HTMLElement | undefined;
    if (!row) return;
    const target = row.querySelector<HTMLElement>('button') ?? row;
    if (target === row) row.tabIndex = -1;
    target.focus();
  }, [all]);

  return (
    <>
      <ul ref={listRef} className="-mx-2 mt-1">
        {shown.map(children)}
      </ul>
      {shown.length < items.length && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="-ml-2 mt-1 rounded-md px-2 py-2 text-sm font-medium text-primary-text transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Ver los {items.length}
        </button>
      )}
    </>
  );
}

function Fits({
  club,
  need,
  phListed,
  market,
  offers,
  phUnavailable,
  onOpenPlayer,
  actions,
}: {
  club: MarketClub;
  need: MarketNeed;
  phListed: ListedPhPlayer[];
  market: MarketPlayer[];
  offers: MarketOffer[];
  phUnavailable: boolean;
  onOpenPlayer: (id: string) => void;
  actions: NeedActions | null;
}) {
  const suggestions = suggestionsFor(club, need, phListed, market, offers);
  // Los ya ofrecidos salen de la sugerencia: si los hay, «nadie» sería mentira. En PH
  // se dice que son los del mercado: alguien de la cartera puede encajar sin estar en él.
  const noneLeft = (kind: 'ph' | 'market') =>
    offers.some((o) => o.needId === need.id && o.target.kind === kind)
      ? 'Nadie más.'
      : kind === 'ph'
        ? 'Ningún jugador de PH en el mercado encaja.'
        : 'Nadie encaja.';
  const offerButton = (target: OfferTarget, name: string) =>
    actions && (
      <RowAction
        label="Ofrecer"
        ariaLabel={`Ofrecer a ${name}`}
        busy={actions.busy === offerKey(need.id, target)}
        disabled={actions.busy !== null}
        onClick={() => actions.offer(need, target)}
      />
    );

  return (
    <div className="mt-4">
      <h4 className="text-eyebrow text-muted-foreground">Encajan</h4>

      <p className="mt-2 text-xs font-semibold">De PH</p>
      {phUnavailable ? (
        <p className="mt-1 text-sm text-muted-foreground">No se ha podido cargar la cartera.</p>
      ) : suggestions.ph.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">{noneLeft('ph')}</p>
      ) : (
        <CappedList items={suggestions.ph}>
          {({ player: p, listing }) => (
            <li key={p.id} data-suggestion="ph" className={rowClass(actions !== null)}>
              <div className="min-w-0 flex-1">
                <PersonLine
                  name={p.name}
                  note={listing.notes}
                  detail={detailOf(playerFacts({ birthYear: p.birthYear }), p.ownerClub)}
                  positions={[p.position]}
                />
              </div>
              {offerButton({ kind: 'ph', playerId: p.id }, p.name)}
            </li>
          )}
        </CappedList>
      )}

      <p className="mt-3 text-xs font-semibold">De fuera</p>
      {suggestions.market.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">{noneLeft('market')}</p>
      ) : (
        <CappedList items={suggestions.market}>
          {(p) => (
            <li key={p.id} data-suggestion="market" className={rowClass(actions !== null)}>
              <div className="min-w-0 flex-1">
                <MarketPersonButton onOpen={() => onOpenPlayer(p.id)}>
                  <PersonLine name={p.name} detail={detailOf(playerFacts(p), p.currentClub)} positions={p.positions} />
                </MarketPersonButton>
              </div>
              {offerButton({ kind: 'market', playerId: p.id }, p.name)}
            </li>
          )}
        </CappedList>
      )}
    </div>
  );
}

/**
 * Una persona con su botón al lado. La lista sobresale 8 px por cada lado (`-mx-2`)
 * para que el fondo al pasar el ratón respire; el botón, en cambio, se alinea con el
 * borde del contenido. Sin botón, la fila queda como en lectura.
 */
const rowClass = (withAction: boolean) => cn('flex items-center gap-1', withAction && 'pr-2');

const offerKey = (needId: string, target: OfferTarget) => `offer:${needId}:${target.kind}:${target.playerId}`;
const removeKey = (offerId: string) => `remove:${offerId}`;
const statusKey = (needId: string) => `status:${needId}`;

function Offered({
  need,
  ph,
  market,
  offers,
  phUnavailable,
  onOpenPlayer,
  actions,
}: {
  need: MarketNeed;
  ph: PortfolioPlayer[];
  market: MarketPlayer[];
  offers: MarketOffer[];
  phUnavailable: boolean;
  onOpenPlayer: (id: string) => void;
  actions: NeedActions | null;
}) {
  const mine = offers.filter((o) => o.needId === need.id);
  return (
    <div className="mt-4">
      <h4 className="text-eyebrow text-muted-foreground">Ya ofrecidos</h4>
      {mine.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">Nadie todavía.</p>
      ) : (
        <ul className="-mx-2 mt-1">
          {mine.map((o) => {
            // Sin la cartera no se sabe si sigue en ella: no se dice que se fue.
            const shown =
              phUnavailable && o.target.kind === 'ph'
                ? { name: 'Jugador de PH', kind: 'ph' as const, missing: true }
                : resolveOffer(o, ph, market);
            const line = (
              <PersonLine
                name={shown.name}
                detail={shown.kind === 'ph' ? 'De PH' : 'De fuera'}
                positions={[]}
                missing={shown.missing}
              />
            );
            return (
              <li key={o.id} data-offer={shown.kind} className={rowClass(actions !== null)}>
                <div className="min-w-0 flex-1">
                  {shown.kind === 'market' && !shown.missing ? (
                    <MarketPersonButton onOpen={() => onOpenPlayer(o.target.playerId)}>{line}</MarketPersonButton>
                  ) : (
                    line
                  )}
                </div>
                {actions && (
                  <RowAction
                    label="Quitar"
                    ariaLabel={`Quitar a ${shown.name} de los ofrecidos`}
                    busy={actions.busy === removeKey(o.id)}
                    disabled={actions.busy !== null}
                    onClick={() => actions.remove(o)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

interface NeedEditing extends NeedActions {
  onEdit: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
}

function Need({
  editing,
  ...props
}: {
  club: MarketClub;
  need: MarketNeed;
  ph: PortfolioPlayer[];
  phListed: ListedPhPlayer[];
  market: MarketPlayer[];
  offers: MarketOffer[];
  phUnavailable: boolean;
  onOpenPlayer: (id: string) => void;
  editing: NeedEditing | null;
}) {
  const { club, need, ph, phListed, ...shared } = props;
  const covered = need.status === 'covered';
  const busy = editing?.busy ?? null;
  // Los botones de cada necesidad dicen de cuál son: en la lista de botones del lector
  // se oía «Borrar, Borrar, Borrar». Empiezan por lo que se ve, para el control por voz.
  const which = `la necesidad de ${positionsText(need.positions)}`;
  return (
    <section data-need className="mt-5 border-t border-border pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 text-sm font-semibold">{positionsText(need.positions)}</h3>
        {covered && (
          <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
            Cubierta
          </span>
        )}
      </div>
      {need.notes && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{need.notes}</p>}
      {need.conditions && (
        <p className="mt-1 whitespace-pre-line text-sm">
          <span className="text-muted-foreground">Condiciones: </span>
          {need.conditions}
        </p>
      )}
      {editing && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="surface"
            size="sm"
            icon={<Pencil className="h-3.5 w-3.5" />}
            onClick={editing.onEdit}
            aria-label={`Editar ${which}`}
            disabled={busy !== null}
          >
            Editar
          </Button>
          <Button
            variant="surface"
            size="sm"
            icon={covered ? <RotateCcw className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            onClick={editing.onToggleStatus}
            aria-label={`${covered ? 'Reabrir' : 'Marcar cubierta'} ${which}`}
            disabled={busy !== null && busy !== statusKey(need.id)}
            status={busy === statusKey(need.id) ? 'loading' : 'idle'}
            loadingLabel="Guardando"
          >
            {covered ? 'Reabrir' : 'Marcar cubierta'}
          </Button>
          {/* Solo el icono, como «Borrar club»: con texto, la fila no cabe en el panel. */}
          <Button
            variant="surface"
            size="sm"
            iconOnly
            onClick={editing.onDelete}
            aria-label={`Borrar ${which}`}
            title={`Borrar ${which}`}
            disabled={busy !== null}
          >
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </div>
      )}
      {/* Cubierta ya no busca a nadie: sugerir sería ruido. Lo ofrecido queda como historial. */}
      {!covered && <Fits club={club} need={need} phListed={phListed} {...shared} actions={editing} />}
      {/* La cartera entera y no solo los del mercado: un ofrecido que ya se quitó del
          mercado sigue saliendo aquí con su nombre. */}
      <Offered need={need} ph={ph} {...shared} actions={editing} />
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
  /** Los de PH que están en el mercado: solo ellos se sugieren (`listedPhPlayers`). */
  phListed: ListedPhPlayer[];
  market: MarketPlayer[];
  /** La cartera no cargó: sin ella no se puede decir quién de PH encaja. */
  phUnavailable: boolean;
  onOpenPlayer: (id: string) => void;
  /** Tiene `editar_mercado`. Sin él, el panel solo lee y no pinta ningún botón de cambiar. */
  canEdit: boolean;
  onEdit: () => void;
  onNewNeed: () => void;
  onEditNeed: (needId: string) => void;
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
  phListed,
  market,
  phUnavailable,
  onOpenPlayer,
  canEdit,
  onEdit,
  onNewNeed,
  onEditNeed,
  onDeleted,
}: ClubPanelProps) {
  const { run, busy } = useMarketWrite();
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const clubNeeds = needs.filter((n) => n.clubId === club.id).sort((a, b) => a.sortOrder - b.sortOrder);

  const editingFor = (need: MarketNeed): NeedEditing | null =>
    canEdit
      ? {
          busy,
          offer: (n, target) =>
            void run(offerKey(n.id, target), () => addOffer(n.id, target), { success: 'Apuntado en «Ya ofrecidos»' }),
          remove: (o) => void run(removeKey(o.id), () => removeOffer(o.id), { success: 'Quitado de «Ya ofrecidos»' }),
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
            club={club}
            need={n}
            ph={ph}
            phListed={phListed}
            market={market}
            offers={offers}
            phUnavailable={phUnavailable}
            onOpenPlayer={onOpenPlayer}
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
