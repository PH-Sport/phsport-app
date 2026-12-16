'use client';

import { forwardRef, type ComponentProps } from 'react';
import { TextField } from 'mochi-ui';

interface PasswordInputProps
  extends Omit<ComponentProps<typeof TextField>, 'type' | 'showPasswordLabel' | 'hidePasswordLabel' | 'ref'> {
  id: string;
  /** Obligatorio: es lo que le dice al llavero si rellena la guardada o propone una nueva. */
  autoComplete: 'current-password' | 'new-password';
}

/** Campo de contraseña de Mochi, con su ojo en castellano: se llega a él con el tabulador. */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput(
  { id, name, ...props },
  ref
) {
  return (
    <TextField
      {...props}
      ref={ref}
      id={id}
      name={name ?? id}
      type="password"
      showPasswordLabel="Mostrar contraseña"
      hidePasswordLabel="Ocultar contraseña"
    />
  );
});
