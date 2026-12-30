import { PageContainer } from '@/components/ui/page-container';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { Skeleton } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';
import { DesignRowSkeleton } from './design-row-skeleton';
import { PageHeaderSkeleton } from './page-header-skeleton';
import { WeekNavSkeleton } from './week-nav-skeleton';

/** Anchos variados para que las filas parezcan títulos reales, no barras iguales. */
const ROW_WIDTHS = [160, 112, 176];

/**
 * Skeleton de /semana — espeja el grid de placas de diseñador (2 columnas):
 * cabecera con avatar + nombre + carga, y una lista de diseños debajo.
 * No es un grid de 4 columnas con stats; eso era de una versión anterior.
 */
export function TeamSkeleton() {
  return (
    <SkeletonFade>
      <PageContainer>
        {/* Header: título + WeekNav. Sin subtítulo: la página ya no lo tiene. */}
        <PageHeaderSkeleton width={120}>
          <WeekNavSkeleton />
        </PageHeaderSkeleton>

        {/* Grid de placas de diseñador */}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <Surface key={i}>
              <div className="mb-3 flex h-10 items-center gap-3">
                <Skeleton shape="circle" size={36} />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton shape="block" width={128} height={16} />
                  <Skeleton shape="block" width={64} height={12} />
                </div>
              </div>
              <ul className="-mx-2">
                {ROW_WIDTHS.map((width) => (
                  <DesignRowSkeleton key={width} width={width} />
                ))}
              </ul>
            </Surface>
          ))}
        </div>
      </PageContainer>
    </SkeletonFade>
  );
}
