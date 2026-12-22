'use client';

import type { ComponentType } from 'react';
import { usePathname } from 'next/navigation';
import { CampogramaSkeleton } from '@/components/skeletons/campograma-skeleton';
import { DashboardSkeleton } from '@/components/skeletons/dashboard-skeleton';
import { DesignerDetailSkeleton } from '@/components/skeletons/designer-detail-skeleton';
import { DesignsSkeleton } from '@/components/skeletons/designs-skeleton';
import { HelpPageSkeleton } from '@/components/skeletons/help-skeleton';
import { MarketSkeleton } from '@/components/skeletons/market-skeleton';
import { MyWeekSkeleton } from '@/components/skeletons/my-week-skeleton';
import { ReviewSkeleton } from '@/components/skeletons/review-skeleton';
import { SettingsPageSkeleton } from '@/components/skeletons/settings-skeleton';
import { TeamSkeleton } from '@/components/skeletons/team-skeleton';
import { useAuth } from '@/lib/auth/auth-context';
import { viewModeFor } from '@/lib/utils/access';
import { routeSkeletonFor, type RouteSkeletonKey } from '@/lib/utils/route-skeleton';

const SKELETONS: Record<Exclude<RouteSkeletonKey, 'inicio'>, ComponentType> = {
  'mi-semana': OwnWeekSkeleton,
  semana: TeamSkeleton,
  'semana-persona': DesignerDetailSkeleton,
  disenos: DesignsSkeleton,
  revision: ReviewSkeleton,
  campograma: CampogramaSkeleton,
  mercado: MarketSkeleton,
  ajustes: SettingsPageSkeleton,
  ayuda: HelpPageSkeleton,
};

function OwnWeekSkeleton() {
  return <MyWeekSkeleton review={useAuth().access.review} />;
}

/**
 * El esqueleto de la pantalla en el HTML del servidor, mientras la app arranca. Con mala
 * cobertura son unos dos segundos y medio en los que el centro salía vacío.
 *
 * Solo depende de la dirección y del perfil que ya trae el servidor: nada de la caché del
 * navegador, de la hora ni del ancho, o el primer pintado del cliente no coincidiría.
 */
export function RouteSkeleton({ homeAlertsHeight }: { homeAlertsHeight?: number }) {
  const pathname = usePathname() ?? '';
  const { profile, access } = useAuth();
  const key = profile ? routeSkeletonFor(pathname, access, viewModeFor(profile)) : null;
  if (!key) return null;
  if (key === 'inicio') return <DashboardSkeleton alertsHeight={homeAlertsHeight} />;
  const Skeleton = SKELETONS[key];
  return <Skeleton />;
}
