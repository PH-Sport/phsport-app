'use client';

import { useRef, useState, type ReactNode } from 'react';
import { springs, useSprings } from 'mochi-ui/motion';

interface TurnProps {
  open: boolean;
  /** Grados plegado y desplegado. */
  from?: number;
  to?: number;
  className?: string;
  children: ReactNode;
}

/** La flecha de lo que se pliega: gira con el muelle de las piezas pequeñas de Mochi. */
export function Turn({ open, from = 0, to = 180, className, children }: TurnProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const angle = open ? to : from;
  // La posición de salida va en el HTML del servidor; a partir de ahí escribe el muelle.
  const look = (degrees: number) => ({ transform: `rotate(${degrees.toFixed(2)}deg)` });
  const [initial] = useState(() => look(angle));
  useSprings(
    { angle },
    springs.snappy,
    (v) => {
      if (ref.current) Object.assign(ref.current.style, look(v.angle));
    },
    { system: { paint: (v) => [[ref.current, look(v.angle)]] } }
  );
  return (
    <span ref={ref} aria-hidden className={className} style={initial}>
      {children}
    </span>
  );
}
