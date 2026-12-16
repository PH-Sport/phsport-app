'use client';

import type { Transition } from 'framer-motion';

// ============================================
// Sistema de movimiento PHSPORT — Fase 7
// Física de muelle "fluida con autoridad": damping alto,
// el elemento aterriza limpio en su sitio, CERO rebote.
// Tweens (easeOutExpo) solo para opacidad/color, nunca posición.
// ============================================

/** easeOutExpo — arranque decidido, frenada suave. Para tweens de opacidad/color. */
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export const SPRINGS = {
  /** Feedback de UI: botones, toggles, flip de estado (~150ms percibidos) */
  snappy: { type: 'spring', stiffness: 420, damping: 32 } as Transition,

  /** Paneles, sheets, colapsar sidebar, cambios de layout */
  smooth: { type: 'spring', stiffness: 300, damping: 34 } as Transition,

  /** Entradas de página/contenido, reveals grandes */
  gentle: { type: 'spring', stiffness: 220, damping: 30 } as Transition,
} as const;

export const TWEENS = {
  /** Micro-fades: tooltips, hovers, swaps pequeños */
  fast: { duration: 0.12, ease: EASE_OUT_EXPO } as Transition,

  /** Fades estándar: skeleton↔contenido, overlays */
  base: { duration: 0.2, ease: EASE_OUT_EXPO } as Transition,
} as const;

/** Retardo entre hijos en entradas orquestadas (stagger) */
export const STAGGER = 0.04;

// ============================================
// Animations (movimientos: initial → animate → exit)
// ============================================

export const animations = {
  /** Opacidad + movimiento vertical sutil (contenido que aparece) */
  fadeSlide: {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -4 },
  },
} as const;
