'use client';

import { useEffect, useReducer, useRef, type ComponentType } from 'react';
import { toast } from '@/components/ui/toast';
import { logger } from '@/lib/utils/logger';

interface WindowProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Safari no tiene `requestIdleCallback`: allí se espera un momento y ya está. */
function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 1200);
  return () => window.clearTimeout(id);
}

/**
 * Una ventana cuyo código no viaja con la página: se trae cuando el navegador queda
 * libre, y desde ahí está montada y cerrada, como si nunca se hubiera separado. Si se
 * pide antes de que llegue, se abre al llegar.
 *
 * Y no `next/dynamic`: sin conexión, o con la app recién actualizada, traer el código
 * falla, y `dynamic` tira la pantalla entera. Aquí se avisa y se suelta la ventana. Si era
 * la conexión, el siguiente toque lo vuelve a intentar; si es que hay una versión nueva, el
 * archivo ya no está y solo lo arregla recargar: por eso el aviso lo ofrece.
 */
export function lazyWindow<P extends WindowProps>(load: () => Promise<ComponentType<P>>) {
  let Window: ComponentType<P> | null = null;
  let pending: Promise<void> | null = null;

  const fetchWindow = () =>
    (pending ??= load().then(
      (loaded) => {
        Window = loaded;
      },
      (error) => {
        pending = null;
        throw error;
      }
    ));

  /** Trae el código sin montar nada; si falla, ya se intentará al abrir. */
  const preload = () => whenIdle(() => void fetchWindow().catch(() => {}));

  function LazyWindow(props: P) {
    const [, repaint] = useReducer((n: number) => n + 1, 0);
    const { open, onOpenChange } = props;
    const close = useRef(onOpenChange);
    useEffect(() => {
      close.current = onOpenChange;
    });

    useEffect(() => {
      if (Window) return;
      return whenIdle(() => void fetchWindow().then(repaint, () => {}));
    }, []);

    useEffect(() => {
      if (!open || Window) return;
      let current = true;
      fetchWindow().then(
        () => current && repaint(),
        (error) => {
          if (!current) return;
          logger.error('window code not loaded:', error);
          if (navigator.onLine) {
            toast.error('No se ha podido abrir. Prueba a recargar.', {
              action: { label: 'Recargar', onClick: () => window.location.reload() },
            });
          } else {
            toast.error('No se ha podido abrir. Revisa la conexión.');
          }
          close.current(false);
        }
      );
      return () => {
        current = false;
      };
    }, [open]);

    return Window ? <Window {...props} /> : null;
  }

  return Object.assign(LazyWindow, { preload });
}
