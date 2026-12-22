import { cookies } from 'next/headers';
import { DashboardSkeleton } from '@/components/skeletons/dashboard-skeleton';
import { MyWeekSkeleton } from '@/components/skeletons/my-week-skeleton';
import { getServerAuth } from '@/lib/auth/get-server-auth';
import { deriveAccess, viewModeFor } from '@/lib/utils/access';
import { HOME_ALERTS_COOKIE, parseHomeAlertsHeight } from '@/lib/utils/home-alerts';

/**
 * Fallback de navegación (App Router): se muestra al instante al clicar el
 * enlace, mientras llega el RSC de /inicio. Elimina la sensación de "clic
 * muerto". Resuelve el rol en servidor (Fase 2, deduplicado vía React cache):
 * a quien recibe diseños Inicio le lleva a su Semana, así que ve ya el
 * esqueleto de allí y no el de una pantalla que no es la suya.
 */
export default async function Loading() {
  const { profile } = await getServerAuth();
  if (viewModeFor(profile) !== 'designer') {
    const alertsHeight = parseHomeAlertsHeight((await cookies()).get(HOME_ALERTS_COOKIE)?.value);
    return <DashboardSkeleton alertsHeight={alertsHeight} />;
  }
  return <MyWeekSkeleton review={deriveAccess(profile).review} />;
}
