'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ReactNode } from 'react';
import { TWEENS } from './animations';

interface PageTransitionProps {
  children: ReactNode;
  loading: boolean;
  skeleton: ReactNode;
}

/**
 * Cruce entre el esqueleto de una pantalla y su contenido: un fundido, sin moverse.
 * Hasta el 2026-12-22 lo cargado subía 12 px al entrar; con el esqueleto ya en su sitio
 * exacto, ese recorrido era lo único que se movía, y se notaba como un salto.
 *
 * @example
 * <PageTransition loading={loading} skeleton={<Skeleton />}>
 *   <Content />
 * </PageTransition>
 */
export function PageTransition({ children, loading, skeleton }: PageTransitionProps) {
  // La SALIDA va siempre con el tween rápido, nunca con un muelle. Con mode="wait", el
  // contenido no se monta hasta que el esqueleto termina de irse: medido el 2026-09-21
  // con el muelle «gentle», los datos llegaban a los 330 ms y el contenido no aparecía
  // hasta los 970. Ese hueco era la sensación de lentitud, no la red.
  const exitTarget = { opacity: 0, transition: TWEENS.fast };

  // Si la pantalla empieza cargando, su esqueleto releva a otro igual que ya se ve (el
  // del servidor o el de `loading.tsx`): con fundido de entrada, parpadeaba.
  return (
    <AnimatePresence mode="wait" initial={!loading}>
      {loading ? (
        <motion.div
          key="skeleton"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={exitTarget}
          transition={TWEENS.base}
        >
          {skeleton}
        </motion.div>
      ) : (
        <motion.div
          key="content"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={exitTarget}
          transition={TWEENS.base}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
