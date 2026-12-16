'use client';

import { getDesignName } from '@/lib/utils/design-list';
import { formatDeadlineInPhrase } from '@/lib/utils/deadline';
import { reviewContext } from '@/lib/utils/review';
import type { ReviewFeedItem } from '@/lib/types/review';
import { cn } from '@/lib/utils';
import { VoteList } from './vote-list';

/**
 * Los datos del diseño al lado de la imagen, en el ordenador (P2.2). En el móvil y
 * en la tableta van debajo, dentro de la tarjeta (`review-card.tsx`).
 *
 * Con muchas notas desplaza solo este trozo: los botones de debajo no se mueven.
 */
export function ReviewDetails({ item, className }: { item: ReviewFeedItem; className?: string }) {
  const { design, version } = item;
  const context = reviewContext(design);
  const facts = [
    ['Diseñador', item.designer_name ?? 'Sin asignar'],
    ['Entrega', formatDeadlineInPhrase(new Date(design.deadline_at))],
    ['Versión', String(version.version)],
  ];

  return (
    <div className={cn('space-y-5', className)}>
      <div>
        <p className="break-words font-heading text-2xl font-semibold tracking-tight">{getDesignName(design)}</p>
        {context && <p className="mt-1 break-words text-muted-foreground">{context}</p>}
      </div>
      <dl className="space-y-2.5 text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {design.details && <p className="whitespace-pre-wrap break-words text-sm">{design.details}</p>}
      {item.votes.length > 0 && <VoteList votes={item.votes} className="border-t border-border pt-5" />}
    </div>
  );
}
