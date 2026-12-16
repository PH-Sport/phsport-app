import { PageContainer } from '@/components/ui/page-container';
import { Skeleton } from 'mochi-ui';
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
          <Skeleton shape="circle" size={40} />
          <Skeleton shape="block" width={176} height={32} />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton shape="block" width={96} height={36} />
          <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-raised">
            <Skeleton shape="block" width={28} height={28} />
            <Skeleton shape="block" width={128} height={28} />
            <Skeleton shape="block" width={28} height={28} />
          </div>
        </div>
      </div>

      {/* La lista: las mismas filas que en Semana (punto, jugador y pieza, fecha). */}
      <Surface padded={false} className="px-2 py-2 md:p-md">
        <ul>
          {[...Array(5)].map((_, i) => (
            <li key={i} className="flex min-h-14 items-center gap-3 px-3 py-2">
              <Skeleton shape="circle" size={8} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton shape="block" width={160} height={16} />
                <Skeleton shape="block" width={112} height={12} />
              </div>
              <Skeleton shape="block" width={64} height={12} />
            </li>
          ))}
        </ul>
      </Surface>
    </PageContainer>
  );
}
