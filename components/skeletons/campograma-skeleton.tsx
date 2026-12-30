'use client';

import { usePathname } from 'next/navigation';
import { Skeleton } from 'mochi-ui';
import { PageContainer } from '@/components/ui/page-container';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { RowSeparator } from '@/components/ui/row';
import { Surface } from '@/components/ui/surface';
import { useAuth } from '@/lib/auth/auth-context';
import { PageHeaderSkeleton } from './page-header-skeleton';

const pill = { borderRadius: 'var(--mochi-radius-full)' };

/** Anchos variados, para que las filas parezcan nombres y no barras iguales. */
const NAMES = [128, 160, 112, 144, 176, 120, 152, 136];

/**
 * Skeleton del campograma: el título, lo de elegir categoría y buscar, y debajo el campo
 * o la lista. Las dos vistas comparten layout, y con él este hueco: la ruta dice cuál se
 * está abriendo.
 */
export function CampogramaSkeleton() {
  const list = usePathname() === '/campograma/lista';
  // Quien solo consulta no tiene «Nuevo jugador», y sin él la cabecera es más baja.
  const canEdit = useAuth().access.can('editar_campograma');
  return (
    <SkeletonFade>
      <PageContainer>
        <PageHeaderSkeleton width={192} desktopActions>
          {canEdit && <Skeleton shape="block" width={161} height="var(--mochi-button-height-md)" style={pill} />}
        </PageHeaderSkeleton>
        <Toolbar filters={list} />
        <CampogramaViewSkeleton />
        {/* Entrenadores, plegado. */}
        <Skeleton shape="block" height={46} style={{ borderRadius: 'var(--mochi-radius-xl)' }} />
      </PageContainer>
    </SkeletonFade>
  );
}

/** El campo o la lista, sin lo que las dos vistas comparten. */
export function CampogramaViewSkeleton() {
  return usePathname() === '/campograma/lista' ? <List /> : <Pitch />;
}

/**
 * En el ordenador, las categorías en fila y el buscador; en el móvil, un desplegable y la
 * lupa. En Lista, además, «Filtros», que es solo un círculo donde no le cabe la palabra
 * (los cortes son los de `campograma/filters.tsx`).
 */
function Toolbar({ filters }: { filters: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div className="hidden lg:block">
        <Skeleton shape="block" width={211} height="var(--mochi-segment-height-md)" style={pill} />
      </div>
      <div className="min-w-0 flex-1">
        <Skeleton shape="block" height="var(--mochi-button-height-md)" style={pill} />
      </div>
      <div className="lg:hidden">
        <Skeleton shape="circle" size={44} />
      </div>
      {filters && (
        <>
          <div className="md:max-lg:hidden min-[1150px]:hidden">
            <Skeleton shape="circle" size={44} />
          </div>
          <div className="hidden md:max-lg:block min-[1150px]:block">
            <Skeleton shape="block" width={126} height="var(--mochi-button-height-md)" style={pill} />
          </div>
        </>
      )}
    </div>
  );
}

/** De pie o tumbado, como el de verdad. */
function Pitch() {
  return (
    // El alto sale de la proporción (`height="auto"`). Los anchos llevan `!` porque el CSS de
    // Mochi pone el ancho y el ancho máximo del bloque y gana a las clases sueltas.
    <Skeleton
      shape="block"
      height="auto"
      className="mx-auto aspect-[3/4] !max-w-[620px] lg:aspect-[3/2] lg:!w-[min(100%,calc((100dvh-316px)*1.5))] lg:!max-w-none"
      style={{ borderRadius: 'var(--mochi-radius-xl)' }}
    />
  );
}

/** Filas de dos líneas en el móvil y tabla de cinco columnas en el ordenador, como `PlayerList`. */
function List() {
  return (
    <Surface padded={false}>
      <div className="lg:hidden">
        <div className="flex h-[37px] items-center gap-4 border-b border-border px-3.5">
          {[48, 24, 28, 72].map((width) => (
            <Skeleton key={width} shape="block" width={width} height={12} />
          ))}
        </div>
        <ul>
          {NAMES.map((width, i) => (
            <li key={width}>
              {i > 0 && <RowSeparator />}
              <div className="flex h-[68px] items-center justify-between px-4">
                <div className="space-y-2.5">
                  <Skeleton shape="block" width={width} height={14} />
                  <Skeleton shape="block" width={96} height={12} />
                </div>
                <div className="flex flex-col items-end gap-2.5">
                  <Skeleton shape="block" width={32} height={12} />
                  <Skeleton shape="block" width={36} height={16} style={pill} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="hidden lg:block">
        <div className={`${COLUMNS} h-12 border-b border-border`}>
          {[48, 28, 32, 80, 64].map((width) => (
            <Skeleton key={width} shape="block" width={width} height={12} />
          ))}
        </div>
        {NAMES.map((width) => (
          <div key={width} className={`${COLUMNS} h-[55px] border-b border-border/50 last:border-0`}>
            <Skeleton shape="block" width={width} height={14} />
            <Skeleton shape="block" width={36} height={14} />
            <Skeleton shape="block" width={112} height={14} />
            <Skeleton shape="block" width={40} height={18} style={pill} />
          </div>
        ))}
      </div>
    </Surface>
  );
}

const COLUMNS = 'grid grid-cols-[27%_16%_18%_15%_1fr] items-center px-4';
