import { Skeleton } from 'mochi-ui';
import { PageContainer } from '@/components/ui/page-container';
import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { cn } from '@/lib/utils';

/**
 * En el ordenador, la imagen a la izquierda y los datos con los botones a la derecha
 * (P2.2), en un alto que cabe en la ventana: lo de fuera es la cabecera y los márgenes
 * de la página, y la demostración suma su aviso. Con tope arriba, para que en una
 * pantalla grande no quede una franja gris encima y debajo de la imagen; y abajo, para
 * que en una ventana muy baja la imagen siga viéndose.
 */
export const REVIEW_COLUMNS =
  'lg:grid lg:max-w-none lg:min-h-[24rem] lg:max-h-[52rem] lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[minmax(0,1fr)_auto] lg:gap-x-6 lg:gap-y-5';
export const REVIEW_COLUMNS_HEIGHT = 'lg:h-[calc(100dvh-9.25rem)]';

/**
 * Skeleton de /revision. Las medidas van en `style` y no en clases: las reglas de Mochi
 * para el hueco pesan más que una clase suelta y la taparían.
 */
export function ReviewSkeleton() {
  return (
    <SkeletonFade>
      <PageContainer maxWidth="5xl">
        {/* El alto del título con su frase, que en el móvil ocupa dos líneas. */}
        <div className="h-[4.5rem] space-y-2 md:h-[3.75rem]">
          <Skeleton shape="block" width={160} height={32} />
          <Skeleton shape="block" width="60%" height={16} />
        </div>
        <div className={cn('mx-auto w-full max-w-xl space-y-4 lg:space-y-0', REVIEW_COLUMNS, REVIEW_COLUMNS_HEIGHT)}>
          {/* La tarjeta: en el móvil lleva debajo de la imagen el nombre, el partido y la entrega. */}
          <div className="overflow-hidden rounded-[var(--mochi-radius-lg)] border border-border lg:row-span-2 lg:h-full lg:border-0">
            <Skeleton
              shape="block"
              height="auto"
              className="max-h-[46dvh] md:max-h-[56vh] lg:!h-full lg:!max-h-none"
              style={{ aspectRatio: '4 / 5', borderRadius: 0 }}
            />
            <div className="p-md sm:p-lg lg:hidden">
              <div className="flex h-[68px] flex-col justify-between py-1">
                <Skeleton shape="block" width="60%" height={20} />
                <Skeleton shape="block" width="45%" height={14} />
                <Skeleton shape="block" width="70%" height={12} />
              </div>
            </div>
          </div>
          <div className="hidden space-y-3 lg:block">
            <Skeleton shape="block" width="75%" height={28} />
            <Skeleton shape="block" width="50%" height={18} />
          </div>
          {/* `flex: 1 1 0` a mano: el hueco de Mochi trae `flex: none` y ancho del
              100 %, así que dos en fila no se reparten la línea: la segunda se sale
              por la derecha, el móvil ve una página el doble de ancha, se aleja para
              que quepa y la barra de abajo desaparece hasta que llega el feed. */}
          <div className="flex gap-3 lg:mb-7 lg:grid">
            <Skeleton shape="block" height="var(--mochi-button-height-md)" style={{ flex: '1 1 0', borderRadius: 'var(--mochi-radius-full)' }} />
            <Skeleton shape="block" height="var(--mochi-button-height-md)" style={{ flex: '1 1 0', borderRadius: 'var(--mochi-radius-full)' }} />
          </div>
        </div>
      </PageContainer>
    </SkeletonFade>
  );
}
