'use client';

import { useEffect, useRef, type ComponentProps } from 'react';
import { Dialog } from 'mochi-ui';
import { KEEP_OPEN_CLASS, KeepOpenOutside } from './keep-open-outside';

/**
 * La ventana de la app: la de Mochi con su X en castellano (la suya dice «Close») y con
 * el foco en el contenido al abrir. Por defecto Mochi enfoca el primer campo, y en el
 * móvil eso saca el teclado sin haber tocado nada.
 */
export function AppWindow({
  children,
  initialFocus,
  showClose = true,
  form = false,
  ...props
}: Omit<ComponentProps<typeof Dialog>, 'closeLabel' | 'className'> & {
  /** Con algo escrito que se perdería: ni tocar fuera ni arrastrarla la cierran. */
  form?: boolean;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  // Si desaparece el botón que tenía el foco («Empezar de cero», al empezar de cero), el
  // foco cae en la página de detrás y el siguiente Tab la recorrería: vuelve a la ventana.
  useEffect(() => {
    if (props.open && document.activeElement === document.body) contentRef.current?.focus({ preventScroll: true });
  });
  return (
    <KeepOpenOutside active={form} lockDrag>
      <Dialog
        {...props}
        className={KEEP_OPEN_CLASS}
        showClose={showClose}
        closeLabel="Cerrar"
        initialFocus={initialFocus ?? contentRef}
      >
        {/* `relative`: los textos solo para lector de pantalla que llevan los botones de Mochi
            van en posición absoluta; sin un ancla aquí se escapan del cuerpo y le sacan a la
            ventana una segunda barra de desplazamiento. */}
        <div ref={contentRef} tabIndex={-1} className="relative outline-none">
          {children}
        </div>
      </Dialog>
    </KeepOpenOutside>
  );
}
