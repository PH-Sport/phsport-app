'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { CampogramaProvider, NEW_PLAYER_EVENT } from '@/components/features/campograma/campograma-context';
import { Button } from '@/components/ui/button';
import { Coaches } from '@/components/features/campograma/coaches';
import { DetailPanel, type DetailView } from '@/components/features/campograma/detail-panel';
import { Legend } from '@/components/features/campograma/legend';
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
  // Dar de baja y recuperar es de Director (y de la cuenta de desarrollador): 051.
  const canDeactivate = access.can('dar_de_baja_jugadores');
  const { inactive } = useInactivePlayers(canDeactivate);
  const { players, categories, isLoading, error, retry } = usePortfolio();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<PlayerSort>({ key: 'name', dir: 1 });
  const [detail, setDetail] = useState<DetailView | null>(null);

  useEffect(() => {
    const openNewPlayer = () => setDetail({ kind: 'form', playerId: null, back: null });
    window.addEventListener(NEW_PLAYER_EVENT, openNewPlayer);
    return () => window.removeEventListener(NEW_PLAYER_EVENT, openNewPlayer);
  }, []);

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
          <Button
            className="hidden md:inline-flex"
            onClick={() => setDetail({ kind: 'form', playerId: null, back: null })}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Nuevo jugador
          </Button>
        )
      }
    >
      {/* Solo sin datos: SWR conserva lo cargado y marca el error si falla al
          revalidar, y con mala cobertura taparía una cartera que se está viendo bien. */}
      {error && players.length === 0 ? (
        <ErrorState title="No se pudo cargar la cartera" onRetry={retry} />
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
            total={matching.length}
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
              value={{ inCategory, matching, query, sort, setSort, openDetail: setDetail }}
            >
              {children}
            </CampogramaProvider>
          </motion.div>
          <Legend />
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
      />
    </DashboardPage>
  );
}
