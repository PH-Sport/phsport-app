'use client';

import type { ReactNode } from 'react';

/** La clase que lleva la ventana a la que se le aplica: deja fuera los velos de lo que se
    abra encima (una pregunta, la hoja de la fecha), que se cierran como siempre. */
export const KEEP_OPEN_CLASS = 'keep-open-outside';

const SCRIMS = ['dialog', 'drawer'].map((kind) => `.${KEEP_OPEN_CLASS} > .mochi-${kind}-scrim`).join(', ');

/**
 * Con un formulario abierto, tocar fuera no cierra: lo escrito no se pierde por un toque
 * (P4.6 de la auditoría de cierre). Mochi no distingue ese toque de la X o de Esc, que sí
 * cierran, así que se corta aquí, antes de que le llegue.
 */
export function KeepOpenOutside({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    // `contents`: este envoltorio no ocupa sitio en la página.
    <div
      className="contents"
      onClickCapture={(e) => {
        if (active && (e.target as Element).matches(SCRIMS)) e.stopPropagation();
      }}
    >
      {children}
    </div>
  );
}
