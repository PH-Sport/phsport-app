'use client';

import { useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { Collapse } from '@/components/ui/collapse';
import { SPRINGS } from '@/components/ui/animations';
import { UrgencyDot, getUrgency } from '@/components/ui/urgency-dot';
import { formatDeadline } from '@/lib/utils/deadline';
import { getDesignName } from '@/lib/utils/design-list';
import { cn } from '@/lib/utils';
import type { Design } from '@/lib/types/design';

/**
 * La fila de un diseño, la misma en Diseños, Semana, la página de cada diseñador y
 * Mi semana (fase D del plan de Mochi, 2026-12-01). El jugador es el título, como
 * en la ficha; debajo, qué pieza es. A la derecha, cuándo vence y, si pasa algo con
 * la revisión, qué. Toda la fila abre la ficha; la acción de la fila (entregar) va
 * aparte, para que tocarla no abra nada.
 */
export function DesignRow({
  design,
  meta,
  onOpen,
  action,
}: {
  design: Design;
  /** Segunda línea. Por defecto, la competición (o el partido, si no hay jugador). */
  meta?: string;
  onOpen: (id: string) => void;
  action?: ReactNode;
}) {
  const delivered = design.status === 'DELIVERED';
  const urgency = getUrgency(design.deadline_at, delivered);
  const pressing = urgency === 'h24' || urgency === 'overdue';
  const heading = getDesignName(design);
  const second = meta ?? (design.player ? design.title : '');
  const state = rowState(design);

  return (
    <div className="flex items-center gap-1 rounded-2xl transition-colors hover:bg-muted/50">
      <button
        type="button"
        onClick={() => onOpen(design.id)}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {/* El punto dice la prisa (ámbar, rojo) o que ya está entregado (verde). */}
        <span className="flex w-2 shrink-0 justify-center">
          {delivered ? (
            <span aria-hidden className="h-2 w-2 rounded-full bg-status-success" />
          ) : urgency ? (
            <UrgencyDot level={urgency} />
          ) : (
            <span aria-hidden className="h-2 w-2 rounded-full bg-muted-foreground/30" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              'block truncate text-[15px] font-medium',
              delivered ? 'text-muted-foreground' : 'text-foreground'
            )}
          >
            {heading}
          </span>
          {second && <span className="block truncate text-sm text-muted-foreground">{second}</span>}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
          <span
            className={cn(
              'text-sm tabular-nums',
              !delivered && pressing ? 'font-semibold text-destructive' : 'text-muted-foreground'
            )}
          >
            {urgency === 'overdue' ? 'Atrasado' : formatDeadline(new Date(design.deadline_at))}
          </span>
          {state && <span className={cn('text-xs font-medium', state.tone)}>{state.label}</span>}
        </span>
      </button>
      {action && <div className="shrink-0 pr-2">{action}</div>}
    </div>
  );
}

/**
 * Qué se dice de la revisión en la fila, en texto y no en etiqueta: en una lista
 * de cincuenta, cincuenta etiquetas se comen la pantalla. Un pendiente sin más no
 * dice nada; la fecha ya habla.
 */
function rowState(design: Design): { label: string; tone: string } | null {
  if (design.review_status === 'changes') return { label: 'Cambios pedidos', tone: 'text-destructive' };
  if (design.status === 'BACKLOG') return null;
  if (design.review_status === 'pending') return { label: 'En revisión', tone: 'text-muted-foreground' };
  if (design.review_status === 'approved') return { label: 'Aprobado', tone: 'text-primary-text' };
  return { label: 'Entregado', tone: 'text-status-success' };
}

/**
 * Los entregados, plegados en una línea al pie de la lista: casi la mitad de las
 * filas de una semana son trabajo ya hecho y tapaban lo que queda. Se despliegan
 * con un toque.
 */
export function DeliveredFold({
  count,
  children,
  defaultOpen = false,
}: {
  count: number;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  if (count === 0) return null;
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-2 rounded-2xl px-3 text-left text-sm text-muted-foreground outline-none transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <motion.span initial={false} animate={{ rotate: open ? 0 : -90 }} transition={SPRINGS.snappy}>
          <ChevronDown className="h-4 w-4" aria-hidden />
        </motion.span>
        {count} entregado{count !== 1 ? 's' : ''}
      </button>
      <Collapse open={open}>{children}</Collapse>
    </div>
  );
}
