'use client';

import { Skeleton } from 'mochi-ui';
import { PageContainer } from '@/components/ui/page-container';
import { RowSeparator } from '@/components/ui/row';
import { Surface } from '@/components/ui/surface';
import { useAuth } from '@/lib/auth/auth-context';
import { PageHeaderSkeleton } from './page-header-skeleton';

const pill = { borderRadius: 'var(--mochi-radius-full)' };

/** Anchos variados, para que las filas parezcan clubes y no barras iguales. */
const NAMES = [128, 96, 144, 112, 160, 104, 136, 120];

/**
 * Skeleton de /mercado: Clubes o Jugadores (y «Nuevo club», solo quien edita), el buscador
 * con «Filtros», las pestañas de país y la lista. En el móvil las dos acciones van a lo
 * ancho, una debajo de otra, como en la pantalla.
 */
export function MarketSkeleton() {
  const canEdit = useAuth().access.can('editar_mercado');
  return (
    <PageContainer>
      <PageHeaderSkeleton width={136}>
        <Skeleton shape="block" height={44} className="md:!w-[162px]" style={pill} />
        {canEdit && <Skeleton shape="block" height={44} className="md:!w-[128px]" style={pill} />}
      </PageHeaderSkeleton>

      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Skeleton shape="block" height={56} style={pill} />
        </div>
        <Skeleton shape="block" width={126} height={56} style={pill} />
      </div>

      <Skeleton shape="block" width={240} height={44} style={pill} />

      <Surface padded={false}>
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
  );
}
