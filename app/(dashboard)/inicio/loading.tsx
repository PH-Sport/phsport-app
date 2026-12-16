import { DashboardSkeleton } from '@/components/skeletons/dashboard-skeleton';
import { MyWeekSkeleton } from '@/components/skeletons/my-week-skeleton';
import { getServerAuth } from '@/lib/auth/get-server-auth';
import { deriveAccess, viewModeFor } from '@/lib/utils/access';

/**
 * Fallback de navegación (App Router): se muestra al instante al clicar el
 * enlace, mientras llega el RSC de /inicio. Elimina la sensación de "clic
 * muerto". Resuelve el rol en servidor (Fase 2, deduplicado vía React cache):
 * a quien recibe diseños Inicio le lleva a su Semana, así que ve ya el
 * esqueleto de allí y no el de una pantalla que no es la suya.
 */
export default async function Loading() {
  const { profile } = await getServerAuth();
  if (viewModeFor(profile) !== 'designer') return <DashboardSkeleton />;
  return <MyWeekSkeleton review={deriveAccess(profile).review} />;
}
