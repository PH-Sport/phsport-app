import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge solo deshace conflictos entre clases que conoce, y los tokens
 * propios de este proyecto no vienen en su tabla. Sin declararlos comete dos
 * errores opuestos: borra `text-eyebrow` creyéndolo un color que compite con
 * `text-muted-foreground`, y NO deshace `shadow-raised` frente a `shadow-none`,
 * con lo que la sombra que el código creía quitada seguía pintándose.
 *
 * Lo segundo costó una regresión invisible en la fase 1 del rediseño móvil.
 * Cubierto por lib/utils/cn.test.ts.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      // Escala tipográfica (tailwind.config.ts → fontSize)
      'font-size': [
        { text: ['page-title', 'section', 'card-title', 'body', 'caption', 'eyebrow'] },
      ],
      // Modelo de elevación mate (tailwind.config.ts → boxShadow)
      'shadow': [{ shadow: ['raised', 'overlay'] }],
      // Esquinas de Mochi (tailwind.config.ts → borderRadius)
      'rounded': [{ rounded: ['surface', 'overlay', 'row', 'nested'] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
