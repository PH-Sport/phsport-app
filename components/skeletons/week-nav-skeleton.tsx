import { Skeleton } from 'mochi-ui';

/**
 * El hueco del navegador de semanas (`WeekNav`), con su medida de verdad: más ancho en el
 * móvil, donde sus flechas son para el dedo. Lleva `!` porque el CSS de Mochi gana a las
 * clases sueltas.
 */
export function WeekNavSkeleton() {
  return (
    <Skeleton
      shape="block"
      width={258}
      height="var(--mochi-button-height-md)"
      className="md:!w-[242px]"
      style={{ borderRadius: 'var(--mochi-radius-full)' }}
    />
  );
}
