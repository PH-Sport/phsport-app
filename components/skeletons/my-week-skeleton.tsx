import { PageContainer } from '@/components/ui/page-container';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { Skeleton } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';
import { cn } from '@/lib/utils';
import { DesignRowSkeleton } from './design-row-skeleton';
import { WeekNavSkeleton } from './week-nav-skeleton';

const pill = { borderRadius: 'var(--mochi-radius-full)' };

/** Una fila: punto, jugador y competición, cuándo vence y su botón (redondo en el móvil). */
function Row({ width, dateWidth }: { width: number; dateWidth: number }) {
  return (
    <DesignRowSkeleton
      width={width}
      metaWidth={96}
      dateWidth={dateWidth}
      action={<Skeleton shape="block" width={96} height={36} className="!w-11 md:!w-24" style={pill} />}
    />
  );
}

/**
 * Skeleton de /mi-semana — espeja la «Semana» de quien diseña: la línea de cifras, lo
 * próximo a vencer con sus rótulos de día y «Tu semana» con su navegador. Quien ve
 * Revisión tiene una cifra y una tarjeta más; si no, la primera ocupa todo el ancho.
 */
export function MyWeekSkeleton({ review = false }: { review?: boolean }) {
  return (
    <SkeletonFade>
      <PageContainer>
        {/* Header: título, «N más a partir del…» y, en el ordenador, «Crear Diseños». */}
        <div className="flex flex-col justify-between gap-4 pb-2 md:flex-row md:items-center md:pb-0">
          <div className="space-y-1">
            <Skeleton shape="block" width={120} height={36} />
            <Skeleton shape="block" width={184} height={20} />
          </div>
          <div className="hidden md:block">
            <Skeleton shape="block" width={161} height="var(--mochi-button-height-md)" style={pill} />
          </div>
        </div>

        <div className="space-y-4">
          {/* Cifras */}
          <Surface
            padded={false}
            className={cn('grid divide-x divide-border', review ? 'grid-cols-3' : 'grid-cols-2')}
          >
            {[...Array(review ? 3 : 2)].map((_, i) => (
              <div key={i} className="flex min-h-16 min-w-0 flex-col gap-x-3.5 gap-y-2 px-3 py-3 sm:px-5 lg:flex-row lg:items-center">
                <Skeleton shape="block" width={24} height={28} />
                <Skeleton shape="block" width={136} height={16} />
              </div>
            ))}
          </Surface>

          <div className={cn('grid grid-cols-1 items-start gap-4', review && 'xl:grid-cols-2')}>
            {/* Próximos vencimientos, por días */}
            <Surface as="section">
              <Skeleton shape="block" width={176} height={24} />
              <div className="-mx-2">
                {[152, 128].map((width) => (
                  <div key={width}>
                    <div className="px-3 pt-3">
                      <Skeleton shape="block" width={104} height={12} />
                    </div>
                    <ul>
                      <Row width={width} dateWidth={40} />
                    </ul>
                  </div>
                ))}
              </div>
            </Surface>

            {/* Te han pedido cambios */}
            {review && (
              <Surface as="section">
                <Skeleton shape="block" width={176} height={24} />
                <ul className="-mx-2 mt-1">
                  <Row width={136} dateWidth={88} />
                </ul>
              </Surface>
            )}
          </div>

          {/* Tu semana, con ◀ ▶ */}
          <Surface as="section">
            <div className="mb-1 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <Skeleton shape="block" width={96} height={24} />
              <WeekNavSkeleton />
            </div>
            <ul className="-mx-2">
              {[160, 120, 144].map((width) => (
                <Row key={width} width={width} dateWidth={88} />
              ))}
            </ul>
          </Surface>
        </div>
      </PageContainer>
    </SkeletonFade>
  );
}
