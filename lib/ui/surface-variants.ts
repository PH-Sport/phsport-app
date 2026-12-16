/**
 * Los recuadros de la app — lógica pura, sin React. Las medidas (esquina y sombra) son
 * las de Mochi: salen de sus variables en `tailwind.config.ts`.
 *
 * Tailwind lee este archivo por su nombre (`content`, en `tailwind.config.ts`): el resto
 * de `lib/` no lo mira, y una clase escrita en otro sitio de ahí no llega a los estilos.
 */

export type SurfaceVariant = 'grouped' | 'plain' | 'inset';

/*
 * La regla de esquinas de Mochi: dentro de una tarjeta, sus botones, sus pestañas y los
 * recuadros interiores no llevan la esquina que quieran, sino una acorde con la de fuera.
 */
const CLASSES: Record<SurfaceVariant, string> = {
  // Con el fondo blanco (fase A de Mochi, 2026-12-01) agrupar solo por tono ya no
  // separa nada: la tarjeta lleva su filo y su sombra también en el móvil.
  grouped:
    'overflow-hidden rounded-surface border border-border bg-card shadow-raised [--mochi-nested-radius:var(--mochi-radius-xl-control)]',
  // A sangre en el móvil; tarjeta desde md:.
  plain:
    'bg-transparent md:rounded-surface md:border md:border-border md:bg-card md:shadow-raised md:[--mochi-nested-radius:var(--mochi-radius-xl-control)]',
  // Dentro de una tarjeta o de una ventana: solo el filo. Una sombra dentro de otra se
  // leería como otra tarjeta encima.
  inset: 'rounded-nested border border-border',
};

export function surfaceClasses(variant: SurfaceVariant): string {
  return CLASSES[variant];
}
