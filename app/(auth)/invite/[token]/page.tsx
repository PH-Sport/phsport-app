'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { LinkButton, TextField } from 'mochi-ui';
import { Badge } from '@/components/ui/badge';
import { Loader2, AlertCircle, MailCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { logger } from '@/lib/utils/logger';
import { signUpResult } from '@/lib/utils/invitations';
import { AuthHeading } from '@/components/features/auth/auth-heading';
import { AuthSuccess } from '@/components/features/auth/auth-success';
import { AuthSubmitButton } from '@/components/features/auth/auth-submit-button';
import { PasswordInput } from '@/components/features/auth/password-input';

interface Invitation {
  id: string;
  /** Nombre del rol que da la invitación («Diseñador»). */
  roleName: string | null;
}

export default function InvitePage() {
  const params = useParams();
  const token = params.token as string;

  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [givenName, setGivenName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [alias, setAlias] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<'ready' | 'confirm' | null>(null);

  useEffect(() => {
    const validateToken = async () => {
      const supabase = createClient();

      // Validación por token vía RPC SECURITY DEFINER: no expone la tabla
      // invitations a anon (evita enumeración de tokens/roles).
      const { data, error: fetchError } = await supabase.rpc('get_invitation_by_token', {
        p_token: token,
      });

      const row = Array.isArray(data) ? data[0] : null;

      if (fetchError || !row) {
        setError('Pide otra a quien te invitó.');
        setLoading(false);
        return;
      }

      if (!row.valid) {
        setError('Pide otra a quien te invitó.');
        setLoading(false);
        return;
      }

      setInvitation({ id: row.id, roleName: row.role_name ?? null });
      setLoading(false);
    };

    validateToken();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invitation) return;

    setSubmitting(true);

    try {
      const supabase = createClient();

      const { data: isValid, error: validateError } = await supabase.rpc('validate_invitation', {
        p_invitation_id: invitation.id,
      });

      if (validateError || !isValid) {
        toast.error('Esta invitación ya no vale. Pide otra.');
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
        if (signUpError.message.includes('already registered')) {
          toast.error('Ya hay una cuenta con este correo. Entra con ella.');
        } else {
          toast.error(signUpError.message);
        }
        setSubmitting(false);
        return;
      }

      const result = signUpResult(authData);
      if (!authData.user || result === 'failed' || result === 'exists') {
        toast.error(
          result === 'exists'
            ? 'Ya hay una cuenta con este correo. Entra con ella.'
            : 'No se ha podido crear la cuenta. Inténtalo de nuevo.'
        );
        setSubmitting(false);
        return;
      }

      const { error: useError } = await supabase.rpc('use_invitation', {
        p_invitation_id: invitation.id,
        p_user_id: authData.user.id,
        p_email: email,
        p_full_name: `${givenName.trim()} ${familyName.trim()}`.trim(),
      });

      if (useError) {
        logger.error('Error using invitation:', useError);
        toast.error(useError.message || 'Esta invitación ya no vale. Pide otra.');
        setSubmitting(false);
        return;
      }

      setSuccess(result);
      // Hasta que confirme el correo no puede entrar: llevarle al login era mandarle
      // contra un error. Se queda aquí, con lo que tiene que hacer a la vista.
      if (result === 'confirm') return;
      toast.success('Cuenta creada');

      // Si el alta abrió sesión, el cliente pudo leer el perfil ANTES de que
      // use_invitation le diera el rol: se queda con uno viejo, sin permisos.
      // Se cierra la sesión y se recarga de verdad, como hace el login; el
      // usuario entra limpio.
      setTimeout(async () => {
        await supabase.auth.signOut();
        window.location.assign('/login');
      }, 2000);
    } catch {
      toast.error('No se ha podido crear la cuenta. Inténtalo de nuevo.');
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary-text" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-10">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
          <AlertCircle className="h-8 w-8 text-destructive" />
        </div>
        <h1 className="mb-2 text-2xl font-bold text-foreground">Invitación no válida</h1>
        <p className="mb-6 text-muted-foreground">{error}</p>
        <LinkButton as={Link} href="/login" variant="surface">
          Ir al login
        </LinkButton>
      </div>
    );
  }

  if (success === 'confirm') {
    return (
      <AuthSuccess
        title="Confirma tu correo"
        description="Te hemos enviado un enlace. Púlsalo y ya estarás dentro."
        icon={MailCheck}
      />
    );
  }

  if (success) {
    return <AuthSuccess title="¡Cuenta creada!" description="Redirigiendo al login..." />;
  }

  return (
    <div>
      <AuthHeading title="Has sido invitado" subtitle="Crea tu cuenta en PHSPORT" />
      <div className="mb-8 -mt-4">
        <Badge variant="outline" className="text-sm">
          Rol: {invitation?.roleName ?? 'Miembro'}
        </Badge>
      </div>

      <form className="space-y-5" onSubmit={handleSubmit}>
        <div className="grid grid-cols-2 gap-3">
          <TextField
            id="givenName"
            name="givenName"
            label="Nombre"
            required
            placeholder="Tu nombre"
            value={givenName}
            onValueChange={setGivenName}
            disabled={submitting}
          />
          <TextField
            id="familyName"
            name="familyName"
            label="Primer apellido"
            required
            placeholder="Tu apellido"
            value={familyName}
            onValueChange={setFamilyName}
            disabled={submitting}
          />
        </div>

        <TextField
          id="alias"
          name="alias"
          label="Alias (opcional)"
          placeholder={givenName || 'Cómo quieres que te muestren'}
          value={alias}
          onValueChange={setAlias}
          disabled={submitting}
        />

        <TextField
          id="email"
          name="email"
          label="Correo"
          type="email"
          required
          placeholder="tu@email.com"
          value={email}
          onValueChange={setEmail}
          disabled={submitting}
        />

        <PasswordInput
          id="password"
          label="Contraseña"
          description="Mínimo 6 caracteres."
          required
          minLength={6}
          value={password}
          onChange={setPassword}
          disabled={submitting}
        />

        <AuthSubmitButton loading={submitting} loadingLabel="Creando cuenta...">
          Crear cuenta
        </AuthSubmitButton>
      </form>
    </div>
  );
}
