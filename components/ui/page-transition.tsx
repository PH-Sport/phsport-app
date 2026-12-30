'use client';

import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { cn } from '@/lib/utils';
import { cameFromSystemBack } from '@/lib/utils/system-back';
import { useSkeletonRelay } from './skeleton-fade';

interface PageTransitionProps {
  children: ReactNode;
  loading: boolean;
  /** Tiene que ir dentro de un `SkeletonFade`; las de `components/skeletons` ya lo llevan. */
  skeleton: ReactNode;
  /**
   * Si es una pantalla entera: entra con un fundido aunque no haya habido silueta. Un trozo de una
   * pantalla que ya se ve, `false`: solo se funde si releva a la suya. Una por pantalla.
   */
  entrance?: boolean;
  /** Si releva a la silueta de su `loading.tsx`. La pantalla entera, siempre; un trozo, si lo tiene propio. */
  route?: boolean;
  /** `span` donde solo cabe texto. */
  as?: 'div' | 'span';
  className?: string;
}

/**
 * La entrada de una pantalla: un fundido corto al cambiar de sección, o al relevar a su silueta.
 *
 * El contenido sale en el primer fotograma y ya a medias (`.content-in`, en `globals.css`): el
 * fundido suaviza, no hace esperar. Que no parta de vacío es lo importante: así era hasta el
 * 2026-12-23, y al cambiar de pestaña eran 130 ms en blanco que Mario notaba como una pausa. Sin
 * ninguno, salía de golpe (lo dijo el 2026-12-30).
 *
 * Volviendo atrás con el gesto del iPhone no hay fundido: ver `system-back.ts`.
 *
 * @example
 * <PageTransition loading={loading} skeleton={<DesignsSkeleton />}>
 *   <Content />
 * </PageTransition>
 */
export function PageTransition({
  children,
  loading,
  skeleton,
  entrance = true,
  route = entrance,
  as: Tag = 'div',
  className,
}: PageTransitionProps) {
  const box = useRef<HTMLElement>(null);
  const content = useRef<HTMLElement>(null);
  // Se decide al montarse: si cambiara después, el fundido saltaría a media visita.
  const [plain] = useState(() => !entrance || (!loading && cameFromSystemBack()));
  useSkeletonRelay(box, content, !loading, route);
  return (
    <Tag ref={box as RefObject<never>} data-relay="" className={cn('relative', Tag === 'span' && 'block', className)}>
      {loading ? (
        skeleton
      ) : (
        <Tag
          key="content"
          ref={content as RefObject<never>}
          className={cn(Tag === 'span' && 'block', !plain && 'content-in') || undefined}
        >
          {children}
        </Tag>
      )}
    </Tag>
  );
}
