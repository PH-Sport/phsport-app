'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Link2, Pencil, RotateCcw, UserMinus } from 'lucide-react';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';
import { Button, TextArea } from 'mochi-ui';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PanelIconButton, SidePanel, type PanelHeader } from '@/components/ui/side-panel';
import { deactivatePlayer, PortfolioWriteError, reactivatePlayer } from '@/lib/services/portfolio';
import { cn } from '@/lib/utils';
import { playerLinkPath } from '@/lib/utils/navigation';
import {
  clubLabel,
  describeChange,
  matchesSearch,
  playerPresence,
  POSITION_LABEL,
  POSITION_LINE,
  POSITION_SHORT,
  signalPlayers,
  SIGNALS,
  splitCoach,
  yearLabel,
  type InactivePlayer,
  type PortfolioCategory,
  type PortfolioPlayer,
  type Position,
  type Signal,
} from '@/lib/utils/campograma';
import { playerHistoryKey, usePlayerHistory } from '@/lib/hooks/use-player-history';
import { LINE_TEXT } from './pitch';
import { MarketBlock } from './market-block';
import { PlayerFormView } from './player-form';

export type ListView =
  | { kind: 'position'; position: Position }
  | { kind: 'signal'; signal: Signal }
  /** Los de baja de la categoría elegida (solo quien puede recuperarlos). */
  | { kind: 'inactive' };

export type DetailView =
  | ListView
  | { kind: 'player'; playerId: string; back: ListView | null }
  | { kind: 'coach'; categoryId: string }
  /** Alta (sin `playerId`) o edición. Al cancelar se vuelve a `back`, o se cierra. */
  | { kind: 'form'; playerId: string | null; back: DetailView | null }
  /** Confirmar una baja: pide el motivo. */
  | { kind: 'deactivate'; playerId: string; back: DetailView };

const SITUATION_DOT = {
  loaned: { className: 'bg-situation-loaned', title: 'En cesión' },
  pending: { className: 'bg-situation-pending', title: 'Pendiente de movimiento' },
};

function listTitle(view: ListView): string {
  if (view.kind === 'position') return POSITION_LABEL[view.position];
  if (view.kind === 'signal') return SIGNALS[view.signal].title;
  return 'De baja';
}

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * Copia el enlace propio del jugador (P4.7 de la auditoría de cierre, 2026-12-04).
 * A la vista junto a la X y no dentro de un ⋯: sería su única opción, un toque más
 * para nada. Al copiar se vuelve un ✓ un momento y lo dice.
 */
function CopyLinkButton({ playerId }: { playerId: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + playerLinkPath(playerId));
      setCopied(true);
      toast.success('Enlace copiado');
    } catch {
      toast.error('No se ha podido copiar el enlace.');
    }
  };

  return (
    <PanelIconButton label="Copiar enlace" onClick={() => void copy()}>
      {copied ? <Check className="h-4 w-4 text-status-success" /> : <Link2 className="h-4 w-4" />}
    </PanelIconButton>
  );
}

function PlayerRow({ player, onOpen }: { player: PortfolioPlayer; onOpen: () => void }) {
  const dot = player.situation ? SITUATION_DOT[player.situation] : null;
  return (
    <li>
      {/* Una sola línea: con la hoja al 60 % de alto caben ocho filas sin desplazar. */}
      <button
        type="button"
        data-player
        onClick={onOpen}
        className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,36%)_0.5rem] items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-accent"
      >
        <span
          aria-hidden
          className={cn('h-4 w-[3px] rounded-full bg-current', LINE_TEXT[POSITION_LINE[player.position]])}
        />
        <span className="truncate font-medium">{player.name}</span>
        <span className={cn('text-xs tabular-nums text-muted-foreground', player.birthYear === null && 'italic')}>
          {yearLabel(player.birthYear)}
        </span>
        <span className={cn('truncate text-xs text-muted-foreground', !player.ownerClub && 'italic')}>
          {clubLabel(player.ownerClub)}
        </span>
        <span
          title={dot?.title}
          className={cn('h-2 w-2 rounded-full', dot?.className)}
        />
      </button>
    </li>
  );
}

