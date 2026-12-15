import { Skeleton } from 'mochi-ui';
import { PageContainer } from '@/components/ui/page-container';

/** Skeleton de /campograma: el título y el campo, de pie o tumbado como el de verdad. */
export function CampogramaSkeleton() {
  return (
    <PageContainer>
      <Skeleton shape="block" width={192} height={36} />
      {/* El alto sale de la proporción (`height="auto"`). Los anchos llevan `!` porque el CSS de
          Mochi pone el ancho y el ancho máximo del bloque y gana a las clases sueltas. */}
      <Skeleton
        shape="block"
        height="auto"
        className="mx-auto aspect-[3/4] !max-w-[620px] lg:aspect-[3/2] lg:!w-[min(100%,calc((100dvh-300px)*1.5))] lg:!max-w-none"
        style={{ borderRadius: 32 }}
      />
    </PageContainer>
  );
}
