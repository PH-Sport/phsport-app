'use client';

import { useState } from 'react';
import { Dialog } from 'mochi-ui';
import { cn } from '@/lib/utils';
import { ReviewImage } from './review-image';

/**
 * El original en grande, para mirar de cerca lo que más se tumba: caras
 * retocadas y datos. Un toque alterna entre «que quepa» y «tamaño real»; a tamaño
 * real se recorre arrastrando o con la rueda.
 *
 * Es la ventana de Mochi (2026-12-01): se abre también encima de la ficha de un
 * diseño, que ya es de Mochi, y dos capas de sistemas distintos se pelearían por el
 * foco. Mochi admite una ventana encima de otra.
 */
export function ReviewZoomDialog({
  open,
  onOpenChange,
  src,
  title,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  src: string | null;
  title: string;
}) {
  const [actualSize, setActualSize] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setActualSize(false);
        onOpenChange(next);
      }}
      title={title}
      description={actualSize ? 'Toca la imagen para ajustarla a la ventana' : 'Toca la imagen para verla a tamaño real'}
      width={1100}
    >
      <div
        className={cn(
          'h-[62dvh] overscroll-contain rounded-[var(--mochi-radius-md)] bg-black md:h-[70vh]',
          actualSize ? 'overflow-auto' : 'overflow-hidden'
        )}
        onClick={() => setActualSize((v) => !v)}
      >
        <ReviewImage
          src={src}
          alt={title}
          className={cn(actualSize ? 'max-w-none cursor-zoom-out' : 'h-full w-full cursor-zoom-in object-contain')}
        />
      </div>
    </Dialog>
  );
}
