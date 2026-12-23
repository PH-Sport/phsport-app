'use client';

import { forwardRef } from 'react';
import { Search, X } from 'lucide-react';
import { TextField, type TextFieldProps } from 'mochi-ui';
import { cn } from '@/lib/utils';

interface SearchFieldProps extends Omit<TextFieldProps, 'icon' | 'type' | 'size' | 'value' | 'onValueChange'> {
  value: string;
  onValueChange: (value: string) => void;
  /** Con él sale un aspa para vaciarlo mientras hay algo escrito. */
  onClear?: () => void;
  /**
   * Por debajo de ese ancho el campo se abre con una lupa (`useSearchToggle`): el aspa sale
   * también sin nada escrito, para cerrarlo.
   */
  collapsesBelow?: 'md' | 'lg';
  /** Con `collapsesBelow`, si está abierto: lo lee `.search-grow` (`globals.css`). */
  open?: boolean;
}

const ONLY_BELOW = { md: 'md:hidden', lg: 'lg:hidden' };

/**
 * El buscador de la app: el campo compacto de Mochi con la lupa y, si se pide, un aspa. El
 * campo de Mochi no tiene sitio para un botón propio a la derecha, así que va encima.
 */
export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { value, onValueChange, onClear, collapsesBelow, open, className, inputClassName, ...props },
  ref
) {
  const clearable = Boolean(onClear) && (value !== '' || collapsesBelow !== undefined);
  return (
    <div className={cn('relative min-w-0', className)} data-open={open}>
      <TextField
        {...props}
        ref={ref}
        type="search"
        size="sm"
        value={value}
        onValueChange={onValueChange}
        autoComplete="off"
        icon={<Search className="h-[18px] w-[18px]" />}
        inputClassName={cn(
          // El aspa del navegador sale en azul y solo en algunos: la nuestra o ninguna.
          '[&::-webkit-search-cancel-button]:appearance-none',
          // Con `!`: Mochi escribe su margen en línea y lo escrito pasaría bajo el aspa.
          clearable && '!pr-11',
          inputClassName
        )}
      />
      {clearable && (
        <button
          type="button"
          aria-label={value === '' ? 'Cerrar la búsqueda' : 'Limpiar búsqueda'}
          onClick={onClear}
          className={cn(
            'absolute inset-y-0 right-0 grid w-11 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            value === '' && collapsesBelow && ONLY_BELOW[collapsesBelow]
          )}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
});
