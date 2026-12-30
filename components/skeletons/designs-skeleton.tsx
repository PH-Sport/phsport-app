import { PageContainer } from '@/components/ui/page-container';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { Skeleton } from 'mochi-ui';
import { RowSeparator } from '@/components/ui/row';
import { Surface } from '@/components/ui/surface';
import { DesignRowSkeleton } from './design-row-skeleton';
import { PageHeaderSkeleton } from './page-header-skeleton';

const CONTROL = 'var(--mochi-button-height-md)';
const pill = { borderRadius: 'var(--mochi-radius-full)' };

/** Anchos variados para que las filas parezcan nombres, no barras iguales. */
const ROW_WIDTHS = [160, 128, 176, 144, 120, 152];

/**
 * Skeleton de /disenos: la fila de mandos (en el móvil, dos) y la lista, con los entregados
 * plegados al pie (`DesignsList`).
 */
export function DesignsSkeleton() {
  return (
    <SkeletonFade>
      <PageContainer>
        <PageHeaderSkeleton width={128} desktopActions>
          <Skeleton shape="block" width={161} height={CONTROL} style={pill} />
        </PageHeaderSkeleton>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
          <div className="min-w-0 flex-1 md:w-[250px] md:flex-none">
            <Skeleton shape="block" height={CONTROL} style={pill} />
          </div>
          {/* En el móvil, la lupa y el botón del diseñador. */}
          <div className="flex gap-2 md:hidden">
            <Skeleton shape="circle" size={44} />
            <Skeleton shape="circle" size={44} />
          </div>
          <div className="flex w-full items-center justify-between md:w-auto">
            <Skeleton shape="block" width={262} height="var(--mochi-segment-height-sm)" style={pill} />
            <div className="md:hidden">
              <Skeleton shape="block" width={64} height={12} />
            </div>
          </div>
          <div className="hidden md:block">
            <Skeleton shape="block" width={208} height={CONTROL} style={pill} />
          </div>
          <div className="hidden min-w-40 flex-1 md:block">
            <Skeleton shape="block" height={CONTROL} style={pill} />
          </div>
        </div>

        <Surface variant="plain" padded={false} className="-mx-4 sm:-mx-6 md:mx-0 md:p-md">
          <div className="hidden px-3 pb-1 pt-2 md:block">
            <div className="flex h-[18px] items-center">
              <Skeleton shape="block" width={72} height={12} />
            </div>
          </div>
          <ul>
            {ROW_WIDTHS.map((width, i) => (
              <li key={width} className="px-1 md:px-0">
                {i > 0 && <RowSeparator inset={32} />}
                <DesignRowSkeleton as="div" width={width} metaWidth={192} dateWidth={88} />
              </li>
            ))}
          </ul>
          <div className="flex h-11 items-center px-4 md:px-3">
            <Skeleton shape="block" width={96} height={14} />
          </div>
        </Surface>
      </PageContainer>
    </SkeletonFade>
  );
}
