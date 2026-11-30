'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { ReviewImage } from './review-image';

/**
 * El original a pantalla completa, para mirar de cerca lo que más se tumba: caras
 * retocadas y datos. Un toque alterna entre «que quepa» y «tamaño real»; a tamaño
 * real se recorre arrastrando o con la rueda.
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
    >
      <DialogContent
        fullscreenOnMobile
        className="flex max-w-6xl flex-col gap-0 overflow-hidden border-0 bg-black p-0 md:h-[92vh]"
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <div
          className={cn('min-h-0 flex-1 overscroll-contain', actualSize ? 'overflow-auto' : 'overflow-hidden')}
          onClick={() => setActualSize((v) => !v)}
        >
          <ReviewImage
            src={src}
            alt={title}
            className={cn(
              actualSize ? 'max-w-none cursor-zoom-out' : 'h-full w-full cursor-zoom-in object-contain'
            )}
          />
        </div>
        <p className="shrink-0 px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-xs text-white/70">
          {actualSize ? 'Toca para ajustar a la pantalla' : 'Toca para ver a tamaño real'}
        </p>
      </DialogContent>
    </Dialog>
  );
}
