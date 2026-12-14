import { PageContainer } from '@/components/ui/page-container';
import { Skeleton } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';

/**
 * Skeleton de /disenos — espeja la barra de filtros única (búsqueda +
 * selectores en la misma superficie) y la tabla (recuento + 6 columnas con
 * anchos fijos, más la lista en móvil). Sin Cards de búsqueda/filtros sueltas.
 */
export function DesignsSkeleton() {
  return (
    <PageContainer>
      {/* Header: título · tabs + crear. Sin subtítulo: la página ya no lo tiene. */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <Skeleton shape="block" width={128} height={36} />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton shape="block" width={176} height={36} />
          <Skeleton shape="block" width={144} height={40} />
        </div>
      </div>

      {/* Barra de filtros única: búsqueda + selectores en una superficie */}
      <Surface variant="plain" padded={false} className="md:p-md">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <Skeleton shape="block" height={40} style={{ flex: '1 1 0%', minWidth: 0 }} />
          {/* El `!` del ancho del ordenador gana al 100 % que Mochi da a `block`: sin él,
              en la fila del ordenador cada hueco ocuparía la fila entera. */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:flex xl:items-center">
            <Skeleton shape="block" height={40} className="xl:!w-[150px]" />
            <Skeleton shape="block" height={40} className="xl:!w-[185px]" />
            <Skeleton shape="block" height={40} className="xl:!w-[130px]" />
            <Skeleton shape="block" height={40} className="xl:!w-[130px]" />
          </div>
        </div>
      </Surface>

      {/* Tabla */}
      <Surface padded={false} className="py-md md:p-md">
        {/* Barra superior: recuento + items por página */}
        <div className="flex items-center justify-between gap-4 px-2 pb-2 pt-1">
          <Skeleton shape="block" width={96} height={16} />
          <div className="hidden items-center gap-2 sm:flex">
            <Skeleton shape="block" width={56} height={16} />
            <Skeleton shape="block" width={72} height={32} />
          </div>
        </div>

        {/* Móvil: lista de filas — sin space-y, como la lista real (separa el hairline) */}
        <ul className="md:hidden">
          {[...Array(6)].map((_, i) => (
            <li key={i} className="rounded-xl px-2 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton shape="block" width={160} height={16} />
                  <Skeleton shape="block" width={192} height={12} />
                </div>
                <Skeleton shape="block" width={32} height={32} />
              </div>
              <div className="mt-2 flex items-center justify-between">
                <Skeleton shape="block" width={80} height={24} style={{ borderRadius: 'var(--mochi-radius-full)' }} />
                <Skeleton shape="block" width={96} height={14} />
              </div>
            </li>
          ))}
        </ul>

        {/* Desktop: tabla de 6 columnas */}
        <div className="hidden md:block">
          {/* Cabecera */}
          <div className="flex items-center border-b border-border px-2 py-3">
            <div className="w-[20%] pr-3">
              <Skeleton shape="block" width={64} height={14} />
            </div>
            <div className="w-[28%] pr-3">
              <Skeleton shape="block" width={80} height={14} />
            </div>
            <div className="w-[13%] pr-3">
              <Skeleton shape="block" width={64} height={14} />
            </div>
            <div className="w-[12%] pr-3">
              <Skeleton shape="block" width={56} height={14} />
            </div>
            <div className="w-[16%] pr-3">
              <Skeleton shape="block" width={96} height={14} />
            </div>
            <div className="flex w-[11%] justify-end">
              <Skeleton shape="block" width={56} height={14} />
            </div>
          </div>
          {/* Filas */}
          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className="flex items-center border-b border-border px-2 py-3 last:border-0"
            >
              <div className="w-[20%] pr-3">
                <Skeleton shape="block" width={96} height={16} />
              </div>
              <div className="w-[28%] space-y-1.5 pr-3">
                <Skeleton shape="block" width={128} height={16} />
                <Skeleton shape="block" width={96} height={12} />
              </div>
              <div className="flex w-[13%] items-center gap-2 pr-3">
                <Skeleton shape="circle" size={24} />
                <Skeleton shape="block" width={48} height={16} />
              </div>
              <div className="w-[12%] pr-3">
                <Skeleton shape="block" width={80} height={24} style={{ borderRadius: 'var(--mochi-radius-full)' }} />
              </div>
              <div className="flex w-[16%] items-center gap-2 pr-3">
                <Skeleton shape="circle" size={8} />
                <div className="space-y-1">
                  <Skeleton shape="block" width={56} height={14} />
                  <Skeleton shape="block" width={40} height={12} />
                </div>
              </div>
              <div className="flex w-[11%] justify-end">
                <Skeleton shape="block" width={32} height={32} />
              </div>
            </div>
          ))}
        </div>
      </Surface>
    </PageContainer>
  );
}
