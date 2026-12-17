'use client';

/**
 * La puerta del panel. Una cuenta sin rol —pendiente de que la acepten, o a la que se le ha
 * quitado el acceso— no lee nada de la base, así que en vez de la app vacía ve qué pasa con
 * ella. Cuando la aceptan, entra sola.
 */

import { useEffect } from 'react';
import { Button } from 'mochi-ui';
import { Loader2 } from 'lucide-react';
import { AuthHeading } from '@/components/features/auth/auth-heading';
import { AuthShell } from '@/components/features/auth/auth-shell';
import { AuthTextButton } from '@/components/features/auth/auth-text-button';
import { useAuth } from '@/lib/auth/auth-context';
import { useMyAccess } from '@/lib/hooks/use-my-access';
import { clearSwrCache } from '@/lib/swr/persistent-cache';
import { isStaff } from '@/lib/utils/access';

export function AccessGate({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  if (user && profile && !isStaff(profile)) return <NoAccess userId={user.id} email={user.email} />;
  return <>{children}</>;
}

function NoAccess({ userId, email }: { userId: string; email?: string }) {
  const { logout, refreshSession } = useAuth();
  const { data: access, error, mutate } = useMyAccess(userId);

  useEffect(() => {
    if (access === 'in') void refreshSession();
    // Lo que tuviera guardado en el aparato de cuando sí entraba.
    if (access === 'out') clearSwrCache();
  }, [access, refreshSession]);

  const leave = <AuthTextButton onClick={() => void logout()}>Cerrar sesión</AuthTextButton>;

  if (access === 'pending') {
    return (
      <AuthShell>
        <AuthHeading
          title="Solicitud enviada"
          // El correo, a la vista: si está mal escrito, mejor verlo aquí que al volver a entrar.
          subtitle={
            <>
              Entrarás en cuanto te acepten.
              <span className="mt-2 block text-sm [overflow-wrap:anywhere]">Tu correo: {email}</span>
            </>
          }
        />
        {leave}
      </AuthShell>
    );
  }

  if (access === 'rejected') {
    return (
      <AuthShell>
        <AuthHeading
          takeFocus
          title="No han aceptado tu solicitud"
          subtitle="Si es un error, vuelve a pedirlo con el mismo enlace."
        />
        <Button variant="accent" size="lg" fullWidth onClick={() => void logout()}>
          Ir a la entrada
        </Button>
      </AuthShell>
    );
  }

  if (access === 'out') {
    return (
      <AuthShell>
        <AuthHeading title="No tienes acceso" subtitle="Si es un error, habla con quien te invitó." />
        {leave}
      </AuthShell>
    );
  }

  if (error && !access) {
    return (
      <AuthShell>
        <AuthHeading title="No se ha podido comprobar tu acceso" subtitle="Revisa la conexión." />
        <Button variant="accent" size="lg" fullWidth onClick={() => void mutate()}>
          Reintentar
        </Button>
        {leave}
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="flex justify-center py-20" role="status" aria-label="Cargando">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    </AuthShell>
  );
}
