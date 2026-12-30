import { SkeletonFade } from '@/components/ui/skeleton-fade';
import { CampogramaViewSkeleton } from '@/components/skeletons/campograma-skeleton';

/**
 * Fallback de navegación de Campo y Lista (clic instantáneo). Solo la vista: el título,
 * las categorías y el buscador los pone el layout, que ya está a la vista.
 */
export default function Loading() {
  return (
    <SkeletonFade>
      <CampogramaViewSkeleton />
    </SkeletonFade>
  );
}
