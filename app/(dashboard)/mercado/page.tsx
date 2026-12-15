'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { ChevronLeft, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from 'mochi-ui';
import { ClubFormView } from '@/components/features/mercado/club-form';
import { ClubPanel } from '@/components/features/mercado/club-panel';
import { ClubsView } from '@/components/features/mercado/clubs-view';
import { useRefreshMarket } from '@/components/features/mercado/editing';
import { MarketPlayerFormView } from '@/components/features/mercado/market-player-form';
import { CountryTabs, MarketToolbar } from '@/components/features/mercado/market-toolbar';
import { NeedFormView } from '@/components/features/mercado/need-form';
import { PhAddFormView, PhNoteFormView } from '@/components/features/mercado/ph-player-form';
import { PhPlayerPanel } from '@/components/features/mercado/ph-player-panel';
import { PlayerPanel } from '@/components/features/mercado/player-panel';
import { PlayersView } from '@/components/features/mercado/players-view';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageContainer } from '@/components/ui/page-container';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Tabs, TabsList, TabsTriggerSliding } from '@/components/ui/tabs';
import { useAuth } from '@/lib/auth/auth-context';
import { useIsMobile } from '@/lib/hooks/use-is-mobile';
import { useMarket } from '@/lib/hooks/use-market';
import { usePortfolio } from '@/lib/hooks/use-portfolio';
import type { Position } from '@/lib/utils/campograma';
import {
  countryTabOf,
  countryTabs,
  defaultCountryTab,
  filterClubs,
  filterListedPhPlayers,
  filterMarketPlayers,
  groupByCountry,
  listedPhPlayers,
  marketClubLabel,
  marketCountries,
  nextNeedSortOrder,
} from '@/lib/utils/mercado';

type Tab = 'clubes' | 'jugadores';

/**
 * Lo que enseña el panel. `back` es de dónde se llegó: club y jugador se enlazan entre
 * sí, y un formulario vuelve a lo que se estaba mirando. `id` nulo en un formulario es
 * un alta. Un jugador de PH (`phPlayer`, `phForm`) va por su id de la cartera, no por
 * el de su entrada en el mercado: así su panel se abre igual recién puesto.
 */
type PanelView =
  | { kind: 'club' | 'player' | 'phPlayer'; id: string; back: PanelView | null }
  | { kind: 'clubForm' | 'playerForm' | 'phForm'; id: string | null; back: PanelView | null }
  | { kind: 'needForm'; clubId: string; id: string | null; back: PanelView | null };

const isForm = (view: PanelView | null) =>
  view?.kind === 'clubForm' || view?.kind === 'playerForm' || view?.kind === 'needForm' || view?.kind === 'phForm';

function MercadoSkeleton() {
  return (
    <PageContainer>
      <Skeleton shape="block" width={160} height={36} />
      <Skeleton shape="block" height={40} />
      <Skeleton shape="block" height={288} style={{ borderRadius: 32 }} />
    </PageContainer>
  );
}

const withSearch = (pathname: string, params: URLSearchParams) => {
  const rest = params.toString();
  return rest ? `${pathname}?${rest}` : pathname;
};

function PanelHeader({
  eyebrow,
  title,
  onBack,
  backLabel,
}: {
  eyebrow: string;
  title: string;
  onBack?: () => void;
  backLabel?: string;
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
    </div>
  );
}

/**
 * La hoja del panel: inferior en el móvil y lateral en escritorio, como la del
 * campograma. Las dos son diálogos de Radix, así que `DialogTitle` vale en ambas.
 */
