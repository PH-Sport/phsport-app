'use client';

import { Avatar, Badge } from 'mochi-ui';
import { REVIEW_REASON_LABELS } from '@/lib/utils/review';
import type { ReviewVote } from '@/lib/types/review';
import { cn } from '@/lib/utils';

/**
 * Quién ha opinado sobre una versión, con su motivo y su nota si los dejó.
 *
 * Con piezas de Mochi: la foto (con iniciales si no hay) y las etiquetas. Cambios
 * en rojo (pendiente 14 del estado) y el visto bueno en neutro: iba en el acento
 * hasta la P1.8 de la auditoría de cierre (2026-12-03), que lo deja para el botón
 * principal y lo que pide actuar ya. No son capas, así que conviven sin problema
 * con la ficha de Diseños, que aún es de la app.
 */
export function VoteList({ votes, className }: { votes: ReviewVote[]; className?: string }) {
  if (votes.length === 0) return null;
  return (
    <ul className={cn('space-y-3', className)}>
      {votes.map((v) => {
        const changes = v.verdict === 'changes';
        return (
          <li key={v.reviewer_id} className="flex items-start gap-2.5">
            {/* Decorativa: el nombre va escrito al lado. */}
            <Avatar name={v.reviewer_name} src={v.reviewer_avatar} size="sm" alt="" className="shrink-0" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium">{v.reviewer_name}</span>
                <Badge variant={changes ? 'danger' : 'surface'}>{changes ? 'Pide cambios' : 'Visto bueno'}</Badge>
              </p>
              {changes && v.reasons.length > 0 && (
                <p className="mt-1.5 flex flex-wrap gap-1">
                  {v.reasons.map((r) => (
                    <Badge key={r} variant="surface">
                      {REVIEW_REASON_LABELS[r]}
                    </Badge>
                  ))}
                </p>
              )}
              {v.note && <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{v.note}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
