'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { CampogramaProvider, NEW_PLAYER_EVENT } from '@/components/features/campograma/campograma-context';
import { Button } from 'mochi-ui';
import { Coaches } from '@/components/features/campograma/coaches';
import { DetailPanel, type DetailView } from '@/components/features/campograma/detail-panel';
import type { PlayerSort } from '@/components/features/campograma/player-list';
import { SearchElsewhere, Toolbar } from '@/components/features/campograma/toolbar';
import { CampogramaSkeleton } from '@/components/skeletons/campograma-skeleton';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { useAuth } from '@/lib/auth/auth-context';
import { NEW_PARAM } from '@/lib/utils/navigation';
import { useInactivePlayers, usePortfolio } from '@/lib/hooks/use-portfolio';
import {
  availableFilters,
  countByCategory,
  countByFilter,
  filterPlayers,
  matchesSearch,
  otherCategoriesWithHits,
  type PlayerFilter,
} from '@/lib/utils/campograma';

/**
 * La cartera de Agentes. El layout lleva lo común a Campo y Lista (categorías,
 * búsqueda, entrenadores y el panel), y cada ruta, su vista.
 */
export default function CampogramaLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, access } = useAuth();
  // Dar de alta y editar es de Responsable; un agente solo consulta (064).
  const canEdit = access.can('editar_campograma');
  // Dar de baja y recuperar es de Responsable (y de la cuenta de desarrollador): 051.
  const canDeactivate = access.can('dar_de_baja_jugadores');
  const {
    inactive,
    isLoading: inactiveLoading,
    failed: inactiveFailed,
    settled: inactiveSettled,
    retry: retryInactive,
  } = useInactivePlayers(canDeactivate);
  const { players, categories, isLoading, settled, error, retry } = usePortfolio();
  // Con todos de baja, la cartera no está vacía para quien puede recuperarlos: se sigue
  // enseñando, y a ellos se llega como siempre, por Lista (V15). Si no han cargado, tampoco
  // se sabe que lo esté.
  const nobody = players.length === 0 && inactive.length === 0 && !inactiveFailed;
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PlayerFilter | null>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const [sort, setSort] = useState<PlayerSort>({ key: 'name', dir: 1 });
  const [detail, setDetail] = useState<DetailView | null>(null);
  // El jugador de un enlace (P4.7), hasta que se sepa si está: uno de baja llega
  // aparte y algo después que la cartera.
  const [linkedId, setLinkedId] = useState<string | null>(null);

  // El «+» del móvil desde el Mercado llega aquí con `?nuevo=jugador`. Se lee de la dirección a
  // mano: con `useSearchParams` haría falta un Suspense por encima de todo el layout.
  useEffect(() => {
    if (!canEdit || new URLSearchParams(window.location.search).get(NEW_PARAM) !== 'jugador') return;
    setDetail({ kind: 'form', playerId: null, back: null });
    router.replace(window.location.pathname, { scroll: false });
  }, [canEdit, router]);

  useEffect(() => {
    const openNewPlayer = () => setDetail({ kind: 'form', playerId: null, back: null });
    window.addEventListener(NEW_PLAYER_EVENT, openNewPlayer);
    return () => window.removeEventListener(NEW_PLAYER_EVENT, openNewPlayer);
  }, []);

  useEffect(() => {
    if (!linkedId || nobody) return;
    const player = players.find((p) => p.id === linkedId) ?? inactive.find((p) => p.id === linkedId);
    if (!player && inactiveLoading) return;
    setLinkedId(null);
    if (!player) {
      toast.error(
        inactiveFailed
          ? // Puede ser uno de ellos: decir que no está sería falso.
            'No se han podido cargar los jugadores de baja. Revisa la conexión.'
          : // Sin decir de quién era: puede que lo hayan sacado de la cartera.
            'Ese enlace no lleva a ningún jugador de la cartera.'
      );
      return;
    }
    setCategoryId(player.categoryId);
    setDetail({ kind: 'player', playerId: player.id, back: null });
  }, [linkedId, players, inactive, inactiveLoading, inactiveFailed, nobody]);

  const category = categories.find((c) => c.id === categoryId) ?? categories[0];
  const inCategory = useMemo(
    () => players.filter((p) => p.categoryId === category?.id),
    [players, category?.id]
  );
  // El filtro es de Lista: en Campo no actúa, pero se guarda para cuando se vuelva.
  const inList = pathname === '/campograma/lista';
  const filterOptions = availableFilters(canDeactivate);
  const activeFilter = inList && filter && filterOptions.includes(filter) ? filter : null;
  const filtered = useMemo(
    () => filterPlayers(players, inactive, activeFilter),
    [players, inactive, activeFilter]
  );
  const matching = useMemo(
    () => filtered.filter((p) => p.categoryId === category?.id && matchesSearch(p, query)),
    [filtered, category?.id, query]
  );
  const counts = useMemo(() => countByCategory(filtered, query), [filtered, query]);
  const filterCounts = useMemo(
    () => countByFilter(players, inactiveFailed ? null : inactive, category?.id, query),
    [players, inactive, inactiveFailed, category?.id, query]
  );
  const inactiveMissing = activeFilter === 'inactive' && inactiveFailed;
  const clearFilter = () => {
    setFilter(null);
    filterButtonRef.current?.focus({ preventScroll: true });
  };

  const changeCategory = (id: string) => {
    setCategoryId(id);
    setDetail(null);
  };

  return (
    <DashboardPage
      title="Campograma"
      // Sin nadie activo se espera a los de baja: son los que dicen si está vacía.
      loading={status === 'INITIALIZING' || isLoading || (players.length === 0 && inactiveLoading)}
      skeleton={<CampogramaSkeleton />}
      // En móvil el alta es el «+» de la barra de abajo, como crear diseños en creativo.
      desktopActions
      actions={
        canEdit && (
          <Button
            variant="accent"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => setDetail({ kind: 'form', playerId: null, back: null })}
          >
            Nuevo jugador
          </Button>
        )
      }
    >
      {/* Solo sin datos: SWR conserva lo cargado y marca el error si falla al
          revalidar, y con mala cobertura taparía una cartera que se está viendo bien. */}
      {error && players.length === 0 ? (
        <ErrorState title="No se ha podido cargar la cartera" onRetry={retry} />
      ) : nobody ? (
        <EmptyState title="La cartera está vacía" />
      ) : (
        <>
          <Toolbar
            categories={categories}
            categoryId={category?.id}
            onCategoryChange={changeCategory}
            counts={counts}
            query={query}
            onQueryChange={setQuery}
            filters={
              inList
                ? {
                    options: filterOptions,
                    counts: filterCounts,
                    active: activeFilter,
                    onSelect: setFilter,
                    onClear: clearFilter,
                    buttonRef: filterButtonRef,
                  }
                : undefined
            }
          />
          {query.trim() !== '' && !inactiveMissing && (
            <SearchElsewhere
              category={category}
              activeHits={matching.length}
              others={otherCategoriesWithHits(categories, counts, category?.id)}
              counts={counts}
              filtered={activeFilter !== null}
              onJump={changeCategory}
            />
          )}
          {/* El fundido solo al cambiar de categoría o de vista: la búsqueda repinta
              con cada tecla y sería un parpadeo. */}
          <motion.div
            key={`${category?.id}|${pathname}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            <CampogramaProvider
              value={{
                inCategory,
                matching,
                query,
                filter: activeFilter,
                clearFilter,
                retryInactive: inactiveMissing ? retryInactive : null,
                sort,
                setSort,
                openDetail: setDetail,
                openPlayerLink: setLinkedId,
              }}
            >
              {children}
            </CampogramaProvider>
          </motion.div>
          <Coaches
            categories={categories}
            onOpenCoach={(id) => setDetail({ kind: 'coach', categoryId: id })}
          />
        </>
      )}
      <DetailPanel
        view={detail}
        onChange={setDetail}
        players={players}
        categories={categories}
        category={category}
        query={query}
        canEdit={canEdit}
        canDeactivate={canDeactivate}
        allInactive={inactive}
        settled={settled && inactiveSettled}
      />
    </DashboardPage>
  );
}
