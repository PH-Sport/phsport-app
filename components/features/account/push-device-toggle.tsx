'use client';

import { useState } from 'react';
import { toast } from '@/components/ui/toast';
import { Smartphone } from 'lucide-react';
import { Switch } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';
import { usePush } from '@/lib/push/push-context';
import { canReceivePush } from '@/lib/push/device';
import { VAPID_PUBLIC_KEY } from '@/lib/push/vapid';
import { isIOS, isStandalone } from '@/lib/hooks/use-install';
import { hasEmail } from '@/lib/utils/push-rules';
import type { NotificationPreferences } from '@/lib/utils/notification-preferences';

/**
 * Activar los avisos en este aparato (permiso del sistema y suscripción), distinto
 * de «qué avisos quiero», que es la rejilla de abajo y vale para toda la cuenta.
 */
export function PushDeviceToggle({
  onPreferencesChange,
}: {
  /** Activar o apagar cambia también el correo: la rejilla tiene que enterarse. */
  onPreferencesChange: (next: NotificationPreferences) => void;
}) {
  const { notices, device, otherDevice, activate, deactivate } = usePush();
  const [pending, setPending] = useState(false);
  const active = device === 'active';

  const handleToggle = async () => {
    setPending(true);
    try {
      if (active) {
        const { preferences } = await deactivate();
        if (preferences) onPreferencesChange(preferences);
        toast.success(
          preferences && hasEmail(notices) ? 'Avisos apagados aquí. Te llegarán por correo' : 'Avisos apagados aquí'
        );
      } else {
        const { result, preferences } = await activate();
        if (preferences) onPreferencesChange(preferences);
        if (result === 'active') toast.success('Avisos activados aquí');
        else if (result === 'failed') toast.error('No se han podido activar. Inténtalo de nuevo.');
      }
    } catch {
      toast.error('No se ha podido guardar el cambio. Inténtalo de nuevo.');
    } finally {
      setPending(false);
    }
  };

  let unavailable: string | null = null;
  if (isIOS() && !isStandalone()) {
    unavailable = 'Antes, añade la app a tu pantalla de inicio: arriba, en «Instalar».';
  } else if (VAPID_PUBLIC_KEY.length === 0) {
    unavailable = 'Esta versión no tiene avisos.';
  } else if (!canReceivePush()) {
    unavailable = 'Este navegador no admite avisos.';
  } else if (device === 'error') {
    unavailable = 'No se ha podido comprobar. Cierra la app y vuelve a abrirla.';
  } else if (device === 'blocked') {
    unavailable = 'Bloqueados. Actívalos en los ajustes del teléfono: Notificaciones → PHSPORT → Permitir.';
  }

  return (
    <Surface variant="inset">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-nested bg-muted text-muted-foreground">
            <Smartphone className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-medium text-foreground">Avisos en este dispositivo</h3>
            <p className="text-xs text-muted-foreground">
              {unavailable ??
                (otherDevice ? `Ya te llegan a tu ${otherDevice}.` : 'Te llegan aunque la app esté cerrada.')}
            </p>
          </div>
        </div>
        {!unavailable && (
          <Switch
            checked={active}
            disabled={pending || device === 'checking'}
            onCheckedChange={handleToggle}
            aria-label="Avisos en este dispositivo"
          />
        )}
      </div>
    </Surface>
  );
}
