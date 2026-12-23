'use client';

import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Search } from 'lucide-react';
import { Button } from 'mochi-ui';
import { cn } from '@/lib/utils';
import { SearchField } from './search-field';

/**
 * El buscador que en pantalla estrecha es una lupa: al tocarla, el campo ocupa la fila y lo
 * demás se aparta (Mario, 2026-12-22: la fila entera del buscador se comía la pantalla del
 * móvil). Lo que devuelve va entero en `SearchToggleRow`.
 */
export function useSearchToggle(query: string, onQueryChange: (query: string) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState(false);

  const close = () => {
    onQueryChange('');
    setOpened(false);
    // El campo tarda un poco en encogerse y Safari no quita el foco al tocar el aspa: sin
    // esto el teclado se quedaría hasta el final. En la pantalla ancha no se ha «abierto».
    if (opened) ref.current?.blur();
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

interface SearchToggleRowProps {
  search: ReturnType<typeof useSearchToggle>;
  /** Por debajo de ese ancho es una lupa; desde él, un campo más de la fila. */
  collapsesBelow: 'md' | 'lg';
  label: string;
  placeholder?: string;
  /** Lo que se aparta al abrirse la lupa. */
  children: ReactNode;
  /** Las clases de `children` y del campo en la pantalla ancha. */
  asideClassName?: string;
  fieldClassName?: string;
}

// Tailwind necesita las clases escritas enteras.
const WIDE = {
  md: { row: 'md:contents', aside: 'md:visible md:opacity-100', button: 'md:hidden', field: 'max-md:search-grow' },
  lg: { row: 'lg:contents', aside: 'lg:visible lg:opacity-100', button: 'lg:hidden', field: 'max-lg:search-grow' },
};

/**
 * El trozo de fila que se reparten la lupa y lo que tiene a la izquierda. El campo nace en el
 * sitio de la lupa y crece hasta ocuparlo entero; al cerrarse, vuelve a ella (Mario,
 * 2026-12-23). Lo de al lado conserva su hueco mientras se funde, así que nada más se mueve.
 *
 * En la pantalla ancha el envoltorio desaparece (`contents`) y los dos son de la fila.
 */
export function SearchToggleRow({
  search,
  collapsesBelow,
  label,
  placeholder,
  children,
  asideClassName,
  fieldClassName,
}: SearchToggleRowProps) {
  const wide = WIDE[collapsesBelow];
  return (
    <div className={cn('relative flex min-w-0 flex-1 items-center gap-2', wide.row)}>
      <div
        className={cn(
          'min-w-0 flex-1 transition-[opacity,visibility] duration-150',
          search.open && 'invisible opacity-0',
          wide.aside,
          asideClassName
        )}
      >
        {children}
      </div>
      <div className={cn('shrink-0', search.open && 'invisible', wide.button)}>
        <Button variant="surface" iconOnly aria-label="Buscar" onClick={search.show}>
          <Search className="h-[18px] w-[18px]" />
        </Button>
      </div>
      <SearchField
        {...search.fieldProps}
        collapsesBelow={collapsesBelow}
        open={search.open}
        className={cn(wide.field, fieldClassName)}
        label={label}
        placeholder={placeholder}
      />
    </div>
  );
}
