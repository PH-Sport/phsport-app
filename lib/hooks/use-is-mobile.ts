'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 767px)';

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

const getSnapshot = () => window.matchMedia(QUERY).matches;

// El servidor no sabe el ancho de la pantalla: pinta siempre la versión de ordenador.
const getServerSnapshot = () => false;

/**
 * true por debajo de md (768px) — el MISMO corte que usa el shell (sidebar,
 * tab bar, calendario). Única fuente de verdad del breakpoint móvil en JS.
 *
 * Al hidratar devuelve lo mismo que el servidor (false) y justo después el valor
 * real; lo que se monta más tarde (una ventana, el panel de un jugador) recibe el
 * valor real desde el principio. Hasta el 2026-12-14 leía el ancho real ya al
 * hidratar: en el móvil, la campana y el perfil salían del servidor como menú y del
 * navegador como ventana, React daba error de hidratación y, en desarrollo, el globo
 * de Next tapaba la tab bar. No vuelvas a leer `window` en el valor inicial.
 */
export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
