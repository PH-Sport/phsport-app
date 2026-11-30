'use client';

import { Check, PenLine } from 'lucide-react';
import { UserAvatar } from '@/components/ui/user-avatar';
import { REVIEW_REASON_LABELS } from '@/lib/utils/review';
import type { ReviewVote } from '@/lib/types/review';
import { cn } from '@/lib/utils';

/** Quién ha opinado sobre una versión, con su motivo y su nota si los dejó. */
export function VoteList({ votes, className }: { votes: ReviewVote[]; className?: string }) {
  if (votes.length === 0) return null;
  return (
    <ul className={cn('space-y-2', className)}>
      {votes.map((v) => {
        const changes = v.verdict === 'changes';
        return (
          <li key={v.reviewer_id} className="flex items-start gap-2.5">
            <UserAvatar
              name={v.reviewer_name}
              src={v.reviewer_avatar}
              className="h-6 w-6 shrink-0"
              fallbackClassName="bg-primary/10 font-mono text-[10px] font-semibold text-primary"
            />
            <div className="min-w-0 flex-1 text-sm">
              <p className="flex items-center gap-1.5">
                <span className="font-medium">{v.reviewer_name}</span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 text-xs',
                    changes ? 'text-status-warning' : 'text-status-success'
                  )}
                >
                  {changes ? <PenLine className="h-3 w-3" aria-hidden /> : <Check className="h-3 w-3" aria-hidden />}
                  {changes ? 'pide cambios' : 'visto bueno'}
                </span>
              </p>
              {changes && v.reasons.length > 0 && (
                <p className="mt-0.5 flex flex-wrap gap-1">
                  {v.reasons.map((r) => (
                    <span key={r} className="rounded-full bg-status-warning/10 px-2 py-0.5 text-[11px] text-status-warning">
                      {REVIEW_REASON_LABELS[r]}
                    </span>
                  ))}
                </p>
              )}
              {v.note && <p className="mt-0.5 whitespace-pre-wrap text-muted-foreground">{v.note}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
