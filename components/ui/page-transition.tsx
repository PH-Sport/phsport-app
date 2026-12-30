'use client';

import { useState, type ReactNode } from 'react';
import { cameFromSystemBack } from '@/lib/utils/system-back';

interface PageTransitionProps {
  children: ReactNode;
  loading: boolean;
  skeleton: ReactNode;
}

/**
 * La entrada de una pantalla: un fundido corto al cambiar de sección, o al relevar a su esqueleto.
 *
 * El contenido sale en el primer fotograma y ya a medias (`.content-in`, en `globals.css`): el
 * fundido suaviza, no hace esperar. Que no parta de vacío es lo importante: así era hasta el
 * 2026-12-23, y al cambiar de pestaña eran 130 ms en blanco que Mario notaba como una pausa. Sin
 * ninguno, salía de golpe (lo dijo el 2026-12-30).
 *
 * Volviendo atrás con el gesto del iPhone no hay fundido: ver `system-back.ts`.
 *
 * @example
 * <PageTransition loading={loading} skeleton={<Skeleton />}>
 *   <Content />
 * </PageTransition>
 */
export function PageTransition({ children, loading, skeleton }: PageTransitionProps) {
  // Se decide al montarse: si cambiara después, el fundido saltaría a media visita.
  const [plain] = useState(() => !loading && cameFromSystemBack());
  if (loading) return <div key="skeleton">{skeleton}</div>;
  return (
    <div key="content" className={plain ? undefined : 'content-in'}>
      {children}
    </div>
  );
}
