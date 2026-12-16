'use client';

import { useEffect, useRef, type ComponentProps } from 'react';
import { Dialog } from 'mochi-ui';
import { cn } from '@/lib/utils';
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
  tall = false,
  headerActions,
  ...props
}: Omit<ComponentProps<typeof Dialog>, 'closeLabel' | 'className'> & {
  /** Con algo escrito que se perdería: ni tocar fuera ni arrastrarla la cierran. */
  form?: boolean;
  /** Siempre el mismo alto, casi toda la pantalla: no salta si cambia lo de dentro. */
  tall?: boolean;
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
        className={cn(KEEP_OPEN_CLASS, tall && 'app-window-tall')}
        showClose={showClose}
        closeLabel="Cerrar"
        initialFocus={initialFocus ?? contentRef}
        headerActions={
          headerActions && (
            // En la hoja del móvil, Mochi toma por un arrastre lo que se pulsa en la
            // cabecera. Un menú abierto desde aquí se pinta fuera, pero para React sigue
            // dentro: la hoja se quedaba con la pulsación y su opción no hacía nada.
            <div className="contents" onPointerDown={(e) => e.stopPropagation()}>
              {headerActions}
            </div>
          )
        }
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
