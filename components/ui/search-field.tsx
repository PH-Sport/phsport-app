'use client';

import { forwardRef } from 'react';
import { Search, X } from 'lucide-react';
import { TextField, type TextFieldProps } from 'mochi-ui';
import { cn } from '@/lib/utils';

interface SearchFieldProps extends Omit<TextFieldProps, 'icon' | 'type' | 'value' | 'onValueChange'> {
  value: string;
  onValueChange: (value: string) => void;
  /** Con él sale un aspa para vaciarlo mientras hay algo escrito. */
  onClear?: () => void;
}

/**
 * El buscador de la app: el campo de Mochi con la lupa y, si se pide, un aspa. El
 * campo de Mochi no tiene sitio para un botón propio a la derecha, así que va encima,
 * donde él pone el ojo de las contraseñas (40 px, a 8 del borde).
 */
export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { value, onValueChange, onClear, className, inputClassName, ...props },
  ref
) {
  const clearable = Boolean(onClear) && value !== '';
  return (
    <div className={cn('relative min-w-0', className)}>
      <TextField
        {...props}
        ref={ref}
        type="search"
        value={value}
        onValueChange={onValueChange}
        autoComplete="off"
        icon={<Search className="h-[18px] w-[18px]" />}
        inputClassName={cn(
          // El aspa del navegador sale en azul y solo en algunos: la nuestra o ninguna.
          '[&::-webkit-search-cancel-button]:appearance-none',
          // Con `!`: Mochi escribe su margen en línea y lo escrito pasaría bajo el aspa.
          clearable && '!pr-14',
          inputClassName
        )}
      />
      {clearable && (
        <button
          type="button"
          aria-label="Limpiar búsqueda"
          onClick={onClear}
          className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
});
