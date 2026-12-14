import { ReactNode } from 'react';
import { Skeleton } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';

/** Subapartado: rótulo eyebrow + hint + placa (espejo de <Section> en /ajustes). */
function SectionSkeleton({ children }: { children: ReactNode }) {
  return (
    <section>
      <Skeleton shape="block" width={96} height={16} />
      <Skeleton shape="block" width={192} height={16} className="mt-1.5" />
      <Surface className="mt-3">{children}</Surface>
    </section>
  );
}

/**
 * Skeleton del cuerpo de /ajustes (la cabecera la pinta DashboardPage, así que
 * no se incluye). Espeja la pestaña General: Cuenta + Apariencia + Notificaciones
 * y el botón de guardar. El conmutador de pestañas solo se reserva para admin.
 */
export function SettingsSkeleton({ isAdmin = false }: { isAdmin?: boolean }) {
  return (
    <div className="space-y-4">
      {isAdmin && (
        <div className="inline-flex items-center gap-0.5 rounded-xl border border-border bg-card p-1 shadow-raised">
          <Skeleton shape="block" width={80} height={32} />
          <Skeleton shape="block" width={80} height={32} />
        </div>
      )}

      <div className="max-w-2xl space-y-xl pb-xl">
        {/* Cuenta */}
        <SectionSkeleton>
          <div className="space-y-6 py-2">
            <div className="flex flex-col items-center gap-4 py-4">
              <Skeleton shape="circle" size={96} />
              <Skeleton shape="block" width={176} height={16} />
            </div>
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton shape="block" width={112} height={16} />
                  <Skeleton shape="block" height={40} />
                </div>
              ))}
            </div>
          </div>
        </SectionSkeleton>

        {/* Apariencia */}
        <SectionSkeleton>
          <div className="space-y-lg py-2">
            <div className="space-y-3">
              <Skeleton shape="block" width={64} height={16} />
              <div className="grid grid-cols-2 gap-3">
                <Skeleton shape="block" height={44} />
                <Skeleton shape="block" height={44} />
              </div>
              <Skeleton shape="block" width={224} height={16} />
            </div>
            <div className="space-y-3">
              <Skeleton shape="block" width={224} height={16} />
              <Skeleton shape="block" height={40} />
              <Skeleton shape="block" width={256} height={16} />
            </div>
          </div>
        </SectionSkeleton>

        {/* Notificaciones */}
        <SectionSkeleton>
          <div className="space-y-6 py-2">
            <div className="rounded-lg border border-border/50 bg-muted/30 p-4">
              <Skeleton shape="block" width={160} height={16} />
              <Skeleton shape="block" height={12} className="mt-1.5" style={{ maxWidth: 320 }} />
            </div>
            <div className="space-y-6">
              {/* Cabecera de canales */}
              <div className="grid grid-cols-3 gap-4 border-b border-border/50 pb-2">
                <Skeleton shape="block" width={64} height={16} />
                <div className="flex flex-col items-center gap-1">
                  <Skeleton shape="block" width={16} height={16} />
                  <Skeleton shape="block" width={40} height={12} />
                </div>
                <div className="flex flex-col items-center gap-1">
                  <Skeleton shape="block" width={16} height={16} />
                  <Skeleton shape="block" width={40} height={12} />
                </div>
              </div>
              {/* Filas de eventos */}
              {[...Array(3)].map((_, i) => (
                <div key={i} className="grid grid-cols-3 items-center gap-4">
                  <div className="space-y-1.5">
                    <Skeleton shape="block" width={128} height={16} />
                    <Skeleton shape="block" width={160} height={12} />
                  </div>
                  <div className="flex justify-center">
                    <Skeleton shape="block" width={44} height={24} style={{ borderRadius: 'var(--mochi-radius-full)' }} />
                  </div>
                  <div className="flex justify-center">
                    <Skeleton shape="block" width={44} height={24} style={{ borderRadius: 'var(--mochi-radius-full)' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </SectionSkeleton>

        {/* Guardar */}
        <div className="flex justify-end">
          <Skeleton shape="block" width={150} height={40} />
        </div>
      </div>
    </div>
  );
}
