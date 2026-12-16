import { MyWeekSkeleton } from '@/components/skeletons/my-week-skeleton';
import { getServerAuth } from '@/lib/auth/get-server-auth';
import { deriveAccess } from '@/lib/utils/access';

/**
 * Fallback de navegación de /mi-semana (clic instantáneo). El perfil ya está leído (vía
 * React cache): hace falta para saber si la pantalla lleva la tarjeta de lo devuelto.
 */
export default async function Loading() {
  const { profile } = await getServerAuth();
  return <MyWeekSkeleton review={deriveAccess(profile).review} />;
}
