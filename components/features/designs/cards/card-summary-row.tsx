'use client';

import { format } from 'date-fns';
import { es } from 'date-fns/locale';

import { cn } from '@/lib/utils';
import { effectiveTitle, type DesignCard } from '@/lib/utils/design-cards';
import { WeightChip } from './weight-chip';

/** Resumen de una tarjeta del taller: la cabecera plegada de `DesignCardItem`. */

/** Chip discreto de aviso (fuera de semana). Tono status-warning. */
function WarningChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-status-warning/50 bg-status-warning/15 px-2 py-0.5 text-[11px] md:text-[10px] font-medium text-status-warning">
      {children}
    </span>
  );
}

export interface CardSummaryRowProps {
  card: DesignCard;
  /** 1-based; se muestra "01", "02"… en mono. */
  index?: number;
  /** Nombre ya resuelto del diseñador; 'Auto' cuando la asignación es automática. */
  designerName?: string;
  outsideWeek?: boolean;
}

export function CardSummaryRow({
  card,
  index,
  designerName = 'Auto',
  outsideWeek = false,
}: CardSummaryRowProps) {
  const title = effectiveTitle(card);
  const dateLabel = card.deadline_at
    ? format(card.deadline_at, 'dd MMM HH:mm', { locale: es })
    : 'sin fecha';

  return (
    <>
      {index !== undefined && (
        <span className="shrink-0 font-mono text-xs text-muted-foreground">
          {String(index).padStart(2, '0')}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-sm font-medium', !title && 'text-muted-foreground')}>
          {title || 'Nuevo diseño'}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <WeightChip type={card.type} />
          <span className="text-xs text-muted-foreground">{designerName}</span>
          <span className="font-mono text-xs text-muted-foreground">{dateLabel}</span>
          {outsideWeek && <WarningChip>Fuera de semana</WarningChip>}
        </div>
      </div>
    </>
  );
}
