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
    <div className="space-y-4">
      {/* Estado y entrega */}
      <div className="flex items-center gap-3">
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
      <Surface variant="inset" padded={false} className="flex min-h-14 items-center justify-between px-4">
        <Skeleton shape="block" width={80} height={16} />
        <Skeleton shape="block" width={128} height={36} style={{ borderRadius: 'var(--mochi-radius-full)' }} />
      </Surface>
    </div>
  );
}
