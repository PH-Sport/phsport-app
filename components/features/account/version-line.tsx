'use client';

import { useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useViewAs } from '@/lib/auth/view-as-context';
import { NO_TAPS, TAPS_NEEDED, addTap } from '@/lib/utils/repeated-taps';

/** Sale sola al compilar (`next.config.js`). */
const TEXT = `PHSPORT · versión ${process.env.NEXT_PUBLIC_APP_VERSION}`;

/**
 * La línea del final de Ajustes. Para la cuenta de desarrollador es además la puerta de
 * la página Debug: cinco toques seguidos (o Intro, con el teclado). Solo para ella es un
 * botón; para los demás es texto, y un lector de pantalla no anuncia nada que pulsar.
 */
export function VersionLine() {
  // La marca de la cuenta real: con un rol de prueba o viendo la app como una persona,
  // hay que poder volver a Debug para quitarlo.
  const { isDev } = useViewAs();
  const router = useRouter();
  const taps = useRef(NO_TAPS);

  const tap = () => {
    taps.current = addTap(taps.current, Date.now());
    if (taps.current.count < TAPS_NEEDED) return;
    taps.current = NO_TAPS;
    router.push('/ajustes/debug');
  };

  return (
    <div className="flex min-h-11 items-center justify-center text-sm text-muted-foreground">
      {isDev ? (
        <button
          type="button"
          onClick={tap}
          // `touch-manipulation`: sin ella, tocar seguido amplía la página en el iPhone.
          className="min-h-11 touch-manipulation select-none rounded-lg px-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {TEXT}
        </button>
      ) : (
        <p>{TEXT}</p>
      )}
    </div>
  );
}
