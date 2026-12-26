'use client';

import { Tooltip } from 'mochi-ui';
import { cn } from '@/lib/utils';
import type { UrgencyLevel } from '@/lib/utils/deadline';


const META: Record<Exclude<UrgencyLevel, null>, { color: string; label: string; pulse: boolean }> = {
  h48: { color: 'bg-status-warning', label: 'Vence en menos de 48 h', pulse: true },
  h24: { color: 'bg-destructive', label: 'Vence en menos de 24 h', pulse: true },
  overdue: { color: 'bg-destructive', label: 'Atrasado', pulse: false },
};

/**
 * Punto de color con pulso sutil según el tiempo restante — sustituye iconos de
 * fuego/peligro por un acento contenido y premium. Ámbar <48 h, rojo <24 h,
 * rojo fijo si está vencido. El pulso, en `globals.css`.
 */
export function UrgencyDot({ level, className }: { level: UrgencyLevel; className?: string }) {
  if (!level) return null;
  const meta = META[level];
  const base = cn('inline-block h-2 w-2 shrink-0 rounded-full', meta.color, className);
  const dot = meta.pulse ? (
    <span aria-hidden className={cn(base, 'urgency-pulse')} />
  ) : (
    <span aria-hidden className={base} />
  );
  return <Tooltip content={meta.label}>{dot}</Tooltip>;
}
