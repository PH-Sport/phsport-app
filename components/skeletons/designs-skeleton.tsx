import { PageContainer } from '@/components/ui/page-container';
import { Skeleton } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';
import { DesignRowSkeleton } from './design-row-skeleton';
import { PageHeaderSkeleton } from './page-header-skeleton';
import { WeekNavSkeleton } from './week-nav-skeleton';

const pill = { borderRadius: 'var(--mochi-radius-full)' };

/** Anchos variados para que las filas parezcan nombres, no barras iguales. */
const ROW_WIDTHS = [160, 128, 176, 144, 120, 152];

/**
 * Skeleton de /disenos: el buscador, la fila de la semana, el estado y el diseñador, y la
 * lista de filas con su recuento y los entregados plegados al pie (`DesignsList`).
 */
export function DesignsSkeleton() {
  return (
    <PageContainer>
      <PageHeaderSkeleton width={128}>
        <div className="hidden md:block">
          <Skeleton shape="block" width={161} height={44} style={pill} />
        </div>
      </PageHeaderSkeleton>

      <Surface variant="plain" padded={false} className="md:p-md">
        <div className="flex flex-col gap-3">
          {/* Buscador y, en el móvil, el botón redondo del filtro de diseñador */}
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Skeleton shape="block" height={56} style={pill} />
            </div>
            <div className="md:hidden">
              <Skeleton shape="circle" size={56} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <WeekNavSkeleton />
            <Skeleton shape="block" width={262} height={38} style={pill} />
            <div className="hidden md:block">
              <Skeleton shape="block" width={208} height={38} style={pill} />
            </div>
          </div>
        </div>
      </Surface>

      <Surface padded={false} className="py-2 md:p-md">
        <div className="px-3 pb-1 pt-2">
          <div className="flex h-[18px] items-center">
            <Skeleton shape="block" width={72} height={12} />
          </div>
        </div>
        <ul>
          {ROW_WIDTHS.map((width) => (
            <DesignRowSkeleton key={width} width={width} metaWidth={192} dateWidth={88} />
          ))}
        </ul>
        <div className="flex h-11 items-center px-3">
          <Skeleton shape="block" width={96} height={14} />
        </div>
      </Surface>
    </PageContainer>
  );
}
