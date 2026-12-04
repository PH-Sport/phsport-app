'use client';

/**
 * Invitaciones creadas y sin usar, con «Anular» (Mario, P3.4 de la auditoría de
 * cierre, 2026-12-04). Una invitación no guarda a quién va, así que cada fila
 * dice el rol que dará, quién la creó y cuándo caduca. Sin pendientes, no sale.
 */

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link2 } from 'lucide-react';
import { toast } from 'sonner';
import { SPRINGS } from '@/components/ui/animations';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAuth } from '@/lib/auth/auth-context';
import { revokeInvitation } from '@/lib/hooks/use-pending-invitations';
import { invitationExpiryLabel, invitationRoleName, type InvitationRow } from '@/lib/utils/invitations';

const rise = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: SPRINGS.gentle },
};

export function PendingInvitations({
  invitations,
  roles,
  people,
  onChanged,
}: {
  invitations: InvitationRow[];
  roles: readonly { id: string; name: string }[];
  people: readonly { id: string; full_name: string }[];
  onChanged: () => void;
}) {
  const { profile } = useAuth();
  const [confirming, setConfirming] = useState<InvitationRow | null>(null);
  const [busy, setBusy] = useState(false);

  if (invitations.length === 0) return null;

  const creatorOf = (inv: InvitationRow) => {
    if (inv.created_by && inv.created_by === profile?.id) return 'La creaste tú';
    const name = people.find((p) => p.id === inv.created_by)?.full_name;
    return name ? `La creó ${name}` : null;
  };

  const handleRevoke = async () => {
    if (!confirming) return;
    setBusy(true);
    try {
      const result = await revokeInvitation(confirming.id);
      toast.success(result === 'revoked' ? 'Invitación anulada' : 'Esa invitación ya se había usado o había caducado');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se ha podido anular la invitación');
    } finally {
      setBusy(false);
      setConfirming(null);
      onChanged();
    }
  };

  return (
    <motion.section variants={rise} aria-labelledby="pending-invitations-title" className="space-y-2">
      <h2 id="pending-invitations-title" className="px-1 text-eyebrow text-muted-foreground">
        Invitaciones pendientes
      </h2>
      <div className="overflow-hidden rounded-surface border border-border bg-card p-2 shadow-raised">
        <ul>
          {invitations.map((inv) => {
            const creator = creatorOf(inv);
            return (
              <li key={inv.id} className="flex min-h-14 items-center gap-3 rounded-2xl px-3 py-2">
                {/* El hueco de la foto, vacío y discontinuo, como «Invitar miembro»:
                    aquí todavía no hay nadie. */}
                <span
                  aria-hidden
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-border text-muted-foreground"
                >
                  <Link2 className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">
                    {invitationRoleName(inv, roles)}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[creator, invitationExpiryLabel(inv.expires_at)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setConfirming(inv)}
                  className="flex h-11 shrink-0 items-center rounded-xl px-3 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-9"
                >
                  Anular
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(o) => !o && setConfirming(null)}
        onConfirm={handleRevoke}
        title="¿Anular la invitación?"
        description="El enlace dejará de funcionar y quien lo tenga no podrá entrar con él. Si hace falta, se crea otra."
        confirmLabel="Anular"
        variant="danger"
        loading={busy}
      />
    </motion.section>
  );
}
