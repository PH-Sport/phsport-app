import { PageContainer } from '@/components/ui/page-container';
import { Skeleton } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';

/**
 * Skeleton de /mi-semana — espeja el layout real: una placa «Pendientes» con
 * filas internas (punto + identidad + fecha + acción) y la placa «Entregadas»
 * con sus grupos por semana plegados. No son tarjetas sueltas.
 */
export function MyWeekSkeleton() {
  return (
    <PageContainer>
      {/* Header: título (sin acciones). Sin subtítulo: la página ya no lo tiene. */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <Skeleton shape="block" width={176} height={36} />
        </div>
      </div>

      <div className="space-y-4">
        {/* Placa Pendientes — lista que se toca, misma caja que el contenido */}
        <Surface as="section" variant="grouped">
          <div className="mb-2 flex items-center gap-2">
            <Skeleton shape="block" width={112} height={20} />
            <Skeleton shape="block" width={28} height={20} style={{ borderRadius: 'var(--mochi-radius-full)' }} />
          </div>
          <ul className="-mx-2 space-y-1">
            {[...Array(4)].map((_, i) => (
              <li key={i} className="flex items-center gap-3 rounded-xl px-2 py-2">
                <Skeleton shape="circle" size={8} />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton shape="block" width={192} height={16} />
                  <Skeleton shape="block" width={128} height={12} />
                </div>
                <Skeleton shape="block" width={80} height={12} />
                <Skeleton shape="block" width={96} height={32} />
              </li>
            ))}
          </ul>
        </Surface>

        {/* Placa Entregadas — grupos por semana plegados */}
        <Surface as="section">
          <div className="flex items-center gap-2">
            <Skeleton shape="block" width={112} height={20} />
            <Skeleton shape="block" width={28} height={20} style={{ borderRadius: 'var(--mochi-radius-full)' }} />
          </div>
          <div className="mt-2 space-y-1">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="-mx-2 flex items-center gap-2 rounded-xl px-2 py-2">
                <Skeleton shape="block" width={16} height={16} />
                <Skeleton shape="block" width={128} height={16} style={{ flex: '1 1 0%' }} />
                <Skeleton shape="block" width={24} height={12} />
              </div>
            ))}
          </div>
        </Surface>
      </div>
    </PageContainer>
  );
}
