import { Skeleton } from '@/components/ui/skeleton';

/**
 * Esqueleto del cuerpo de la ficha de un diseño mientras carga. Espeja la ficha de
 * Mochi (fase C, 2026-12-01): la línea de estado y entrega, la imagen y la tarjeta
 * del diseñador. El título y los botones los pone la propia ventana de Mochi.
 */
export function DesignDetailSkeleton() {
  return (
    <div className="space-y-4">
      {/* Estado y entrega */}
      <div className="flex items-center gap-3">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-4 w-36" />
      </div>

      {/* Imagen */}
      <Skeleton className="aspect-[4/5] max-h-[46vh] w-full rounded-[24px]" />

      {/* Diseñador */}
      <div className="flex min-h-14 items-center justify-between rounded-[24px] border border-border px-4">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-9 w-32 rounded-full" />
      </div>
    </div>
  );
}
