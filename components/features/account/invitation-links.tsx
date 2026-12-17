'use client';

/**
 * Los enlaces de invitación que hay en marcha. Los de una persona, con «Anular» (Mario, P3.4
 * de la auditoría de cierre, 2026-12-04). Los de grupo se abren: ahí se vuelve a copiar el
 * enlace, se anula y se ve quién ha entrado con él. Sin ninguno, no sale nada.
 */

import { useState } from 'react';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { ChevronRight, Link2, Users } from 'lucide-react';
import { Button } from 'mochi-ui';
import { toast } from '@/components/ui/toast';
import { SPRINGS } from '@/components/ui/animations';
import { AppWindow } from '@/components/ui/app-window';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Surface } from '@/components/ui/surface';
import { useAuth } from '@/lib/auth/auth-context';
import { revokeInvitation } from '@/lib/hooks/use-invitations';
import { useLastValue } from '@/lib/hooks/use-last-value';
import { inviteUrl } from '@/lib/services/invitations/token';
import {
  groupLinkLabel,
  invitationExpiryLabel,
  invitationRoleName,
  type InvitationRow,
  type InvitationUse,
  type UseStatus,
} from '@/lib/utils/invitations';

const rise = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: SPRINGS.gentle },
};

const STATUS: Record<UseStatus, string> = {
  pending: 'Esperando',
  accepted: 'Dentro',
  rejected: 'Rechazado',
  removed: 'Sin acceso',
};

/** El hueco de la foto, discontinuo como «Invitar miembro»: aquí todavía no hay nadie. */
const iconClass =
  'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-border text-muted-foreground';

interface InvitationLinksProps {
  single: InvitationRow[];
  groups: InvitationRow[];
  roles: readonly { id: string; name: string }[];
  people: readonly { id: string; full_name: string }[];
  onChanged: () => void;
}

export function InvitationLinks({ single, groups, roles, people, onChanged }: InvitationLinksProps) {
  const { profile } = useAuth();
  const [confirming, setConfirming] = useState<InvitationRow | null>(null);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Por id: la lista se refresca sola y la ventana tiene que enseñar lo último.
  const group = useLastValue(groups.find((g) => g.id === openedId) ?? null);

  if (single.length + groups.length === 0) return null;

  const nameOf = (id: string | null) =>
    id && id === profile?.id ? 'ti' : people.find((p) => p.id === id)?.full_name;
  const creatorOf = (inv: InvitationRow) => {
    const name = nameOf(inv.created_by);
    return name === 'ti' ? 'La creaste tú' : name ? `La creó ${name}` : null;
  };
  const historyOf = (use: InvitationUse) => {
    const by = nameOf(use.resolved_by);
    const day = format(new Date(use.used_at), "d 'de' MMMM", { locale: es });
    return use.status === 'accepted' && by ? `${day} · Aceptado por ${by}` : day;
  };

  const copyLink = async (inv: InvitationRow) => {
    try {
      await navigator.clipboard.writeText(inviteUrl(inv.token));
      toast.success('Enlace copiado');
    } catch {
      toast.error('No se ha podido copiar el enlace');
    }
  };

  const handleRevoke = async () => {
    if (!confirming) return;
    setBusy(true);
    try {
      const revoked = await revokeInvitation(confirming.id);
      if (revoked) toast.success('Invitación anulada');
      else toast('Esa invitación ya se había usado o había caducado.');
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      setConfirming(null);
      setOpenedId(null);
      onChanged();
    }
  };

  return (
    <motion.section variants={rise} aria-labelledby="invitation-links-title" className="space-y-2">
      <h2 id="invitation-links-title" className="px-1 text-eyebrow text-muted-foreground">
        Invitaciones
      </h2>
      <Surface padded="rows">
        <ul>
          {groups.map((inv) => (
            <li key={inv.id}>
              <button
                type="button"
                onClick={() => setOpenedId(inv.id)}
                className="flex min-h-14 w-full items-center gap-3 rounded-nested px-3 py-2 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span aria-hidden className={iconClass}>
                  <Users className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">
                    Grupo · {invitationRoleName(inv, roles)}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{groupLinkLabel(inv)}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
          {single.map((inv) => (
            <li key={inv.id} className="flex min-h-14 items-center gap-3 px-3 py-2">
              <span aria-hidden className={iconClass}>
                <Link2 className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{invitationRoleName(inv, roles)}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[creatorOf(inv), invitationExpiryLabel(inv.expires_at)].filter(Boolean).join(' · ')}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setConfirming(inv)}
                className="flex h-11 shrink-0 items-center rounded-nested px-3 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-9"
              >
                Anular
              </button>
            </li>
          ))}
        </ul>
      </Surface>

      {group && (
        <AppWindow
          open={openedId !== null}
          onOpenChange={(o) => !o && setOpenedId(null)}
          title={`Grupo · ${invitationRoleName(group, roles)}`}
          description={[groupLinkLabel(group), creatorOf(group)].filter(Boolean).join(' · ')}
          actions={
            group.invitation_state === 'gone' ? (
              <Button variant="surface" fullWidth onClick={() => setOpenedId(null)}>
                Cerrar
              </Button>
            ) : (
              <>
                <Button variant="surface" onClick={() => setConfirming(group)}>
                  Anular
                </Button>
                <Button variant="accent" onClick={() => void copyLink(group)}>
                  Copiar enlace
                </Button>
              </>
            )
          }
        >
          {group.invitation_uses.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nadie lo ha usado todavía.</p>
          ) : (
            <ul className="divide-y divide-border">
              {[...group.invitation_uses]
                .sort((a, b) => b.used_at.localeCompare(a.used_at))
                .map((use) => (
                  <li key={use.id} className="flex items-start gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{use.full_name}</span>
                      {use.email && <span className="block break-all text-xs text-muted-foreground">{use.email}</span>}
                      <span className="block text-xs text-muted-foreground">{historyOf(use)}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">{STATUS[use.status]}</span>
                  </li>
                ))}
            </ul>
          )}
        </AppWindow>
      )}

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(o) => !o && setConfirming(null)}
        onConfirm={handleRevoke}
        title="¿Anular la invitación?"
        description={
          confirming?.requires_approval
            ? 'El enlace dejará de funcionar. Quien ya ha entrado sigue dentro.'
            : 'El enlace dejará de funcionar.'
        }
        confirmLabel="Anular"
        variant="danger"
        loading={busy}
      />
    </motion.section>
  );
}
