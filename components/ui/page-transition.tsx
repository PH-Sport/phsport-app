'use client';

import { AnimatePresence, motion, Transition } from 'framer-motion';
import { ReactNode } from 'react';
import { animations, SPRINGS, TWEENS } from './animations';

interface PageTransitionProps {
  children: ReactNode;
  loading: boolean;
  skeleton: ReactNode;
}

/**
 * Cruce entre el esqueleto de una pantalla y su contenido: fundido con un
 * recorrido corto hacia arriba. «Se asienta»: posición con muelle, opacidad con
 * tween.
 *
 * @example
 * <PageTransition loading={loading} skeleton={<Skeleton />}>
 *   <Content />
 * </PageTransition>
 */
export function PageTransition({ children, loading, skeleton }: PageTransitionProps) {
  const { initial, animate, exit } = animations.fadeSlide;
  const enter = { opacity: TWEENS.base, y: SPRINGS.gentle } as Transition;

  // La SALIDA va siempre con el tween rápido, nunca con el muelle. Con
  // mode="wait", el contenido no se monta hasta que el esqueleto termina de
  // irse, y un muelle «gentle» tarda ~600 ms en asentarse aunque el recorrido
  // sea de 4 px: medido el 2026-09-21, los datos de Jugadores llegaban a los
  // 330 ms y el contenido no aparecía hasta los 970. Ese hueco era la
  // sensación de lentitud, no la red. La ENTRADA conserva su muelle.
  const exitTarget = { ...exit, transition: TWEENS.fast };

  return (
    <AnimatePresence mode="wait">
      {loading ? (
        <motion.div
          key="skeleton"
          initial={initial}
          animate={animate}
          exit={exitTarget}
          transition={enter}
        >
          {skeleton}
        </motion.div>
      ) : (
        <motion.div
          key="content"
          initial={initial}
          animate={animate}
          exit={exitTarget}
          transition={enter}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
