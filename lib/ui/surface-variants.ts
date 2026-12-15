/**
 * Superficies iOS 26 — logica pura, sin React.
 *
 * Regla (spec §3 R2): en movil se agrupa por TONO, no por borde. A partir de
 * md: se restaura el aspecto de escritorio actual, que no entra en esta fase.
 */

export type SurfaceVariant = 'grouped' | 'plain';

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
