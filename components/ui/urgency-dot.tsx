'use client';

import { motion } from 'framer-motion';
import { Hint } from '@/components/ui/tooltip';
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
 * rojo fijo si está vencido. Respeta prefers-reduced-motion vía MotionConfig.
 */
export function UrgencyDot({ level, className }: { level: UrgencyLevel; className?: string }) {
  if (!level) return null;
  const meta = META[level];
  const base = cn('inline-block h-2 w-2 shrink-0 rounded-full', meta.color, className);
  const dot = meta.pulse ? (
    <motion.span
      aria-hidden
      animate={{ opacity: [0.35, 1, 0.35] }}
      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      className={base}
    />
  ) : (
    <span aria-hidden className={base} />
  );
  return <Hint label={meta.label}>{dot}</Hint>;
}
