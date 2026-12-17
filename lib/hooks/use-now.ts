'use client';

import { useEffect, useState } from 'react';

const EVERY_MS = 60_000;

/**
 * La hora, al día: se refresca cada minuto y al volver a la app. En el móvil la app se
 * queda abierta de un día para otro, y sin esto «Hoy» seguiría siendo ayer hasta que
 * cambiara algún dato.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setNow(new Date());
    };
    const timer = setInterval(refresh, EVERY_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return now;
}
