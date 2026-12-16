'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Button, Dialog } from 'mochi-ui';
import { useAuth } from '@/lib/auth/auth-context';
import { useInstall } from '@/lib/hooks/use-install';
import { isPhone } from '@/lib/push/device';
import { usePush } from '@/lib/push/push-context';
import { hasEmail, inviteKind, snoozeInvite, type InviteKind, type InviteSnooze } from '@/lib/utils/push-rules';
import { IosSteps } from './install-prompt';

/**
 * La ventana que invita a activar los avisos en el móvil (Mario, 2026-12-15). Sale en
 * la pantalla de entrada, a todo el que no los tenga; «Ahora no» la
 * esconde una semana y a la tercera deja de salir. Cuándo sale y cuál, en
 * `inviteKind` (lib/utils/push-rules.ts).
 */

const HOME_PATHS = ['/inicio', '/mi-semana', '/campograma'];
/** La misma para todos los roles, sin enumerar avisos: la lista cambia y esto no. */
const PITCH = 'Así te enteras aunque no tengas la app abierta.';
const snoozeKey = (userId: string) => `phsport-push-invite:${userId}`;

function readSnooze(userId: string): InviteSnooze | null {
  try {
    const raw = localStorage.getItem(snoozeKey(userId));
    return raw ? (JSON.parse(raw) as InviteSnooze) : null;
  } catch {
    return null;
  }
}

function writeSnooze(userId: string) {
  try {
    localStorage.setItem(snoozeKey(userId), JSON.stringify(snoozeInvite(readSnooze(userId), Date.now())));
  } catch {
    /* sin almacenamiento: volverá a salir en el próximo arranque */
  }
}

export function PushInvite() {
  const { user } = useAuth();
  const { mode } = useInstall();
  const { notices, device, hasLiveDevice, activate } = usePush();
  const pathname = usePathname();
  const [kind, setKind] = useState<InviteKind | null>(null);
  const [done, setDone] = useState<{ emailOff: boolean } | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading'>('idle');
  const [failed, setFailed] = useState(false);
  // Una vez por arranque: cerrarla y volver a Inicio no la saca otra vez.
  const shown = useRef(false);
  // La ventana se abre sola: si el foco cae en «Ahora no», sale rodeado sin que nadie
  // lo haya tocado. Cae en el contenido y el aro se queda para quien use el teclado.
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shown.current || !user || !mode) return;
    const next = inviteKind({
      atHome: HOME_PATHS.includes(pathname),
      phone: isPhone(),
      install: mode,
      device,
      hasLiveDevice,
      snooze: readSnooze(user.id),
      now: Date.now(),
    });
    if (!next) return;
    shown.current = true;
    setKind(next);
  }, [user, mode, device, hasLiveDevice, pathname]);

  if (!kind || !user) return null;

  const email = hasEmail(notices);

  const dismiss = () => {
    if (!done) writeSnooze(user.id);
    setKind(null);
  };

  const handleActivate = async () => {
    setStatus('loading');
    setFailed(false);
    const { result, preferences } = await activate();
    setStatus('idle');
    if (result === 'active') setDone({ emailOff: !!preferences && email });
    else if (result === 'blocked') setKind('blocked');
    else setFailed(true);
  };

  const focusable = (content: ReactNode) => (
    <div ref={body} tabIndex={-1} className="outline-none">
      {content}
    </div>
  );
  const later = (
    <Button variant="surface" onClick={dismiss}>
      Ahora no
    </Button>
  );
  const close = (
    <Button variant="accent" onClick={dismiss}>
      Entendido
    </Button>
  );
  const activateButton = (
    <Button variant="accent" status={status} loadingLabel="Activando" onClick={() => void handleActivate()}>
      Activar avisos
    </Button>
  );

  if (done) {
    return (
      <Dialog
        open
        onOpenChange={dismiss}
        initialFocus={body}
        title="Listo"
        description={
          done.emailOff ? 'Desde ahora te avisamos aquí, no por correo.' : 'Desde ahora te avisamos aquí.'
        }
        actions={close}
      >
        {focusable(null)}
      </Dialog>
    );
  }

  const error = failed && (
    <p role="alert" className="text-sm text-destructive">
      No se han podido activar. Inténtalo de nuevo.
    </p>
  );

  switch (kind) {
    case 'activate':
      return (
        <Dialog
          open
          onOpenChange={dismiss}
          initialFocus={body}
          title="Activa los avisos en el móvil"
          description={PITCH}
          actions={
            <>
              {later}
              {activateButton}
            </>
          }
        >
          {focusable(error)}
        </Dialog>
      );
    case 'restart':
      return (
        <Dialog
          open
          onOpenChange={dismiss}
          initialFocus={body}
          title="Tus avisos se han parado"
          description="Este móvil ya no los recibe. Vuelve a activarlos."
          actions={
            <>
              {later}
              {activateButton}
            </>
          }
        >
          {focusable(error)}
        </Dialog>
      );
    case 'install':
      return (
        <Dialog
          open
          onOpenChange={dismiss}
          initialFocus={body}
          title="Activa los avisos en el móvil"
          description="En el iPhone hay que añadir antes la app a la pantalla de inicio."
          actions={later}
        >
          {focusable(
            <>
              <IosSteps className="text-sm" />
              <p className="mt-2 text-sm text-muted-foreground">Luego ábrela desde ahí.</p>
            </>
          )}
        </Dialog>
      );
    case 'blocked':
      return (
        <Dialog
          open
          onOpenChange={dismiss}
          initialFocus={body}
          title="Los avisos están bloqueados"
          description="Actívalos en los ajustes del teléfono: Notificaciones → PHSPORT → Permitir."
          actions={close}
        >
          {focusable(null)}
        </Dialog>
      );
    case 'phone':
      return (
        <Dialog
          open
          onOpenChange={dismiss}
          initialFocus={body}
          title="Llévate los avisos al móvil"
          description="Escanea el código con la cámara y actívalos allí."
          actions={later}
        >
          {focusable(
            <Image
              src="/images/qr-phsport-app.svg"
              alt="Código para abrir phsport.app en el móvil"
              width={168}
              height={168}
              unoptimized
              className="mx-auto rounded-lg"
            />
          )}
        </Dialog>
      );
  }
}
