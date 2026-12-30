import { PageContainer } from '@/components/ui/page-container';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { Skeleton } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';
import { PageHeaderSkeleton } from './page-header-skeleton';

/**
 * Skeleton de /inicio, la pantalla de quien reparte — espeja el dashboard real:
 * tira de 2 KPIs (un bloque tonal en móvil, tarjetas sueltas en escritorio) + dos
 * columnas [2fr,1fr] (lista de vencimientos + panel lateral con la carga del equipo).
 *
 * `alertsHeight`: lo que medía «Avisos» la última vez (`home-alerts.ts`); 0, no había.
 */
export function DashboardSkeleton({ alertsHeight = 0 }: { alertsHeight?: number }) {
  return (
    <SkeletonFade>
      <PageContainer>
        {/* Header: saludo + subtítulo · acción */}
        <PageHeaderSkeleton width={224} subtitleWidth={184}>
          <div className="hidden md:block">
            <Skeleton shape="block" width={161} height="var(--mochi-button-height-md)" style={{ borderRadius: 'var(--mochi-radius-full)' }} />
          </div>
        </PageHeaderSkeleton>

        {/* Mismo contenedor que la pantalla: con el hueco de `PageContainer`, en el
            ordenador las listas quedaban 8 px más abajo que las de verdad. */}
        <div className="flex flex-col gap-4">
          {/* Avisos: su sitio. */}
          {alertsHeight > 0 && (
            <Surface as="section" style={{ height: alertsHeight }}>
              <Skeleton shape="block" width={56} height={16} />
              <Skeleton shape="block" width={208} height={16} className="mt-2" />
            </Surface>
          )}

          {/* KPIs */}
          {/* Espejo exacto del layout real: un bloque tonal en móvil (hairlines por
              gap-px sobre bg-border), rejilla de tarjetas sueltas a partir de md —
              así el skeleton no da salto al cargar. */}
          <section className="grid grid-cols-2 gap-px overflow-hidden rounded-surface bg-border border border-border shadow-raised md:border-0 md:shadow-none md:gap-4 md:overflow-visible md:rounded-none md:bg-transparent">
            {[...Array(2)].map((_, i) => (
              <Surface key={i} variant="plain" padded={false} className="bg-card p-sm sm:p-lg">
                <Skeleton shape="block" width={64} height={18} />
                <Skeleton shape="block" width={40} height={40} className="mt-2 !h-[30px] sm:!h-10" />
              </Surface>
            ))}
          </section>

          {/* Dos columnas: lista principal (2fr) + panel lateral (1fr) */}
          <div className="grid gap-4 lg:grid-cols-[2fr,1fr]">
            {/* Izquierda: vencimientos — lista que se toca, 'grouped' */}
            <Surface as="section" variant="grouped">
              <div className="mb-3 flex min-h-11 items-end justify-between gap-4 md:min-h-0">
                <div className="space-y-1.5">
                  <Skeleton shape="block" width={112} height={16} />
                  <Skeleton shape="block" width={128} height={20} />
                </div>
                <Skeleton shape="block" width={64} height={12} />
              </div>
              <ul className="-mx-2">
                {[...Array(4)].map((_, i) => (
                  <li key={i} className="flex min-h-14 items-center gap-3 px-2 py-2 md:min-h-0">
                    <Skeleton shape="circle" size={32} />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton shape="block" width={160} height={16} />
                      <Skeleton shape="block" width={112} height={12} />
                    </div>
                    <Skeleton shape="block" width={80} height={12} />
                  </li>
                ))}
              </ul>
            </Surface>

            {/* Derecha: carga del equipo — solo lectura, 'plain' */}
            <Surface as="section" variant="plain">
              <div className="space-y-1.5">
                <Skeleton shape="block" width={112} height={16} />
                <Skeleton shape="block" width={128} height={20} />
              </div>
              <ul className="mt-4 space-y-4">
                {[...Array(5)].map((_, i) => (
                  <li key={i} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Skeleton shape="circle" size={24} />
                        <Skeleton shape="block" width={96} height={16} />
                      </div>
                      <Skeleton shape="block" width={24} height={12} />
                    </div>
                    <Skeleton shape="block" height={4} style={{ borderRadius: 'var(--mochi-radius-full)' }} />
                  </li>
                ))}
              </ul>
            </Surface>
          </div>
        </div>
      </PageContainer>
    </SkeletonFade>
  );
}
