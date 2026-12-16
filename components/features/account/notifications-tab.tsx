'use client';

import { Switch } from 'mochi-ui';
import { Surface } from '@/components/ui/surface';
import { Mail, Smartphone } from 'lucide-react';
import type {
  NotificationChannel,
  NotificationEvent,
  NotificationPreferences,
} from '@/lib/utils/notification-preferences';
import { usePush } from '@/lib/push/push-context';
import { emailShown, hasEmail } from '@/lib/utils/push-rules';
import { PushDeviceToggle } from './push-device-toggle';

interface NotificationsTabProps {
  preferences: NotificationPreferences;
  onToggle: (channel: NotificationChannel, type: NotificationEvent) => void;
  onReplace: (next: NotificationPreferences) => void;
}

interface EventRow {
  type: NotificationEvent;
  label: string;
  /** Solo si el nombre no basta. */
  description?: string;
  /** El aviso no se manda por correo: en esa columna no hay nada que encender. */
  noEmail?: boolean;
}

const EVENT_ROWS: EventRow[] = [
  {
    type: 'assignment',
    label: 'Te asignan un diseño',
  },
  // Sustituye a «Cambios de Estado», que no controlaba ningún aviso (P3.2,
  // 2026-12-04). Apaga o enciende los dos de revisión a la vez. Sin correo:
  // la base no los manda por ahí (`notify_user_email` se salta `review_request`
  // y `review_result`), y un interruptor que no hace nada es lo que se quitaba.
  {
    type: 'review',
    label: 'Revisiones',
    description: 'Lo que te toca revisar y la respuesta a tus diseños',
    noEmail: true,
  },
  {
    type: 'upcomingDeadlines',
    label: 'Entregas a punto de vencer',
  },
];

export function NotificationsTab({ preferences, onToggle, onReplace }: NotificationsTabProps) {
  const { notices, ready, hasLiveDevice } = usePush();
  // Cada persona ve solo los avisos que le pueden llegar, según sus permisos.
  const rows = EVENT_ROWS.filter((row) => notices.includes(row.type));

  let channels = hasLiveDevice ? 'Te llegan al móvil.' : 'Activa el móvil para que te lleguen ahí.';
  if (!ready) channels = '';
  else if (rows.length === 0) {
    // Hoy, Agentes: la ventana es para todos y aquí se apaga lo que allí se activa.
    channels = 'Tu perfil aún no tiene avisos. Si activas el móvil, te llegarán cuando los haya.';
  } else if (hasEmail(notices)) {
    channels = hasLiveDevice
      ? 'Si el móvil falla, te llegan por correo.'
      : 'De momento te llegan por correo. Si activas el móvil, te llegarán ahí.';
  }

  return (
    <div className="space-y-6 py-2">
      <Surface variant="inset">
        {/* El espacio guarda el sitio mientras se comprueba el aparato. */}
        <p className="text-sm text-muted-foreground">{channels || '\u00a0'}</p>
      </Surface>

      {/* Activación del push en ESTE dispositivo (permiso + suscripción). */}
      <PushDeviceToggle onPreferencesChange={onReplace} />

      {rows.length > 0 && (
        <div className="space-y-6">
          {/* Headers */}
          <div className="grid grid-cols-[1.6fr_1fr_1fr] gap-2 pb-2 border-b border-border/50">
            <span className="text-sm font-medium text-muted-foreground">Aviso</span>
            <div className="flex flex-col items-center justify-center">
              <Mail className="h-4 w-4 mb-1 text-primary-text" />
              <span className="text-xs font-medium text-muted-foreground">Correo</span>
            </div>
            <div className="flex flex-col items-center justify-center">
              <Smartphone className="h-4 w-4 mb-1 text-primary-text" />
              <span className="text-xs font-medium text-muted-foreground">Dispositivo</span>
            </div>
          </div>

          {rows.map((row) => (
            <div key={row.type} className="grid grid-cols-[1.6fr_1fr_1fr] gap-2 items-center">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-foreground">{row.label}</span>
                {row.description && <span className="text-xs text-muted-foreground">{row.description}</span>}
              </div>
              <div className="flex justify-center">
                {row.noEmail ? (
                  <span className="text-sm text-muted-foreground" title="Este aviso no llega por correo">
                    <span aria-hidden>—</span>
                    <span className="sr-only">Este aviso no llega por correo</span>
                  </span>
                ) : (
                  <Switch
                    checked={emailShown(preferences, row.type, { hasLiveDevice })}
                    disabled={!ready}
                    onCheckedChange={() => onToggle('email', row.type)}
                    aria-label={`${row.label}, por correo`}
                  />
                )}
              </div>
              <div className="flex justify-center">
                <Switch
                  // En gris hasta activar un móvil: antes salían encendidos y no llegaba nada.
                  checked={hasLiveDevice && preferences.push[row.type]}
                  disabled={!hasLiveDevice}
                  onCheckedChange={() => onToggle('push', row.type)}
                  aria-label={`${row.label}, en el dispositivo`}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
