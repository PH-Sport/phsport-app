/**
 * Toques seguidos sobre la línea de versión de Ajustes, que abren la página Debug
 * (P3.7). Con un margen corto entre uno y otro, para que no se abra sin querer al ir
 * tocando la pantalla.
 */
export const TAPS_NEEDED = 5;
export const MAX_GAP_MS = 800;

export interface Taps {
  count: number;
  /** Cuándo fue el último, en milisegundos. */
  last: number;
}

export const NO_TAPS: Taps = { count: 0, last: 0 };

export function addTap(taps: Taps, now: number): Taps {
  const follows = taps.count > 0 && now - taps.last <= MAX_GAP_MS;
  return { count: follows ? taps.count + 1 : 1, last: now };
}
