'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button, LinkButton, TextField } from 'mochi-ui';
import { Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { logger } from '@/lib/utils/logger';
import { authErrorMessage, queryErrorMessage } from '@/lib/utils/auth-copy';
import { signUpResult } from '@/lib/utils/invitations';
import { PASSWORD_HINT, newPasswordProblem } from '@/lib/utils/password';
import { AuthHeading } from '@/components/features/auth/auth-heading';
import { AuthError } from '@/components/features/auth/auth-error';
import { AuthSubmitButton } from '@/components/features/auth/auth-submit-button';
import { PasswordInput } from '@/components/features/auth/password-input';

interface Invitation {
  id: string;
  /** Nombre del rol que da la invitación («Diseñador»). */
  roleName: string | null;
}

const FAILED = 'No se ha podido crear la cuenta. Inténtalo de nuevo.';
const ACCOUNT_EXISTS = 'Ya hay una cuenta con este correo. Entra con ella.';

export default function InvitePage() {
  const params = useParams();
  const token = params.token as string;

  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);

  const [givenName, setGivenName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [alias, setAlias] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const passwordRef = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<'ready' | 'confirm' | null>(null);

  useEffect(() => {
    const validateToken = async () => {
      const supabase = createClient();

      // Validación por token vía RPC SECURITY DEFINER: no expone la tabla
      // invitations a anon (evita enumeración de tokens/roles).
      const { data, error: fetchError, status } = await supabase.rpc('get_invitation_by_token', {
        p_token: token,
      });

      const row = Array.isArray(data) ? data[0] : null;

      // Una invitación que no vale no es un error: llega sin fila o con `valid` a falso.
      if (fetchError) setLoadError(queryErrorMessage(status, 'Inténtalo de nuevo.'));
      else if (!row?.valid) setInvalid(true);
      else setInvitation({ id: row.id, roleName: row.role_name ?? null });
      setLoading(false);
    };

    validateToken();
  }, [token, attempt]);

  const retryLoad = () => {
    setLoadError('');
    setLoading(true);
    setAttempt((n) => n + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invitation || submitting) return;
    setFormError('');

    const problem = newPasswordProblem(password);
    setPasswordError(problem);
    if (problem) {
      passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);

    try {
      const supabase = createClient();

      const { data: isValid, error: validateError, status: validateStatus } = await supabase.rpc('validate_invitation', {
        p_invitation_id: invitation.id,
      });

      if (validateError || !isValid) {
        setFormError(
          validateError ? queryErrorMessage(validateStatus, FAILED) : 'Esta invitación ya no vale. Pide otra.'
        );
        setSubmitting(false);
        return;
      }

      // El rol se aplica server-side dentro de use_invitation(), nunca se pasa desde el cliente.
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            given_name: givenName.trim(),
            family_name: familyName.trim() || null,
            alias: alias.trim() || null,
          },
        },
      });

      if (signUpError) {
        const message = signUpError.message.includes('already registered')
          ? ACCOUNT_EXISTS
          : authErrorMessage(signUpError, FAILED);
        if (signUpError.code === 'weak_password') {
          setPasswordError(message);
          passwordRef.current?.focus();
        } else {
          setFormError(message);
        }
        setSubmitting(false);
        return;
      }

      const result = signUpResult(authData);
      if (!authData.user || result === 'failed' || result === 'exists') {
        setFormError(result === 'exists' ? ACCOUNT_EXISTS : FAILED);
        setSubmitting(false);
        return;
      }

      const { error: useError, status: useStatus } = await supabase.rpc('use_invitation', {
        p_invitation_id: invitation.id,
        p_user_id: authData.user.id,
        p_email: email,
        p_full_name: `${givenName.trim()} ${familyName.trim()}`.trim(),
      });

      if (useError) {
        logger.error('Error using invitation:', useError);
        // P0001 es lo que escribe nuestra función, en castellano. Lo demás viene en inglés.
        setFormError(useError.code === 'P0001' ? useError.message : queryErrorMessage(useStatus, FAILED));
        setSubmitting(false);
        return;
      }

      setSuccess(result);
      // Hasta que confirme el correo no puede entrar: llevarle al login era mandarle
      // contra un error. Se queda aquí, con lo que tiene que hacer a la vista.
      if (result === 'confirm') return;

      // Si el alta abrió sesión, el cliente pudo leer el perfil ANTES de que
      // use_invitation le diera el rol: se queda con uno viejo, sin permisos.
      // Se cierra la sesión y se recarga de verdad, como hace el login; el
      // usuario entra limpio.
      setTimeout(async () => {
        await supabase.auth.signOut();
        window.location.assign('/login');
      }, 2000);
    } catch {
      setFormError(FAILED);
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20" role="status" aria-label="Comprobando la invitación">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div>
        <AuthHeading takeFocus={attempt > 0} title="No se ha podido abrir la invitación" subtitle={loadError} />
        <Button variant="accent" size="lg" fullWidth onClick={retryLoad}>
          Reintentar
        </Button>
      </div>
    );
  }

  if (invalid) {
    return (
      <div>
        <AuthHeading takeFocus={attempt > 0} title="Esta invitación ya no vale" subtitle="Pide otra a quien te invitó." />
        <LinkButton as={Link} href="/login" variant="surface" size="lg" fullWidth>
          Ir a la entrada
        </LinkButton>
      </div>
    );
  }

  if (success === 'confirm') {
    return (
      <AuthHeading
        key="confirm"
        takeFocus
        title="Confirma tu correo"
        subtitle="Te hemos enviado un enlace. Púlsalo y ya estarás dentro."
      />
    );
  }

  if (success) {
    return <AuthHeading key="done" takeFocus title="Cuenta creada" subtitle="Te llevamos a la entrada." />;
  }

  return (
    <div>
      <AuthHeading
        takeFocus={attempt > 0}
        title="Crea tu cuenta"
        subtitle={invitation?.roleName ? `Te han invitado como ${invitation.roleName}.` : 'Te han invitado a PHSPORT.'}
      />

      <form method="post" className="space-y-4" onSubmit={handleSubmit}>
        <div className="grid grid-cols-2 gap-3">
          <TextField
            id="givenName"
            name="givenName"
            label="Nombre"
            required
            value={givenName}
            onValueChange={setGivenName}
            readOnly={submitting}
          />
          <TextField
            id="familyName"
            name="familyName"
            label="Primer apellido"
            required
            value={familyName}
            onValueChange={setFamilyName}
            readOnly={submitting}
          />
        </div>

        <TextField
          id="alias"
          name="alias"
          label="Alias (opcional)"
          placeholder={givenName || 'Cómo quieres que te muestren'}
          value={alias}
          onValueChange={setAlias}
          readOnly={submitting}
        />

        <TextField
          id="email"
          name="email"
          label="Correo"
          type="email"
          autoComplete="email"
          required
          value={email}
          onValueChange={setEmail}
          readOnly={submitting}
        />

        <PasswordInput
          ref={passwordRef}
          id="password"
          label="Contraseña"
          autoComplete="new-password"
          description={PASSWORD_HINT}
          error={passwordError}
          required
          value={password}
          onValueChange={(value) => {
            setPassword(value);
            setPasswordError(null);
          }}
          readOnly={submitting}
        />

        <AuthError message={formError} />

        <AuthSubmitButton loading={submitting} loadingLabel="Creando la cuenta">
          Crear cuenta
        </AuthSubmitButton>
      </form>
    </div>
  );
}
