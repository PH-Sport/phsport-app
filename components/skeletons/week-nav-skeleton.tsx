import { Skeleton } from 'mochi-ui';

/**
 * El hueco del navegador de semanas (`WeekNav`), con su medida de verdad: más alto en el
 * móvil, donde sus botones son para el dedo. Las medidas llevan `!` porque el CSS de Mochi
 * gana a las clases sueltas.
 */
export function WeekNavSkeleton() {
  return (
    <Skeleton
      shape="block"
      width={274}
      height={42}
      className="!h-[54px] !w-[298px] md:!h-[42px] md:!w-[274px]"
      style={{ borderRadius: 'var(--mochi-radius-full)' }}
    />
  );
}
