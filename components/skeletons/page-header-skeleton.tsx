import type { ReactNode } from 'react';
import { Skeleton } from 'mochi-ui';
import { cn } from '@/lib/utils';

/**
 * El hueco de `PageHeader`: el mismo alto con título solo o con su frase, en el móvil y en
 * el ordenador. En `children`, las acciones, y `desktopActions` como en la página.
 */
export function PageHeaderSkeleton({
  width,
  subtitleWidth,
  desktopActions,
  children,
}: {
  width: number;
  subtitleWidth?: number;
  desktopActions?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
      <div>
        {/* Los altos llevan `!`: el CSS de Mochi gana a las clases sueltas. */}
        <Skeleton shape="block" width={width} height={36} className="!h-8 md:!h-9" />
        {subtitleWidth && (
          <div className="flex h-5 items-center md:h-6">
            <Skeleton shape="block" width={subtitleWidth} height={14} />
          </div>
        )}
      </div>
      {children && <div className={cn('flex flex-wrap items-center gap-2', desktopActions && 'hidden md:flex')}>{children}</div>}
    </div>
  );
}
