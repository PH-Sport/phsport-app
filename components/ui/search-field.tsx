'use client';

import { forwardRef } from 'react';
import { SearchField as MochiSearchField, type SearchFieldProps } from 'mochi-ui';

/**
 * El buscador de la app: el de Mochi, con sus nombres en castellano. Con `collapse="md"` (o
 * `"lg"`), por debajo de ese ancho es una lupa que al tocarla se abre sobre lo que lleve dentro
 * (Mario, 2026-12-22: la fila entera del buscador se comía la pantalla del móvil).
 */
export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(props, ref) {
  return (
    <MochiSearchField
      ref={ref}
      openLabel="Buscar"
      clearLabel="Limpiar búsqueda"
      closeLabel="Cerrar la búsqueda"
      {...props}
    />
  );
});
