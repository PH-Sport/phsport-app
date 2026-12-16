'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Share, X } from 'lucide-react';
import { SPRINGS } from '@/components/ui/animations';
import { Button } from 'mochi-ui';
import { HelpHint } from '@/components/ui/help-hint';
import { startInstallCapture, useInstall } from '@/lib/hooks/use-install';
import { shouldShowInstallNotice } from '@/lib/utils/install-mode';
import { usePush } from '@/lib/push/push-context';
import { cn } from '@/lib/utils';

/*
 * Instalar la app (PWA), con la asimetría Chrome/Safari:
 *   - Chrome/Android/escritorio: botón «Instalar» que abre el diálogo nativo.
 *   - iOS Safari: no hay evento → se explica el gesto (Compartir → Añadir a inicio).
 *
 * Hasta el 2026-12-04 el aviso salía solo en la primera pantalla que se abriera
 * y en el móvil tapaba los botones de Revisión. Mario (P2.3 de la auditoría de
 * cierre): un sitio fijo en Ajustes, y el aviso una sola vez en Inicio para
 * quien entra por primera vez.
 */

/**
 * La clave es la de antes (`dismissed`): quien ya cerró el aviso antiguo no lo
 * vuelve a ver. Ahora se marca al enseñarlo, no al cerrarlo: sale una vez.
 */
const SEEN_KEY = 'phsport-install-dismissed';

function readSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    // Sin almacenamiento no hay memoria: mejor no enseñarlo que repetirlo siempre.
    return true;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* sin almacenamiento: nada que recordar */
  }
}

/** Empieza a escuchar el evento de instalar desde el arranque. No pinta nada. */
export function InstallCapture() {
  useEffect(() => {
    startInstallCapture();
  }, []);
  return null;
}

/** El aviso flotante, una sola vez, en la pantalla de entrada: Inicio o la Semana de quien diseña. */
export function InstallNotice() {
  const { mode, install } = useInstall();
  const { device, hasLiveDevice } = usePush();
  const [open, setOpen] = useState(false);
  const decided = useRef(false);

  useEffect(() => {
    if (decided.current || !mode) return;
    // Mientras la ventana de los avisos tenga algo que decir, esta espera a otra visita:
    // no salen las dos, tampoco una detrás de otra al activar.
    if (device === 'checking') return;
    decided.current = true;
    if (!hasLiveDevice) return;
    if (shouldShowInstallNotice({ mode, seen: readSeen() })) {
      markSeen();
      setOpen(true);
    }
  }, [mode, device, hasLiveDevice]);

  // Si se instala con el aviso abierto, o deja de poder ofrecerse, se va.
  const visible = open && (mode === 'prompt' || mode === 'ios');

  const handleInstall = async () => {
    await install();
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-label="Instalar PHSPORT"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={SPRINGS.smooth}
          className={cn(
            // Flota como los menús de Mochi: su esquina y, para los botones, la de dentro.
            'fixed z-50 rounded-overlay border border-border bg-card text-card-foreground shadow-overlay',
            '[--mochi-nested-radius:var(--mochi-radius-lg-control)]',
            'inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5rem)]',
            'md:inset-x-auto md:right-6 md:bottom-6 md:w-[22rem]'
          )}
        >
          <div className="flex items-start gap-3 p-4">
            <span
              aria-hidden
              className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-nested bg-primary/12 text-primary-text"
            >
              <Download className="h-5 w-5" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Instala PHSPORT</p>
              {mode === 'prompt' ? (
                <>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    La tendrás en tu pantalla de inicio.
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <Button variant="accent" size="sm" onClick={handleInstall}>
                      Instalar
                    </Button>
                    <Button size="sm" variant="surface" onClick={() => setOpen(false)}>
                      Ahora no
                    </Button>
                  </div>
                </>
              ) : (
                <IosSteps className="mt-1" />
              )}
              <p className="mt-2 text-[11px] text-muted-foreground">Lo tienes siempre en Ajustes.</p>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar"
              className="-m-1 shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function IosSteps({ className }: { className?: string }) {
  return (
    <p className={cn('text-xs leading-relaxed text-muted-foreground', className)}>
      Toca <Share className="inline h-3.5 w-3.5 -translate-y-px" aria-label="Compartir" /> y luego{' '}
      <span className="font-medium text-foreground">«Añadir a inicio»</span>.
    </p>
  );
}

/** El sitio fijo, en Ajustes: siempre está, diga lo que diga el aviso de Inicio. */
export function InstallSettingsRow() {
  const { mode, install } = useInstall();
  if (!mode) return null;

  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-nested bg-muted text-muted-foreground"
      >
        <Download className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-sm font-medium">
          PHSPORT como app
          <HelpHint tipId="instalar-app" />
        </p>
        {mode === 'installed' && (
          <p className="text-xs text-muted-foreground">Ya la tienes instalada.</p>
        )}
        {mode === 'prompt' && (
          <p className="text-xs text-muted-foreground">La tendrás en tu pantalla de inicio.</p>
        )}
        {mode === 'ios' && <IosSteps />}
        {mode === 'manual' && (
          <p className="text-xs text-muted-foreground">Se instala desde el menú del navegador.</p>
        )}
      </div>
      {mode === 'prompt' && (
        <Button variant="accent" size="sm" onClick={() => void install()}>
          Instalar
        </Button>
      )}
    </div>
  );
}
