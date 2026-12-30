'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { Button, SegmentedControl } from 'mochi-ui';
import { ClubFormView } from '@/components/features/mercado/club-form';
import { ClubPanel, positionsText } from '@/components/features/mercado/club-panel';
import { ClubsView } from '@/components/features/mercado/clubs-view';
import { useMarketWrite, useRefreshMarket } from '@/components/features/mercado/editing';
import { MarketPlayerFormView } from '@/components/features/mercado/market-player-form';
import { MarketToolbar } from '@/components/features/mercado/market-toolbar';
import { NeedFormView } from '@/components/features/mercado/need-form';
import { OfferPicker } from '@/components/features/mercado/offer-picker';
import { PhPlayerPanel } from '@/components/features/mercado/ph-player-panel';
import { PlayerPanel } from '@/components/features/mercado/player-panel';
import { PlayersView } from '@/components/features/mercado/players-view';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SidePanel } from '@/components/ui/side-panel';
import { MarketSkeleton } from '@/components/skeletons/market-skeleton';
import { useAuth } from '@/lib/auth/auth-context';
import { useMarket } from '@/lib/hooks/use-market';
import { usePortfolio } from '@/lib/hooks/use-portfolio';
import { addOffers } from '@/lib/services/market';
import { NEW_PARAM } from '@/lib/utils/navigation';
import type { Position } from '@/lib/utils/campograma';
import {
  categoryOptions,
  clubCategories,
  countryTabOf,
  countryTabs,
  defaultCountryTab,
  filterClubs,
  filterPeople,
  groupByCountry,
  groupPeople,
  marketClubLabel,
  marketCountries,
  namedFirst,
  nextNeedSortOrder,
  OUTSIDE,
  peopleOf,
  playerGroups,
  stillOfferable,
  type OfferTarget,
} from '@/lib/utils/mercado';

type Tab = 'clubes' | 'jugadores';

const counted = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const VIEWS: { value: Tab; label: string }[] = [
  { value: 'clubes', label: 'Clubes' },
  { value: 'jugadores', label: 'Jugadores' },
];

/**
 * Lo que enseña el panel. `back` es de dónde se llegó: club y jugador se enlazan entre
 * sí, y un formulario vuelve a lo que se estaba mirando. `id` nulo en un formulario es
 * un alta. Un jugador de PH (`phPlayer`) va por su id de la cartera. `offer` es elegir a
 * quién se ofrece para una necesidad; al volver, el club la deja a la vista (`needId`).
 */
type PanelView =
  | { kind: 'club'; id: string; needId?: string; back: PanelView | null }
  | { kind: 'player' | 'phPlayer'; id: string; back: PanelView | null }
  | { kind: 'clubForm' | 'playerForm'; id: string | null; back: PanelView | null }
  | { kind: 'needForm'; clubId: string; id: string | null; back: PanelView | null }
  | { kind: 'offer'; clubId: string; needId: string; back: PanelView };

const isForm = (view: PanelView | null) =>
  view?.kind === 'clubForm' || view?.kind === 'playerForm' || view?.kind === 'needForm';

const withSearch = (pathname: string, params: URLSearchParams) => {
  const rest = params.toString();
  return rest ? `${pathname}?${rest}` : pathname;
};

// useSearchParams pide un Suspense por encima (Next), como en /revision.
export default function MercadoPage() {
  return (
    <Suspense fallback={<MarketSkeleton />}>
      <MercadoContent />
    </Suspense>
  );
}

