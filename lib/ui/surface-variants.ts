/**
 * Superficies iOS 26 — logica pura, sin React.
 *
 * Regla (spec §3 R2): en movil se agrupa por TONO, no por borde. A partir de
 * md: se restaura el aspecto de escritorio actual, que no entra en esta fase.
 */

export type SurfaceVariant = 'grouped' | 'plain';

/** Radio exterior de una superficie agrupada, en px. */
export const SURFACE_RADIUS_PX = 32;
/** Padding interior estandar de una superficie, en px. */
export const SURFACE_PADDING_PX = 16;

/**
 * Radio concentrico: el hijo comparte centro de curvatura con el padre.
 * radio_interior = radio_exterior - padding (spec §3 R4).
 */
export function concentricRadius(outer: number, padding: number, min = 4): number {
  return Math.max(min, outer - padding);
}

/** Escritorio: tarjeta con filo y sombra, con el radio de tarjeta de Mochi. */
const DESKTOP = 'md:border md:border-border md:bg-card md:rounded-surface md:shadow-raised';

export function surfaceClasses(variant: SurfaceVariant): string {
  // Con el fondo blanco (fase A de Mochi, 2026-12-01) agrupar solo por tono ya no
  // separa nada: la tarjeta lleva su filo y su sombra también en el móvil.
  const mobile =
    variant === 'grouped'
      ? 'bg-card rounded-surface overflow-hidden border border-border shadow-raised'
      : 'bg-transparent';
  return `${mobile} ${DESKTOP}`;
}
