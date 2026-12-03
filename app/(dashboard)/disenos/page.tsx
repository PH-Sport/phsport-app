'use client';

import { useEffect, useRef, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import { List, CalendarDays } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { CreateDesignDialog } from '@/components/features/designs/dialogs/create-design-dialog';
import { CreateDesignButton } from '@/components/features/designs/dialogs/create-design-button';
import { EmptyState } from '@/components/ui/empty-state';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { DesignsSkeleton } from '@/components/skeletons/designs-skeleton';
import { useDesigners } from '@/lib/hooks/use-designers';
import { useFormerDesigners } from '@/lib/hooks/use-former-designers';
import type { Design } from '@/lib/types/design';
import { toast } from 'sonner';
import { DesignDetailSheet } from '@/components/features/designs/design-detail-sheet';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useDesigns } from '@/lib/hooks/use-designs';
import { useDesignsFilters } from '@/lib/hooks/use-designs-filters';
import { DesignsFilters } from '@/components/features/designs/designs-filters';
import { DesignsList } from '@/components/features/designs/designs-list';
import { designSearchTerm, getDesignName } from '@/lib/utils/design-list';
import { Tip } from '@/components/ui/tip';

// FullCalendar es pesado: solo se carga cuando se usa la vista calendario
const DesignCalendar = dynamic(
  () => import('@/components/features/designs/calendar/design-calendar'),
  { ssr: false, loading: () => <Skeleton className="h-[560px] w-full rounded-lg" /> }
);

type DesignsView = 'list' | 'calendar';

// Wrapper component para Suspense boundary requerido por useSearchParams
export default function DesignsPage() {
  return (
    <Suspense fallback={<DesignsSkeleton />}>
      <DesignsPageContent />
    </Suspense>
  );
}

