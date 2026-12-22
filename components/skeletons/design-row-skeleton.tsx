import type { ReactNode } from 'react';
import { Skeleton } from 'mochi-ui';

/**
 * El hueco de una `DesignRow`: punto, jugador y pieza, cuándo vence y, si la lleva, su
 * acción. El alto es el de la fila de verdad con sus dos líneas; con el mínimo de 56 px se
 * quedaba corto y la diferencia se sumaba fila a fila.
 */
export function DesignRowSkeleton({
  width = 160,
  metaWidth = 112,
  dateWidth = 64,
  action,
}: {
  width?: number;
  metaWidth?: number;
  dateWidth?: number;
  action?: ReactNode;
}) {
  return (
    <li className="flex min-h-[58.5px] items-center gap-3 px-3 py-2">
      <Skeleton shape="circle" size={8} />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton shape="block" width={width} height={16} />
        <Skeleton shape="block" width={metaWidth} height={12} />
      </div>
      <Skeleton shape="block" width={dateWidth} height={12} />
      {action}
    </li>
  );
}
