import { Skeleton } from 'mochi-ui';
import { PageContainer } from '@/components/ui/page-container';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';

/**
 * Skeleton de /ayuda (la cabecera la pinta DashboardPage, así que no va aquí).
 * Espeja la forma real: buscador arriba y tres bloques de sección con sus
 * consejos, cada uno un título corto y dos líneas de cuerpo.
 */
export function HelpSkeleton() {
  return (
    <div className="max-w-2xl space-y-xl pb-xl">
      <Skeleton shape="block" height="var(--mochi-field-height-sm)" style={{ borderRadius: 'var(--mochi-radius-full)' }} />

      {[3, 4, 2].map((tips, section) => (
        <section key={section}>
          <Skeleton shape="block" width={128} height={16} />
          <Skeleton shape="block" width={224} height={16} className="mt-1.5" />
          <Surface className="mt-3">
            <div className="space-y-5 py-1">
              {[...Array(tips)].map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton shape="block" width="66.667%" height={16} />
                  <Skeleton shape="block" height={14} />
                  <Skeleton shape="block" width="80%" height={14} />
                </div>
              ))}
            </div>
          </Surface>
        </section>
      ))}
    </div>
  );
}

/** La pantalla entera, para cuando todavía no está la página que pone la cabecera. */
export function HelpPageSkeleton() {
  return (
    <SkeletonFade>
      <PageContainer maxWidth="4xl">
        <PageHeader title="Ayuda" />
        <HelpSkeleton />
      </PageContainer>
    </SkeletonFade>
  );
}
