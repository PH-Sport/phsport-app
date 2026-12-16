'use client';

import { TextField } from 'mochi-ui';

interface PasswordInputProps {
  id: string;
  name?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Ayuda bajo el campo, como el mínimo de caracteres. */
  description?: string;
  required?: boolean;
  disabled?: boolean;
  minLength?: number;
}

/** Campo de contraseña de Mochi, con el ojo en castellano: se llega a él con el tabulador. */
export function PasswordInput({ id, name, onChange, ...props }: PasswordInputProps) {
  return (
    <TextField
      {...props}
      id={id}
      name={name ?? id}
      type="password"
      onValueChange={onChange}
      showPasswordLabel="Mostrar contraseña"
      hidePasswordLabel="Ocultar contraseña"
    />
  );
}
