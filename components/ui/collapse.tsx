'use client';

import { Presence } from 'mochi-ui';

interface CollapseProps {
  /** true → el contenido se despliega; false → se pliega. */
  open: boolean;
  children: React.ReactNode;
  /** Clases extra para el contenedor animado. */
  className?: string;
}

/**
 * Plegar y desplegar contenido secundario: consejos, entregados, apartados avanzados.
 *
 * Es `Presence` de Mochi con su hueco: al abrir, lo de debajo se desliza y el contenido
 * aparece; al cerrar, se desvanece mientras el hueco se cierra. El contenido se DESMONTA
 * al plegar (no solo se oculta). La flecha que lo acompaña es `Turn`.
 */
export function Collapse({ open, children, className }: CollapseProps) {
  return (
    <Presence show={open} collapse className={className}>
      {children}
    </Presence>
  );
}
