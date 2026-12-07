import { PageContainer } from '@/components/ui/page-container';
import { Skeleton } from '@/components/ui/skeleton';
import { Surface } from '@/components/ui/surface';

/**
 * Skeleton de /semana/[id] — la página de UN diseñador (maxWidth 4xl), tal como
 * queda desde la P2.12 de la auditoría de cierre (2026-12-03): cabecera con foto y
 * nombre, «← Semana» y el navegador de semanas; debajo, una sola superficie con
 * las filas de sus diseños. Sin subtítulo ni cifras, que la página ya no tiene.
 */
export function DesignerDetailSkeleton() {
  return (
    <PageContainer maxWidth="4xl">
      {/* Cabecera: foto + nombre · volver + navegador de semanas */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <Skeleton className="h-8 w-44" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-raised">
            <Skeleton className="h-7 w-7 rounded-lg" />
            <Skeleton className="h-7 w-32 rounded-lg" />
            <Skeleton className="h-7 w-7 rounded-lg" />
          </div>
        </div>
      </div>

      {/* La lista: las mismas filas que en Semana (punto, jugador y pieza, fecha). */}
      <Surface padded={false} className="px-2 py-2 md:p-md">
        <ul>
          {[...Array(5)].map((_, i) => (
            <li key={i} className="flex min-h-14 items-center gap-3 px-3 py-2">
              <Skeleton className="h-2 w-2 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="h-3 w-16 shrink-0" />
            </li>
          ))}
        </ul>
      </Surface>
    </PageContainer>
  );
}
