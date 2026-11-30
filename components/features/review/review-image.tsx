'use client';

import { ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Imagen de una versión. `<img>` y no next/image: los enlaces son firmados,
 * cambian cada hora y next/image solo admite los dominios que tenga apuntados.
 * Sin enlace (no se pudo firmar), un hueco que lo dice en vez de un icono roto.
 */
export function ReviewImage({ src, alt, className }: { src: string | null; alt: string; className?: string }) {
  if (!src) {
    return (
      <div className={cn('flex flex-col items-center justify-center gap-2 bg-muted text-muted-foreground', className)}>
        <ImageOff className="h-6 w-6" aria-hidden />
        <span className="text-xs">Imagen no disponible</span>
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} draggable={false} className={cn('select-none', className)} />;
}
