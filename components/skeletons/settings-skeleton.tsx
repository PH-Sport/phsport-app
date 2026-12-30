'use client';

import type { ReactNode } from 'react';
import { Skeleton } from 'mochi-ui';
import { PageContainer } from '@/components/ui/page-container';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { useAuth } from '@/lib/auth/auth-context';
import { usePush } from '@/lib/push/push-context';
import { cn } from '@/lib/utils';
import { canSeeMembers } from '@/lib/utils/access';

const pill = { borderRadius: 'var(--mochi-radius-full)' };

/** Subapartado: rótulo y tarjeta (espejo de <Section> en /ajustes). */
function SectionSkeleton({ children }: { children: ReactNode }) {
  return (
    <section>
      <Skeleton shape="block" width={96} height={18} />
      <Surface className="mt-3">{children}</Surface>
    </section>
  );
}

/** Una línea de texto: el sitio de la línea entera y el hueco más bajo, como las letras. */
function Line({ width, label = false }: { width: number; label?: boolean }) {
  return (
    <div className={cn('flex items-center', label ? 'h-6' : 'h-5')}>
      <Skeleton shape="block" width={width} height={14} />
    </div>
  );
}

/**
 * El cuerpo de /ajustes. Espeja la pestaña General, en su orden: Cuenta, Apariencia, Instalar y Avisos.
 * Todo se guarda al tocarlo: no hay botón de guardar.
 */
function SettingsBody({ isAdmin }: { isAdmin?: boolean }) {
  const { access } = useAuth();
  const { notices } = usePush();
  // Al navegar lo pinta `loading.tsx`, que no sabe quién entra: sin mirarlo aquí, a quien
  // ve Miembros le aparecían las pestañas a mitad de carga y empujaban la página.
  const tabs = isAdmin ?? canSeeMembers(access);

  return (
    <div className="space-y-4">
      {/* General · Miembros */}
      {tabs && <Skeleton shape="block" width={187} height="var(--mochi-button-height-md)" style={pill} />}

      <div className="max-w-2xl space-y-xl pb-xl">
        {/* Cuenta */}
        <SectionSkeleton>
          <div className="space-y-6 py-2">
            <div className="flex flex-col items-center gap-4 py-4">
              <Skeleton shape="circle" size={96} />
              <Line width={176} />
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Skeleton shape="block" height="var(--mochi-field-height)" style={pill} />
                <Skeleton shape="block" height="var(--mochi-field-height)" style={pill} />
              </div>
              <div>
                <Skeleton shape="block" height="var(--mochi-field-height)" style={pill} />
                <div className="pl-[22px] pt-1">
                  <Line width={176} />
                </div>
              </div>
              {/* Correo, rol y contraseña, que lleva su botón */}
              <div className="space-y-3">
                {[152, 72].map((width) => (
                  <div key={width} className="flex justify-between">
                    <Line width={48} />
                    <Line width={width} />
                  </div>
                ))}
                <div className="flex items-center justify-between">
                  <Line width={72} />
                  <Skeleton shape="block" width={88} height={36} style={{ borderRadius: 'var(--mochi-nested-radius)' }} />
                </div>
              </div>
            </div>
          </div>
        </SectionSkeleton>

        {/* Apariencia */}
        <SectionSkeleton>
          <div className="space-y-lg py-2">
            <div className="space-y-3">
              <Line width={40} label />
              <Skeleton shape="block" height="var(--mochi-button-height-md)" style={{ borderRadius: 'var(--mochi-nested-radius)' }} />
              <Line width={152} />
            </div>
            <div className="space-y-3">
              <Line width={104} label />
              <div className="flex gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} shape="circle" size={32} className="!h-11 !w-11 md:!h-8 md:!w-8" />
                ))}
              </div>
              <Line width={168} />
            </div>
          </div>
        </SectionSkeleton>

        {/* Instalar */}
        <SectionSkeleton>
          <div className="flex items-center gap-3">
            <Skeleton shape="block" width={40} height={40} style={{ borderRadius: 'var(--mochi-nested-radius)' }} />
            <div>
              <Line width={128} />
              <Skeleton shape="block" width={208} height={12} />
            </div>
          </div>
        </SectionSkeleton>

        {/* Avisos */}
        <SectionSkeleton>
          <div className="space-y-6 py-2">
            <Surface variant="inset">
              <Line width={240} />
              {/* En el móvil la frase parte en dos líneas. */}
              <div className="md:hidden">
                <Line width={120} />
              </div>
            </Surface>
            <Surface variant="inset">
              <div className="flex items-center gap-3">
                <Skeleton shape="block" width={36} height={36} style={{ borderRadius: 'var(--mochi-nested-radius)' }} />
                <div>
                  <Line width={160} />
                  <Skeleton shape="block" width={192} height={12} />
                </div>
              </div>
            </Surface>
            {/* Cada persona ve solo los avisos que le pueden llegar; sin ninguno, no hay tabla. */}
            {notices.length > 0 && (
              <div className="space-y-6">
                <div className="grid grid-cols-[1.6fr_1fr_1fr] gap-2 border-b border-border/50 pb-2">
                  <Line width={40} />
                  {[40, 64].map((width) => (
                    <div key={width} className="flex flex-col items-center gap-1">
                      <Skeleton shape="block" width={16} height={16} />
                      <Skeleton shape="block" width={width} height={16} />
                    </div>
                  ))}
                </div>
                {notices.map((type) => (
                  <div key={type} className="grid grid-cols-[1.6fr_1fr_1fr] items-center gap-2">
                    <Line width={144} />
                    {[0, 1].map((i) => (
                      <div key={i} className="flex justify-center">
                        <Skeleton shape="block" width={52} height={32} style={pill} />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </SectionSkeleton>
      </div>
    </div>
  );
}

/** La pantalla entera, con su cabecera: la enseñan la ruta y la página mientras llegan los datos. */
export function SettingsSkeleton({ isAdmin }: { isAdmin?: boolean }) {
  return (
    <SkeletonFade>
      <PageContainer maxWidth="4xl">
        <PageHeader title="Ajustes" />
        <SettingsBody isAdmin={isAdmin} />
      </PageContainer>
    </SkeletonFade>
  );
}
