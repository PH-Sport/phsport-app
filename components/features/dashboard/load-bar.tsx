'use client';

import { useRef, useState } from 'react';
import { springs, useSprings } from 'mochi-ui/motion';
import { cn } from '@/lib/utils';

/**
 * La carga de una persona. Sale ya en su sitio, como el resto de la pantalla, y se mueve
 * cuando cambia de verdad: al repartir o al entregar.
 */
export function LoadBar({ pct, overloaded }: { pct: number; overloaded: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const width = Math.min(100, Math.max(0, pct));
  const [initial] = useState({ width: `${width}%` });
  useSprings({ width }, springs.morph, (v) => {
    // El muelle se pasa un pelo al llegar: sin el tope, la barra llena se saldría.
    if (ref.current) ref.current.style.width = `${Math.min(100, Math.max(0, v.width)).toFixed(2)}%`;
  });
  return (
    <div className="h-1 w-full rounded-full bg-muted">
      <div
        ref={ref}
        style={initial}
        className={cn('h-1 rounded-full', overloaded ? 'bg-status-warning' : 'bg-primary/50')}
      />
    </div>
  );
}
