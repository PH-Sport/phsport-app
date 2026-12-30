import { ReviewSkeleton } from '@/components/skeletons/review-skeleton';

/** Fallback de navegación de /revision (clic instantáneo). */
export default function Loading() {
  return <ReviewSkeleton />;
}
