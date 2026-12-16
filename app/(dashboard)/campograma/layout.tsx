'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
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
import { useInactivePlayers, usePortfolio } from '@/lib/hooks/use-portfolio';
import {
  countByCategory,
  matchesSearch,
  otherCategoriesWithHits,
  signalPlayers,
} from '@/lib/utils/campograma';

/**
 * La cartera de Agentes. El layout lleva lo común a Campo y Lista (contadores,
 * categorías, búsqueda, entrenadores y el panel), y cada ruta, su vista.
 */
export default function CampogramaLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { status, access } = useAuth();
  // La base deja dar de alta y editar a todo Agentes (051).
  const canEdit = access.inDepartment('agentes');
  // Dar de baja y recuperar es de Responsable (y de la cuenta de desarrollador): 051.
  const canDeactivate = access.can('dar_de_baja_jugadores');
  const { inactive, isLoading: inactiveLoading, settled: inactiveSettled } = useInactivePlayers(canDeactivate);
  const { players, categories, isLoading, settled, error, retry } = usePortfolio();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<PlayerSort>({ key: 'name', dir: 1 });
  const [detail, setDetail] = useState<DetailView | null>(null);
  // El jugador de un enlace (P4.7), hasta que se sepa si está: uno de baja llega
  // aparte y algo después que la cartera.
  const [linkedId, setLinkedId] = useState<string | null>(null);

  useEffect(() => {
    const openNewPlayer = () => setDetail({ kind: 'form', playerId: null, back: null });
    window.addEventListener(NEW_PLAYER_EVENT, openNewPlayer);
    return () => window.removeEventListener(NEW_PLAYER_EVENT, openNewPlayer);
  }, []);

  useEffect(() => {
    if (!linkedId || players.length === 0) return;
    const player = players.find((p) => p.id === linkedId) ?? inactive.find((p) => p.id === linkedId);
    if (!player && inactiveLoading) return;
    setLinkedId(null);
    if (!player) {
      // Sin decir de quién era: puede que lo hayan sacado de la cartera.
      toast.error('Ese enlace no lleva a ningún jugador de la cartera.');
      return;
    }
    setCategoryId(player.categoryId);
    setDetail({ kind: 'player', playerId: player.id, back: null });
  }, [linkedId, players, inactive, inactiveLoading]);

  const category = categories.find((c) => c.id === categoryId) ?? categories[0];
  const inCategory = useMemo(
    () => players.filter((p) => p.categoryId === category?.id),
    [players, category?.id]
  );
  const matching = useMemo(() => inCategory.filter((p) => matchesSearch(p, query)), [inCategory, query]);
  const counts = useMemo(() => countByCategory(players, query), [players, query]);
  const inactiveMatching = useMemo(
    () => inactive.filter((p) => p.categoryId === category?.id && matchesSearch(p, query)),
    [inactive, category?.id, query]
  );

  const changeCategory = (id: string) => {
    setCategoryId(id);
    setDetail(null);
  };

  return (
    <DashboardPage
      title="Campograma"
      loading={status === 'INITIALIZING' || isLoading}
      skeleton={<CampogramaSkeleton />}
      actions={
        // En móvil el alta es el «+» de la barra de abajo, como crear diseños en creativo.
        canEdit && (
          <div className="hidden md:block">
            <Button
              variant="accent"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setDetail({ kind: 'form', playerId: null, back: null })}
            >
              Nuevo jugador
            </Button>
          </div>
        )
      }
    >
      {/* Solo sin datos: SWR conserva lo cargado y marca el error si falla al
          revalidar, y con mala cobertura taparía una cartera que se está viendo bien. */}
      {error && players.length === 0 ? (
        <ErrorState title="No se ha podido cargar la cartera" onRetry={retry} />
      ) : players.length === 0 ? (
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
            bySignal={{
              loaned: signalPlayers(matching, 'loaned').length,
              pending: signalPlayers(matching, 'pending').length,
              noClub: signalPlayers(matching, 'noClub').length,
            }}
            onOpenSignal={(signal) => setDetail({ kind: 'signal', signal })}
            inactive={
              canDeactivate
                ? { count: inactiveMatching.length, onOpen: () => setDetail({ kind: 'inactive' }) }
                : undefined
            }
          />
          {query.trim() !== '' && (
            <SearchElsewhere
              category={category}
              activeHits={matching.length}
              others={otherCategoriesWithHits(categories, counts, category?.id)}
              counts={counts}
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
        inactive={inactiveMatching}
        allInactive={inactive}
        settled={settled && inactiveSettled}
      />
    </DashboardPage>
  );
}
