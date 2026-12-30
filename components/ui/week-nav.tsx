'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Tooltip } from 'mochi-ui';
import { cn } from '@/lib/utils';

interface WeekNavProps {
  /** Etiqueta de la semana (p. ej. "9 de jun - 15 de jun"). */
  label: string;
  onPrev: () => void;
  onNext: () => void;
  /** Saltar a la semana actual (clic sobre la etiqueta). Si se omite, la etiqueta no es interactiva. */
  onCurrent?: () => void;
  /** Si la semana visible ya es la actual, la etiqueta queda inerte. */
  isCurrent?: boolean;
  className?: string;
  /** Llena el hueco de su fila en vez de medir siempre lo mismo. */
  fluid?: boolean;
}

/** Estrecha en los móviles pequeños: ahí «22 de sept - 28 de sept» no cabía entre las dos. */
const ARROW =
  'flex h-full w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-[389px]:w-9 md:w-9';

/**
 * Navegador de semanas: píldora blanca con chevrons, como las piezas de Mochi en
 * claro (fase D del plan de Mochi, 2026-12-01). La etiqueta, cuando no es la
 * semana actual, es un botón que regresa a hoy. Sin dorado: el acento es para la
 * acción principal de la pantalla, y la semana en curso no lo es.
 */
export function WeekNav({ label, onPrev, onNext, onCurrent, isCurrent, className, fluid }: WeekNavProps) {
  const labelInteractive = !!onCurrent && !isCurrent;
  return (
    <div
      className={cn(
        'flex h-[var(--mochi-button-height-md)] items-center rounded-full border border-border bg-card shadow-raised',
        className
      )}
    >
      <button
        type="button"
        onClick={onPrev}
        aria-label="Semana anterior"
        className={ARROW}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <Tooltip content="Ir a la semana actual" side="top" disabled={!labelInteractive}>
        <button
          type="button"
          onClick={labelInteractive ? onCurrent : undefined}
          disabled={!labelInteractive}
          className={cn(
            'h-full min-w-0 flex-1 rounded-full px-1 text-sm tabular-nums outline-none transition-colors max-[389px]:text-[13px]',
            'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            isCurrent
              ? 'cursor-default font-medium text-foreground'
              : labelInteractive
                ? 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                : 'cursor-default text-muted-foreground'
          )}
        >
          {/* Ancho fijo para la etiqueta más larga («22 de sept - 28 de sept»),
              centrada, para que la píldora no salte al cambiar de semana. Si la fila la
              estira o la aprieta (`className="flex-1"`), manda la fila. */}
          <span className={cn('block truncate text-center', !fluid && 'min-w-[10.5rem]')}>{label}</span>
        </button>
      </Tooltip>
      <button
        type="button"
        onClick={onNext}
        aria-label="Semana siguiente"
        className={ARROW}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
