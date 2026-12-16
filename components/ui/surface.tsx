import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { surfaceClasses, type SurfaceVariant } from '@/lib/ui/surface-variants';

interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  /**
   * 'grouped' = la tarjeta. 'plain' = a sangre en el móvil y tarjeta en el ordenador.
   * 'inset' = un recuadro dentro de una tarjeta o de una ventana.
   */
  variant?: SurfaceVariant;
  /**
   * Relleno interior. Desactívalo cuando las filas de dentro ya traigan el suyo.
   * 'rows' = una lista de filas que se resaltan: 8 px de margen, y la esquina de la fila
   * comparte centro con la de la tarjeta.
   */
  padded?: boolean | 'rows';
  as?: 'div' | 'section';
  children?: ReactNode;
}

const PADDING: Record<SurfaceVariant, string> = {
  grouped: 'p-md sm:p-lg',
  // Solo en el ordenador: en el móvil el relleno lo pone cada fila.
  plain: 'md:p-lg',
  inset: 'p-md',
};

/** 32 − 8 = 24: la tabla de «Esquinas anidadas» de la guía de Mochi. */
const ROWS = 'p-xs [--mochi-nested-radius:calc(var(--mochi-radius-xl)_-_0.5rem)]';

/**
 * El recuadro de la app, el único: blanco, con filo, sombra suave y la esquina de tarjeta
 * de Mochi, que no trae un componente de tarjeta propio. Nadie dibuja otro a mano.
 *
 * No lleva NUNCA glass: es capa de contenido, no funcional (spec §3 R1).
 */
export function Surface({
  variant = 'grouped',
  padded = true,
  as: Tag = 'div',
  className,
  ...props
}: SurfaceProps) {
  return (
    <Tag
      className={cn(surfaceClasses(variant), padded === 'rows' ? ROWS : padded && PADDING[variant], className)}
      {...props}
    />
  );
}
