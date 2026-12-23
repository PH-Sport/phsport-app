import sizes from './splash-sizes.json';

/**
 * La imagen que enseña el iPhone desde que se toca el icono hasta que la app pinta algo. Sin
 * ella pone un blanco liso, de medio segundo a más de uno y medio en bajo consumo (grabación
 * de Mario, 2026-12-23), y el esqueleto del servidor apenas llega a verse.
 *
 * iOS la guarda **al añadir la app a la pantalla de inicio** y no la vuelve a mirar: quien ya
 * la tenía tiene que quitar el icono y ponerlo otra vez. Solo la usa si las medidas son
 * exactas; un iPhone de tamaño nuevo se añade a `splash-sizes.json` y se ejecuta
 * `node scripts/generate-splash.mjs`. Guarda una sola: la del tema que hubiera al instalar.
 */
export function splashFile(size: { width: number; height: number; scale: number }, theme: 'light' | 'dark') {
  return `/splash/${size.width * size.scale}x${size.height * size.scale}-${theme}.png`;
}

export const STARTUP_IMAGES = sizes.flatMap((size) =>
  (['light', 'dark'] as const).map((theme) => ({
    url: splashFile(size, theme),
    media:
      `(prefers-color-scheme: ${theme}) and (device-width: ${size.width}px) and (device-height: ${size.height}px)` +
      ` and (-webkit-device-pixel-ratio: ${size.scale}) and (orientation: portrait)`,
  }))
);
