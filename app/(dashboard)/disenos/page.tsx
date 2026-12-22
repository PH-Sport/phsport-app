'use client';

import { useEffect, useState, Suspense } from 'react';
import { CreateDesignDialog } from '@/components/features/designs/dialogs/create-design-dialog';
import { CreateDesignButton } from '@/components/features/designs/dialogs/create-design-button';
import { EmptyState } from '@/components/ui/empty-state';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { DesignsSkeleton } from '@/components/skeletons/designs-skeleton';
import { useDesigners, useOutsideDesigners } from '@/lib/hooks/use-designers';
import { useFormerDesigners } from '@/lib/hooks/use-former-designers';
import { toast } from '@/components/ui/toast';
import { DesignDetailSheet } from '@/components/features/designs/design-detail-sheet';
import { useDesigns } from '@/lib/hooks/use-designs';
import { useDesignsFilters } from '@/lib/hooks/use-designs-filters';
import { useDesignSheetWithUrl } from '@/lib/hooks/use-design-sheet';
import { DesignsFilters } from '@/components/features/designs/designs-filters';
import { DesignsList } from '@/components/features/designs/designs-list';
import { designCountLabel, designSearchTerm } from '@/lib/utils/design-list';
import { Tip } from '@/components/ui/tip';
import { ApiError } from '@/lib/utils/api-fetcher';

// Sin calendario desde el 2026-12-04 (Mario, P1.1 de la auditoría de cierre): estaba
// mal resuelto y casi no aportaba. Si el equipo lo echa de menos, vuelve bien hecho.
// Un enlace viejo con `?view=calendar` abre la lista sin más.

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

  // La ficha; los avisos la abren con `?open=<id>`, que se quita al cerrarla (F1.1).
  const sheet = useDesignSheetWithUrl();

  const { designers } = useDesigners();
  const { formerDesigners } = useFormerDesigners();
  const filters = useDesignsFilters();

  // La semana elegida o, si hay texto bastante en el buscador, todas las fechas.
  const searching = designSearchTerm(filters.debouncedSearchQuery) !== null;
  const { items, isLoading, error, mutate } = useDesigns({
    weekStart: filters.weekStartFilter,
    weekEnd: filters.weekEndFilter,
    statusFilter: filters.statusFilter,
    designerFilter: filters.designerFilter,
    search: filters.debouncedSearchQuery,
  });
  const { outside } = useOutsideDesigners(items);

  // Show toast when revalidation fails (even if we have cached data)
  useEffect(() => {
    if (error) {
      // id estable: SWR reintenta 2 veces y revalida al recuperar el foco, así
      // que sin él un solo corte de red apila un aviso por intento.
      toast.error('No se ha podido actualizar. Revisa la conexión.', {
        id: 'disenos-revalidacion',
      });
    }
  }, [error]);

  const handleOpenDetail = sheet.openDesign;

  // Error state se maneja fuera del PageTransition cuando no hay datos cacheados
  if (error && items.length === 0) {
    return (
      <div className="p-6">
        <EmptyState
          title="No se han podido cargar los diseños"
          // El motivo solo si lo da el servidor, que lo escribe en castellano. Sin
          // red, el navegador dice «Failed to fetch», y eso no se enseña.
          description={
            error instanceof ApiError ? error.message : 'Revisa la conexión.'
          }
          actionLabel="Reintentar"
          onAction={() => mutate()}
        />
      </div>
    );
  }

  // Only show skeleton on initial load (no cached data yet)
  const showSkeleton = isLoading && items.length === 0;
  const count = designCountLabel(items.length, searching);

  return (
    <DashboardPage
      title="Diseños"
      loading={showSkeleton}
      skeleton={<DesignsSkeleton />}
      desktopActions
      actions={
        // En móvil crear vive en el «+» de la tab bar inferior.
        <CreateDesignButton
          onDesignCreated={() => mutate()}
          activeWeekStart={filters.weekStartFilter}
          activeWeekEnd={filters.weekEndFilter}
        />
      }
    >
      <DesignsFilters
        searchQuery={filters.searchQuery}
        onSearchQueryChange={filters.setSearchQuery}
        searching={searching}
        // Sin ninguno ya lo dice la pantalla vacía.
        count={items.length > 0 ? count : ''}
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

      {items.length === 0 ? (
        <div className="flex flex-col gap-4">
          {/* Sin buscar, una lista vacía casi nunca significa que no exista: cae en
              otra semana. El consejo se pinta justo aquí y no en un manual. */}
          <Tip tipId={searching ? 'buscador-alcance' : 'rango-de-fechas'} />
          <EmptyState
            title={searching ? 'No se encontraron resultados' : 'No hay diseños esta semana'}
            description={
              searching ? 'Prueba con otro nombre.' : 'Crea uno o mira otra semana.'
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
          designers={[...designers, ...outside]}
          searching={searching}
          count={count}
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
        designId={sheet.designId}
        open={sheet.open}
        onOpenChange={sheet.onOpenChange}
        onDesignUpdated={() => mutate()}
      />
    </DashboardPage>
  );
}
