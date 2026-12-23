'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { EmptyState } from '@/components/ui/empty-state';
import { PageContainer } from '@/components/ui/page-container';
import { useAuth } from '@/lib/auth/auth-context';
import { homeFor, viewModeFor } from '@/lib/utils/access';
import { canEnterRoute, isPlayerLink } from '@/lib/utils/navigation';
import { RouteSkeleton } from './route-skeleton';

/**
 * Saca de una pantalla a quien no es de su departamento y lo manda a su casa.
 * Un solo sitio para todas las rutas del panel, en vez de una guarda por
 * página: con dos departamentos, la página que se olvidara la guarda quedaba
 * abierta. La base ya impide leer los datos; esto evita enseñar la pantalla.
 *
 * El enlace de un jugador es la excepción (P4.7 de la auditoría de cierre,
 * 2026-12-04): se reenvía, y a quien lo abre sin ser de Agentes mandarlo a su
 * inicio sin más parece un fallo. Ve «No tienes acceso a esta ficha», sin decir de
 * quién es, y un botón para volver.
 *
 * Mientras la sesión resuelve, deja pasar: cada página pinta su esqueleto.
 */
export function DepartmentGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const router = useRouter();
  const { profile, access, status } = useAuth();
  const denied = status !== 'INITIALIZING' && !!profile && !canEnterRoute(pathname, access);
  const explain = denied && isPlayerLink(pathname);
  const home = homeFor(viewModeFor(profile));

  useEffect(() => {
    if (denied && !explain) router.replace(home);
  }, [denied, explain, home, router]);

  if (explain) {
    return (
      <PageContainer maxWidth="md">
        <EmptyState
          title="No tienes acceso a esta ficha"
          actionLabel="Volver al inicio"
          onAction={() => router.replace(home)}
        />
      </PageContainer>
    );
  }
  // Vacío, menos en Inicio, donde sigue el esqueleto de su casa hasta que llega.
  if (denied) return <RouteSkeleton />;
  return <>{children}</>;
}
