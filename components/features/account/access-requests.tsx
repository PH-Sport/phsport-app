'use client';

/**
 * Quién espera a que le dejen entrar, arriba del todo en Miembros, y a quién se le quitó el
 * acceso, abajo. Aceptar es un toque; rechazar borra la cuenta, así que pregunta. Solo lo ve
 * quien puede aceptar: la base no le da estas filas a nadie más.
 */

import { useState } from 'react';
import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { Button } from 'mochi-ui';
import { toast } from '@/components/ui/toast';
import { SPRINGS } from '@/components/ui/animations';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Surface } from '@/components/ui/surface';
import { resolveRequest } from '@/lib/hooks/use-invitations';
import { useLastValue } from '@/lib/hooks/use-last-value';
import { acceptedMessage, requestWarning, type InvitationUse } from '@/lib/utils/invitations';

const rise = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: SPRINGS.gentle },
};

async function copyAcceptedMessage(fullName: string) {
  try {
    await navigator.clipboard.writeText(acceptedMessage(fullName, window.location.origin));
    toast.success('Mensaje copiado');
  } catch {
    toast.error('No se ha podido copiar el mensaje');
  }
}

/** Resuelve una fila y cuenta qué ha pasado. `busy` es la que está en marcha. */
function useResolve(onChanged: () => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const resolve = async (request: InvitationUse, accept: boolean) => {
    setBusy(request.id);
    try {
      const result = await resolveRequest(request.id, accept, request.status === 'removed' ? 'removed' : 'pending');
      if (result === 'stale') toast('Ya lo ha resuelto otra persona.');
      else if (result === 'rejected') toast.success('Solicitud rechazada');
      else {
        toast.success(`${request.full_name} ya puede entrar`, {
          action: { label: 'Copiar mensaje', onClick: () => void copyAcceptedMessage(request.full_name) },
        });
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
      onChanged();
    }
  };
  return { busy, resolve };
}

interface AccessRequestsProps {
  requests: InvitationUse[];
  team: readonly { full_name: string }[];
  onChanged: () => void;
}

export function AccessRequests({ requests, team, onChanged }: AccessRequestsProps) {
  const { busy, resolve } = useResolve(onChanged);
  const [asked, setAsked] = useState<InvitationUse | null>(null);
  const rejecting = useLastValue(asked);

  return (
    <>
      {requests.length > 0 && (
        <motion.section variants={rise} aria-labelledby="access-requests-title" className="space-y-2">
          <h2 id="access-requests-title" className="px-1 text-eyebrow text-muted-foreground">
            Quieren entrar
          </h2>
          <Surface padded="rows">
            <ul className="divide-y divide-border">
              {requests.map((r) => {
                const warning = requestWarning(r, requests, team);
                return (
                  <li key={r.id} className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-medium">{r.full_name}</p>
                      {/* Entero y sin recortar: es lo que hay que mirar antes de aceptar. */}
                      <p className="break-all text-sm text-muted-foreground">{r.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(r.used_at), { addSuffix: true, locale: es })}
                      </p>
                      {warning && <p className="mt-1 text-xs font-medium text-status-warning">{warning}</p>}
                    </div>
                    <div className="grid shrink-0 grid-cols-2 gap-2">
                      <Button
                        variant="surface"
                        fullWidth
                        disabled={busy !== null}
                        onClick={() => setAsked(r)}
                        aria-label={`Rechazar a ${r.full_name}`}
                      >
                        Rechazar
                      </Button>
                      <Button
                        variant="accent"
                        fullWidth
                        disabled={busy !== null && busy !== r.id}
                        status={busy === r.id && !asked ? 'loading' : 'idle'}
                        loadingLabel="Aceptando"
                        onClick={() => void resolve(r, true)}
                        aria-label={`Aceptar a ${r.full_name}`}
                      >
                        Aceptar
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Surface>
        </motion.section>
      )}

      <ConfirmDialog
        open={asked !== null}
        onOpenChange={(o) => !o && setAsked(null)}
        onConfirm={() => asked && void resolve(asked, false).then(() => setAsked(null))}
        title={`¿Rechazar a ${rejecting?.full_name}?`}
        description="Se borra su cuenta. Puede volver a pedirlo con el mismo enlace."
        confirmLabel="Rechazar"
        variant="danger"
        loading={busy !== null}
      />
    </>
  );
}

export function RemovedAccess({ removed, onChanged }: { removed: InvitationUse[]; onChanged: () => void }) {
  const { busy, resolve } = useResolve(onChanged);
  if (removed.length === 0) return null;

  return (
    <motion.section variants={rise} aria-labelledby="removed-access-title" className="space-y-2">
      <h2 id="removed-access-title" className="px-1 text-eyebrow text-muted-foreground">
        Sin acceso
      </h2>
      <Surface padded="rows">
        <ul>
          {removed.map((r) => (
            <li key={r.id} className="flex min-h-14 items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{r.full_name}</span>
                <span className="block truncate text-xs text-muted-foreground">{r.email}</span>
              </span>
              <Button
                variant="surface"
                size="sm"
                disabled={busy !== null && busy !== r.id}
                status={busy === r.id ? 'loading' : 'idle'}
                loadingLabel="Devolviendo"
                onClick={() => void resolve(r, true)}
                aria-label={`Devolver el acceso a ${r.full_name}`}
              >
                Devolver
              </Button>
            </li>
          ))}
        </ul>
      </Surface>
    </motion.section>
  );
}
