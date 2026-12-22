import { MarketSkeleton } from '@/components/skeletons/market-skeleton';

/** Fallback de navegación de /mercado (clic instantáneo). */
export default function Loading() {
  return <MarketSkeleton />;
}