function DesignsPageContent() {
  // Crear desde la lista vacía. Editar ya no sale de la lista: está en el «⋯» de la ficha.
  const [createOpen, setCreateOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Estado para el panel de detalles
  const [selectedDesignId, setSelectedDesignId] = useState<string | null>(null);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);

  // Estado para el diálogo de confirmación de eliminación
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [designToDelete, setDesignToDelete] = useState<Design | null>(null);

  const { designers } = useDesigners();
  const { formerDesigners } = useFormerDesigners();
  const filters = useDesignsFilters();
  const router = useRouter();

  // Leer query param ?open para abrir diseño automáticamente
  const searchParams = useSearchParams();
  useEffect(() => {
    const openId = searchParams.get('open');
    if (openId) {
      setSelectedDesignId(openId);
      setDetailSheetOpen(true);
    }
  }, [searchParams]);

  // Vista Lista/Calendario — ?view= manda; si no, la preferencia de Ajustes
  const [view, setView] = useState<DesignsView>('list');
  const viewInitialized = useRef(false);
  useEffect(() => {
    if (viewInitialized.current) return;
    viewInitialized.current = true;
    const param = searchParams.get('view');
    if (param === 'calendar' || param === 'list') {
      setView(param);
      return;
    }
    if (localStorage.getItem('defaultView') === 'calendar') {
      setView('calendar');
    }
  }, [searchParams]);

  const setViewAndUrl = (next: DesignsView) => {
    setView(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'list') {
      params.delete('view');
    } else {
      params.set('view', 'calendar');
    }
    const qs = params.toString();
    router.replace(`/disenos${qs ? `?${qs}` : ''}`, { scroll: false });
  };

  // La semana elegida o, si hay texto bastante en el buscador, todas las fechas.
  const searching = designSearchTerm(filters.debouncedSearchQuery) !== null;
  const { items, isLoading, error, mutate } = useDesigns({
    weekStart: filters.weekStartFilter,
    weekEnd: filters.weekEndFilter,
    statusFilter: filters.statusFilter,
    designerFilter: filters.designerFilter,
    search: filters.debouncedSearchQuery,
  });

  // Show toast when revalidation fails (even if we have cached data)
  useEffect(() => {
    if (error) {
      // id estable: SWR reintenta 2 veces y revalida al recuperar el foco, así
      // que sin él un solo corte de red apila un aviso por intento.
      toast.error('No se pudieron actualizar los datos. Revisa la conexión e inténtalo de nuevo.', {
        id: 'disenos-revalidacion',
      });
    }
  }, [error]);

  const handleDelete = (design: Design) => {
    setDesignToDelete(design);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (!designToDelete) return;

    setDeletingId(designToDelete.id);
    try {
      const response = await fetch(`/api/designs/${designToDelete.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al eliminar diseño');
      }

      toast.success('Diseño eliminado exitosamente');
      setDeleteConfirmOpen(false);
      setDesignToDelete(null);
      mutate();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error al eliminar diseño');
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpenDetail = (designId: string) => {
    setSelectedDesignId(designId);
    setDetailSheetOpen(true);
  };

  // Error state se maneja fuera del PageTransition cuando no hay datos cacheados
  if (error && items.length === 0) {
    return (
      <div className="p-6">
        <EmptyState
          title="Error al cargar diseños"
          description={error.message}
          actionLabel="Reintentar"
          onAction={() => mutate()}
        />
      </div>
    );
  }

  // Only show skeleton on initial load (no cached data yet)
  const showSkeleton = isLoading && items.length === 0;

  return (
    <DashboardPage
      title="Diseños"
      loading={showSkeleton}
      skeleton={<DesignsSkeleton />}
      actions={
        <>
          <Tabs value={view} onValueChange={(v) => setViewAndUrl(v as DesignsView)}>
            <TabsList>
              <TabsTrigger value="list">
                <List className="mr-1.5 h-4 w-4" />
                Lista
              </TabsTrigger>
              <TabsTrigger value="calendar">
                <CalendarDays className="mr-1.5 h-4 w-4" />
                Calendario
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {/* En móvil crear vive en el «+» de la tab bar inferior. */}
          <CreateDesignButton
            onDesignCreated={() => mutate()}
            activeWeekStart={filters.weekStartFilter}
            activeWeekEnd={filters.weekEndFilter}
            className="hidden md:inline-flex"
          />
        </>
      }
    >
      <DesignsFilters
        searchQuery={filters.searchQuery}
        onSearchQueryChange={filters.setSearchQuery}
        searching={searching}
        statusFilter={filters.statusFilter}
        onStatusFilterChange={filters.setStatusFilter}
        designerFilter={filters.designerFilter}
        onDesignerFilterChange={filters.setDesignerFilter}
        weekLabel={filters.weekLabel}
        isCurrentWeek={filters.isCurrentWeek}
        onPrevWeek={filters.prevWeek}
        onNextWeek={filters.nextWeek}
        onCurrentWeek={filters.currentWeek}
        designers={designers}
        formerDesigners={formerDesigners}
        hasActiveFilters={filters.hasActiveFilters}
        onReset={filters.resetFilters}
      />

      {view === 'calendar' ? (
        <DesignCalendar items={items} onEventClick={(item) => handleOpenDetail(item.id)} />
      ) : items.length === 0 ? (
        <div className="flex flex-col gap-4">
          {/* Sin buscar, una lista vacía casi nunca significa que no exista: cae en
              otra semana. El consejo se pinta justo aquí y no en un manual. */}
          <Tip tipId={searching ? 'buscador-alcance' : 'rango-de-fechas'} />
          <EmptyState
            title={searching ? 'No se encontraron resultados' : 'No hay diseños esta semana'}
            description={
              searching ? 'Se ha buscado en todas las fechas. Prueba con otro nombre.' : 'Crea uno o mira otra semana.'
            }
            actionLabel={searching ? 'Limpiar búsqueda' : 'Crear diseño'}
            onAction={() => {
              if (searching) {
                filters.setSearchQuery('');
              } else {
                setCreateOpen(true);
              }
            }}
          />
        </div>
      ) : (
        <DesignsList
          items={items}
          designers={designers}
          searching={searching}
          statusFilter={filters.statusFilter}
          onOpenDetail={handleOpenDetail}
        />
      )}

      <CreateDesignDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onDesignCreated={() => mutate()}
        activeWeekStart={filters.weekStartFilter}
        activeWeekEnd={filters.weekEndFilter}
      />

      <DesignDetailSheet
        designId={selectedDesignId}
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        onDesignUpdated={() => mutate()}
        onRequestDelete={handleDelete}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={(open) => {
          setDeleteConfirmOpen(open);
          if (!open) setDesignToDelete(null);
        }}
        onConfirm={confirmDelete}
        title="Eliminar diseño"
        description={designToDelete ? `¿Estás seguro de que quieres eliminar «${getDesignName(designToDelete)}»? Esta acción no se puede deshacer.` : ''}
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        variant="danger"
        loading={deletingId !== null}
      />
    </DashboardPage>
  );
}
