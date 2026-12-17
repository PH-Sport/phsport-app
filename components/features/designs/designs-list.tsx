'use client';

import { Eyebrow } from '@/components/ui/eyebrow';
import { Surface } from '@/components/ui/surface';
import { DeliveredFold, DesignRow } from '@/components/features/designs/design-row';
import { resolveDesigner, type DesignerLike } from '@/lib/utils/designer-display';
import { SEARCH_LIMIT, splitByDelivery } from '@/lib/utils/design-list';
import { getDesignContext } from '@/lib/types/design';
import type { Design } from '@/lib/types/design';
import type { DesignStatus } from '@/lib/types/filters';

/**
 * La lista de Diseños (fase D del plan de Mochi, 2026-12-01). Sustituye a la tabla
 * de seis columnas con orden por columna, «⋯» por fila y «Mostrar 10»: filas como
 * las de Semana, toda la fila abre la ficha (Editar y Eliminar están en su «⋯») y
 * la semana entera de una vez.
 *
 * Con «Todos», los pendientes arriba y los entregados plegados al pie. Con un
 * estado elegido o buscando, todo a la vista: eso es lo que se ha pedido ver.
 */
export function DesignsList({
  items,
  designers,
  searching,
  statusFilter,
  onOpenDetail,
}: {
  items: Design[];
  /** Quien reparte y, además, quien tiene alguno de estos diseños aunque ya no reparta. */
  designers: DesignerLike[];
  searching: boolean;
  statusFilter: DesignStatus | 'all';
  onOpenDetail: (designId: string) => void;
}) {
  const meta = (design: Design) => {
    const dz = resolveDesigner(design, designers);
    const who =
      dz.kind === 'active'
        ? dz.displayName
        : dz.kind === 'former'
          ? `${dz.name} (exmiembro)`
          : dz.kind === 'none' && 'Sin asignar';
    const what = design.player ? design.title : getDesignContext(design);
    return [what, who].filter(Boolean).join(' · ');
  };
  const row = (d: Design) => (
    <li key={d.id}>
      <DesignRow design={d} meta={meta(d)} onOpen={onOpenDetail} />
    </li>
  );

  const fold = !searching && statusFilter === 'all';
  const { pending, delivered } = splitByDelivery(items);
  // Buscando, la base ya las devuelve de la más reciente a la más antigua.
  const flat = searching ? items : [...pending, ...delivered];

  const count = searching
    ? items.length >= SEARCH_LIMIT
      ? `Los ${SEARCH_LIMIT} más recientes`
      : `${items.length} resultado${items.length !== 1 ? 's' : ''}`
    : `${items.length} diseño${items.length !== 1 ? 's' : ''}`;

  return (
    <Surface padded={false} className="py-2 md:p-md">
      <Eyebrow className="block px-3 pb-1 pt-2">{count}</Eyebrow>
      {fold ? (
        <>
          {pending.length > 0 ? (
            <ul>{pending.map(row)}</ul>
          ) : (
            <p className="px-3 py-3 text-sm text-muted-foreground">Nada pendiente esta semana.</p>
          )}
          <DeliveredFold count={delivered.length}>
            <ul>{delivered.map(row)}</ul>
          </DeliveredFold>
        </>
      ) : (
        <ul>{flat.map(row)}</ul>
      )}
    </Surface>
  );
}
