'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Toaster as MochiToaster, toast as show } from 'mochi-ui';
import { keyboardHeight, toastDuration } from '@/lib/utils/toast-rules';

interface ToastOptions {
  /** Para lo que puede repetirse: el mismo aviso se actualiza en su sitio. */
  id?: string;
  action?: { label: string; onClick: () => void };
}

/**
 * Un error está asegurado a la vista 4 s, y lo que llegue espera. Pero un acierto que llega
 * pasado este rato es casi siempre el mismo «Guardar», que a la segunda ha ido bien: si
 * esperase, la pantalla diría en rojo que no con lo guardado ya delante.
 */
const RETRY_AFTER_MS = 1500;
let lastErrorAt = 0;

function notify(kind: 'plain' | 'success' | 'error', message: string, { id, action }: ToastOptions = {}) {
  const isError = kind === 'error';
  if (isError) lastErrorAt = Date.now();
  // Quita el que se ve y nada más: si detrás espera otro error, pasa a verse.
  else if (kind === 'success' && Date.now() - lastErrorAt > RETRY_AFTER_MS) show.dismiss();
  show({
    title: message,
    tone: isError ? 'danger' : 'solid',
    // Sin decirlo, Mochi pone el visto de acierto también a lo que no lo es. La alerta del
    // error ya la pone él, pero solo si aquí no se nombra `icon`, ni como `undefined`.
    ...(isError ? null : { icon: kind === 'plain' ? 'none' : 'success' }),
    action,
    duration: toastDuration(message, { hasAction: Boolean(action), isError }),
    // Se ve uno cada vez y los errores esperan turno: pulsar tres veces «Guardar» sin
    // conexión dejaría tres iguales en fila. El mismo texto es el mismo aviso.
    id: id ?? (isError ? message : undefined),
  });
}

/**
 * El aviso emergente de la app, con Mochi por dentro: `toast.success('Guardado')`,
 * `toast.error('No se ha podido guardar.')` o `toast('Ya estaba de baja.')`.
 */
export const toast = Object.assign((message: string, options?: ToastOptions) => notify('plain', message, options), {
  success: (message: string, options?: ToastOptions) => notify('success', message, options),
  error: (message: string, options?: ToastOptions) => notify('error', message, options),
});

/**
 * Donde se pintan los avisos. Va en el layout raíz, una sola vez: sin él, `toast()` no da
 * error y no se ve nada (así estuvo la app desde el principio hasta agosto de 2026).
 *
 * Dónde salen —abajo, sobre la barra del móvil; arriba si hay una ventana abierta— lo decide
 * `app/globals.css` («Avisos emergentes»). Aquí solo se mide lo que el CSS no sabe: el teclado.
 */
export function Toaster() {
  const pathname = usePathname();

  useEffect(() => {
    const visible = window.visualViewport;
    if (!visible) return;
    const root = document.documentElement;
    const read = () => {
      root.style.setProperty('--keyboard-height', `${keyboardHeight(window.innerHeight, visible)}px`);
      root.style.setProperty('--visible-top', `${Math.round(visible.offsetTop)}px`);
    };
    read();
    visible.addEventListener('resize', read);
    visible.addEventListener('scroll', read);
    return () => {
      visible.removeEventListener('resize', read);
      visible.removeEventListener('scroll', read);
    };
  }, []);

  return (
    // Los avisos no llevan X: se quitan tocándolos. `contents`: no ocupa sitio en la página.
    <div
      className="contents"
      onClick={(e) => {
        if (!(e.target as Element).closest('button')) show.dismiss();
      }}
    >
      <MochiToaster
        offset="var(--toast-bottom)"
        label="Mensajes"
        // En el móvil, Revisión tiene «Aprobar» y «Pedir cambios» justo donde saldrían.
        className={pathname === '/revision' ? 'toaster-above-actions' : undefined}
      />
    </div>
  );
}
