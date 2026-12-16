'use client';

import { useEffect, useRef, useState } from 'react';
import { TextField } from 'mochi-ui';
import { createClient } from '@/lib/supabase/client';
import { AuthHeading } from '@/components/features/auth/auth-heading';
import { AuthError } from '@/components/features/auth/auth-error';
import { AuthSubmitButton } from '@/components/features/auth/auth-submit-button';
import { AuthTextButton } from '@/components/features/auth/auth-text-button';
import { PasswordInput } from '@/components/features/auth/password-input';
import { homeForProfile, toProfile, PROFILE_WITH_ROLES_SELECT } from '@/lib/utils/access';
import { authErrorMessage } from '@/lib/utils/auth-copy';
import { failedLinkFromHash, type FailedLink } from '@/lib/utils/auth-link';
import { DEV_VIEW_COOKIE, parseDevView } from '@/lib/utils/navigation';

/** `expired` es pedir otro enlace, para quien llega con uno que ya no vale. */
type Mode = 'login' | 'recover' | 'expired' | 'sent';

const CONFIRM_LINK_FAILED =
  'Ese enlace ya no vale. Si ya confirmaste el correo, entra; si no, pulsa «He olvidado mi contraseña».';

export function LoginScreen({ failedLink }: { failedLink: FailedLink | null }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(failedLink === 'confirm' ? CONFIRM_LINK_FAILED : '');
  const [mode, setMode] = useState<Mode>(failedLink === 'recovery' ? 'expired' : 'login');
  // El foco va al título solo si la pantalla cambia estando ya dentro, no al llegar.
  const [switched, setSwitched] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  const supabase = createClient();

  // Lo que va detrás de la almohadilla no llega al servidor: solo se puede leer aquí.
  useEffect(() => {
    if (!failedLink && failedLinkFromHash(window.location.hash)) setMode('expired');
  }, [failedLink]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setSwitched(true);
    setError('');
  };

  const backToLogin = () => {
    // Con el error en la dirección, recargar volvería a decir que el enlace no vale. Y
    // quien ya tenía la sesión abierta, al pedir la entrada limpia, va derecho dentro.
    if (window.location.search || window.location.hash) window.location.assign('/login');
    else switchMode('login');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });

      if (authError) {
        setError(authErrorMessage(authError, 'No se ha podido entrar. Inténtalo de nuevo.'));
        setLoading(false);
        if (authError.code === 'invalid_credentials') passwordRef.current?.focus();
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select(PROFILE_WITH_ROLES_SELECT)
        .eq('id', data.user.id)
        .single();

      if (profileError || !profile) {
        setError('Tu cuenta no está terminada. Avisa a quien te invitó.');
        await supabase.auth.signOut();
        setLoading(false);
        return;
      }

      // La cuenta de desarrollador entra en la última vista que usó en este aparato.
      const view = parseDevView(
        document.cookie
          .split('; ')
          .find((c) => c.startsWith(`${DEV_VIEW_COOKIE}=`))
          ?.split('=')[1]
      );
      window.location.href = homeForProfile(toProfile(profile), view);
    } catch {
      setError('No se ha podido entrar. Inténtalo de nuevo.');
      setLoading(false);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');

    try {
      const { error: recoverError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/confirm?next=/reset-password`,
      });

      // «Demasiados correos» solo lo contesta Supabase si esa cuenta existe: enseñarlo la
      // delataría. Y es verdad que el enlace va de camino, el de hace un momento.
      if (recoverError && recoverError.code !== 'over_email_send_rate_limit') {
        setError(authErrorMessage(recoverError, 'No se ha podido enviar el correo. Inténtalo de nuevo.'));
        return;
      }
      switchMode('sent');
    } catch {
      setError('No se ha podido enviar el correo. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  if (mode === 'sent') {
    return (
      <div>
        <AuthHeading
          key="sent"
          takeFocus
          title="Mira tu correo"
          // Sin decir si la cuenta existe. Con el correo escrito, por si lleva una errata.
          subtitle={
            <>
              Si <span className="break-words font-medium text-foreground">{email}</span> tiene cuenta, te llegará un
              enlace. Mira también en spam.
            </>
          }
        />
        <AuthTextButton onClick={backToLogin}>Volver a la entrada</AuthTextButton>
      </div>
    );
  }

  if (mode === 'recover' || mode === 'expired') {
    return (
      <div>
        {mode === 'expired' ? (
          <AuthHeading
            key="expired"
            title="Ese enlace ya no vale"
            subtitle="Los enlaces para cambiar la contraseña caducan. Pide otro y te llegará al correo."
          />
        ) : (
          <AuthHeading
            key="recover"
            takeFocus
            title="Recuperar contraseña"
            subtitle="Te mandamos un enlace al correo."
          />
        )}

        <form className="space-y-4" onSubmit={handleRecover}>
          <TextField
            id="email"
            name="email"
            label="Correo"
            type="email"
            autoComplete="username"
            required
            value={email}
            onValueChange={setEmail}
            readOnly={loading}
          />

          <AuthError message={error} />

          <AuthSubmitButton loading={loading} loadingLabel="Enviando">
            {mode === 'expired' ? 'Enviarme otro enlace' : 'Enviarme un enlace'}
          </AuthSubmitButton>
          <AuthTextButton onClick={backToLogin}>Volver a la entrada</AuthTextButton>
        </form>
      </div>
    );
  }

  return (
    <div>
      <AuthHeading
        key="login"
        takeFocus={switched}
        title="Entra en PHSPORT"
        subtitle="Con el correo con el que te invitaron."
      />

      <form className="space-y-4" onSubmit={handleLogin}>
        <TextField
          id="email"
          name="email"
          label="Correo"
          type="email"
          autoComplete="username"
          required
          value={email}
          onValueChange={setEmail}
          readOnly={loading}
        />
        <PasswordInput
          ref={passwordRef}
          id="password"
          label="Contraseña"
          autoComplete="current-password"
          required
          value={password}
          onValueChange={setPassword}
          readOnly={loading}
        />

        <AuthError message={error} />

        <AuthSubmitButton loading={loading} loadingLabel="Entrando">
          Entrar
        </AuthSubmitButton>
        <AuthTextButton onClick={() => switchMode('recover')}>He olvidado mi contraseña</AuthTextButton>
      </form>
    </div>
  );
}
