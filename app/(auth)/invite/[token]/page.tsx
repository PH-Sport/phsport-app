'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button, LinkButton, TextField } from 'mochi-ui';
import { Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { signUpWithInvitation } from '@/lib/services/invitations/sign-up';
import { queryErrorMessage } from '@/lib/utils/auth-copy';
import { PASSWORD_HINT, newPasswordProblem } from '@/lib/utils/password';
import { AuthHeading } from '@/components/features/auth/auth-heading';
import { AuthError } from '@/components/features/auth/auth-error';
import { AuthSubmitButton } from '@/components/features/auth/auth-submit-button';
import { PasswordInput } from '@/components/features/auth/password-input';

interface Invitation {
  /** Nombre del rol que da la invitación («Diseñador»). */
  roleName: string | null;
  /** Las de grupo: no se entra hasta que alguien acepta. */
  needsApproval: boolean;
}

type Closed = 'gone' | 'full';

const CLOSED: Record<Closed, { title: string; subtitle: string }> = {
  gone: { title: 'Esta invitación ya no vale', subtitle: 'Pide otra a quien te invitó.' },
  full: { title: 'Esta invitación está completa', subtitle: 'Pide otra a quien te invitó.' },
};

const FAILED = 'No se ha podido crear la cuenta. Inténtalo de nuevo.';
const ACCOUNT_EXISTS = 'Ya hay una cuenta con este correo. Entra con ella.';
const OFFLINE = 'Se ha cortado la conexión. Revísala y vuelve a probar.';

export default function InvitePage() {
  const params = useParams();
  const token = params.token as string;

  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [closed, setClosed] = useState<Closed | null>(null);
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
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const validateToken = async () => {
      const supabase = createClient();

      // Por el código del enlace y con una función de la base: la tabla no se abre a
      // quien no ha entrado.
      const { data, error: fetchError, status } = await supabase.rpc('invitation_info', { p_token: token });

      const row = Array.isArray(data) ? data[0] : null;

      // Una invitación que no vale no es un error: llega sin fila, o dice por qué.
      if (fetchError) setLoadError(queryErrorMessage(status, 'Inténtalo de nuevo.'));
      else if (row?.state !== 'open') setClosed(row?.state === 'full' ? 'full' : 'gone');
      else setInvitation({ roleName: row.role_name ?? null, needsApproval: row.needs_approval });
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

    const outcome = await signUpWithInvitation({
      token,
      given_name: givenName,
      family_name: familyName,
      alias,
      email,
      password,
    });

    if (outcome === 'pending' || outcome === 'ready') {
      setSuccess(true);
      // Si no llega a entrar, la cuenta ya está: la entrada le pide el correo y la contraseña.
      await createClient()
        .auth.signInWithPassword({ email, password })
        .catch(() => null);
      // Recarga de verdad. Con la sesión abierta, `/login` lleva a cada uno a su pantalla, o
      // a la espera si le tienen que aceptar.
      window.location.assign('/login');
      return;
    }

    setSubmitting(false);
    if (outcome === 'gone' || outcome === 'full') setClosed(outcome);
    else if (outcome === 'weak_password') {
      setPasswordError('Es fácil de adivinar. Elige otra.');
      passwordRef.current?.focus();
    } else setFormError(outcome === 'exists' ? ACCOUNT_EXISTS : outcome === 'offline' ? OFFLINE : FAILED);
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

  if (closed) {
    return (
      <div>
        <AuthHeading key={closed} takeFocus={attempt > 0 || invitation !== null} {...CLOSED[closed]} />
        <LinkButton as={Link} href="/login" variant="surface" size="lg" fullWidth>
          Ir a la entrada
        </LinkButton>
      </div>
    );
  }

  if (success) {
    return <AuthHeading key="done" takeFocus title={invitation?.needsApproval ? 'Solicitud enviada' : 'Cuenta creada'} />;
  }

  return (
    <div>
      <AuthHeading
        takeFocus={attempt > 0}
        title="Crea tu cuenta"
        subtitle={
          invitation?.needsApproval
            ? 'Cuando te acepten, podrás entrar.'
            : invitation?.roleName
              ? `Te han invitado como ${invitation.roleName}.`
              : 'Te han invitado a PHSPORT.'
        }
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
          {invitation?.needsApproval ? 'Pedir acceso' : 'Crear cuenta'}
        </AuthSubmitButton>
      </form>
    </div>
  );
}
