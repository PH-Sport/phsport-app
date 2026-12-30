import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { Skeleton } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';

/**
 * Esqueleto del cuerpo de la ficha de un diseño mientras carga. Espeja la ficha de
 * Mochi (fase C, 2026-12-01): la línea de estado y entrega, la imagen y la tarjeta
 * del diseñador. El título y los botones los pone la propia ventana de Mochi.
 *
 * La imagen solo existe para quien ya tiene Revisión: a los demás el hueco les
 * reservaba media pantalla que al llegar el diseño desaparecía.
 */
export function DesignDetailSkeleton({ withImage }: { withImage: boolean }) {
  return (
    <SkeletonFade className="space-y-4">
      {/* Estado y entrega */}
      <div className="flex h-6 items-center gap-3">
        <Skeleton shape="block" width={96} height={24} style={{ borderRadius: 'var(--mochi-radius-full)' }} />
        <Skeleton shape="block" width={144} height={16} />
      </div>

      {withImage && (
        <Skeleton
          shape="block"
          height="auto"
          style={{ aspectRatio: '4 / 5', maxHeight: '46vh', borderRadius: 'var(--mochi-nested-radius)' }}
        />
      )}

      {/* Diseñador */}
      <Surface variant="inset" padded={false} className="px-4">
        <div className="flex min-h-14 items-center justify-between py-2">
          <Skeleton shape="block" width={80} height={16} />
          <Skeleton shape="block" width={128} height="var(--mochi-select-height-sm)" style={{ borderRadius: 'var(--mochi-radius-full)' }} />
        </div>
      </Surface>
    </SkeletonFade>
  );
}

/** El partido, debajo del título: una línea; en el móvil casi siempre son dos. */
export function DesignDetailSubtitleSkeleton() {
  return (
    <SkeletonFade as="span" className="block">
      <span className="flex h-5 items-center">
        <Skeleton shape="block" width={208} height={14} />
      </span>
      <span className="flex h-5 items-center sm:hidden">
        <Skeleton shape="block" width={112} height={14} />
      </span>
    </SkeletonFade>
  );
}

/** El botón del pie. */
export function DesignDetailActionSkeleton() {
  return (
    <SkeletonFade>
      <Skeleton shape="block" height="var(--mochi-button-height-md)" style={{ borderRadius: 'var(--mochi-radius-full)' }} />
    </SkeletonFade>
  );
}
