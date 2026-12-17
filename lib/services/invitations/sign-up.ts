import { FunctionsFetchError } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { logger } from '@/lib/utils/logger';

export interface SignUpForm {
  token: string;
  given_name: string;
  family_name: string;
  alias: string;
  email: string;
  password: string;
}

/**
 * `pending`: hay que aceptarle. `ready`: ya puede entrar. `gone` y `full`: el enlace ya no
 * sirve. `exists`: ya hay una cuenta con ese correo.
 */
export type SignUpOutcome = 'pending' | 'ready' | 'gone' | 'full' | 'exists' | 'weak_password' | 'failed' | 'offline';

/** Crea la cuenta. Lo hace el servidor (`register-with-invitation`): el navegador no puede. */
export async function signUpWithInvitation(form: SignUpForm): Promise<SignUpOutcome> {
  const { data, error }: { data: { outcome: SignUpOutcome } | null; error: unknown } =
    await createClient().functions.invoke('register-with-invitation', { body: form });
  if (error) {
    logger.error('Error signing up:', error);
    return error instanceof FunctionsFetchError ? 'offline' : 'failed';
  }
  return data?.outcome ?? 'failed';
}