/**
 * El Mercado: clubes con lo que buscan, y los jugadores que se les pueden ofrecer (la
 * cartera entera de PH y los de fuera), cruzados por posición. La vista va en la
 * dirección (`?vista=jugadores`), y `?club=`, `?jugador=` (de fuera) y `?ph=` (de PH, por
 * su id de la cartera) abren un panel al llegar: son la puerta de los enlaces de fuera.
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
  const [positions, setPositions] = useState<Position[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [pickedCountry, setPickedCountry] = useState<string | null>(null);
  /** Cada país tiene sus categorías: las marcadas en uno no valen en otro. Las posiciones, sí. */
  const goToCountry = useCallback((next: string) => {
    setPickedCountry(next);
    setCategories([]);
  }, []);
  const [pickedGroup, setPickedGroup] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelView | null>(null);

  // Solo si no hay nada cargado: SWR conserva los datos y marca el error si falla al
  // revalidar, y con mala cobertura taparía un mercado que se está viendo bien. La cartera
  // no cuenta: con ella sola no se sabe qué busca nadie.
  const failed = Boolean(market.error) && !market.loaded;
  const hasData = !failed && (market.clubs.length > 0 || market.players.length > 0 || portfolio.players.length > 0);
  // Sin la cartera no hay a quién de PH ofrecer; el mercado se enseña igual.
  const phUnavailable = Boolean(portfolio.error) && portfolio.players.length === 0;

  // Al entrar en otro panel el contenido llega por la derecha y al volver por la
  // izquierda, como en el campograma.
  const direction = useRef<1 | -1 | 0>(0);
  const openFresh = useCallback((view: PanelView) => {
    direction.current = 0;
    setPanel(view);
  }, []);
  const viewOf = (target: OfferTarget, back: PanelView | null): PanelView => ({
    kind: target.kind === 'ph' ? 'phPlayer' : 'player',
    id: target.playerId,
    back,
  });
  /** Entra por la derecha desde lo que se miraba, y vuelve a ello. */
  const openNext = (view: PanelView) => {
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
  /** Qué se quería hacer cuando saltó la pregunta: cerrar el panel o volver atrás. */
  const [confirmDiscard, setConfirmDiscard] = useState<'close' | 'back' | null>(null);

  const people = useMemo(() => peopleOf(portfolio.players, market.players), [portfolio.players, market.players]);

  // A quién se ha marcado para ofrecer. Vive aquí y no en la lista porque el botón va en el
  // pie de la hoja.
  const [pickedTargets, setPickedTargets] = useState<OfferTarget[]>([]);
  const offerWrite = useMarketWrite();
  const offering = offerWrite.busy !== null;
  const offeringTo = panel?.kind === 'offer' ? panel.needId : null;
  const picked = useMemo(
    () =>
      stillOfferable(
        pickedTargets,
        market.needs.find((n) => n.id === offeringTo),
        people,
        market.offers
      ),
    [pickedTargets, market.needs, offeringTo, people, market.offers]
  );
  const isOffer = panel?.kind === 'offer';
  // Marcar no es ofrecer: salir con alguien marcado también pregunta, o quien crea que ya
  // está se iría sin haberlo hecho.
  const pending = isOffer ? picked.length > 0 : isForm(panel) && formDirty;
  const saving = isOffer ? offering : isForm(panel) && formSaving;
  const requestClose = () => {
    if (saving) return;
    if (pending) setConfirmDiscard('close');
    else close();
  };
  const requestBack = (to: PanelView) => {
    if (saving) return;
    // En un formulario, «Volver sin guardar» ya dice lo que hace.
    if (isOffer && pending) setConfirmDiscard('back');
    else goBack(to);
  };

  // El enlace se atiende una vez y se quita de la dirección: así cerrar el panel no
  // deja en la barra el enlace de algo que ya no se mira, ni recargar lo reabre.
  // `?ph=` es el id de la cartera, como el panel de PH (ver `PanelView`): es el que
  // tiene la ficha del campograma, que es de donde llega.
  const clubLink = searchParams.get('club');
  const playerLink = searchParams.get('jugador');
  const phLink = searchParams.get('ph');
  const marketReady = !market.isLoading && !failed;
  // Antes de decir que un jugador de PH no está, hay que esperar también a la cartera.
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
        goToCountry(countryTabOf(linked));
        openFresh({ kind: 'club', id: clubLink, back: null });
      }
      // Sin decir de qué club era: puede que lo hayan borrado.
      else toast.error('Ese enlace no lleva a ningún club del mercado.');
    } else if (playerLink) {
      if (market.players.some((p) => p.id === playerLink)) openFresh({ kind: 'player', id: playerLink, back: null });
      else toast.error('Ese enlace no lleva a ningún jugador del mercado.');
    } else if (phLink) {
      if (portfolio.players.some((p) => p.id === phLink)) openFresh({ kind: 'phPlayer', id: phLink, back: null });
      // Sin la cartera no se sabe si está: decir que no lo está sería falso.
      else if (phUnavailable) toast.error('No se ha podido cargar la cartera.');
      // Puede que lo hayan dado de baja desde que se abrió su ficha.
      else toast.error('Ese enlace no lleva a ningún jugador de PH.');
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
    portfolio.players,
    phUnavailable,
    goToCountry,
    openFresh,
    pathname,
    router,
    searchParams,
  ]);

  // El «+» del móvil abre el alta con `?nuevo=club` o `?nuevo=jugador`, desde aquí o desde el
  // campograma. Como los enlaces de arriba: se atiende y se quita de la dirección.
  const createLink = searchParams.get(NEW_PARAM);
  useEffect(() => {
    if (!createLink || !canEdit || !marketReady) return;
    openFresh({ kind: createLink === 'jugador' ? 'playerForm' : 'clubForm', id: null, back: null });
    const params = new URLSearchParams(searchParams.toString());
    params.delete(NEW_PARAM);
    router.replace(withSearch(pathname, params), { scroll: false });
  }, [createLink, canEdit, marketReady, openFresh, pathname, router, searchParams]);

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
    if (next !== country) goToCountry(next);
    // Con una búsqueda escrita se ven todos los países: elegir uno es querer verlo.
    setQuery('');
  };
  const categoryChoices = useMemo(
    () => (country === null ? [] : categoryOptions(market.clubs, country)),
    [market.clubs, country]
  );
  // Solo las que siguen existiendo: si se borra el último club de una, no se queda filtrando
  // por algo que ya no se puede desmarcar.
  const activeCategories = useMemo(
    () => categories.filter((c) => categoryChoices.includes(c)),
    [categories, categoryChoices]
  );
  // Buscar no mira el país: así nadie necesita saber de dónde es un club para encontrarlo.
  // Con una categoría marcada, sí: es de ese país, y en otro puede haber una que se llame igual.
  const searching = query.trim() !== '';
  const everywhere = searching && activeCategories.length === 0;
  const groups = useMemo(
    () =>
      groupByCountry(
        filterClubs(market.clubs, market.needs, {
          query,
          positions,
          categories: activeCategories,
          country: everywhere ? null : country,
        })
      ).map((g) => ({ ...g, clubs: namedFirst(g.clubs, market.needs, positions) })),
    [market.clubs, market.needs, query, positions, activeCategories, country, everywhere]
  );
  const shownClubs = groups.reduce((n, g) => n + g.clubs.length, 0);
  // Un nivel a la vista, como un país en Clubes: la cartera entera son más de 160. Al
  // buscar se miran todos, y cada uno sale en el suyo.
  const groupTabs = useMemo(() => playerGroups(people, portfolio.categories), [people, portfolio.categories]);
  const group = groupTabs.find((g) => g.id === pickedGroup) ?? groupTabs[0];
  const pickGroup = (next: string) => {
    setPickedGroup(next);
    setQuery('');
  };
  const shownGroups = useMemo(
    () =>
      groupPeople(filterPeople(people, { query, positions }), portfolio.categories).filter(
        (g) => searching || g.id === group.id
      ),
    [people, portfolio.categories, query, positions, searching, group.id]
  );
  const shownPeople = shownGroups.reduce((n, g) => n + g.people.length, 0);
  const filteringPlayers = searching || positions.length > 0;
  const filteringClubs = filteringPlayers || activeCategories.length > 0;

  // Mientras se cierra sigue enseñando lo último: sin esto la hoja bajaría vacía.
  const lastPanel = useRef<PanelView | null>(null);
  if (panel) lastPanel.current = panel;
  const shown = panel ?? lastPanel.current;

  let header: { eyebrow: string; title: string } = { eyebrow: 'Mercado', title: 'Ya no está en el mercado' };
  let body: React.ReactNode = null;
  let actions: React.ReactNode = null;
  if (shown?.kind === 'club') {
    const club = market.clubs.find((c) => c.id === shown.id);
    if (club) {
      header = { eyebrow: [club.country, club.category].filter(Boolean).join(' · ') || 'Club', title: marketClubLabel(club) };
      // Sin la necesidad a la que se volvió: es de esa vuelta, no de las siguientes.
      const here: PanelView = { kind: 'club', id: club.id, back: shown.back };
      body = (
        <ClubPanel
          club={club}
          needs={market.needs}
          offers={market.offers}
          ph={portfolio.players}
          market={market.players}
          phUnavailable={phUnavailable}
          onOpenPerson={(target) => openNext(viewOf(target, here))}
          canEdit={canEdit}
          onEdit={() => openNext({ kind: 'clubForm', id: club.id, back: here })}
          onNewNeed={() => openNext({ kind: 'needForm', clubId: club.id, id: null, back: here })}
          onEditNeed={(needId) => openNext({ kind: 'needForm', clubId: club.id, id: needId, back: here })}
          onOffer={(needId) => {
            setPickedTargets([]);
            openNext({ kind: 'offer', clubId: club.id, needId, back: { kind: 'club', id: club.id, needId, back: shown.back } });
          }}
          returningTo={shown.needId}
          onDeleted={() => leaveDeleted(shown.back)}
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
          onOpenClub={(id) => openNext({ kind: 'club', id, back: here })}
          canEdit={canEdit}
          onEdit={() => openNext({ kind: 'playerForm', id: player.id, back: here })}
          onDeleted={() => leaveDeleted(here.back)}
        />
      );
    }
  } else if (shown?.kind === 'phPlayer') {
    const player = portfolio.players.find((p) => p.id === shown.id);
    if (player) {
      const here = shown;
      header = { eyebrow: 'De PH', title: player.name };
      body = (
        <PhPlayerPanel
          player={player}
          clubs={market.clubs}
          needs={market.needs}
          offers={market.offers}
          onOpenClub={(id) => openNext({ kind: 'club', id, back: here })}
          canEdit={canEdit}
        />
      );
    }
  } else if (shown?.kind === 'offer') {
    const club = market.clubs.find((c) => c.id === shown.clubId);
    const need = market.needs.find((n) => n.id === shown.needId);
    if (club && need) {
      const here = shown;
      const send = async () => {
        const ok = await offerWrite.run('offer', () => addOffers(need.id, picked), {
          success: picked.length === 1 ? 'Jugador ofrecido' : `${picked.length} jugadores ofrecidos`,
        });
        if (!ok) return;
        setPickedTargets([]);
        goBack(here.back);
      };
      header = { eyebrow: `Para ${marketClubLabel(club)}`, title: positionsText(need.positions) };
      // Otra persona puede cubrirla mientras se elige: a una cubierta no se ofrece a nadie.
      body = need.status === 'covered' ? (
        <p className="text-sm text-muted-foreground">Esta necesidad ya está cubierta.</p>
      ) : (
        <OfferPicker
          club={club}
          need={need}
          people={people}
          offers={market.offers}
          categories={portfolio.categories}
          picked={picked}
          onPickedChange={setPickedTargets}
          disabled={offering}
          phUnavailable={phUnavailable}
        />
      );
      actions = picked.length > 0 && (
        <Button
          variant="accent"
          fullWidth
          status={offering ? 'loading' : 'idle'}
          loadingLabel="Guardando"
          onClick={() => void send()}
        >
          {`Ofrecer a ${counted(picked.length, 'jugador', 'jugadores')}`}
        </Button>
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
            categoriesOf={(of) => clubCategories(market.clubs, of)}
            onCancel={cancel}
            onDirtyChange={setFormDirty}
            onSavingChange={setFormSaving}
            onSaved={(id, saved) => {
              // Un club nuevo se ve detrás de la hoja: si no, al cerrarla parecería que
              // no se guardó, porque la lista seguiría en otro país o filtrada (un club nuevo
              // aún no busca a nadie: con una posición marcada no saldría).
              if (!club) {
                goToCountry(countryTabOf(saved));
                setPositions([]);
              }
              return showSaved(club && view.back ? view.back : { kind: 'club', id, back: null });
            }}
          />
        );
      }
    } else if (view.kind === 'playerForm') {
      const player = view.id ? market.players.find((p) => p.id === view.id) : null;
      if (player !== undefined) {
        // Solo para los que no son de PH (Mario, 2026-12-16): los de PH ya están todos.
        header = player ? { eyebrow: 'Editar', title: player.name } : { eyebrow: 'De fuera de PH', title: 'Añadir jugador' };
        body = (
          <MarketPlayerFormView
            player={player}
            onCancel={cancel}
            onDirtyChange={setFormDirty}
            onSavingChange={setFormSaving}
            onSaved={(id) => {
              // Como con un club nuevo: al cerrar la hoja se le ve en la lista.
              if (!player) {
                pickGroup(OUTSIDE);
                setPositions([]);
              }
              return showSaved(player && view.back ? view.back : { kind: 'player', id, back: null });
            }}
          />
        );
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
    if (view.kind === 'phPlayer') return portfolio.players.find((p) => p.id === view.id)?.name;
    if (view.kind !== 'club') return undefined;
    const club = market.clubs.find((c) => c.id === view.id);
    return club && marketClubLabel(club);
  };
  const backLabel = !back
    ? undefined
    : isForm(shown)
      ? 'Volver sin guardar'
      : `Volver a ${titleOf(back) ?? 'lo anterior'}`;

  const addLabel = tab === 'clubes' ? 'Nuevo club' : 'Añadir jugador';
  const addNew = () => openNext({ kind: tab === 'clubes' ? 'clubForm' : 'playerForm', id: null, back: null });

  const views = (
    <SegmentedControl
      aria-label="Qué se ve"
      options={VIEWS}
      value={tab}
      // También avisa al tocar la ya elegida, y cambiar de vista borra la búsqueda.
      onValueChange={(v) => {
        if (v !== tab) changeTab(v as Tab);
      }}
    />
  );

  return (
    <DashboardPage
      title="Mercado"
      // Si la cartera falla se reintenta sola. Con el esqueleto en cada intento, la hoja
      // abierta se iba con lo que se estuviera escribiendo.
      loading={status === 'INITIALIZING' || market.isLoading || (portfolio.isLoading && !portfolio.error)}
      skeleton={<MarketSkeleton />}
      // En el móvil, Clubes o Jugadores va con la lupa, y añadir es el «+» de la barra de abajo.
      desktopActions
      actions={
        (hasData || canEdit) && (
          <>
            {hasData && views}
            {/* Cambia con la vista: un club en Clubes y un jugador de fuera en Jugadores.
                En un iPad en vertical no caben el título, el selector y el texto («Mer…»):
                ahí va solo el «+». A partir de 830 px cabe todo, con cualquiera de los dos. */}
            {canEdit && (
              <>
                <div className="min-[830px]:hidden">
                  <Button variant="accent" iconOnly aria-label={addLabel} onClick={addNew}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {/* Al crecer, el botón de Mochi reserva de golpe su ancho final con márgenes, y
                    el selector saltaba 24 px antes de que el botón creciera. Ese hueco es para los
                    que se encogen mientras cargan; este no lo hace: sin él se mueven a la vez. */}
                <div className="hidden min-[830px]:block">
                  <Button variant="accent" className="!mx-0" icon={<Plus className="h-4 w-4" />} onClick={addNew}>
                    {addLabel}
                  </Button>
                </div>
              </>
            )}
          </>
        )
      }
    >
      {failed ? (
        <ErrorState title="No se ha podido cargar el mercado" onRetry={market.retry} />
      ) : !hasData ? (
        <EmptyState title="El mercado está vacío" />
      ) : tab === 'clubes' ? (
        <>
          <MarketToolbar
            searchLabel="Buscar club"
            query={query}
            onQueryChange={setQuery}
            filters={{
              positions,
              onPositionsChange: setPositions,
              category:
                country !== null && categoryChoices.length > 0
                  ? { country, options: categoryChoices, value: activeCategories, onChange: setCategories }
                  : undefined,
              result: counted(shownClubs, 'club', 'clubes'),
            }}
            views={views}
            tabs={
              country !== null
                ? {
                    label: 'País',
                    tabs: tabs.map((t) => ({ value: t.country, label: t.country, count: t.count })),
                    value: country,
                    onChange: pickCountry,
                  }
                : undefined
            }
            searchScope={
              searching ? (everywhere ? 'Buscando en todos los países' : `Buscando en ${country}`) : null
            }
          />
          <ClubsView
            groups={groups}
            query={query}
            showCountry={everywhere}
            positions={positions}
            needs={market.needs}
            offers={market.offers}
            emptyText={
              filteringClubs ? 'Ningún club encaja con la búsqueda.' : 'Todavía no hay clubes en el mercado.'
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
            filters={{
              positions,
              onPositionsChange: setPositions,
              result: counted(shownPeople, 'jugador', 'jugadores'),
            }}
            views={views}
            tabs={{
              label: 'Nivel',
              tabs: groupTabs.map((g) => ({ value: g.id, label: g.label, count: g.count })),
              value: group.id,
              onChange: pickGroup,
            }}
            searchScope={searching ? 'Buscando en todos los jugadores' : null}
          />
          {phUnavailable && <p className="text-sm text-muted-foreground">No se ha podido cargar la cartera.</p>}
          <PlayersView
            groups={shownGroups}
            showGroup={searching}
            query={query}
            emptyText={
              filteringPlayers ? 'Ningún jugador encaja con la búsqueda.' : 'Todavía no hay jugadores de fuera.'
            }
            onOpen={(target) => openFresh(viewOf(target, null))}
          />
        </>
      )}
      <SidePanel
        open={panel !== null}
        onClose={requestClose}
        header={{
          ...header,
          onBack: back ? () => requestBack(back) : undefined,
          backLabel,
        }}
        form={isForm(shown) || shown?.kind === 'offer'}
        viewKey={JSON.stringify(shown)}
        direction={direction.current}
        actions={actions}
      >
        {body}
      </SidePanel>
      <ConfirmDialog
        open={confirmDiscard !== null}
        onOpenChange={(open) => !open && setConfirmDiscard(null)}
        onConfirm={() => {
          const back = confirmDiscard === 'back' ? panel?.back : null;
          setConfirmDiscard(null);
          setPickedTargets([]);
          if (back) goBack(back);
          else close();
        }}
        title={isOffer ? '¿Salir sin ofrecer a los marcados?' : '¿Descartar lo escrito?'}
        confirmLabel={isOffer ? 'Salir' : 'Descartar'}
        cancelLabel={isOffer ? 'Seguir' : 'Seguir editando'}
        variant="warning"
      />
    </DashboardPage>
  );
}
