'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { AuthHeading } from '@/components/features/auth/auth-heading';
import { AuthError } from '@/components/features/auth/auth-error';
import { AuthSubmitButton } from '@/components/features/auth/auth-submit-button';
import { PasswordInput } from '@/components/features/auth/password-input';
import { authErrorMessage, isUnanswered } from '@/lib/utils/auth-copy';
import { failedLinkPath } from '@/lib/utils/auth-link';
import { PASSWORD_HINT, newPasswordProblem } from '@/lib/utils/password';

const FAILED = 'No se ha podido cambiar la contraseña. Inténtalo de nuevo.';
const MAYBE_SAVED = 'Se ha cortado la conexión y puede que ya se haya cambiado. Guarda otra vez para asegurarte.';

export default function ResetPasswordPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  // La que se mandó cuando se cortó la conexión. Si al repetirla el servidor dice que es
  // la misma que había, es que aquella vez sí se guardó.
  const unansweredRef = useRef<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  // Verifica que el usuario tiene sesión válida del enlace de reset.
  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) router.push(failedLinkPath('recovery'));
      else setEmail(session.user.email ?? '');
    };
    checkSession();
  }, [supabase, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    const problem = newPasswordProblem(password);
    setPasswordError(problem);
    setConfirmError(!problem && password !== confirmPassword ? 'No coincide con la de arriba.' : null);
    if (problem) {
      passwordRef.current?.focus();
      return;
    }
    if (password !== confirmPassword) {
      confirmRef.current?.focus();
      return;
    }

    setLoading(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });

      const alreadySaved = updateError?.code === 'same_password' && unansweredRef.current === password;
      if (updateError && !alreadySaved) {
        if (updateError.name === 'AuthSessionMissingError') {
          router.push(failedLinkPath('recovery'));
          return;
        }
        const unanswered = isUnanswered(updateError);
        if (unanswered) unansweredRef.current = password;
        const message = unanswered ? MAYBE_SAVED : authErrorMessage(updateError, FAILED);
        if (updateError.code === 'weak_password' || updateError.code === 'same_password') {
          setPasswordError(message);
          passwordRef.current?.focus();
        } else {
          setError(message);
        }
        setLoading(false);
        return;
      }

      setSuccess(true);
      await supabase.auth.signOut();

      setTimeout(() => {
        router.push('/login');
      }, 2000);
    } catch {
      setError(FAILED);
      setLoading(false);
    }
  };

  if (success) {
    return <AuthHeading key="done" takeFocus title="Contraseña cambiada" subtitle="Te llevamos a la entrada." />;
  }

  return (
    <div>
      <AuthHeading title="Elige otra contraseña" subtitle="La de antes dejará de valer." />

      <form method="post" className="space-y-4" onSubmit={handleSubmit}>
        {/* Para el llavero: sin el correo, guardaría la nueva sin saber de qué cuenta es. */}
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
        <PasswordInput
          ref={passwordRef}
          id="password"
          label="Contraseña nueva"
          autoComplete="new-password"
          description={PASSWORD_HINT}
          error={passwordError}
          required
          value={password}
          onValueChange={(value) => {
            setPassword(value);
            setPasswordError(null);
          }}
          readOnly={loading}
        />
        <PasswordInput
          ref={confirmRef}
          id="confirmPassword"
          label="Repítela"
          autoComplete="new-password"
          error={confirmError}
          required
          value={confirmPassword}
          onValueChange={(value) => {
            setConfirmPassword(value);
            setConfirmError(null);
          }}
          readOnly={loading}
        />

        <AuthError message={error} />

        <AuthSubmitButton loading={loading} loadingLabel="Guardando">
          Guardar
        </AuthSubmitButton>
      </form>
    </div>
  );
}
