'use client';

import { useEffect, useRef, useState } from 'react';

/** Lo que se espera a lo secundario cuando lo principal ya ha llegado. */
const MAX_WAIT_MS = 1500;

/**
 * Si una pantalla puede enseñarse ya: con lo principal (`ready`) y sin nada secundario en
 * camino (`pending`), o con lo principal y la espera agotada. Una vez que sí, siempre que
 * sí: un reintento de lo secundario no devuelve la pantalla al esqueleto.
 */
export function useSettledOnce(ready: boolean, pending: boolean): boolean {
  const [timedOut, setTimedOut] = useState(false);
  const settled = useRef(false);
  if (ready && (!pending || timedOut)) settled.current = true;

  useEffect(() => {
    if (!ready || settled.current) return;
    const timer = setTimeout(() => setTimedOut(true), MAX_WAIT_MS);
    return () => clearTimeout(timer);
  }, [ready]);

  return settled.current;
}
