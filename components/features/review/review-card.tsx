'use client';

import { forwardRef } from 'react';
import { motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { Maximize2 } from 'lucide-react';
import { springs } from 'mochi-ui/tokens';
import { framerSpring } from '@/lib/utils/mochi-motion';
import { getDesignName } from '@/lib/utils/design-list';
import { formatDeadlineInPhrase } from '@/lib/utils/deadline';
import { reviewContext } from '@/lib/utils/review';
import type { ReviewFeedItem } from '@/lib/types/review';
import { ReviewImage } from './review-image';
import { VoteList } from './vote-list';

/** Cuánto hay que arrastrar (px) o con qué velocidad (px/s) para que cuente. */
const SWIPE_DISTANCE = 110;
const SWIPE_VELOCITY = 600;

export type SwipeDirection = 'left' | 'right';

/** Vuelta al centro al soltar sin decidir: el muelle `snappy` de Mochi. */
const snappy = framerSpring(springs.snappy);
const RELEASE = { bounceStiffness: snappy.stiffness, bounceDamping: snappy.damping };

/**
 * La salida va en variantes con `custom` y no en `exit` a secas: al quitar la
 * tarjeta, AnimatePresence le pasa el `custom` de ese momento. Con `exit` fijo se
 * usaría el de su último render, que aún no sabía hacia dónde se iba.
 */
const cardVariants = {
  enter: { opacity: 0, scale: 0.96, y: 12 },
  // Los muelles son los de Mochi: la tarjeta entra como cambia una forma suya
  // (`morph`) y, al soltarla sin decidir, vuelve como algo pequeño que se suelta
  // (`snappy`, en `dragTransition`). Al irse se mueve con `morph` y se apaga con `fadeOut`.
  center: { opacity: 1, scale: 1, y: 0, transition: framerSpring(springs.morph) },
  exit: (direction: SwipeDirection | null) => ({
    x: direction === 'left' ? -520 : direction === 'right' ? 520 : 0,
    opacity: 0,
    transition: { x: framerSpring(springs.morph), opacity: framerSpring(springs.fadeOut) },
  }),
};

/**
 * Una tarjeta del feed. Se arrastra en horizontal: a la derecha da el visto bueno
 * y a la izquierda pide cambios. Los botones de la página hacen lo mismo para
 * quien no quiera deslizar (o esté en el ordenador).
 *
 * La tarjeta solo avisa del gesto; quien decide qué pasa es la página.
 *
 * En el ordenador (lg) es solo la imagen, al alto de su hueco, y los datos van al
 * lado (`review-details.tsx`).
 */
export const ReviewCard = forwardRef<
  HTMLDivElement,
  {
    item: ReviewFeedItem;
    /** Hacia dónde sale al irse, para que se vaya por el lado del gesto. */
    exitDirection: SwipeDirection | null;
    disabled: boolean;
    onSwipe: (direction: SwipeDirection) => void;
    onZoom: () => void;
  }
>(function ReviewCard({ item, exitDirection, disabled, onSwipe, onZoom }, ref) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 240], [-7, 7]);
  const approveOpacity = useTransform(x, [24, SWIPE_DISTANCE], [0, 1]);
  const changesOpacity = useTransform(x, [-SWIPE_DISTANCE, -24], [1, 0]);

  const { design, version } = item;
  // Como en la ficha y en las filas: el jugador de título y la competición debajo.
  const name = getDesignName(design);
  const context = reviewContext(design);

  const handleDragEnd = (_e: unknown, info: PanInfo) => {
    if (info.offset.x > SWIPE_DISTANCE || info.velocity.x > SWIPE_VELOCITY) onSwipe('right');
    else if (info.offset.x < -SWIPE_DISTANCE || info.velocity.x < -SWIPE_VELOCITY) onSwipe('left');
  };

  return (
    <motion.div
      ref={ref}
      drag={disabled ? false : 'x'}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.8}
      dragTransition={RELEASE}
      onDragEnd={handleDragEnd}
      // La sombra va aquí y no en una clase: Tailwind no sabe si una variable
      // suelta es una sombra o un color, y la clase no pintaba nada.
      style={{ x, rotate, boxShadow: 'var(--mochi-shadow-surface)' }}
      variants={cardVariants}
      custom={exitDirection}
      initial="enter"
      animate="center"
      exit="exit"
      className="relative cursor-grab touch-pan-y overflow-hidden rounded-[var(--mochi-radius-lg)] border border-border bg-card active:cursor-grabbing lg:h-full"
    >
      {/* El hueco se reserva con las medidas guardadas al subir: sin esto, la
          tarjeta nace sin imagen y pega un salto cuando llega. */}
      <div
        className="relative max-h-[46dvh] w-full bg-muted md:max-h-[56vh] lg:h-full lg:max-h-none"
        style={{ aspectRatio: version.width && version.height ? `${version.width} / ${version.height}` : '4 / 5' }}
      >
        <ReviewImage src={version.preview_url} alt={name} className="h-full w-full object-contain" />

        {/* Rótulos del gesto: aparecen según se arrastra. */}
        <motion.span
          aria-hidden
          style={{ opacity: approveOpacity }}
          className="pointer-events-none absolute left-4 top-4 -rotate-6 rounded-lg border-2 border-status-success bg-background/80 px-3 py-1 font-heading text-lg font-bold uppercase tracking-wide text-status-success"
        >
          Vale
        </motion.span>
        <motion.span
          aria-hidden
          style={{ opacity: changesOpacity }}
          className="pointer-events-none absolute right-4 top-4 rotate-6 rounded-lg border-2 border-status-warning bg-background/80 px-3 py-1 font-heading text-lg font-bold uppercase tracking-wide text-status-warning"
        >
          Cambios
        </motion.span>

        <button
          type="button"
          onClick={onZoom}
          aria-label="Ver el original a tamaño completo"
          className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-background/85 text-foreground shadow-sm backdrop-blur transition-colors hover:bg-background md:h-9 md:w-9"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3 p-md sm:p-lg lg:hidden">
        <div>
          <p className="truncate font-heading text-lg font-semibold tracking-tight">{name}</p>
          {context && <p className="truncate text-sm text-muted-foreground">{context}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            {item.designer_name ?? 'Sin asignar'} · versión {version.version} · entrega{' '}
            {formatDeadlineInPhrase(new Date(design.deadline_at))}
          </p>
        </div>
        {design.details && <p className="whitespace-pre-wrap text-sm">{design.details}</p>}
        <VoteList votes={item.votes} />
      </div>
    </motion.div>
  );
});
