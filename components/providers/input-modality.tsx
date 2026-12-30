'use client';

import { useEffect } from 'react';

const NAVIGATION_KEYS = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

/** Dentro de un campo, las flechas mueven el cursor: solo el tabulador es moverse por la página. */
function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && target.matches('input, textarea, select, [contenteditable="true"]');
}

/**
 * Apunta en <html> si se está usando el teclado para moverse (`data-keyboard`). El borde de
 * foco solo se pinta entonces (`app/globals.css`): con el dedo o el ratón sobra, porque ya se
 * sabe qué se ha tocado (Mario, 2026-12-23). `:focus-visible` a secas no basta: los campos lo
 * cumplen siempre, y un botón también cuando una ventana le devuelve el foco al cerrarse.
 *
 * Quitarlo del todo dejaría sin saber dónde está a quien no usa ratón: no lo hagas.
 */
export function InputModality() {
  useEffect(() => {
    const root = document.documentElement;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !NAVIGATION_KEYS.has(e.key)) return;
      if (e.key !== 'Tab' && isTyping(e.target)) return;
      root.setAttribute('data-keyboard', '');
    };
    const onPointer = () => root.removeAttribute('data-keyboard');
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
    };
  }, []);
  return null;
}
