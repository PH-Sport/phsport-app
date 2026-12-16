'use client';

import { useEffect, useRef, type ReactNode } from 'react';

interface AuthHeadingProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /**
   * Para una pantalla que sustituye a otra sin cambiar de página: lo que se pulsó ya no
   * está, y sin esto el foco se queda en ningún sitio y un lector de pantalla no dice nada.
   */
  takeFocus?: boolean;
}

/** Título y frase de las pantallas de entrada, contraseña e invitación. */
export function AuthHeading({ title, subtitle, takeFocus = false }: AuthHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takeFocus) ref.current?.focus();
  }, [takeFocus]);

  return (
    <div className="mb-7">
      <h1
        ref={ref}
        tabIndex={takeFocus ? -1 : undefined}
        className="text-[28px] font-bold leading-9 tracking-tight text-foreground outline-none"
      >
        {title}
      </h1>
      {subtitle ? <p className="mt-2 text-muted-foreground">{subtitle}</p> : null}
    </div>
  );
}
