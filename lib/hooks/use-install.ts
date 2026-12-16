'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { installModeFor, type InstallMode } from '@/lib/utils/install-mode';

/** El evento no está en la lib estándar de TS; tipamos lo que usamos. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/*
 * Chrome da `beforeinstallprompt` una sola vez por carga y pronto, esté donde
 * esté la persona. Desde el 2026-12-04 lo que ofrece instalar vive en Inicio (una
 * vez) y en Ajustes, que pueden abrirse mucho después: por eso el evento se
 * guarda aquí, fuera de cualquier pantalla, desde el arranque de la app
 * (`<InstallCapture />` en el layout raíz).
 */
let deferred: BeforeInstallPromptEvent | null = null;
let installedNow = false;
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // iOS Safari expone navigator.standalone (no estándar).
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIOS(): boolean {
  const ua = window.navigator.userAgent;
  const iOSDevice = /iphone|ipad|ipod/i.test(ua);
  // iPadOS 13+ se hace pasar por Mac: lo detectamos por el táctil.
  const iPadOS = ua.includes('Macintosh') && navigator.maxTouchPoints > 1;
  return iOSDevice || iPadOS;
}

export function startInstallCapture(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // evita el mini-infobar de Chrome; lo lanzamos nosotros
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installedNow = true;
    deferred = null;
    emit();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): InstallMode {
  return installModeFor({
    standalone: installedNow || isStandalone(),
    ios: isIOS(),
    canPrompt: deferred !== null,
  });
}

// En el servidor no se sabe nada del navegador: null y no se pinta nada.
const getServerSnapshot = (): InstallMode | null => null;

/** Qué se puede ofrecer para instalar en este navegador, y el botón que lo hace. */
export function useInstall() {
  const mode = useSyncExternalStore<InstallMode | null>(subscribe, getSnapshot, getServerSnapshot);

  const install = useCallback(async () => {
    const evt = deferred;
    if (!evt) return;
    await evt.prompt();
    await evt.userChoice;
    // Instale o no, Chrome no vuelve a dar el evento en esta carga.
    deferred = null;
    emit();
  }, []);

  return { mode, install };
}
