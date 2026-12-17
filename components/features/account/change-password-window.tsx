'use client';

import { useId, useRef, useState } from 'react';
import { toast } from '@/components/ui/toast';
import { Button } from 'mochi-ui';
import { AppWindow } from '@/components/ui/app-window';
import { AuthError } from '@/components/features/auth/auth-error';
import { PasswordInput } from '@/components/features/auth/password-input';
import { changePassword } from '@/lib/auth/change-password';
import { PASSWORD_HINT } from '@/lib/utils/password';

interface ChangePasswordWindowProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Solo para el llavero, que guarda la nueva con este nombre. */
  email: string | undefined;
}

/** Ajustes → Contraseña: la actual y la nueva (P3.5). */
export function ChangePasswordWindow({ open, onOpenChange, email }: ChangePasswordWindowProps) {
  const formId = useId();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [currentError, setCurrentError] = useState<string | null>(null);
  const [nextError, setNextError] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const currentRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLInputElement>(null);

  // Se vacía también al cerrar: unas contraseñas no se quedan escritas detrás.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setCurrent('');
    setNext('');
    setCurrentError(null);
    setNextError(null);
    setError('');
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setCurrentError(null);
    setNextError(null);
    setError('');
    setSaving(true);
    const result = await changePassword(current, next);
    setSaving(false);

    // `=== true`: sin `strictNullChecks`, TypeScript no distingue los dos casos con `result.ok`.
    if (result.ok === true) {
      onOpenChange(false);
      toast.success('Contraseña cambiada');
      return;
    }
    if (result.field === 'current') {
      setCurrentError(result.message);
      currentRef.current?.focus();
    } else if (result.field === 'next') {
      setNextError(result.message);
      nextRef.current?.focus();
    } else {
      setError(result.message);
    }
  };

  return (
    <AppWindow
      open={open}
      onOpenChange={(nextOpen) => {
        // A medio guardar no se cierra: no se sabría si ha cambiado.
        if (!saving) onOpenChange(nextOpen);
      }}
      dismissible={!saving}
      form
      title="Cambiar contraseña"
      description="Al guardarla, seguirás dentro en este aparato."
      actions={
        <>
          <Button variant="surface" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="accent"
            status={saving ? 'loading' : 'idle'}
            loadingLabel="Guardando"
          >
            Guardar
          </Button>
        </>
      }
    >
      <form id={formId} method="post" className="space-y-4" onSubmit={handleSubmit}>
        {/* Para el llavero: sin el correo, guardaría la nueva sin saber de qué cuenta es. */}
        <input type="email" name="username" autoComplete="username" value={email ?? ''} readOnly hidden />
        <PasswordInput
          ref={currentRef}
          id="currentPassword"
          label="Contraseña actual"
          autoComplete="current-password"
          error={currentError}
          required
          value={current}
          onValueChange={(value) => {
            setCurrent(value);
            setCurrentError(null);
          }}
          readOnly={saving}
        />
        <PasswordInput
          ref={nextRef}
          id="newPassword"
          label="Contraseña nueva"
          autoComplete="new-password"
          description={PASSWORD_HINT}
          error={nextError}
          required
          value={next}
          onValueChange={(value) => {
            setNext(value);
            setNextError(null);
          }}
          readOnly={saving}
        />
        <AuthError message={error} />
      </form>
    </AppWindow>
  );
}