function MarketSheet({
  open,
  form,
  onClose,
  children,
}: {
  open: boolean;
  /** Con un formulario: más alta en el móvil, y tocar fuera no la cierra. */
  form: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const isMobile = useIsMobile();
  const onOpenChange = (next: boolean) => {
    if (!next) onClose();
  };

  if (isMobile) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        {/* Siempre mide lo mismo, como la ficha del campograma: volver cae en el mismo
            sitio. El formulario, más alto: con el teclado fuera, a la consulta le sobra
            y a él no. Esta hoja ya no se cierra al tocar fuera; arrastrarla pulsa su X,
            que pasa por `onClose` y pregunta si hay algo escrito. */}
        <DialogContent mobileSheet focusPanelOnOpen className={form ? 'h-[85dvh] p-0' : 'h-[60dvh] p-0'}>
          {children}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-[min(370px,92vw)] p-0 outline-none"
        // Lo escrito no se pierde por tocar fuera (P4.6 de la auditoría de cierre).
        onInteractOutside={(e) => {
          if (form) e.preventDefault();
        }}
        // El foco entra en el panel y no en la X, que estrenaría su anillo sin que
        // nadie haya tocado el teclado.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement | null)?.focus();
        }}
      >
        {children}
      </SheetContent>
    </Sheet>
  );
}

// useSearchParams pide un Suspense por encima (Next), como en /revision.
export default function MercadoPage() {
  return (
    <Suspense fallback={<MercadoSkeleton />}>
      <MercadoContent />
    </Suspense>
  );
}

/**
 * El Mercado: clubes con lo que buscan, y los jugadores que se mueven (los de PH que
 * un responsable puso en el mercado y los de fuera), cruzados por posición. La vista
 * va en la dirección (`?vista=jugadores`), y `?club=`, `?jugador=` (de fuera) y `?ph=`
 * (de PH, por su id de la cartera) abren un panel al llegar: son la puerta de los
 * enlaces de fuera.
 */
function MercadoContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { status, access } = useAuth();
  const canEdit = access.can('editar_mercado');
  const market = useMarket();
  const portfolio = usePortfolio();
  const refreshMarket = useRefreshMarket();

  const tab: Tab = searchParams.get('vista') === 'jugadores' ? 'jugadores' : 'clubes';
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState<Position | null>(null);
  const [pickedCountry, setPickedCountry] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelView | null>(null);

  const hasData = market.clubs.length > 0 || market.players.length > 0 || market.phPlayers.length > 0;
  // Sin la cartera no se sabe quién de PH encaja; el mercado se enseña igual.
  const phUnavailable = Boolean(portfolio.error) && portfolio.players.length === 0;

  // Al entrar en otro panel el contenido llega por la derecha y al volver por la
  // izquierda, como en el campograma.
  const direction = useRef<1 | -1 | 0>(0);
  const openFresh = useCallback((view: PanelView) => {
    direction.current = 0;
    setPanel(view);
  }, []);
  const openFrom = (kind: 'club' | 'player' | 'phPlayer', id: string) => {
    direction.current = panel ? 1 : 0;
    setPanel({ kind, id, back: panel });
  };
  /** Un formulario entra por la derecha desde lo que se miraba, y vuelve a ello. */
  const openForm = (view: PanelView) => {
    direction.current = panel ? 1 : 0;
    setPanel(view);
  };
  const goBack = (back: PanelView) => {
    direction.current = -1;
    setPanel(back);
  };
  const close = () => {
    direction.current = 0;
    setPanel(null);
  };
  /** Tras borrar lo que se miraba: a lo de antes, o fuera. */
  const leaveDeleted = (back: PanelView | null) => (back ? goBack(back) : close());

  // Dar de alta o editar no se pierde sin querer (P4.6 de la auditoría de cierre, como
  // en el campograma): cerrar con Esc, la X o arrastrando la hoja pregunta antes si hay
  // algo escrito. «Cancelar» y «Volver sin guardar» no preguntan: ya dicen lo que hacen.
  const [formDirty, setFormDirty] = useState(false);
  // Mientras se guarda no se cierra ni se vuelve: la escritura ya va en camino, y al
  // acabar enseña lo guardado (Minor 4 de la revisión de la tarea 7).
  const [formSaving, setFormSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const requestClose = () => {
    if (isForm(panel) && formSaving) return;
    if (isForm(panel) && formDirty) {
      setConfirmDiscard(true);
      return;
    }
    close();
  };

  // Solo los que siguen activos en la cartera: una entrada de alguien de baja no sale.
  const phListed = useMemo(
    () => listedPhPlayers(portfolio.players, market.phPlayers),
    [portfolio.players, market.phPlayers]
  );

  // El enlace se atiende una vez y se quita de la dirección: así cerrar el panel no
  // deja en la barra el enlace de algo que ya no se mira, ni recargar lo reabre.
  // `?ph=` es el id de la cartera, como el panel de PH (ver `PanelView`): es el que
  // tiene la ficha del campograma, que es de donde llega.
  const clubLink = searchParams.get('club');
  const playerLink = searchParams.get('jugador');
  const phLink = searchParams.get('ph');
  const marketReady = !market.isLoading && !(market.error && !hasData);
  // Quién de PH está en el mercado sale de cruzar el Mercado con la cartera: antes de
  // decir que no está, hay que esperar también a la cartera.
  const linkReady = marketReady && !(phLink && portfolio.isLoading);
  const handledLink = useRef<string | null>(null);
  useEffect(() => {
    if (!clubLink && !playerLink && !phLink) {
      handledLink.current = null;
      return;
    }
    if (!linkReady) return;
    const key = `${clubLink}|${playerLink}|${phLink}`;
    if (handledLink.current === key) return;
    handledLink.current = key;

    if (clubLink) {
      const linked = market.clubs.find((c) => c.id === clubLink);
      if (linked) {
        // Detrás de la hoja, la lista del país del club: al cerrarla, se le ve ahí.
        setPickedCountry(countryTabOf(linked));
        openFresh({ kind: 'club', id: clubLink, back: null });
      }
      // Sin decir de qué club era: puede que lo hayan borrado.
      else toast.error('Ese enlace no lleva a ningún club del mercado.');
    } else if (playerLink) {
      if (market.players.some((p) => p.id === playerLink)) openFresh({ kind: 'player', id: playerLink, back: null });
      else toast.error('Ese enlace no lleva a ningún jugador del mercado.');
    } else if (phLink) {
      // Solo si sigue en el mercado y en la cartera activa, que es lo que el panel enseña.
      if (phListed.some((e) => e.player.id === phLink)) openFresh({ kind: 'phPlayer', id: phLink, back: null });
      // Sin la cartera no se sabe si está: decir que no lo está sería falso.
      else if (phUnavailable) toast.error('No se pudo cargar la cartera.');
      // Puede que lo hayan quitado del mercado desde que se abrió su ficha.
      else toast.error('Ese enlace no lleva a ningún jugador de PH en el mercado.');
    }
    const params = new URLSearchParams(searchParams.toString());
    params.delete('club');
    params.delete('jugador');
    params.delete('ph');
    router.replace(withSearch(pathname, params), { scroll: false });
  }, [
    clubLink,
    playerLink,
    phLink,
    linkReady,
    market.clubs,
    market.players,
    phListed,
    phUnavailable,
    openFresh,
    pathname,
    router,
    searchParams,
  ]);

  const changeTab = (next: Tab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'jugadores') params.set('vista', 'jugadores');
    else params.delete('vista');
    router.replace(withSearch(pathname, params), { scroll: false });
    // Lo escrito buscaba clubes o jugadores: en la otra vista no tiene sentido.
    setQuery('');
  };

  // Un país a la vista (Mario, 2026-12-14). La pestaña elegida se olvida si su país se
  // queda sin clubes; entonces se vuelve a la de entrada.
  const tabs = useMemo(() => countryTabs(market.clubs), [market.clubs]);
  const countries = useMemo(() => marketCountries(market.clubs), [market.clubs]);
  const country =
    pickedCountry !== null && tabs.some((t) => t.country === pickedCountry) ? pickedCountry : defaultCountryTab(tabs);
  const pickCountry = (next: string) => {
    setPickedCountry(next);
    // Con una búsqueda escrita se ven todos los países: elegir uno es querer verlo.
    setQuery('');
  };
  // Buscar no mira el país: así nadie necesita saber de dónde es un club para encontrarlo.
  const searching = query.trim() !== '';
  const groups = useMemo(
    () =>
      groupByCountry(filterClubs(market.clubs, market.needs, { query, position, country: searching ? null : country })),
    [market.clubs, market.needs, query, position, country, searching]
  );
  const shownPlayers = useMemo(
    () => filterMarketPlayers(market.players, { query, position }),
    [market.players, query, position]
  );
  const shownPh = useMemo(() => filterListedPhPlayers(phListed, { query, position }), [phListed, query, position]);
  const filtering = searching || position !== null;

  // Mientras se cierra sigue enseñando lo último: sin esto la hoja bajaría vacía.
  const lastPanel = useRef<PanelView | null>(null);
  if (panel) lastPanel.current = panel;
  const shown = panel ?? lastPanel.current;

  let header: { eyebrow: string; title: string } = { eyebrow: 'Mercado', title: 'Ya no está en el mercado' };
  let body: React.ReactNode = null;
  if (shown?.kind === 'club') {
    const club = market.clubs.find((c) => c.id === shown.id);
    if (club) {
      header = { eyebrow: [club.country, club.category].filter(Boolean).join(' · ') || 'Club', title: marketClubLabel(club) };
      const here = shown;
      body = (
        <ClubPanel
          club={club}
          needs={market.needs}
          offers={market.offers}
          ph={portfolio.players}
          phListed={phListed}
          market={market.players}
          phUnavailable={phUnavailable}
          onOpenPlayer={(id) => openFrom('player', id)}
          canEdit={canEdit}
          onEdit={() => openForm({ kind: 'clubForm', id: club.id, back: here })}
          onNewNeed={() => openForm({ kind: 'needForm', clubId: club.id, id: null, back: here })}
          onEditNeed={(needId) => openForm({ kind: 'needForm', clubId: club.id, id: needId, back: here })}
          onDeleted={() => leaveDeleted(here.back)}
        />
      );
    }
  } else if (shown?.kind === 'player') {
    const player = market.players.find((p) => p.id === shown.id);
    if (player) {
      const here = shown;
      header = { eyebrow: 'Jugador de fuera', title: player.name };
      body = (
        <PlayerPanel
          player={player}
          clubs={market.clubs}
          needs={market.needs}
          offers={market.offers}
          onOpenClub={(id) => openFrom('club', id)}
          canEdit={canEdit}
          onEdit={() => openForm({ kind: 'playerForm', id: player.id, back: here })}
          onDeleted={() => leaveDeleted(here.back)}
        />
      );
    }
  } else if (shown?.kind === 'phPlayer') {
    const entry = phListed.find((e) => e.player.id === shown.id);
    if (entry) {
      const here = shown;
      header = { eyebrow: 'De PH · en el mercado', title: entry.player.name };
      body = (
        <PhPlayerPanel
          player={entry.player}
          listing={entry.listing}
          clubs={market.clubs}
          needs={market.needs}
          offers={market.offers}
          onOpenClub={(id) => openFrom('club', id)}
          canEdit={canEdit}
          onEditNote={() => openForm({ kind: 'phForm', id: entry.player.id, back: here })}
          // Ya no está en el mercado: se vuelve a la lista, no a lo que hubiera detrás.
          onRemoved={close}
        />
      );
    }
  } else if (shown && isForm(shown)) {
    // Tras guardar: el Mercado se recarga antes de enseñar lo guardado, y se vuelve a
    // lo que se miraba (al editar) o se abre lo nuevo (al dar de alta).
    const view = shown;
    const cancel = () => (view.back ? goBack(view.back) : close());
    const showSaved = async (saved: PanelView) => {
      await refreshMarket();
      direction.current = 0;
      setPanel(saved);
    };
    if (view.kind === 'clubForm') {
      const club = view.id ? market.clubs.find((c) => c.id === view.id) : null;
      if (club !== undefined) {
        header = club ? { eyebrow: 'Editar', title: marketClubLabel(club) } : { eyebrow: 'Mercado', title: 'Nuevo club' };
        body = (
          <ClubFormView
            club={club}
            countries={countries}
            onCancel={cancel}
            onDirtyChange={setFormDirty}
            onSavingChange={setFormSaving}
            onSaved={(id, saved) => {
              // Un club nuevo se ve detrás de la hoja: si no, al cerrarla parecería que
              // no se guardó, porque la lista seguiría en otro país.
              if (!club) setPickedCountry(countryTabOf(saved));
              return showSaved(club && view.back ? view.back : { kind: 'club', id, back: null });
            }}
          />
        );
      }
    } else if (view.kind === 'playerForm') {
      const player = view.id ? market.players.find((p) => p.id === view.id) : null;
      if (player !== undefined) {
        header = player
          ? { eyebrow: 'Editar', title: player.name }
          : { eyebrow: 'Mercado', title: 'Nuevo jugador de fuera' };
        body = (
          <MarketPlayerFormView
            player={player}
            onCancel={cancel}
            onDirtyChange={setFormDirty}
            onSavingChange={setFormSaving}
            onSaved={(id) => showSaved(player && view.back ? view.back : { kind: 'player', id, back: null })}
          />
        );
      }
    } else if (view.kind === 'phForm') {
      if (view.id === null) {
        header = { eyebrow: 'Mercado', title: 'Añadir de PH' };
        body = (
          <PhAddFormView
            portfolio={portfolio.players}
            listed={market.phPlayers}
            portfolioUnavailable={phUnavailable}
            onCancel={cancel}
            onDirtyChange={setFormDirty}
            onSavingChange={setFormSaving}
            onSaved={(playerId) => showSaved({ kind: 'phPlayer', id: playerId, back: null })}
          />
        );
      } else {
        const entry = phListed.find((e) => e.player.id === view.id);
        if (entry) {
          header = { eyebrow: 'Editar nota', title: entry.player.name };
          body = (
            <PhNoteFormView
              listing={entry.listing}
              onCancel={cancel}
              onDirtyChange={setFormDirty}
              onSavingChange={setFormSaving}
              onSaved={() => showSaved(view.back ?? { kind: 'phPlayer', id: entry.player.id, back: null })}
            />
          );
        }
      }
    } else if (view.kind === 'needForm') {
      const club = market.clubs.find((c) => c.id === view.clubId);
      const need = view.id ? market.needs.find((n) => n.id === view.id) : null;
      if (club && need !== undefined) {
        header = { eyebrow: marketClubLabel(club), title: need ? 'Editar necesidad' : 'Nueva necesidad' };
        body = (
          <NeedFormView
            clubId={club.id}
            need={need}
            sortOrder={nextNeedSortOrder(market.needs, club.id)}
            onCancel={cancel}
            onDirtyChange={setFormDirty}
            onSavingChange={setFormSaving}
            onSaved={() => showSaved(view.back ?? { kind: 'club', id: club.id, back: null })}
          />
        );
      }
    }
  }
  const back = shown?.back ?? null;
  const titleOf = (view: PanelView): string | undefined => {
    if (view.kind === 'player') return market.players.find((p) => p.id === view.id)?.name;
    if (view.kind === 'phPlayer') return phListed.find((e) => e.player.id === view.id)?.player.name;
    if (view.kind !== 'club') return undefined;
    const club = market.clubs.find((c) => c.id === view.id);
    return club && marketClubLabel(club);
  };
  const backLabel = !back
    ? undefined
    : isForm(shown)
      ? 'Volver sin guardar'
      : `Volver a ${titleOf(back) ?? 'lo anterior'}`;

  // El alta va en la cabecera y cambia con la vista: un club en Clubes; en Jugadores,
  // poner a uno de PH en el mercado o dar de alta uno de fuera. En el móvil también: el
  // «+» de la barra de abajo no es del Mercado.
  //
  // En el móvil los dos de Jugadores van en dos columnas iguales, debajo de las pestañas,
  // y sin «jugador»: con la palabra, «Nuevo jugador de fuera» no cabe en media fila de
  // 375 px y saltaba de línea. Se quita del todo (`hidden`, no `sr-only`): el nombre
  // que se oye tiene que ser el que se ve, o el control por voz no encuentra el botón
  // («Toca Nuevo de fuera»).
  const newButton =
    canEdit &&
    (tab === 'clubes' ? (
      <Button onClick={() => openForm({ kind: 'clubForm', id: null, back: null })}>
        <Plus className="mr-1.5 h-4 w-4" />
        Nuevo club
      </Button>
    ) : (
      <div className="grid w-full grid-cols-2 gap-2 md:flex md:w-auto">
        <Button variant="outline" className="px-3 md:px-4" onClick={() => openForm({ kind: 'phForm', id: null, back: null })}>
          <Plus className="mr-1.5 h-4 w-4" />
          Añadir de PH
        </Button>
        <Button className="px-3 md:px-4" onClick={() => openForm({ kind: 'playerForm', id: null, back: null })}>
          <Plus className="mr-1.5 h-4 w-4" />
          {/* Un solo trozo de texto: suelto, el botón (flex) se comería los espacios. */}
          <span>
            Nuevo <span className="hidden md:inline">jugador </span>de fuera
          </span>
        </Button>
      </div>
    ));

  return (
    <DashboardPage
      title="Mercado"
      loading={status === 'INITIALIZING' || market.isLoading || portfolio.isLoading}
      skeleton={<MercadoSkeleton />}
      actions={
        (hasData || newButton) && (
          <>
            {hasData && (
              <Tabs value={tab} onValueChange={(v) => changeTab(v as Tab)} className="w-full md:w-auto">
                <TabsList className="w-full md:w-auto">
                  <TabsTriggerSliding
                    value="clubes"
                    active={tab === 'clubes'}
                    indicatorId="mercado-vista"
                    className="flex-1 md:flex-none"
                  >
                    Clubes
                  </TabsTriggerSliding>
                  <TabsTriggerSliding
                    value="jugadores"
                    active={tab === 'jugadores'}
                    indicatorId="mercado-vista"
                    className="flex-1 md:flex-none"
                  >
                    Jugadores
                  </TabsTriggerSliding>
                </TabsList>
              </Tabs>
            )}
            {newButton}
          </>
        )
      }
    >
      {/* Solo sin datos: SWR conserva lo cargado y marca el error si falla al
          revalidar, y con mala cobertura taparía un mercado que se está viendo bien. */}
      {market.error && !hasData ? (
        <ErrorState title="No se pudo cargar el mercado" onRetry={market.retry} />
      ) : !hasData ? (
        <EmptyState title="El mercado está vacío" />
      ) : tab === 'clubes' ? (
        <>
          <MarketToolbar
            searchLabel="Buscar club"
            query={query}
            onQueryChange={setQuery}
            position={position}
            onPositionChange={setPosition}
          />
          {country !== null && <CountryTabs tabs={tabs} value={country} onChange={pickCountry} />}
          {searching && <p className="text-sm text-muted-foreground">Buscando en todos los países</p>}
          <ClubsView
            groups={groups}
            query={query}
            showCountry={searching}
            needs={market.needs}
            offers={market.offers}
            emptyText={
              filtering ? 'Ningún club encaja con la búsqueda.' : 'Todavía no hay clubes en el mercado.'
            }
            onOpenClub={(id) => openFresh({ kind: 'club', id, back: null })}
          />
        </>
      ) : (
        <>
          <MarketToolbar
            searchLabel="Buscar jugador"
            query={query}
            onQueryChange={setQuery}
            position={position}
            onPositionChange={setPosition}
          />
          <PlayersView
            phPlayers={shownPh}
            phUnavailable={phUnavailable}
            players={shownPlayers}
            query={query}
            filtering={filtering}
            emptyText="Ningún jugador encaja con la búsqueda."
            onOpenPhPlayer={(id) => openFresh({ kind: 'phPlayer', id, back: null })}
            onOpenPlayer={(id) => openFresh({ kind: 'player', id, back: null })}
          />
        </>
      )}
      <MarketSheet open={panel !== null} form={isForm(shown)} onClose={requestClose}>
        <motion.div
          key={JSON.stringify(shown)}
          initial={{ opacity: 0, x: direction.current * 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2 }}
          className="px-5 pb-5 pt-1 md:pt-5"
        >
          <PanelHeader
            eyebrow={header.eyebrow}
            title={header.title}
            onBack={back ? () => !(isForm(shown) && formSaving) && goBack(back) : undefined}
            backLabel={backLabel}
          />
          {body}
        </motion.div>
      </MarketSheet>
      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() => {
          setConfirmDiscard(false);
          close();
        }}
        title="¿Descartar lo escrito?"
        description="Lo que has escrito no se ha guardado."
        confirmLabel="Descartar"
        cancelLabel="Seguir editando"
        variant="warning"
      />
    </DashboardPage>
  );
}
