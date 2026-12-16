'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { searchWithout } from '@/lib/utils/navigation';

/** Lo que dura la salida de la ficha: hasta entonces sigue enseñando su diseño. */
const RELEASE_AFTER_MS = 300;

export interface DesignSheetState {
  designId: string | null;
  open: boolean;
  openDesign: (id: string) => void;
  onOpenChange: (open: boolean) => void;
}

/**
 * Qué diseño enseña la ficha y si está abierta. Estaba copiado en cinco páginas
 * (punto 1 de «Lo común» en la auditoría del 2026-12-02). Al cerrar, el diseño se
 * suelta cuando la ficha ha terminado de salir, para que no se vacíe mientras se
 * va; si se abre otro antes, ese aviso se anula y no deja la ficha en blanco.
 */
export function useDesignSheet(): DesignSheetState {
  const [designId, setDesignId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
  }, []);

  const openDesign = useCallback((id: string) => {
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
    setDesignId(id);
    setOpen(true);
  }, []);

  const onOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) releaseTimer.current = setTimeout(() => setDesignId(null), RELEASE_AFTER_MS);
  }, []);

  return { designId, open, openDesign, onOpenChange };
}

/**
 * La ficha, además, abierta por la dirección: los avisos llevan a `?open=<id>`.
 * Se abre cuando aparece ese valor y, al cerrar, se quita de la dirección, para
 * que recargar no la vuelva a abrir (F1.1). Usa `useSearchParams`: la página que lo
 * llame tiene que ir dentro de un `<Suspense>`.
 */
export function useDesignSheetWithUrl(param = 'open'): DesignSheetState {
  const sheet = useDesignSheet();
  const { openDesign, onOpenChange: baseOnOpenChange } = sheet;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fromUrl = searchParams.get(param);

  useEffect(() => {
    if (fromUrl) openDesign(fromUrl);
  }, [fromUrl, openDesign]);

  const onOpenChange = useCallback(
    (next: boolean) => {
      baseOnOpenChange(next);
      if (!next && fromUrl) {
        router.replace(`${pathname}${searchWithout(searchParams.toString(), param)}`, { scroll: false });
      }
    },
    [baseOnOpenChange, fromUrl, param, pathname, router, searchParams]
  );

  return { ...sheet, onOpenChange };
}
