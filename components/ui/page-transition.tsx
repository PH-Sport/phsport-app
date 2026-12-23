'use client';

import { useState, type ReactNode } from 'react';

interface PageTransitionProps {
  children: ReactNode;
  loading: boolean;
  skeleton: ReactNode;
}

/**
 * Relevo entre el esqueleto de una pantalla y su contenido, sin esperas ni movimiento.
 *
 * Con los datos ya a mano, la pantalla sale entera en el primer fotograma. Hasta el
 * 2026-12-23 entraba siempre con un fundido desde vacío, y al cambiar de pestaña eso eran
 * 130 ms en blanco en cada visita (y en Safari un parpadeo al acabar): Mario lo notaba como
 * una pausa. No vuelvas a poner aquí una entrada: las pestañas del iPhone tampoco la tienen.
 *
 * Solo si ha llegado a verse el esqueleto, el contenido se aclara encima (`.content-in`, en
 * `globals.css`), y parte de medio visible para que no haya un hueco entre los dos.
 *
 * @example
 * <PageTransition loading={loading} skeleton={<Skeleton />}>
 *   <Content />
 * </PageTransition>
 */
export function PageTransition({ children, loading, skeleton }: PageTransitionProps) {
  const [startedLoading] = useState(loading);
  if (loading) return <div key="skeleton">{skeleton}</div>;
  return (
    <div key="content" className={startedLoading ? 'content-in' : undefined}>
      {children}
    </div>
  );
}
