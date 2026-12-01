'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Hint } from '@/components/ui/tooltip';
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
}

/**
 * Navegador de semanas: píldora blanca con chevrons, como las piezas de Mochi en
 * claro (fase D del plan de Mochi, 2026-12-01). La etiqueta, cuando no es la
 * semana actual, es un botón que regresa a hoy. Sin dorado: el acento es para la
 * acción principal de la pantalla, y la semana en curso no lo es.
 */
export function WeekNav({ label, onPrev, onNext, onCurrent, isCurrent, className }: WeekNavProps) {
  const labelInteractive = !!onCurrent && !isCurrent;
  return (
    <div
      className={cn(
        'flex items-center gap-1 rounded-full border border-border bg-card p-1 shadow-raised',
        className
      )}
    >
      <button
        type="button"
        onClick={onPrev}
        aria-label="Semana anterior"
        className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:h-8 md:w-8"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <Hint label={labelInteractive ? 'Ir a la semana actual' : undefined} side="top">
        <button
          type="button"
          onClick={labelInteractive ? onCurrent : undefined}
          disabled={!labelInteractive}
          className={cn(
            'min-h-11 rounded-full px-3 py-1 text-sm tabular-nums outline-none transition-colors md:min-h-8',
            'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            isCurrent
              ? 'cursor-default font-medium text-foreground'
              : labelInteractive
                ? 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                : 'cursor-default text-muted-foreground'
          )}
        >
          {/* Ancho fijo para la etiqueta más larga («22 de sept - 28 de sept»),
              centrada, para que la píldora no salte al cambiar de semana. */}
          <span className="inline-block min-w-[10.5rem] text-center">{label}</span>
        </button>
      </Hint>
      <button
        type="button"
        onClick={onNext}
        aria-label="Semana siguiente"
        className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:h-8 md:w-8"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
