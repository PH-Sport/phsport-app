'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AuthHeading } from '@/components/features/auth/auth-heading';
import { AuthError } from '@/components/features/auth/auth-error';
import { AuthSubmitButton } from '@/components/features/auth/auth-submit-button';
import { PasswordInput } from '@/components/features/auth/password-input';
import { homeForProfile, toProfile, PROFILE_WITH_ROLES_SELECT } from '@/lib/utils/access';
import { DEV_VIEW_COOKIE, parseDevView } from '@/lib/utils/navigation';

type Mode = 'login' | 'reset';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<Mode>('login');
  const [resetSent, setResetSent] = useState(false);

  const supabase = createClient();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });

      if (authError) {
        setError(
          authError.message === 'Invalid login credentials'
            ? 'Correo o contraseña incorrectos'
            : authError.message
        );
        setLoading(false);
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

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/confirm?next=/reset-password`,
      });

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }

      setResetSent(true);
    } catch {
      setError('No se ha podido enviar el correo. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    setResetSent(false);
  };

  if (mode === 'reset') {
    return (
      <div>
        <button
          onClick={() => switchMode('login')}
          className="mb-6 flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al inicio de sesión
        </button>

        <AuthHeading
          title="Recuperar contraseña"
          subtitle="Te mandamos un enlace al correo."
        />

        {resetSent ? (
          <div className="rounded-lg border border-status-success/50 bg-status-success/10 p-4 text-status-success">
            <div className="mb-2 flex items-center gap-2">
              <Mail className="h-5 w-5" />
              <span className="font-medium">Correo enviado</span>
            </div>
            <p className="text-sm">
              Abre el enlace que te hemos mandado a <strong>{email}</strong>. Si no lo ves, mira en spam.
            </p>
          </div>
        ) : (
          <form className="space-y-5" onSubmit={handleResetPassword}>
            <div className="space-y-2">
              <Label htmlFor="email">Correo</Label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                className="h-11"
              />
            </div>

            <AuthError message={error} />

            <AuthSubmitButton loading={loading} loadingLabel="Enviando..." disabled={!email}>
              Enviar enlace de recuperación
            </AuthSubmitButton>
          </form>
        )}
      </div>
    );
  }

  return (
    <div>
      <AuthHeading title="Iniciar Sesión" />

      <form className="space-y-5" onSubmit={handleLogin}>
        <div className="space-y-2">
          <Label htmlFor="email">Correo</Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            placeholder="tu@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            className="h-11"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Contraseña</Label>
            <button
              type="button"
              onClick={() => switchMode('reset')}
              className="text-sm text-primary-text transition-colors hover:text-primary-text/80"
            >
              ¿Olvidaste tu contraseña?
            </button>
          </div>
          <PasswordInput
            id="password"
            value={password}
            onChange={setPassword}
            required
            disabled={loading}
          />
        </div>

        <AuthError message={error} />

        <AuthSubmitButton loading={loading} loadingLabel="Iniciando sesión...">
          Iniciar Sesión
        </AuthSubmitButton>
      </form>
    </div>
  );
}
