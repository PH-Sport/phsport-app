'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { Search } from 'lucide-react';
import { Button } from 'mochi-ui';

/**
 * El buscador que en pantalla estrecha es una lupa: al tocarla, el campo ocupa la fila y lo
 * demás se aparta (Mario, 2026-12-22: la fila entera del buscador se comía la pantalla del
 * móvil). `fieldProps` va en el `SearchField`; `open`, en lo que se aparta. Desde qué ancho
 * cabe siempre lo dicen las clases de cada pantalla.
 */
export function useSearchToggle(query: string, onQueryChange: (query: string) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState(false);

  const close = () => {
    onQueryChange('');
    setOpened(false);
  };

  return {
    /** También con algo escrito desde la pantalla ancha: si no, se filtraría sin verse por qué. */
    open: opened || query !== '',
    show: () => {
      // Safari de iOS solo saca el teclado si el foco llega dentro del propio toque:
      // flushSync deja el campo ya visible en esta misma línea.
      flushSync(() => setOpened(true));
      ref.current?.focus();
    },
    fieldProps: {
      ref,
      value: query,
      onValueChange: onQueryChange,
      onClear: close,
      onBlur: () => {
        if (!query) setOpened(false);
      },
      onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key !== 'Escape') return;
        close();
        e.currentTarget.blur();
      },
    },
  };
}

/** La lupa. Las clases para esconderla, en un envoltorio: sobre el botón de Mochi no mandan. */
export function SearchToggleButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="surface" iconOnly aria-label="Buscar" onClick={onClick}>
      <Search className="h-[18px] w-[18px]" />
    </Button>
  );
}
