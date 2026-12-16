/** Un segundo para verlo salir y 70 ms por letra: leer sin prisa. */
const NOTICE_MS = 1000;
const MS_PER_CHAR = 70;
const MIN_MS = 3000;
/** Un error hay que entenderlo, y para «Deshacer» hay que decidirse. */
const MIN_CAREFUL_MS = 6000;
const MAX_MS = 10_000;

/** Cuánto se queda a la vista un aviso emergente: no hay X para quitarlo ni para pedir más tiempo. */
export function toastDuration(
  message: string,
  { hasAction = false, isError = false }: { hasAction?: boolean; isError?: boolean } = {}
): number {
  const reading = NOTICE_MS + message.length * MS_PER_CHAR;
  return Math.min(MAX_MS, Math.max(hasAction || isError ? MIN_CAREFUL_MS : MIN_MS, reading));
}

/**
 * Lo que tapa el teclado del móvil. La ventana no cambia de alto al sacarlo: solo lo hace la
 * parte que se ve (`visualViewport`), así que lo fijo abajo se queda detrás.
 */
export function keyboardHeight(windowHeight: number, visible: { height: number; offsetTop: number }): number {
  return Math.max(0, Math.round(windowHeight - visible.height - visible.offsetTop));
}
