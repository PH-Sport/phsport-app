import { PageContainer } from '@/components/ui/page-container';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { Skeleton } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';
import { DesignRowSkeleton } from './design-row-skeleton';
import { WeekNavSkeleton } from './week-nav-skeleton';

/**
 * Skeleton de /semana/[id] — la página de UN diseñador (maxWidth 4xl), tal como
 * queda desde la P2.12 de la auditoría de cierre (2026-12-03): cabecera con foto y
 * nombre, «← Semana» y el navegador de semanas; debajo, una sola superficie con
 * las filas de sus diseños. Sin subtítulo ni cifras, que la página ya no tiene.
 */
export function DesignerDetailSkeleton() {
  return (
    <SkeletonFade>
      <PageContainer maxWidth="4xl">
        {/* Cabecera: foto + nombre · volver + navegador de semanas */}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex min-w-0 items-center gap-3">
            <Skeleton shape="circle" size={40} />
            <Skeleton shape="block" width={176} height={32} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton shape="block" width={118} height="var(--mochi-button-height-md)" style={{ borderRadius: 'var(--mochi-radius-full)' }} />
            <WeekNavSkeleton />
          </div>
        </div>

        {/* La lista: las mismas filas que en Semana (punto, jugador y pieza, fecha). */}
        <Surface padded={false} className="px-2 py-2 md:p-md">
          <ul>
            {[...Array(5)].map((_, i) => (
              <DesignRowSkeleton key={i} />
            ))}
          </ul>
        </Surface>
      </PageContainer>
    </SkeletonFade>
  );
}
