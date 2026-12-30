'use client';

import { Skeleton } from 'mochi-ui';
import { PageContainer } from '@/components/ui/page-container';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { RowSeparator } from '@/components/ui/row';
import { Surface } from '@/components/ui/surface';
import { useAuth } from '@/lib/auth/auth-context';
import { PageHeaderSkeleton } from './page-header-skeleton';

const CONTROL = 'var(--mochi-button-height-md)';
const pill = { borderRadius: 'var(--mochi-radius-full)' };

/** Anchos variados, para que las filas parezcan clubes y no barras iguales. */
const NAMES = [128, 96, 144, 112, 160, 104, 136, 120];

/**
 * Skeleton de /mercado: Clubes o Jugadores (en la cabecera del ordenador, con «Nuevo club»
 * solo para quien edita), el país, el buscador y los filtros, y la lista.
 */
export function MarketSkeleton() {
  const canEdit = useAuth().access.can('editar_mercado');
  return (
    <SkeletonFade>
      <PageContainer>
        <PageHeaderSkeleton width={136} desktopActions>
          <Skeleton shape="block" width={162} height={CONTROL} style={pill} />
          {canEdit && (
            <>
              <div className="min-[830px]:hidden">
                <Skeleton shape="block" width={CONTROL} height={CONTROL} style={pill} />
              </div>
              <div className="hidden min-[830px]:block">
                <Skeleton shape="block" width={128} height={CONTROL} style={pill} />
              </div>
            </>
          )}
        </PageHeaderSkeleton>

        <div className="space-y-2">
          <div className="flex items-center gap-2 md:flex-wrap lg:flex-nowrap">
            {/* Los 8 px de más, como en `CountTabs`: ahí va su barra de desplazamiento. */}
            <div className="min-w-0 flex-1 md:w-full md:flex-none lg:w-auto lg:flex-1 [@media(hover:hover)_and_(pointer:fine)_and_(min-width:768px)_and_(max-width:1023px)]:mb-2">
              <Skeleton shape="block" height={CONTROL} style={pill} />
            </div>
            {/* En el móvil, la lupa y los filtros. */}
            <div className="flex gap-2 md:hidden">
              <Skeleton shape="circle" size={44} />
              <Skeleton shape="circle" size={44} />
            </div>
            <div className="hidden flex-1 md:block lg:w-56 lg:flex-none">
              <Skeleton shape="block" height={CONTROL} style={pill} />
            </div>
            <div className="hidden md:block">
              <Skeleton shape="block" width={110} height={CONTROL} style={pill} />
            </div>
          </div>
          {/* El país, escrito. */}
          <div className="flex h-9 items-center md:hidden">
            <Skeleton shape="block" width={96} height={16} />
          </div>
        </div>

        <Surface variant="plain" padded={false} className="-mx-4 sm:-mx-6 md:mx-0">
          <ul>
            {NAMES.map((width, i) => (
              <li key={width}>
                {i > 0 && <RowSeparator />}
                {/* Dos líneas en el móvil y una en el ordenador, como `ClubRow`. */}
                <div className="flex h-[65px] flex-col justify-center gap-2.5 px-4 lg:h-[41px] lg:flex-row lg:items-center lg:justify-start lg:gap-4">
                  <div className="lg:w-64">
                    <Skeleton shape="block" width={width} height={14} />
                  </div>
                  <div className="flex items-center gap-2 lg:gap-[7.5rem]">
                    <Skeleton shape="block" width={56} height={12} />
                    <Skeleton shape="block" width={40} height={16} style={pill} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Surface>
      </PageContainer>
    </SkeletonFade>
  );
}