function PlayerList({
  shown,
  total,
  emptyText,
  onOpenPlayer,
}: {
  shown: PortfolioPlayer[];
  total: number;
  emptyText: string;
  onOpenPlayer: (id: string) => void;
}) {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <b className="font-semibold text-foreground">{shown.length}</b> jugador{shown.length === 1 ? '' : 'es'}
        {shown.length !== total && ` de ${total}`}
      </p>
      {shown.length > 0 ? (
        <ul className="-mx-2 mt-3">
          {shown.map((p) => (
            <PlayerRow key={p.id} player={p} onOpen={() => onOpenPlayer(p.id)} />
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-center text-sm text-muted-foreground">{emptyText}</p>
      )}
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-eyebrow text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </>
  );
}

const Unconfirmed = () => <span className="italic text-muted-foreground">Sin confirmar</span>;

/** Los últimos cambios de la ficha (spec §5): qué, quién y cuándo, de qué a qué. */
function History({ playerId, categories }: { playerId: string; categories: PortfolioCategory[] }) {
  const { changes, error, isLoading } = usePlayerHistory(playerId);

  let content: React.ReactNode;
  if (error) content = <p className="text-sm text-muted-foreground">No se ha podido cargar el historial.</p>;
  else if (isLoading) content = <p className="text-sm text-muted-foreground">Cargando…</p>;
  else if (changes.length === 0) content = <p className="text-sm text-muted-foreground">Sin cambios todavía.</p>;
  else {
    content = (
      <ol className="space-y-3">
        {changes.map((c) => {
          const { title, lines } = describeChange(c, categories);
          return (
            <li key={c.id} data-history-entry className="text-sm">
              <p>
                <b className="font-semibold">{title}</b>
                <span className="text-muted-foreground">
                  {' · '}
                  {dateLabel(c.createdAt)}
                  {c.actorName && ` · ${c.actorName}`}
                </span>
              </p>
              {lines.map((line) => (
                <p key={line} className="text-muted-foreground">
                  {line}
                </p>
              ))}
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <section className="mt-6 border-t border-border pt-4">
      <h3 className="mb-3 text-eyebrow text-muted-foreground">Últimos cambios</h3>
      {content}
    </section>
  );
}

/** Sin hueco de imagen rota: si el enlace no carga, la ficha va como la de quien no tiene foto. */
function PlayerPhoto({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    // <img> y no next/image: la foto puede venir de cualquier sitio y next/image
    // solo admite los dominios que tenga apuntados.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      onError={() => setFailed(true)}
      className="mb-4 h-24 w-24 rounded-full object-cover"
    />
  );
}

function PlayerCard({
  player,
  categoryName,
  onEdit,
  onDeactivate,
  onReactivate,
  reactivating = false,
  categories,
}: {
  player: PortfolioPlayer | InactivePlayer;
  categoryName: string;
  /** Solo para quien es de Agentes: la base no deja editar a nadie más. */
  onEdit?: () => void;
  /** Solo con permiso de baja, y solo si está activo. */
  onDeactivate?: () => void;
  /** Solo con permiso de baja, y solo si está de baja. */
  onReactivate?: () => void;
  /** Mientras se recupera: el botón se bloquea y lo dice. */
  reactivating?: boolean;
  categories: PortfolioCategory[];
}) {
  const inactive = 'deactivatedAt' in player ? player : null;
  // A un jugador de baja primero se le recupera y luego se edita (Mario, P4.4 de la
  // auditoría de cierre, 2026-12-04): lo que está de baja se queda tal como se dio
  // de baja. La base no lo impide; es la ficha la que no lo ofrece.
  const edit = inactive ? undefined : onEdit;
  return (
    <>
      {player.photoUrl && <PlayerPhoto key={player.photoUrl} url={player.photoUrl} />}
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2.5">
        <Field label="Demarcación">
          <span
            className={cn(
              'mr-1.5 rounded-full border border-current px-1.5 py-0.5 text-[10px] font-medium',
              LINE_TEXT[POSITION_LINE[player.position]]
            )}
          >
            {POSITION_SHORT[player.position]}
          </span>
          {POSITION_LABEL[player.position]}
        </Field>
        <Field label="Año">
          {player.birthYear === null ? <Unconfirmed /> : <span className="tabular-nums">{player.birthYear}</span>}
        </Field>
        <Field label="Club">{player.ownerClub ?? <Unconfirmed />}</Field>
        <Field label="Categoría">{categoryName}</Field>
        <Field label="División">{player.division ?? <Unconfirmed />}</Field>
      </dl>
      {player.situation === 'loaned' && (
        <p className="mt-4 border-t border-border pt-4 text-sm">
          Cedido{player.loanedTo && (
            <>
              {' en el '}
              <b className="font-semibold">{player.loanedTo}</b>
            </>
          )}
          .
        </p>
      )}
      {player.situation === 'pending' && (
        <p className="mt-4 border-t border-border pt-4 text-sm">Pendiente de movimiento.</p>
      )}
      {inactive && (
        <p data-inactive-note className="mt-4 border-t border-border pt-4 text-sm">
          De baja desde el {dateLabel(inactive.deactivatedAt)}. Motivo: {inactive.deactivationReason}
        </p>
      )}
      {(edit || onDeactivate || onReactivate) && (
        <div className="mt-5 flex flex-wrap gap-2">
          {edit && (
            <Button variant="surface" size="sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={edit}>
              Editar
            </Button>
          )}
          {onReactivate && (
            <Button
              variant="surface"
              size="sm"
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={onReactivate}
              status={reactivating ? 'loading' : 'idle'}
              loadingLabel="Recuperando"
            >
              Recuperar
            </Button>
          )}
          {onDeactivate && (
            <Button
              variant="surface"
              size="sm"
              icon={<UserMinus className="h-3.5 w-3.5 text-destructive" />}
              onClick={onDeactivate}
            >
              <span className="text-destructive">Dar de baja</span>
            </Button>
          )}
        </div>
      )}
      {/* Un jugador de baja ya no está en el mercado: el bloque solo es de los activos. */}
      {!inactive && <MarketBlock player={player} />}
      <History playerId={player.id} categories={categories} />
    </>
  );
}

function CoachCard({ category }: { category: PortfolioCategory }) {
  const { team } = splitCoach(category.coach ?? '');
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2.5">
      <Field label="Rol">Entrenador</Field>
      {team && <Field label="Equipo">{team}</Field>}
      <Field label="Categoría">{category.name}</Field>
    </dl>
  );
}

/**
 * La baja pide motivo (spec §5). No borra: la base guarda la fecha y quién la dio, y
 * un responsable puede recuperarlo desde la lista de bajas.
 */
function DeactivateForm({
  player,
  onCancel,
  onDirtyChange,
  onDone,
}: {
  player: PortfolioPlayer;
  onCancel: () => void;
  /** Avisa de si hay un motivo escrito, para preguntar antes de cerrar (F4.15). */
  onDirtyChange: (dirty: boolean) => void;
  onDone: () => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const dirty = reason.trim() !== '';
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const confirm = async () => {
    if (!reason.trim()) {
      setError('Falta el motivo.');
      return;
    }
    setSaving(true);
    try {
      await deactivatePlayer(player.id, reason);
      await onDone();
    } catch (e) {
      toast.error(e instanceof PortfolioWriteError ? e.message : 'No se ha podido dar de baja. Inténtalo de nuevo.');
      setSaving(false);
    }
  };

  return (
    <>
      <p className="text-sm text-muted-foreground">No se borra: puedes recuperarlo desde «De baja».</p>
      <TextArea
        className="mt-4"
        label="Motivo"
        value={reason}
        onValueChange={(v) => {
          setReason(v);
          setError(null);
        }}
        error={error ?? undefined}
      />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="surface" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button
          variant="danger"
          onClick={() => void confirm()}
          status={saving ? 'loading' : 'idle'}
          loadingLabel="Dando de baja"
        >
          Dar de baja
        </Button>
      </div>
    </>
  );
}

interface DetailPanelProps {
  view: DetailView | null;
  onChange: (view: DetailView | null) => void;
  /** Toda la cartera: una ficha puede abrirse desde cualquier categoría. */
  players: PortfolioPlayer[];
  categories: PortfolioCategory[];
  category: PortfolioCategory | undefined;
  query: string;
  /** Es de Agentes: da de alta y edita. */
  canEdit: boolean;
  /** Tiene `dar_de_baja_jugadores`: da de baja y recupera. */
  canDeactivate: boolean;
  /** Los de baja de la categoría elegida que encajan con la búsqueda. */
  inactive: InactivePlayer[];
  /** Todos los de baja: una ficha se puede abrir desde cualquier categoría. */
  allInactive: InactivePlayer[];
  /** Sin recargas en marcha: solo entonces quien no está en ninguna lista se ha ido de verdad. */
  settled: boolean;
}

/** El detalle: lo que enseña el panel (`SidePanel`) según lo que se esté mirando. */
export function DetailPanel({
  view,
  onChange,
  players,
  categories,
  category,
  query,
  canEdit,
  canDeactivate,
  inactive,
  allInactive,
  settled,
}: DetailPanelProps) {
  const { mutate } = useSWRConfig();

  // Mientras se cierra sigue enseñando lo último: sin esto la hoja bajaría vacía.
  const lastView = useRef<DetailView | null>(null);
  if (view) lastView.current = view;
  const shown = view ?? lastView.current;

  // Y al jugador, como se le vio por última vez: puede salir de la cartera con el panel
  // abierto (su propia baja, o la que da otra persona). Sin esto la ficha se quedaba en
  // blanco y el formulario de editarlo se convertía en el de un alta (F4.1 y F4.2).
  const shownId = shown && 'playerId' in shown ? shown.playerId : null;
  const lastPlayer = useRef<PortfolioPlayer | InactivePlayer | null>(null);
  const current = players.find((p) => p.id === shownId) ?? allInactive.find((p) => p.id === shownId);
  if (current) lastPlayer.current = current;
  const shownPlayer = current ?? (lastPlayer.current?.id === shownId ? lastPlayer.current : null);

  const direction = useRef<1 | -1 | 0>(0);

  const openPlayer = (playerId: string, back: ListView | null) => {
    direction.current = 1;
    onChange({ kind: 'player', playerId, back });
  };
  const goBack = (back: DetailView) => {
    direction.current = -1;
    onChange(back);
  };

  // Un solo envío por jugador, y el botón lo enseña mientras espera, como el alta
  // y la baja. Sin esto, dos toques con la red lenta enviaban dos veces y no se
  // notaba que el primero había servido (F4.3 de la auditoría del 2026-12-02). La
  // marca va en una referencia porque el estado no ha cambiado aún si el segundo
  // toque llega antes de pintar.
  const [reactivating, setReactivating] = useState<string | null>(null);
  const reactivatingRef = useRef<string | null>(null);
  const reactivate = async (playerId: string) => {
    if (reactivatingRef.current) return;
    reactivatingRef.current = playerId;
    setReactivating(playerId);
    try {
      await reactivatePlayer(playerId);
      await refreshAfterWrite(playerId);
      toast.success('Jugador recuperado');
      direction.current = 0;
      onChange({ kind: 'player', playerId, back: null });
    } catch (e) {
      toast.error(e instanceof PortfolioWriteError ? e.message : 'No se ha podido recuperar. Inténtalo de nuevo.');
    } finally {
      reactivatingRef.current = null;
      setReactivating(null);
    }
  };

  /** Tras guardar: la cartera, el historial de ese jugador y los nombres del autocompletado. */
  const refreshAfterWrite = async (playerId: string) => {
    await Promise.all([
      mutate('portfolio'),
      mutate('portfolio-inactive'),
      mutate('portfolio-names'),
      mutate(playerHistoryKey(playerId)),
    ]);
  };

  const inCategory = players.filter((p) => p.categoryId === category?.id);
  const matching = inCategory.filter((p) => matchesSearch(p, query));

  function close() {
    direction.current = 0;
    setConfirmDiscard(false);
    onChange(null);
  }

  // Si otra persona lo da de baja mientras se le mira. Quien no ve las bajas vuelve a la
  // lista de la que venía, o se cierra el panel; a quien las ve, la ficha le pasa sola a
  // «De baja», y si estaba escribiendo el motivo, vuelve a ella. Editándolo no se le
  // corta: al guardar o cancelar se pasa por la ficha, y entonces se dice.
  const deactivatedHere = useRef<string | null>(null);
  const presence = view && shownPlayer && settled ? playerPresence(shownPlayer.id, players, allInactive) : 'active';
  const missing =
    (view?.kind === 'player' && presence === 'gone') ||
    (view?.kind === 'deactivate' && presence !== 'active' && deactivatedHere.current !== view.playerId)
      ? shownPlayer?.name
      : undefined;
  useEffect(() => {
    if (!missing || !view || !('back' in view)) return;
    toast(view.kind === 'deactivate' ? `${missing} ya está de baja.` : `${missing} ya no está en la cartera.`);
    direction.current = view.back ? -1 : 0;
    onChange(view.back);
  }, [missing, view, onChange]);

  // Dar de alta, editar o dar de baja no se pierde sin querer (Mario, P4.6 de la auditoría
  // de cierre, 2026-12-04; la baja, F4.15): tocar fuera no cierra el formulario, y cerrarlo
  // con Esc, la X o arrastrando la hoja pregunta antes si hay algo escrito. «Cancelar» y
  // «Volver sin guardar» no preguntan: ya dicen lo que hacen.
  const inForm = shown?.kind === 'form' || shown?.kind === 'deactivate';
  const [formDirty, setFormDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  function requestClose() {
    if (inForm && formDirty) {
      setConfirmDiscard(true);
      return;
    }
    close();
  }

  let header: PanelHeader | null = null;
  let body: React.ReactNode = null;
  if (shown?.kind === 'position') {
    const all = inCategory.filter((p) => p.position === shown.position);
    header = { eyebrow: category?.shortName ?? '', title: listTitle(shown) };
    body = (
      <PlayerList
        shown={matching.filter((p) => p.position === shown.position)}
        total={all.length}
        emptyText={
          all.length ? 'Ningún jugador de esta demarcación cumple la búsqueda.' : 'Demarcación vacante en esta categoría.'
        }
        onOpenPlayer={(id) => openPlayer(id, shown)}
      />
    );
  } else if (shown?.kind === 'signal') {
    const list = signalPlayers(matching, shown.signal);
    header = { eyebrow: category?.shortName ?? '', title: listTitle(shown) };
    body = (
      <PlayerList
        shown={list}
        total={list.length}
        emptyText="Ninguno en esta categoría."
        onOpenPlayer={(id) => openPlayer(id, shown)}
      />
    );
  } else if (shown?.kind === 'inactive') {
    header = { eyebrow: category?.shortName ?? '', title: listTitle(shown) };
    body = (
      <PlayerList
        shown={inactive}
        total={inactive.length}
        emptyText="Nadie de baja en esta categoría."
        onOpenPlayer={(id) => openPlayer(id, shown)}
      />
    );
  } else if (shown?.kind === 'player') {
    const player = shownPlayer;
    const isInactive = !!player && 'deactivatedAt' in player;
    if (player) {
      const back = shown.back;
      const categoryName = categories.find((c) => c.id === player.categoryId)?.name ?? '';
      header = {
        eyebrow: categoryName,
        title: player.name,
        onBack: back ? () => goBack(back) : undefined,
        backLabel: back ? `Volver a ${listTitle(back)}` : undefined,
        action: <CopyLinkButton playerId={player.id} />,
      };
      body = (
        <PlayerCard
          player={player}
          categoryName={categoryName}
          onEdit={
            canEdit
              ? () => {
                  direction.current = 1;
                  onChange({ kind: 'form', playerId: player.id, back: shown });
                }
              : undefined
          }
          onDeactivate={
            canDeactivate && !isInactive
              ? () => {
                  direction.current = 1;
                  deactivatedHere.current = null;
                  onChange({ kind: 'deactivate', playerId: player.id, back: shown });
                }
              : undefined
          }
          onReactivate={canDeactivate && isInactive ? () => void reactivate(player.id) : undefined}
          reactivating={reactivating === player.id}
          categories={categories}
        />
      );
    }
  } else if (shown?.kind === 'coach') {
    const coachCategory = categories.find((c) => c.id === shown.categoryId);
    if (coachCategory) {
      header = { eyebrow: 'Cuerpo técnico', title: splitCoach(coachCategory.coach ?? '').name };
      body = <CoachCard category={coachCategory} />;
    }
  } else if (shown?.kind === 'deactivate') {
    const player = shownPlayer;
    const back = shown.back;
    if (player) {
      header = {
        eyebrow: 'Dar de baja',
        title: player.name,
        onBack: () => goBack(back),
        backLabel: 'Volver a la ficha',
      };
      body = (
        <DeactivateForm
          player={player}
          onCancel={() => goBack(back)}
          onDirtyChange={setFormDirty}
          onDone={async () => {
            deactivatedHere.current = player.id;
            await refreshAfterWrite(player.id);
            toast.success('Jugador dado de baja');
            close();
          }}
        />
      );
    }
  } else if (shown?.kind === 'form') {
    const editing = shownPlayer;
    const back = shown.back;
    header = {
      eyebrow: editing ? 'Editar' : (category?.shortName ?? ''),
      title: editing ? editing.name : 'Nuevo jugador',
      onBack: back ? () => goBack(back) : undefined,
      backLabel: back ? 'Volver sin guardar' : undefined,
    };
    body = (
      <PlayerFormView
        player={editing}
        categories={categories}
        defaultCategoryId={category?.id}
        onCancel={() => (back ? goBack(back) : close())}
        onDirtyChange={setFormDirty}
        onSaved={async (id) => {
          await refreshAfterWrite(id);
          direction.current = 0;
          // Tras editar, a la ficha de la que se venía, con su flecha (F4.5).
          onChange(back ?? { kind: 'player', playerId: id, back: null });
        }}
      />
    );
  }

  // Si no hay nada que enseñar (un jugador recién creado que aún no ha llegado), el
  // título que había.
  const lastHeader = useRef<PanelHeader>({ eyebrow: '', title: 'Jugador' });
  if (header) lastHeader.current = header;

  return (
    <>
      <SidePanel
        open={view !== null}
        onClose={requestClose}
        header={lastHeader.current}
        form={inForm}
        viewKey={JSON.stringify(shown)}
        direction={direction.current}
      >
        {body}
      </SidePanel>
      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={close}
        title="¿Descartar lo escrito?"
        confirmLabel="Descartar"
        cancelLabel="Seguir editando"
        variant="warning"
      />
    </>
  );
}
