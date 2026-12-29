'use client';

import { useRef, useState, type ReactNode } from 'react';
import { springs, useSprings } from 'mochi-ui/motion';

/**
 * Un texto que se desvanece sin dejar de ocupar su sitio: los rótulos de la barra lateral,
 * que la placa tapa al plegarse. Si al irse tiene que desaparecer, es `Presence` de Mochi.
 */
export function Fade({ show, className, children }: { show: boolean; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [initial] = useState({ opacity: show ? 1 : 0 });
  const look = (o: number) => ({ opacity: o.toFixed(3) });
  useSprings(
    { o: show ? 1 : 0 },
    (_key, from, to) => (to > from ? springs.fadeIn : springs.fadeOut),
    ({ o }) => {
      if (ref.current) Object.assign(ref.current.style, look(o));
    },
    { system: { paint: ({ o }) => [[ref.current, look(o)]] } }
  );
  return (
    <span ref={ref} className={className} style={initial}>
      {children}
    </span>
  );
}
