'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, ChevronLeft, Link2, Pencil, RotateCcw, UserMinus } from 'lucide-react';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';
import { Button } from 'mochi-ui';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { deactivatePlayer, PortfolioWriteError, reactivatePlayer } from '@/lib/services/portfolio';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import { cn } from '@/lib/utils';
import { playerLinkPath } from '@/lib/utils/navigation';
import {
  clubLabel,
  describeChange,
  matchesSearch,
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

function Header({
  eyebrow,
  title,
  onBack,
  backLabel,
  action,
}: {
  eyebrow: string;
  title: string;
  onBack?: () => void;
  backLabel?: string;
  /** Un botón de icono a la derecha, pegado a la X. */
  action?: React.ReactNode;
}) {
  return (
    // pr-10: la X del panel lateral cae encima de esta esquina.
    <div className="flex items-start gap-1 pr-10">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label={backLabel}
          title={backLabel}
          className="-ml-2 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-eyebrow text-muted-foreground">{eyebrow}</p>
        <DialogTitle className="text-xl font-semibold tracking-tight">{title}</DialogTitle>
      </div>
      {action}
    </div>
  );
}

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
      toast.error('No se pudo copiar el enlace.');
    }
  };

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label="Copiar enlace"
      title="Copiar enlace"
      className="-mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
    >
      {copied ? <Check className="h-4 w-4 text-status-success" /> : <Link2 className="h-4 w-4" />}
    </button>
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
  eyebrow,
  title,
  shown,
  total,
  emptyText,
  onOpenPlayer,
}: {
  eyebrow: string;
  title: string;
  shown: PortfolioPlayer[];
  total: number;
  emptyText: string;
  onOpenPlayer: (id: string) => void;
}) {
  return (
    <>
      <Header eyebrow={eyebrow} title={title} />
      <p className="mt-1 text-sm text-muted-foreground">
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
  if (error) content = <p className="text-sm text-muted-foreground">No se pudo cargar el historial.</p>;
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

function PlayerCard({
  player,
  categoryName,
  back,
  onBack,
  onEdit,
  onDeactivate,
  onReactivate,
  reactivating = false,
  categories,
}: {
  player: PortfolioPlayer | InactivePlayer;
  categoryName: string;
  back: ListView | null;
  onBack: () => void;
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
  const backLabel = back ? `Volver a ${listTitle(back)}` : undefined;
  return (
    <>
      <Header
        eyebrow={categoryName}
        title={player.name}
        onBack={back ? onBack : undefined}
        backLabel={backLabel}
        action={<CopyLinkButton playerId={player.id} />}
      />
      {player.photoUrl && (
        // <img> y no next/image: la foto puede venir de cualquier sitio y next/image
        // solo admite los dominios que tenga apuntados.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={player.photoUrl} alt="" className="mt-4 h-24 w-24 rounded-full object-cover" />
      )}
      <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2.5">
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
  const { name, team } = splitCoach(category.coach ?? '');
  return (
    <>
      <Header eyebrow="Cuerpo técnico" title={name} />
      <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2.5">
        <Field label="Rol">Entrenador</Field>
        {team && <Field label="Equipo">{team}</Field>}
        <Field label="Categoría">{category.name}</Field>
      </dl>
    </>
  );
}

/**
 * La baja pide motivo (spec §5). No borra: la base guarda la fecha y quién la dio, y
 * un responsable puede recuperarlo desde la lista de bajas.
 */
function DeactivateForm({
  player,
  onCancel,
  onDone,
  onBack,
}: {
  player: PortfolioPlayer;
  onCancel: () => void;
  onDone: () => Promise<void>;
  onBack: () => void;
}) {
  const [reason, setReason] = useState('');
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
      toast.error(e instanceof PortfolioWriteError ? e.message : 'No se pudo dar de baja. Inténtalo de nuevo.');
      setSaving(false);
    }
  };

  return (
    <>
      <Header eyebrow="Dar de baja" title={player.name} onBack={onBack} backLabel="Volver a la ficha" />
      <p className="mt-3 text-sm text-muted-foreground">
        Sale del campo y de la lista. No se borra: queda la fecha, el motivo y quién lo hizo, y se puede
        recuperar desde «De baja».
      </p>
      <div className="mt-4 space-y-1.5">
        <Label htmlFor="baja-motivo">Motivo</Label>
        <Textarea
          id="baja-motivo"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            setError(null);
          }}
          rows={3}
          aria-invalid={error ? true : undefined}
        />
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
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
}

/**
 * El detalle: hoja inferior en móvil y panel lateral en escritorio, con el mismo
 * contenido. Las dos piezas son diálogos de Radix, así que `DialogTitle` vale en
 * las dos.
 */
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
}: DetailPanelProps) {
  const isMobile = useIsMobile();
  const { mutate } = useSWRConfig();

  // Mientras se cierra sigue enseñando lo último: sin esto la hoja bajaría vacía.
  const lastView = useRef<DetailView | null>(null);
  if (view) lastView.current = view;
  const shown = view ?? lastView.current;

  // Al entrar en un jugador el contenido llega por la derecha y al volver por la
  // izquierda, como el paso de página de una app.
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
      toast.error(e instanceof PortfolioWriteError ? e.message : 'No se pudo recuperar. Inténtalo de nuevo.');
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

  function close(open: boolean) {
    if (open) return;
    direction.current = 0;
    onChange(null);
  }

  // Dar de alta o editar no se pierde sin querer (Mario, P4.6 de la auditoría de
  // cierre, 2026-12-04): tocar fuera no cierra el formulario, y cerrarlo con Esc, la X
  // o arrastrando la hoja pregunta antes si hay algo escrito. «Cancelar» y «Volver
  // sin guardar» no preguntan: ya dicen lo que hacen.
  const inForm = shown?.kind === 'form';
  const [formDirty, setFormDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  function requestClose(open: boolean) {
    if (open) return;
    if (inForm && formDirty) {
      setConfirmDiscard(true);
      return;
    }
    close(false);
  }
  const keepOpenOnOutside = (e: Event) => {
    if (inForm) e.preventDefault();
  };

  let body: React.ReactNode = null;
  if (shown?.kind === 'position') {
    const all = inCategory.filter((p) => p.position === shown.position);
    body = (
      <PlayerList
        eyebrow={category?.shortName ?? ''}
        title={POSITION_LABEL[shown.position]}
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
    body = (
      <PlayerList
        eyebrow={category?.shortName ?? ''}
        title={SIGNALS[shown.signal].title}
        shown={list}
        total={list.length}
        emptyText="Ninguno en esta categoría."
        onOpenPlayer={(id) => openPlayer(id, shown)}
      />
    );
  } else if (shown?.kind === 'inactive') {
    body = (
      <PlayerList
        eyebrow={category?.shortName ?? ''}
        title="De baja"
        shown={inactive}
        total={inactive.length}
        emptyText="Nadie de baja en esta categoría."
        onOpenPlayer={(id) => openPlayer(id, shown)}
      />
    );
  } else if (shown?.kind === 'player') {
    const player =
      players.find((p) => p.id === shown.playerId) ?? allInactive.find((p) => p.id === shown.playerId);
    const isInactive = !!player && 'deactivatedAt' in player;
    if (player) {
      const back = shown.back;
      body = (
        <PlayerCard
          player={player}
          categoryName={categories.find((c) => c.id === player.categoryId)?.name ?? ''}
          back={back}
          onBack={() => back && goBack(back)}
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
    if (coachCategory) body = <CoachCard category={coachCategory} />;
  } else if (shown?.kind === 'deactivate') {
    const player = players.find((p) => p.id === shown.playerId);
    const back = shown.back;
    if (player) {
      body = (
        <DeactivateForm
          player={player}
          onCancel={() => goBack(back)}
          onDone={async () => {
            await refreshAfterWrite(player.id);
            toast.success('Jugador dado de baja');
            close(false);
          }}
          onBack={() => goBack(back)}
        />
      );
    }
  } else if (shown?.kind === 'form') {
    const editing = shown.playerId
      ? (players.find((p) => p.id === shown.playerId) ?? allInactive.find((p) => p.id === shown.playerId) ?? null)
      : null;
    const back = shown.back;
    body = (
      <>
        <Header
          eyebrow={editing ? 'Editar' : (category?.shortName ?? '')}
          title={editing ? editing.name : 'Nuevo jugador'}
          onBack={back ? () => goBack(back) : undefined}
          backLabel={back ? 'Volver sin guardar' : undefined}
        />
        <PlayerFormView
          player={editing}
          categories={categories}
          defaultCategoryId={category?.id}
          onCancel={() => (back ? goBack(back) : close(false))}
          onDirtyChange={setFormDirty}
          onSaved={async (id) => {
            await refreshAfterWrite(id);
            direction.current = 0;
            onChange({ kind: 'player', playerId: id, back: null });
          }}
        />
      </>
    );
  }

  const content = (
    <motion.div
      key={JSON.stringify(shown)}
      initial={{ opacity: 0, x: direction.current * 16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
      className="px-5 pb-5 pt-1 md:pt-5"
    >
      {body}
    </motion.div>
  );

  const discard = (
    <ConfirmDialog
      open={confirmDiscard}
      onOpenChange={setConfirmDiscard}
      onConfirm={() => {
        setConfirmDiscard(false);
        close(false);
      }}
      title="¿Descartar lo escrito?"
      description="Lo que has escrito en este jugador no se ha guardado."
      confirmLabel="Descartar"
      cancelLabel="Seguir editando"
      variant="warning"
    />
  );

  if (isMobile) {
    return (
      <>
        <Dialog open={view !== null} onOpenChange={requestClose}>
          {/* Siempre mide lo mismo: así volver cae siempre en el mismo sitio y el dedo
              lo encuentra sin mirar. */}
          <DialogContent
            mobileSheet
            focusPanelOnOpen
            // Sin `onInteractOutside`: esta hoja ya no se cierra al tocar fuera
            // (pendiente 15) y la prop caería en un div, no en el diálogo. Arrastrarla
            // pulsa su X, que pasa por `requestClose` y pregunta.
            // El formulario, más alto: con el teclado fuera, a la consulta le sobra y a él no.
            className={cn('p-0', shown?.kind === 'form' ? 'h-[85dvh]' : 'h-[60dvh]')}
          >
            {content}
          </DialogContent>
        </Dialog>
        {discard}
      </>
    );
  }

  return (
    <>
      <Sheet open={view !== null} onOpenChange={requestClose}>
        <SheetContent
          side="right"
          className="w-[min(370px,92vw)] p-0 outline-none"
          onInteractOutside={keepOpenOnOutside}
          // El foco entra en el panel y no en la X, que estrenaría su anillo sin que
          // nadie haya tocado el teclado.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement | null)?.focus();
          }}
        >
          {content}
        </SheetContent>
      </Sheet>
      {discard}
    </>
  );
}
