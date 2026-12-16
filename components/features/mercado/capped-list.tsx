'use client';

import { useEffect, useRef, useState } from 'react';

/** Por menos de esto no se corta: «Ver los 2 que faltan» cuesta más que verlos. */
const SLACK = 2;

/**
 * Una lista que enseña las primeras `preview` y un botón para el resto, ahí mismo y en el
 * mismo orden. Nadie que abra un panel debe encontrarse veinte filas de golpe (Mario,
 * 2026-12-16).
 */
export function CappedList<T>({
  items,
  preview,
  keep,
  className,
  children,
}: {
  items: T[];
  preview: number;
  /** Los que se ven aunque caigan detrás del corte: los marcados. */
  keep?: (item: T) => boolean;
  className?: string;
  children: (item: T) => React.ReactNode;
}) {
  const [all, setAll] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const firstNew = useRef(preview);
  const shown =
    all || items.length <= preview + SLACK ? items : items.filter((item, i) => i < preview || keep?.(item));
  const showAll = () => {
    firstNew.current = items.findIndex((item) => !shown.includes(item));
    setAll(true);
  };

  // El botón desaparece al pulsarlo: sin esto, con el teclado el foco caería al diálogo y
  // el siguiente Tab volvería arriba del panel. Va a la primera fila nueva: a su botón si
  // lo tiene, y si no, a la fila misma.
  useEffect(() => {
    if (!all) return;
    const row = listRef.current?.children[firstNew.current] as HTMLElement | undefined;
    if (!row) return;
    const target = row.querySelector<HTMLElement>('button') ?? row;
    if (target === row) row.tabIndex = -1;
    target.focus({ preventScroll: true });
  }, [all]);

  return (
    <>
      <ul ref={listRef} className={className}>
        {shown.map(children)}
      </ul>
      {shown.length < items.length && (
        <button
          type="button"
          onClick={showAll}
          className="-ml-2 mt-1 min-h-10 rounded-md px-2 text-sm font-medium text-primary-text transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Ver los {items.length - shown.length} que faltan
        </button>
      )}
    </>
  );
}
