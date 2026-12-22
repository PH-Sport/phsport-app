import type { ReactNode } from 'react';
import { Skeleton } from 'mochi-ui';

/**
 * El hueco de `PageHeader`: el mismo alto con título solo o con su frase, en el móvil y en
 * el ordenador. En `children`, las acciones. Si en el móvil se esconden, va dentro el mismo
 * `hidden md:block` que llevan ellas: la fila vacía sigue contando, y sin ella lo de
 * debajo bajaba al cargar.
 */
export function PageHeaderSkeleton({
  width,
  subtitleWidth,
  children,
}: {
  width: number;
  subtitleWidth?: number;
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
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
