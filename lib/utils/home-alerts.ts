/**
 * El alto que tenía «Avisos» la última vez que se vio Inicio en este aparato.
 *
 * Que haya avisos, y cuántas líneas ocupan, solo se sabe con los diseños delante; pero de
 * un día a otro cambia poco. Con esto el esqueleto le guarda su sitio y las cifras y las
 * listas están desde el principio donde van a quedarse. Es una cookie y no localStorage
 * porque el primer esqueleto lo pinta el servidor, como la barra lateral (F2.9).
 */
export const HOME_ALERTS_COOKIE = 'phsp-avisos';

/** Más alto que esto no es una tarjeta de avisos: es un valor estropeado. */
const MAX_HEIGHT = 480;

/** Los píxeles guardados, o 0 (sin avisos) si no hay nada o no se entiende. */
export function parseHomeAlertsHeight(raw: string | null | undefined): number {
  const height = raw && /^\d{1,3}$/.test(raw) ? Number(raw) : 0;
  return height <= MAX_HEIGHT ? height : 0;
}

/** Lo mismo, leído en el navegador. */
export function readHomeAlertsHeight(): number {
  const entry = document.cookie.split('; ').find((c) => c.startsWith(`${HOME_ALERTS_COOKIE}=`));
  return parseHomeAlertsHeight(entry?.split('=')[1]);
}

export function saveHomeAlertsHeight(height: number): void {
  document.cookie = `${HOME_ALERTS_COOKIE}=${Math.round(height)}; path=/; max-age=31536000; samesite=lax`;
}
