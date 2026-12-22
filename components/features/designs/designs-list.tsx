'use client';

import { Eyebrow } from '@/components/ui/eyebrow';
import { RowSeparator } from '@/components/ui/row';
import { Surface } from '@/components/ui/surface';
import { DeliveredFold, DesignRow } from '@/components/features/designs/design-row';
import { resolveDesigner, type DesignerLike } from '@/lib/utils/designer-display';
import { splitByDelivery } from '@/lib/utils/design-list';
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
  count,
  statusFilter,
  onOpenDetail,
}: {
  items: Design[];
  /** Quien reparte y, además, quien tiene alguno de estos diseños aunque ya no reparta. */
  designers: DesignerLike[];
  searching: boolean;
  /** «12 diseños». En el móvil va arriba, con los mandos. */
  count: string;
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
  const row = (d: Design, i: number) => (
    <li key={d.id} className="px-1 md:px-0">
      {/* Donde empieza el nombre: 12 de la fila, 8 del punto y 12 de hueco. */}
      {i > 0 && <RowSeparator inset={32} />}
      <DesignRow design={d} meta={meta(d)} onOpen={onOpenDetail} />
    </li>
  );

  const fold = !searching && statusFilter === 'all';
  const { pending, delivered } = splitByDelivery(items);
  // Buscando, la base ya las devuelve de la más reciente a la más antigua.
  const flat = searching ? items : [...pending, ...delivered];

  return (
    // En el móvil, sobre el fondo y de borde a borde: el recuadro se llevaba 32 px de ancho.
    <Surface variant="plain" padded={false} className="-mx-4 sm:-mx-6 md:mx-0 md:p-md">
      <Eyebrow className="hidden px-3 pb-1 pt-2 md:block">{count}</Eyebrow>
      {fold ? (
        <>
          {pending.length > 0 ? (
            <ul>{pending.map(row)}</ul>
          ) : (
            <p className="px-4 py-3 text-sm text-muted-foreground md:px-3">Nada pendiente esta semana.</p>
          )}
          <div className="px-1 md:px-0">
            <DeliveredFold count={delivered.length}>
              <ul className="-mx-1 md:mx-0">{delivered.map(row)}</ul>
            </DeliveredFold>
          </div>
        </>
      ) : (
        <ul>{flat.map(row)}</ul>
      )}
    </Surface>
  );
}
