'use client';

import { useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { Collapse } from '@/components/ui/collapse';
import { SPRINGS } from '@/components/ui/animations';
import { UrgencyDot } from '@/components/ui/urgency-dot';
import { formatDeadline, getUrgency } from '@/lib/utils/deadline';
import { getDesignName } from '@/lib/utils/design-list';
import { cn } from '@/lib/utils';
import type { Design } from '@/lib/types/design';

/**
 * La fila de un diseño, la misma en Diseños, en las dos Semanas (la de quien reparte y
 * la de quien diseña) y en la página de cada diseñador (fase D del plan de Mochi,
 * 2026-12-01). El jugador es el título, como en la ficha; debajo, qué pieza es. A la
 * derecha, cuándo vence y, si pasa algo con la revisión, qué. Toda la fila abre la
 * ficha; la acción de la fila va aparte, para que tocarla no abra nada.
 */
export function DesignRow({
  design,
  meta,
  when,
  returned = false,
  onOpen,
  action,
}: {
  design: Design;
  /** Segunda línea. Por defecto, la competición (o el partido, si no hay jugador). */
  meta?: string;
  /** En vez de la fecha, cuando la lista ya dice el día y basta la hora. */
  when?: string;
  /**
   * En la lista de lo devuelto con cambios: se lee como trabajo por hacer aunque conste
   * como entregado (subir a revisión ya cuenta como entrega), la segunda línea trae el
   * motivo y no se corta, y «Cambios pedidos» sobra porque lo dice el título.
   */
  returned?: boolean;
  onOpen: (id: string) => void;
  action?: ReactNode;
}) {
  const delivered = design.status === 'DELIVERED' && !returned;
  const urgency = getUrgency(design.deadline_at, design.status === 'DELIVERED');
  const pressing = urgency === 'h24' || urgency === 'overdue';
  const heading = getDesignName(design);
  const second = meta ?? (design.player ? design.title : '');
  const state = returned ? null : rowState(design);

  return (
    <div className="flex items-center gap-1 rounded-nested transition-colors hover:bg-muted/50">
      <button
        type="button"
        onClick={() => onOpen(design.id)}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-nested px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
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
          {second && (
            <span className={cn('text-sm text-muted-foreground', returned ? 'line-clamp-3 break-words' : 'block truncate')}>
              {second}
            </span>
          )}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
          <span
            className={cn(
              'text-sm tabular-nums',
              !delivered && pressing ? 'font-semibold text-destructive' : 'text-muted-foreground'
            )}
          >
            {when ?? (urgency === 'overdue' ? 'Atrasado' : formatDeadline(new Date(design.deadline_at)))}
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
  if (design.review_status === 'approved') return { label: 'Aprobado', tone: 'text-foreground' };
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
        className="flex min-h-11 w-full items-center gap-2 rounded-nested px-3 text-left text-sm text-muted-foreground outline-none transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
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
