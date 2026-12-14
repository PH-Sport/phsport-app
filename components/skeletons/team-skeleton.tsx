import { PageContainer } from '@/components/ui/page-container';
import { Skeleton } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';

/** Anchos variados para que las filas parezcan títulos reales, no barras iguales. */
const ROW_WIDTHS = [160, 112, 176];

/**
 * Skeleton de /semana — espeja el grid de placas de diseñador (2 columnas):
 * cabecera con avatar + nombre + carga, y una lista de diseños debajo.
 * No es un grid de 4 columnas con stats; eso era de una versión anterior.
 */
export function TeamSkeleton() {
  return (
    <PageContainer>
      {/* Header: título + WeekNav. Sin subtítulo: la página ya no lo tiene. */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <Skeleton shape="block" width={160} height={36} />
        </div>
        {/* Placa WeekNav (chevron · etiqueta · chevron) */}
        <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-raised">
          <Skeleton shape="block" width={28} height={28} />
          <Skeleton shape="block" width={128} height={28} />
          <Skeleton shape="block" width={28} height={28} />
        </div>
      </div>

      {/* Grid de placas de diseñador */}
      <div className="grid gap-4 lg:grid-cols-2">
        {[...Array(4)].map((_, i) => (
          <Surface key={i}>
            <div className="mb-3 flex items-center gap-3">
              <Skeleton shape="circle" size={36} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton shape="block" width={128} height={16} />
                <Skeleton shape="block" width={64} height={12} />
              </div>
            </div>
            <ul className="-mx-2 space-y-1">
              {ROW_WIDTHS.map((w, j) => (
                <li key={j} className="flex items-center gap-3 rounded-xl px-2 py-2">
                  <Skeleton shape="circle" size={6} />
                  <Skeleton shape="block" width={w} height={16} />
                  <div className="flex-1" />
                  <Skeleton shape="block" width={64} height={12} />
                </li>
              ))}
            </ul>
          </Surface>
        ))}
      </div>
    </PageContainer>
  );
}
